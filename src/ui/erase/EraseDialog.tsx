import { useEffect, useState } from 'react'
import { argon2Worker } from '../../crypto/argon2Client'
import type { VaultHeader } from '../../crypto/types'
import { unlockWithPassword } from '../../crypto/wrap'
import { isRecentlyUnlocked, markRecentlyUnlocked } from '../../erase/recentUnlock'
import { erasePlatformNote, readPlatform } from '../../pwa/platform'
import { HERE, isDesktop } from '../../config'
import { Alert, Button, Field } from '../components'
import { Dialog } from '../Dialog'
import { describeError } from '../messages'

const STALE_BACKUP_DAYS = 7

const formatTime = (ts: number): string => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function staleBackupWarning(lastBackupAt: number | null | undefined): string | null {
  if (lastBackupAt === null || lastBackupAt === undefined) {
    return 'No backup is recorded on this device. If you erase now, this vault only exists in any backup file you made earlier.'
  }
  const age = Date.now() - lastBackupAt
  const days = Math.floor(age / 86_400_000)
  if (days >= STALE_BACKUP_DAYS) {
    return `Your last recorded backup on this device was saved ${days} day${days === 1 ? '' : 's'} ago (${formatTime(lastBackupAt)}). Consider saving a fresh one first.`
  }
  return null
}

interface Props {
  open: boolean
  onClose: () => void
  source: 'settings' | 'lock-screen'
  onConfirm: () => void
  onExport?: () => Promise<void>
  lastBackupAt?: number | null
  /** The unlocked vault's header, used only to ask for the master password again. */
  header?: VaultHeader
}

export function EraseDialog({ open, onClose, source, onConfirm, onExport, lastBackupAt, header }: Props) {
  const lockScreen = source === 'lock-screen'
  const platform = readPlatform()
  const platformNote = erasePlatformNote(platform)
  const [typed, setTyped] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [needPassword, setNeedPassword] = useState(false)
  const [reauthenticated, setReauthenticated] = useState(false)
  const [password, setPassword] = useState('')
  const [reauthBusy, setReauthBusy] = useState(false)
  const [reauthError, setReauthError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [exportError, setExportError] = useState('')

  useEffect(() => {
    if (!open) return
    setTyped('')
    setUnderstood(false)
    setNeedPassword(!lockScreen && header !== undefined && !isRecentlyUnlocked())
    setReauthenticated(false)
    setPassword('')
    setReauthError('')
    setExporting(false)
    setExportMessage('')
    setExportError('')
  }, [open, lockScreen, header])

  const warning = lastBackupAt === undefined ? null : staleBackupWarning(lastBackupAt)
  const canErase = typed === 'ERASE' && (!needPassword || reauthenticated) && (!lockScreen || understood) && !reauthBusy

  const exportNow = async () => {
    if (!onExport || exporting) return
    setExporting(true)
    setExportMessage('')
    setExportError('')
    try {
      await onExport()
      setExportMessage('Backup saved. Keep it somewhere private and check that it downloaded before you erase.')
    } catch (e) {
      setExportError(describeError(e))
    } finally {
      setExporting(false)
    }
  }

  const confirmPassword = async () => {
    if (!header || !password || reauthBusy) return
    setReauthBusy(true)
    setReauthError('')
    try {
      await unlockWithPassword(argon2Worker, password, header)
      markRecentlyUnlocked()
      setReauthenticated(true)
      setPassword('')
    } catch (e) {
      setReauthError(describeError(e))
      setPassword('')
    } finally {
      setReauthBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} label="Erase all data on this device">
      <div className="flex max-h-[85svh] w-[42rem] max-w-full flex-col gap-3">
        <div className="flex min-h-0 flex-1 flex-col gap-4 -mx-2 overflow-y-auto px-2 py-1">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold tracking-tight text-foreground">Erase all data on this device</h2>
            <p className="text-sm text-muted-foreground">
              This removes VaultKey’s vault and settings from {HERE}. It cannot be undone. If you do not have a backup, your passwords will be gone for good.
            </p>
          </div>

          <Alert tone="danger" role="note">
            <p className="font-semibold">This is permanent.</p>
            <p>
              VaultKey cannot recover the vault after this. Your master password and recovery key will no longer open it, because the encrypted vault will no longer be
              on this device.
            </p>
          </Alert>

          <div className="grid gap-3 sm:grid-cols-2">
            <section className="rounded-2xl bg-surface-2 p-4 text-sm">
              <h3 className="font-semibold">Removed from this device</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                <li>The encrypted vault and every entry</li>
                <li>VaultKey settings, backup dates and reminders</li>
                {!isDesktop && <li>The app cache and the offline worker</li>}
                <li>The stored passkey reference, if any</li>
              </ul>
            </section>
            <section className="rounded-2xl bg-surface-2 p-4 text-sm">
              <h3 className="font-semibold">Not removed</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                <li>Backup files and copies in cloud folders or elsewhere</li>
                <li>Passkeys kept by your operating system or password manager</li>
                <li>Anything you already copied into another app</li>
                <li>{isDesktop ? 'Files in your Downloads folder' : 'Browser history, downloads and other sites’ data'}</li>
                {platform.installed && <li>The VaultKey icon or app on your Home Screen or app list</li>}
              </ul>
            </section>
          </div>

          {platformNote.installedNote && (
            <div role="note" className="rounded-2xl bg-surface-2 p-4 text-sm">
              <p className="font-semibold">The installed app stays.</p>
              <p className="mt-1 text-muted-foreground">{platformNote.installedNote}</p>
            </div>
          )}

          {warning && (
            <Alert role="note">
              <p className="font-semibold">Your backup may be out of date.</p>
              <p>{warning}</p>
            </Alert>
          )}

          {onExport ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
              <p className="text-sm font-medium">Save a backup first (recommended)</p>
              <p className="text-sm text-muted-foreground">
                The backup is encrypted with your master password and recovery key. Keep it somewhere you trust, such as a cloud drive or an offline disk.
              </p>
              <Button variant="primary" className="self-start" onClick={() => void exportNow()} disabled={exporting}>
                {exporting ? 'Saving backup…' : 'Save a backup first'}
              </Button>
              {exportMessage && <p role="status" aria-live="polite" className="text-sm font-medium text-accent">{exportMessage}</p>}
              {exportError && <p role="alert" className="text-sm font-medium text-dangertext">{exportError}</p>}
            </div>
          ) : (
            <div className="rounded-2xl bg-surface-2 p-4 text-sm">
              <p className="font-medium">{lockScreen ? 'A backup cannot be saved while the vault is locked.' : 'A backup could not be opened right now.'}</p>
              <p className="mt-1 text-muted-foreground">
                {lockScreen
                  ? 'If you remember your master password, cancel and unlock first, then save a backup in Settings. If you truly have nothing to keep, continue below.'
                  : 'Cancel and try again from Settings → Backup and sync. If you already have a backup elsewhere, you can continue below.'}
              </p>
            </div>
          )}

          {needPassword && header && (
            <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
              <p className="text-sm font-medium">Confirm it is you</p>
              <p className="text-sm text-muted-foreground">It has been a while since VaultKey was unlocked. Enter your master password again to continue.</p>
              <Field
                label="Master password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={reauthError}
                autoComplete="current-password"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={reauthenticated || reauthBusy}
              />
              {reauthenticated ? (
                <p role="status" className="text-sm font-medium text-accent">Confirmed.</p>
              ) : (
                <Button variant="secondary" className="self-start" onClick={() => void confirmPassword()} disabled={!password || reauthBusy}>
                  {reauthBusy ? 'Checking…' : 'Confirm password'}
                </Button>
              )}
            </div>
          )}

          {lockScreen && (
            <label className="flex min-h-11 items-start gap-3 rounded-2xl bg-surface-2 p-4 text-sm">
              <input type="checkbox" className="check" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
              <span>I understand that this device’s vault cannot be recovered, and I have no backup I still need.</span>
            </label>
          )}

          <Field
            label="Type ERASE to confirm"
            hint="Capital letters, exactly as shown."
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            error={typed !== '' && typed !== 'ERASE' ? 'Type ERASE exactly, in capital letters.' : undefined}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />

          {platformNote.firstReloadNote && <p className="text-sm text-muted-foreground">{platformNote.firstReloadNote}</p>}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" data-autofocus onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" disabled={!canErase} onClick={onConfirm}>
            Erase everything
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
