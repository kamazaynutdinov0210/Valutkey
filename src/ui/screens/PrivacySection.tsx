import { feedbackUrl, sourceRepoUrl } from '../../config'
import { Card } from '../components'

const items = [
  {
    title: 'Local encrypted storage',
    body: 'Vault entries are encrypted with AES-256-GCM before they are written to IndexedDB. What is on disk is ciphertext, not your passwords.',
  },
  {
    title: 'Browser memory',
    body: 'While unlocked, the vault key lives in memory as a non-extractable browser key. VaultKey drops it when you lock or close the app. A browser gives no way to prove that memory has been wiped.',
  },
  {
    title: 'Master password and recovery key',
    body: 'Neither your master password nor your recovery key is saved by VaultKey or sent anywhere. If you lose both, nobody can open the vault, including the people who make VaultKey.',
  },
  {
    title: 'Preferences',
    body: 'Lock, clipboard, sidebar, generator and notification preferences are non-secret settings stored locally. They cannot open your vault.',
  },
  {
    title: 'Clipboard',
    body: 'VaultKey overwrites a copied value after the time you choose in Settings, while it is still open. It cannot clear copies that your device keeps itself, such as clipboard history or a clipboard shared between devices. It never reads the clipboard.',
  },
  {
    title: 'Network',
    body: 'The app is built to run offline. Its security policy blocks connections to any site other than where it was loaded from.',
  },
  {
    title: 'Backups and sync',
    body: 'Backup and sync files are encrypted before they leave this device. A cloud folder stores ciphertext only.',
  },
  {
    title: 'Device unlock',
    body: 'When supported, device unlock uses WebAuthn PRF. The biometric or PIN stays inside your device; VaultKey only receives a derived key.',
  },
]

export function PrivacySection() {
  return (
    <Card title="Privacy center">
      <p className="text-sm text-muted-foreground">
        Where your information lives and how VaultKey keeps it private. There are no accounts, no analytics, no telemetry and no third-party requests: your data stays in this browser and in the encrypted files you choose.
      </p>
      <p className="text-sm">
        Read the full <a className="underline underline-offset-2" href={`${sourceRepoUrl}/blob/main/PRIVACY.md`} target="_blank" rel="noopener noreferrer">privacy note</a>.
        To report a problem, use <a className="underline underline-offset-2" href={feedbackUrl} target="_blank" rel="noopener noreferrer">GitHub Issues</a>.
      </p>
      <dl className="grid gap-x-8 gap-y-5 pt-2 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.title}>
            <dt className="font-semibold">{item.title}</dt>
            <dd className="mt-1 text-sm text-muted-foreground">{item.body}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}