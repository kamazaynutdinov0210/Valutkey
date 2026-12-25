import { useEffect, useState } from 'react'
import { folderSyncSupported, syncFileName } from '../../sync/target'
import { idbDeviceUnlock } from '../../unlock/webauthn'
import { Button, Card } from '../components'

/** What VaultKey can work with on this device, and whether it does. Every status is read from the device; nothing here is a promise. */
export function Connections({ onManage }: { onManage: (section: string) => void }) {
  const [syncFile, setSyncFile] = useState<string | null>(null)
  const [deviceUnlock, setDeviceUnlock] = useState(false)
  useEffect(() => {
    let gone = false
    void syncFileName().then((name) => { if (!gone) setSyncFile(name) }, () => undefined)
    void idbDeviceUnlock.load().then((record) => { if (!gone) setDeviceUnlock(record !== null) }, () => undefined)
    return () => { gone = true }
  }, [])
  const rows: { name: string; on: boolean; state: string; text: string; action?: [string, string] }[] = [
    { name: 'Fingerprint, face or device PIN', on: deviceUnlock, state: deviceUnlock ? 'On' : 'Off', text: 'Opens the vault without typing the master password.', action: ['Set up device unlock', 'settings-security'] },
    { name: 'Sync file', on: syncFile !== null, state: syncFile !== null ? 'Set up' : folderSyncSupported() ? 'Not set up' : 'By hand in this browser', text: syncFile !== null ? `Uses the encrypted file “${syncFile}”, which you chose.` : 'Keeps an encrypted file, for example in a cloud folder, in step with this vault.', action: ['Set up a sync file', 'settings-backup'] },
    { name: 'Browsers and other password managers', on: false, state: 'By file', text: 'Takes in the CSV file they export. VaultKey never reads their data by itself.', action: ['Import from a file', 'settings-import'] },
    { name: 'Filling in passwords on websites', on: false, state: 'Not available', text: 'There is no browser extension. Copy a password from the list or with Quick find.' },
  ]
  return (
    <Card title="What VaultKey works with">
      <p className="text-sm text-muted-foreground">VaultKey itself connects to no online service. Everything here works on this device.</p>
      <ul className="grid gap-x-10 gap-y-7 pt-2 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.name} className="flex flex-col items-start gap-2">
            <p className="font-semibold">{r.name}</p>
            <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${r.on ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted-foreground'}`}>{r.state}</span>
            <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{r.text}</p>
            {r.action && <Button variant="secondary" onClick={() => onManage(r.action![1])}>{r.action[0]}</Button>}
          </li>
        ))}
      </ul>
    </Card>
  )
}
