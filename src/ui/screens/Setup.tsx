import { useState, type FormEvent } from 'react'
import { isTemporaryAddress } from '../../config'
import { clearEraseCompleted } from '../../erase/completion'
import { markRecentlyUnlocked } from '../../erase/recentUnlock'
import { session } from '../../vault/instance'
import type { PendingVault } from '../../vault/session'
import { ensurePersistenceRequested } from '../../pwa/persist'
import { recordActivity } from '../../security/activityStore'
import { Button } from '../components'
import { describeError } from '../messages'
import { PasswordChoice, usePasswordChoice } from '../PasswordChoice'
import { RecoveryKeyPanel } from '../RecoveryKeyPanel'
import { EraseBanner } from '../erase/EraseBanner'
import { AuthLayout } from '../shell/AuthLayout'
import { Restore } from './Restore'

export function Setup() {
  const choice = usePasswordChoice()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<PendingVault | null>(null)
  const [restoring, setRestoring] = useState(false)

  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (!choice.valid || busy) return
    setBusy(true); setError('')
    try { setPending(await session.prepareVault(choice.password)); choice.reset() }
    catch (e) { setError(describeError(e)) }
    finally { setBusy(false) }
  }

  if (pending) return <AuthLayout title="Save your recovery key" subtitle="This is the only way back in if you forget your master password."><SaveRecoveryKey pending={pending} /></AuthLayout>
  if (restoring) return <AuthLayout title="Restore from a backup" subtitle="Import an encrypted backup to this device."><Restore onBack={() => setRestoring(false)} /></AuthLayout>

  return (
    <AuthLayout title="Welcome to VaultKey" subtitle="Create your local, encrypted vault. No account or server is required.">
      <form onSubmit={create} className="flex flex-col gap-4 transition-opacity duration-200 motion-reduce:transition-none">
        <EraseBanner />
        <div className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3">
          <p className="text-sm font-medium text-[rgb(var(--vk-text))]">Beta, not independently audited</p>
          <p className="mt-1 text-sm text-[rgb(var(--vk-text-muted))]">Don’t store anything you can’t afford to lose yet. If you lose both your master password and your recovery key, this vault cannot be recovered.</p>
          {isTemporaryAddress && <p className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">This address may change. Use fake data only, and keep an up-to-date backup of anything you would miss.</p>}
        </div>
        <details className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3">
          <summary className="min-h-11 cursor-pointer py-1 text-sm font-semibold">New to password managers? Read this first</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[rgb(var(--vk-text-muted))]">
            <li><strong className="text-[rgb(var(--vk-text))]">Master password:</strong> the one password you remember. A few random words is best, and never reuse it.</li>
            <li><strong className="text-[rgb(var(--vk-text))]">Recovery key:</strong> shown once, after this step. Keep it somewhere safe that is not this device; it is the only way back in if you forget the password.</li>
            <li><strong className="text-[rgb(var(--vk-text))]">Backups:</strong> your vault lives in this browser. Save an encrypted backup now and then so you can recover it.</li>
          </ol>
          <p className="mt-2 text-sm text-[rgb(var(--vk-text-muted))]">
            On iPhone and iPad, add VaultKey to your Home Screen, open it regularly, and keep an encrypted backup. Safari may clear data for web apps you do not
            use, so do not rely on this browser as your only copy. If you install VaultKey, erasing its data leaves the Home Screen icon in place; remove the icon
            there separately.
          </p>
        </details>
        <p className="text-sm text-[rgb(var(--vk-text-muted))]">Choose one master password. It unlocks everything, so make it strong and don’t reuse it. Your passwords are locked on this device.</p>
        <PasswordChoice choice={choice} />
        {error && <p role="alert" className="font-medium text-red-800 dark:text-red-300">{error}</p>}
        <Button type="submit" disabled={!choice.valid || busy} className="w-full">{busy ? 'Creating your vault… this takes a moment' : 'Create my vault'}</Button>
        <hr className="border-[rgb(var(--vk-border))]" />
        <p className="text-sm text-[rgb(var(--vk-text-muted))]">Already use VaultKey on another device, or have a backup file?</p>
        <Button variant="secondary" onClick={() => setRestoring(true)} disabled={busy} className="w-full">I already have a backup file</Button>
      </form>
    </AuthLayout>
  )
}

function SaveRecoveryKey({ pending }: { pending: PendingVault }) {
  return (
    <RecoveryKeyPanel
      recoveryKey={pending.recoveryKey}
      intro={<><p>If you forget your master password, this key is the <strong>only</strong> way back in. Write it on paper or store it somewhere safe that is not on this device. It is shown just once.</p></>}
      confirmLabel="Continue"
      onConfirm={async () => {
        await session.commitVault(pending)
        markRecentlyUnlocked()
        clearEraseCompleted()
        void recordActivity('vault-created', undefined, pending.vaultKey, pending.header.vaultId)
        void ensurePersistenceRequested()
      }}
    />
  )
}
