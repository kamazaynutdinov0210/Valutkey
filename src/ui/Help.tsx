import { useEffect, useRef } from 'react'
import { feedbackUrl, isTemporaryAddress, sourceRepoUrl } from '../config'
import { appleStorageSplitNote, erasePlatformNote, phoneStorageNote, readPlatform } from '../pwa/platform'
import { Button } from './components'

const docs = (path: string) => `${sourceRepoUrl}/blob/main/${path}`

/** A small, always-available entry point to Help, shown on every screen including setup and unlock. */
export function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Help and about VaultKey"
      className="fixed bottom-24 right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] text-lg font-bold text-[rgb(var(--vk-text))] shadow-lg hover:bg-[rgb(var(--vk-surface-2))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--vk-accent))] md:bottom-6 md:right-6"
    >
      <span aria-hidden="true">?</span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Full-screen Help and About. Reachable from every screen, including before the vault is unlocked. */
export function HelpPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      heading.current?.focus({ preventScroll: true })
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const address = typeof location === 'undefined' ? '' : location.origin
  const platform = readPlatform()
  const platformNote = erasePlatformNote(platform)
  const phoneNote = phoneStorageNote(platform)
  const splitNote = appleStorageSplitNote(platform)

  return (
    <dialog
      ref={ref}
      aria-labelledby="help-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-[rgb(var(--vk-bg))] p-0 text-[rgb(var(--vk-text))] backdrop:bg-black/60"
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 id="help-title" ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight focus:outline-none">Help and about VaultKey</h1>
            <p className="mt-1 text-sm text-[rgb(var(--vk-text-muted))]">VaultKey {__VAULTKEY_VERSION__} — Beta, not independently audited.</p>
          </div>
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>

        {isTemporaryAddress && (
          <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
            <p className="font-semibold">This is a temporary beta address.</p>
            <p className="mt-1">The address may change when the final domain is ready. Use fake data only, and keep an up-to-date backup of anything you would miss. Before a move, read “Moving to a new address” below.</p>
          </div>
        )}

        <Section title="The address you are using">
          <p className="text-sm">You are on <strong className="break-all">{address}</strong>.</p>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">
            Bookmark this address from a trusted source (the project README on GitHub), never from a link in a message or email. VaultKey will never ask for your master password anywhere other than this exact address.
            Your data and passkeys belong to this address; a clone at a different address cannot read them, but it can try to trick you into typing your password.
          </p>
        </Section>

        <Section title="The three things to understand">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li><strong>Master password.</strong> The one password you remember. It unlocks everything. A few random words is best, and never reuse it.</li>
            <li><strong>Recovery key.</strong> A long code shown once when you set up. It is the only way back in if you forget the master password. Keep it on paper or somewhere safe that is not this device.</li>
            <li><strong>Backups.</strong> Your passwords live in this browser. If the browser clears its data, or you lose the device, a backup file is how you get them back. Save one regularly.</li>
          </ol>
        </Section>

        <Section title="What is encrypted, and where your data lives">
          <p className="text-sm">Everything you type into the vault is encrypted on this device with AES-256-GCM before it is stored. The browser only ever holds ciphertext on disk. The unlocked key stays in memory and is dropped when VaultKey locks.</p>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">There is no account and no server that receives your data. Backup and sync files are encrypted before they leave this device. Your cloud folder only stores ciphertext.</p>
        </Section>

        <Section title="If you forget your master password">
          <p className="text-sm">On the lock screen choose <strong>I forgot my password</strong>, enter your recovery key, and pick a new master password. If you have lost both the master password and the recovery key, the vault <strong>cannot be recovered</strong>. Nobody can reset it for you.</p>
        </Section>

        <Section title="How to back up and move devices">
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Open <strong>Settings → Backup and sync</strong> and choose <strong>Save a backup file</strong>.</li>
            <li>Keep the encrypted file somewhere you trust, such as a cloud drive, and keep at least one offline copy.</li>
            <li>On a new device, open VaultKey and choose <strong>I already have a backup file</strong>, then enter the master password (or recovery key) used when the file was made.</li>
            <li>Passkeys do not move between devices or addresses. Turn on device unlock again on the new device.</li>
          </ol>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">Full guide: <a className="underline underline-offset-2" href={docs('docs/USER_GUIDE.md')} target="_blank" rel="noopener noreferrer">User guide</a>.</p>
        </Section>

        <Section title="Using VaultKey on a phone">
          <p className="text-sm">
            Install VaultKey from the browser menu on Android, or from <strong>Share → Add to Home Screen</strong> in Safari on iPhone and iPad. An installed app opens without the address bar and
            still works offline after the first load.
          </p>
          <p className="text-sm">
            Erasing data does not uninstall the app. The VaultKey icon stays on your Home Screen or app list until you remove it there.
          </p>
          {phoneNote && <p className="text-sm">{phoneNote}</p>}
          {splitNote && <p className="text-sm text-[rgb(var(--vk-text-muted))]">{splitNote}</p>}
        </Section>

        <Section title="Erase this device">
          <p className="text-sm">
            Unlocked: <strong>Settings → Erase all data on this device</strong>. Locked: <strong>Forgot everything? Erase this device and start over</strong>.
            Both ask you to type <strong>ERASE</strong>; the unlocked path asks for your master password again if the tab has been unlocked for a while.
          </p>
          <p className="text-sm">It removes the encrypted vault, its settings, backup dates, the app cache and the offline worker from this browser. It cannot be undone.</p>
          <p className="text-sm">
            It does <strong>not</strong> remove backup files, copies in cloud folders or anywhere else, passkeys kept by your operating system or password manager, or anything you already copied into another app. Save an encrypted backup
            first if you may want the vault back.
          </p>
          {platformNote.installedNote && <p className="text-sm">{platformNote.installedNote}</p>}
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">
            Passkeys live outside the browser. Delete them yourself if you want them gone: iPhone/iPad <strong>Settings → Passwords</strong>; Android <strong>Google Password Manager</strong> or Chrome; Windows <strong>Settings
            → Accounts → Passkeys</strong>; macOS <strong>System Settings → Passwords</strong>. Labels vary by version.
          </p>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">{platformNote.firstReloadNote}</p>
        </Section>

        <Section title="If your data disappears">
          <p className="text-sm">
            The browser may clear VaultKey’s saved data when the device is low on space or after the app has not been opened for a long time. VaultKey asks the browser for persistent storage after setup or a backup, but that is a request, not a
            guarantee.
          </p>
          <p className="text-sm">
            VaultKey <strong>cannot detect</strong> a silent eviction: if the vault is gone when the app opens, it looks the same as a first run. An encrypted backup is the only way back.
          </p>
          {phoneNote && <p className="text-sm text-[rgb(var(--vk-text-muted))]">{phoneNote}</p>}
          {splitNote && <p className="text-sm text-[rgb(var(--vk-text-muted))]">{splitNote}</p>}
        </Section>

        {isTemporaryAddress && (
          <Section title="Moving to a new address">
            <p className="text-sm">Browser storage and passkeys are tied to the exact address. When VaultKey moves to its final domain, do this on every device:</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>On the old address, save a fresh encrypted backup and keep it until the move is verified.</li>
              <li>Open the new address and choose <strong>I already have a backup file</strong>; import the backup.</li>
              <li>Unlock and check that your items are there.</li>
              <li>Turn device unlock (passkey) back on at the new address.</li>
              <li>Only then clear the old address’s site data, and delete the backup file once you are sure.</li>
            </ol>
            <p className="text-sm text-[rgb(var(--vk-text-muted))]">The old address stays online for at least 60 days after a move and shows a banner pointing to the new one. Details: <a className="underline underline-offset-2" href={docs('docs/DOMAIN_MIGRATION.md')} target="_blank" rel="noopener noreferrer">Domain migration guide</a>.</p>
          </Section>
        )}

        <Section title="Known limitations">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>Not independently audited. Passing tests are not a security audit.</li>
            <li>Losing both the master password and the recovery key means permanent data loss.</li>
            <li>Browser JavaScript cannot guarantee that secrets are wiped from memory.</li>
            <li>The app cannot detect a silent storage eviction, and it cannot delete backup files or OS/authenticator passkeys.</li>
            <li>A device that has never seen a newer sync file may not detect an older-but-authentic one.</li>
            <li>Background reminders depend on browser limits and may not fire when the app is closed or the device is asleep.</li>
          </ul>
        </Section>

        <Section title="Privacy and reporting a problem">
          <p className="text-sm">No accounts, no analytics, and no third-party requests. The app is built to work offline. Read the <a className="underline underline-offset-2" href={docs('PRIVACY.md')} target="_blank" rel="noopener noreferrer">privacy note</a>.</p>
          <p className="text-sm">Found a bug or have a suggestion? Use <a className="underline underline-offset-2" href={feedbackUrl} target="_blank" rel="noopener noreferrer">GitHub Issues</a>. For a security problem, report it privately per <a className="underline underline-offset-2" href={docs('SECURITY.md')} target="_blank" rel="noopener noreferrer">SECURITY.md</a>; do not open a public issue.</p>
        </Section>
      </div>
    </dialog>
  )
}
