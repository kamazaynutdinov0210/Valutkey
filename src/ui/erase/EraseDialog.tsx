import { useEffect, useState } from 'react'
import { argon2Worker } from '../../crypto/argon2Client'
import type { VaultHeader } from '../../crypto/types'
import { unlockWithPassword } from '../../crypto/wrap'
import { isRecentlyUnlocked, markRecentlyUnlocked } from '../../erase/recentUnlock'
import { erasePlatformNote, readPlatform } from '../../pwa/platform'
import { Button, Field } from '../components'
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
      <div className="flex max-h-[85dvh] w-[min(92vw,42rem)] flex-col gap-3 p-1">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold tracking-tight text-[rgb(var(--vk-text))]">Erase all data on this device</h2>
            <p className="text-sm text-[rgb(var(--vk-text-muted))]">
              This removes VaultKey’s vault and settings from this browser. It cannot be undone. If you do not have a backup, your passwords will be gone for good.
            </p>
          </div>

          <div role="note" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-950 dark:border-red-700 dark:bg-red-950 dark:text-red-100">
            <p className="font-semibold">This is permanent.</p>
            <p className="mt-1">
              VaultKey cannot recover the vault after this. Your master password and recovery key will no longer open it, because the encrypted vault will no longer be
              on this device.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <section className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
              <h3 className="font-semibold">Removed from this device</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-[rgb(var(--vk-text-muted))]">
                <li>The encrypted vault and every entry</li>
                <li>VaultKey settings, backup dates and reminders</li>
                <li>The app cache and the offline worker</li>
                <li>This browser’s stored passkey reference, if any</li>
              </ul>
            </section>
            <section className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
              <h3 className="font-semibold">Not removed</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-[rgb(var(--vk-text-muted))]">
                <li>Backup files and copies in cloud folders or elsewhere</li>
                <li>Passkeys kept by your operating system or password manager</li>
                <li>Anything you already copied into another app</li>
                <li>Browser history, downloads and other sites’ data</li>
                {platform.installed && <li>The VaultKey icon or app on your Home Screen or app list</li>}
              </ul>
            </section>
          </div>

          {platformNote.installedNote && (
            <div role="note" className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
              <p className="font-semibold">The installed app stays.</p>
              <p className="mt-1 text-[rgb(var(--vk-text-muted))]">{platformNote.installedNote}</p>
            </div>
          )}

          {warning && (
            <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              <p className="font-semibold">Your backup may be out of date.</p>
              <p className="mt-1">{warning}</p>
            </div>
          )}

          {onExport ? (
            <div className="flex flex-col gap-2 rounded-xl border border-[rgb(var(--vk-border))] p-3">
              <p className="text-sm font-medium">Save a backup first (recommended)</p>
              <p className="text-sm text-[rgb(var(--vk-text-muted))]">
                The backup is encrypted with your master password and recovery key. Keep it somewhere you trust, such as a cloud drive or an offline disk.
              </p>
              <Button variant="primary" className="self-start" onClick={() => void exportNow()} disabled={exporting}>
                {exporting ? 'Saving backup…' : 'Save a backup first'}
              </Button>
              {exportMessage && <p role="status" aria-live="polite" className="text-sm font-medium text-emerald-800 dark:text-emerald-200">{exportMessage}</p>}
              {exportError && <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">{exportError}</p>}
            </div>
          ) : (
            <div className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
              <p className="font-medium">{lockScreen ? 'A backup cannot be saved while the vault is locked.' : 'A backup could not be opened right now.'}</p>
              <p className="mt-1 text-[rgb(var(--vk-text-muted))]">
                {lockScreen
                  ? 'If you remember your master password, cancel and unlock first, then save a backup in Settings. If you truly have nothing to keep, continue below.'
                  : 'Cancel and try again from Settings → Backup and sync. If you already have a backup elsewhere, you can continue below.'}
              </p>
            </div>
          )}

          {needPassword && header && (
            <div className="flex flex-col gap-2 rounded-xl border border-[rgb(var(--vk-border))] p-3">
              <p className="text-sm font-medium">Confirm it is you</p>
              <p className="text-sm text-[rgb(var(--vk-text-muted))]">It has been a while since this tab was unlocked. Enter your master password again to continue.</p>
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
                <p role="status" className="text-sm font-medium text-emerald-800 dark:text-emerald-200">Confirmed.</p>
              ) : (
                <Button variant="secondary" className="self-start" onClick={() => void confirmPassword()} disabled={!password || reauthBusy}>
                  {reauthBusy ? 'Checking…' : 'Confirm master password'}
                </Button>
              )}
            </div>
          )}

          {lockScreen && (
            <label className="flex min-h-11 items-start gap-3 rounded-xl border border-[rgb(var(--vk-border))] p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--vk-accent))]" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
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

          <p className="text-sm text-[rgb(var(--vk-text-muted))]">{platformNote.firstReloadNote}</p>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[rgb(var(--vk-border))] pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" data-autofocus onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" disabled={!canErase} onClick={onConfirm}>
            Erase everything on this device
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
