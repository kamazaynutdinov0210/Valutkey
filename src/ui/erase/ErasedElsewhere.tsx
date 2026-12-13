import { useState } from 'react'
import { erasedElsewhereStore } from '../../erase/remoteStore'
import { session } from '../../vault/instance'
import { Button } from '../components'
import { describeError } from '../messages'
import { AuthLayout } from '../shell/AuthLayout'

/** Shown in a tab that was open when another tab erased this device's vault. */
export function ErasedElsewhere() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const startFresh = async () => {
    setBusy(true)
    setError('')
    try {
      erasedElsewhereStore.set(false)
      await session.init()
    } catch (e) {
      setError(describeError(e))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="This device’s vault was erased in another tab"
      subtitle="VaultKey locked this tab and removed the vault from this device."
      aside={<div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">No vault data is shown here. Start again when you are ready.</div>}
    >
      <div className="flex flex-col gap-4">
        <p>If you did this, you can set up a new vault or restore one of your encrypted backup files. Backup files and passkeys stored by your device are not affected.</p>
        <p className="text-sm text-[rgb(var(--vk-text-muted))]">If you did not do this, someone with access to this browser may have erased the device. Change your master password and recovery key on another device, and check your backups.</p>
        {error && <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">{error}</p>}
        <Button onClick={() => void startFresh()} disabled={busy} className="w-full">
          {busy ? 'Starting…' : 'Set up VaultKey again'}
        </Button>
      </div>
    </AuthLayout>
  )
}
