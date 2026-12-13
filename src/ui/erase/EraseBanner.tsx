import { useState } from 'react'
import { clearEraseCompleted, readEraseCompletedAt } from '../../erase/completion'
import { Button } from '../components'

/** Honest first-run banner after an erase. */
export function EraseBanner() {
  const [visible, setVisible] = useState(() => readEraseCompletedAt() !== null)
  if (!visible) return null
  return (
    <div role="status" className="flex flex-col gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-100">
      <p className="font-semibold">VaultKey was erased on this device.</p>
      <p>
        The vault, its settings, the app cache and the offline worker were removed. Encrypted backup files, copies in cloud folders or anywhere else, and passkeys
        stored by your operating system or password manager were <strong>not</strong> deleted.
      </p>
      <p>Starting fresh does not bring an old vault back. Restore a backup if you saved one.</p>
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => {
          clearEraseCompleted()
          setVisible(false)
        }}
      >
        Dismiss
      </Button>
    </div>
  )
}
