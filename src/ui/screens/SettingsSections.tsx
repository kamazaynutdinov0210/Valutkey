import { useEffect, useState } from 'react'
import { disableBackground, enableBackground, backgroundSupported } from '../../pwa/background'
import { promptInstall } from '../../pwa/install'
import { phoneStorageNote, readPlatform } from '../../pwa/platform'
import { persistenceState, requestPersistence, storageEstimate } from '../../pwa/persist'
import { describePersistence, estimateWarning, formatBytes, readPersistenceRecord, type PersistenceRecord, type StorageEstimate } from '../../pwa/persistence'
import { notificationPermission, requestNotificationPermission } from '../../reminders/notify'
import { Button, Card, Toggle } from '../components'
import { useInstallKind } from '../hooks'
import { getNotifyEnabled, setBackgroundEnabled, setNotifyEnabled } from '../prefs'

const SMALL = 'text-sm text-[rgb(var(--vk-text-muted))]'

export function ReminderSection({ background, onBackgroundChange }: { background: boolean; onBackgroundChange: (on: boolean) => void }) {
  const [permission, setPermission] = useState(notificationPermission)
  const [notify, setNotify] = useState(getNotifyEnabled)
  const [note, setNote] = useState('')
  const notifyOn = notify && permission === 'granted'

  const toggleNotify = async (wanted: boolean) => {
    if (!wanted) { setNotifyEnabled(false); setNotify(false); setBackgroundEnabled(false); onBackgroundChange(false); void disableBackground(); setNote(''); return }
    const result = await requestNotificationPermission()
    setPermission(result)
    if (result === 'granted') { setNotifyEnabled(true); setNotify(true); setNote('') }
    else setNote(result === 'unsupported' ? 'This browser can’t show notifications.' : 'Notifications are blocked. Allow them for VaultKey in your browser settings, then try again.')
  }
  const toggleBackground = async (wanted: boolean) => {
    if (!wanted) { setBackgroundEnabled(false); onBackgroundChange(false); await disableBackground(); setNote(''); return }
    const result = await enableBackground()
    if (result === 'enabled') { setBackgroundEnabled(true); onBackgroundChange(true); setNote('') }
    else setNote(result === 'unsupported' ? 'This browser can’t check in the background. Reminders will still show when you open VaultKey.' : 'The browser didn’t allow background checks. They usually need VaultKey to be installed as an app first.')
  }

  return (
    <Card title="Reminders" className="gap-2">
      <Toggle label="Tell me when passwords are due" checked={notifyOn} disabled={permission === 'unsupported'} onChange={(e) => void toggleNotify(e.target.checked)} />
      <p className={SMALL}>Shows a short message such as “2 passwords are due for a change”, at most once a day, when you open VaultKey. It never includes names. Due passwords are always listed in the Reminders tab.</p>
      <Toggle label="Also remind me when VaultKey is closed" checked={background && notifyOn} disabled={!notifyOn || !backgroundSupported()} onChange={(e) => void toggleBackground(e.target.checked)} />
      <p className={SMALL}>{backgroundSupported() ? 'To do this, VaultKey keeps the date of your next reminder (no names, nothing else) on this device only. It is never put in backups or sync files. Your browser decides when it checks, so timing is approximate.' : 'Not available in this browser. It works in some installed apps on Chrome and Edge.'}</p>
      <p role="status" aria-live="polite" className="text-sm">{note}</p>
    </Card>
  )
}

export function InstallSection() {
  const kind = useInstallKind()
  const [note, setNote] = useState('')
  const offline = 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null
  return (
    <Card title="Install on this device" className="gap-2">
      {kind === 'installed' && (
        <>
          <p>VaultKey is installed on this device.</p>
          <p className={SMALL}>Erasing VaultKey data does not uninstall it. Remove the icon or app separately if you want it gone.</p>
        </>
      )}
      {kind === 'prompt' && <Button onClick={() => void promptInstall().then((outcome) => setNote(outcome === 'accepted' ? 'Installed.' : outcome === 'dismissed' ? 'No problem. You can install it any time.' : ''))}>Install VaultKey</Button>}
      {kind === 'ios' && <p>To install: tap the Share button in Safari, then choose “Add to Home Screen”.</p>}
      {kind === 'manual' && <p>To install: on a computer, look for an install icon in the address bar, or open the browser menu and choose “Install VaultKey”. On a phone, use the menu and choose “Install app” or “Add to Home screen”.</p>}
      <p role="status" aria-live="polite" className="text-sm">{note}</p>
      <p className={SMALL}>{offline ? 'Works without internet: ready.' : 'Works without internet: getting ready. Reload once if this stays.'}</p>
    </Card>
  )
}

export function DataSection({ lastBackupAt }: { lastBackupAt: number | null }) {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [record, setRecord] = useState<PersistenceRecord | null>(() => readPersistenceRecord())
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null)
  const [note, setNote] = useState('')
  useEffect(() => {
    void persistenceState().then(setPersisted)
    setRecord(readPersistenceRecord())
    void storageEstimate().then(setEstimate)
  }, [])
  const advice = describePersistence(persisted, record, lastBackupAt)
  const phoneNote = phoneStorageNote(readPlatform())
  const quotaWarning = estimateWarning(estimate)
  const protect = async () => {
    const result = await requestPersistence()
    setRecord(readPersistenceRecord())
    setPersisted(result === 'granted' ? true : result === 'denied' ? false : null)
    setNote(result === 'granted' ? 'Your browser granted persistent storage. Keep a backup anyway.' : result === 'unsupported' ? 'This browser can’t grant persistent storage. Keep an up-to-date backup.' : 'Your browser didn’t allow it. Installing VaultKey usually helps.')
  }
  return (
    <Card title="Keep my data safe" className="gap-2">
      <p>{advice.summary}</p>
      {phoneNote && <p className="text-sm text-[rgb(var(--vk-text-muted))]">{phoneNote}</p>}
      {advice.strongBackupWarning && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          No recent backup is recorded on this device. Save one now, before the browser has a chance to clear anything.
        </p>
      )}
      {estimate && (estimate.usage !== null || estimate.quota !== null) && (
        <p className="text-sm text-[rgb(var(--vk-text-muted))]">
          VaultKey is using {formatBytes(estimate.usage)} of the {formatBytes(estimate.quota)} this browser allows.
        </p>
      )}
      {quotaWarning && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
          {quotaWarning}
        </p>
      )}
      {persisted !== true && (
        <Button variant="secondary" onClick={() => void protect()} className="self-start">Ask my browser to protect this data</Button>
      )}
      <p role="status" aria-live="polite" className="text-sm">{note}</p>
    </Card>
  )
}
