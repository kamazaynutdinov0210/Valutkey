import { useEffect, useState, type FormEvent } from 'react'
import { runErase } from '../../erase/controller'
import { markRecentlyUnlocked } from '../../erase/recentUnlock'
import { getLastBackupAt } from '../prefs'
import { DeviceUnlockError, unlockWithDevice } from '../../unlock/device'
import { idbDeviceUnlock, webauthnProvider } from '../../unlock/webauthn'
import { session } from '../../vault/instance'
import { recordActivity } from '../../security/activityStore'
import { useSessionState } from '../hooks'
import { writeMeta } from '../../vault/storage'
import { Button, Field } from '../components'
import { describeError } from '../messages'
import { PasswordChoice, usePasswordChoice } from '../PasswordChoice'
import { EraseDialog } from '../erase/EraseDialog'
import { AuthLayout } from '../shell/AuthLayout'

const NO_AUTOFILL = { autoComplete: 'current-password', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } as const
const recordUnlock = (ok: boolean) => {
  if (ok) markRecentlyUnlocked()
  void recordActivity(ok ? 'unlock-success' : 'unlock-failed')
}

export function Unlock() {
  const [recovering, setRecovering] = useState(false)
  const [eraseOpen, setEraseOpen] = useState(false)
  return (
    <AuthLayout
      title={recovering ? 'Account recovery' : 'VaultKey is locked'}
      subtitle={recovering ? 'Use your recovery key to set a new master password.' : 'Sign in with your master password to access your secure vault.'}
      aside={<p className="text-base text-brand-muted">You can also unlock with your fingerprint, face or device PIN. Turn it on in Settings once you are in.</p>}
    >
      <div className="flex flex-col gap-5">
        {recovering ? <Recover onBack={() => setRecovering(false)} /> : <PasswordUnlock onForgot={() => setRecovering(true)} />}
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Forgot everything? You can erase this device and start over.</p>
          <Button variant="secondary" className="w-full" onClick={() => setEraseOpen(true)}>
            Erase this device
          </Button>
        </div>
      </div>
      <EraseDialog
        open={eraseOpen}
        onClose={() => setEraseOpen(false)}
        source="lock-screen"
        onConfirm={() => void runErase('lock-screen')}
        lastBackupAt={getLastBackupAt()}
      />
    </AuthLayout>
  )
}

function deviceMessage(e: unknown): string | null {
  if (e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return null
  if (e instanceof DeviceUnlockError && e.code === 'stale') return 'Unlocking with this device isn’t set up for this vault. Use your master password.'
  if (e instanceof DeviceUnlockError && e.code === 'failed') return 'Unlocking with this device isn’t working any more (your passkey may have changed). Use your master password, then turn it off and on again in Settings.'
  return 'Unlocking with this device didn’t work. Use your master password.'
}

function PasswordUnlock({ onForgot }: { onForgot: () => void }) {
  const state = useSessionState()
  const vaultId = state.status === 'locked' ? state.header.vaultId : ''
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hasDevice, setHasDevice] = useState(false)

  useEffect(() => {
    void idbDeviceUnlock.load().then((record) => setHasDevice(record !== null && record.vaultId === vaultId), () => undefined)
  }, [vaultId])

  const unlockWithThisDevice = async () => {
    setBusy(true); setError('')
    try { await session.unlockWithKey(await unlockWithDevice({ provider: webauthnProvider, vaultId, store: idbDeviceUnlock })); recordUnlock(true) }
    catch (e) {
      const msg = deviceMessage(e)
      if (msg === null) { setBusy(false); return } // cancelled biometric: not a failure
      recordUnlock(false)
      setBusy(false); setError(msg ?? '')
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!password || busy) return
    setBusy(true); setError('')
    try { await session.unlock(password); recordUnlock(true) }
    catch (e) { recordUnlock(false); setError(describeError(e)); setBusy(false); setPassword('') }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {hasDevice && <Button disabled={busy} onClick={() => void unlockWithThisDevice()} className="w-full">Unlock with this device</Button>}
      <Field label="Master password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={error} autoFocus {...NO_AUTOFILL} />
      <Button type="submit" disabled={!password || busy} className="w-full">{busy ? 'Unlocking…' : 'Unlock'}</Button>
      <Button variant="secondary" onClick={onForgot} disabled={busy} className="w-full">I forgot my password</Button>
    </form>
  )
}

function Recover({ onBack }: { onBack: () => void }) {
  const choice = usePasswordChoice()
  const [recoveryKey, setRecoveryKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [recovered, setRecovered] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!choice.valid || !recoveryKey || busy) return
    setBusy(true); setError('')
    try {
      await session.resetWithRecovery(recoveryKey, choice.password)
      markRecentlyUnlocked()
      await writeMeta('recovery-key-used', '1')
      void recordActivity('password-changed', 'recovered-with-key')
      // SEC-002: recommend rotating the recovery key after it was used.
      setError('')
      setRecovered(true)
    }
    catch (e) { setError(describeError(e)); setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Enter the recovery key you saved when you set up VaultKey, then choose a new master password.</p>
      <Field label="Recovery key" value={recoveryKey} onChange={(e) => setRecoveryKey(e.target.value)} error={error} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
      <PasswordChoice choice={choice} label="New master password" />
      {recovered && <p role="status" className="text-sm font-medium">Recovery key used. Create a NEW recovery key in Settings → Security; treat your old one as compromised.</p>}
      <Button type="submit" disabled={!choice.valid || !recoveryKey || busy} className="w-full">{busy ? 'Working…' : 'Set new password'}</Button>
      {busy && <p role="status" className="text-sm">This takes a moment.</p>}
      <Button variant="secondary" onClick={onBack} disabled={busy} className="w-full">Back</Button>
    </form>
  )
}
