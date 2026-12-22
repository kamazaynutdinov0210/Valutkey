import { useState } from 'react'
import { clearEraseCompleted, readEraseCompletedAt } from '../../erase/completion'
import { Alert, Button } from '../components'

/** Honest first-run banner after an erase. */
export function EraseBanner() {
  const [visible, setVisible] = useState(() => readEraseCompletedAt() !== null)
  if (!visible) return null
  return (
    <Alert tone="success">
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
    </Alert>
  )
}
