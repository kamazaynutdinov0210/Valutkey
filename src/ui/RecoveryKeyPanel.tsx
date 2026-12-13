import { useState, type ReactNode } from 'react'
import { secretClipboard } from './clipboard'
import { Button, Field } from './components'
import { saveTextFile } from './download'
import { describeError } from './messages'

const normalize = (text: string): string => text.toUpperCase().replace(/[^0-9A-Z]/g, '')
const lastGroup = (key: string): string => normalize(key).slice(-4)

/**
 * Shows a recovery key once and only continues after the person proves they stored it by
 * re-typing the last group. A plain checkbox let people click through without saving anything.
 */
export function RecoveryKeyPanel({ recoveryKey, intro, confirmLabel, onConfirm }: { recoveryKey: string; intro: ReactNode; confirmLabel: string; onConfirm: () => Promise<void> }) {
  const [typed, setTyped] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const expected = lastGroup(recoveryKey)
  const proved = expected !== '' && normalize(typed) === expected

  const copy = async () => {
    try {
      await secretClipboard().copy(recoveryKey)
      setNote('Copied. Paste it somewhere safe now.')
    } catch {
      setNote('Couldn’t copy. Please write the key down instead.')
    }
  }
  const download = () => {
    saveTextFile(
      'vaultkey-recovery-key.txt',
      [
        'VaultKey recovery key',
        '',
        recoveryKey,
        '',
        'Keep this somewhere safe that is not this device.',
        'It is the only way back in if you forget your master password.',
        'VaultKey cannot reset it, and nobody else can recover your vault.',
        '',
      ].join('\n'),
    )
    setNote('Downloaded. Move the file somewhere safe, then delete it from this device’s downloads if it is shared.')
  }
  const finish = async () => {
    if (!proved) return
    setBusy(true)
    try {
      await secretClipboard().clearNow()
      await onConfirm()
    } catch (e) {
      setNote(describeError(e))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>{intro}</div>
      <p
        data-testid="recovery-key"
        className="select-all break-all rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-4 font-mono text-xl leading-relaxed text-[rgb(var(--vk-text))]"
      >
        {recoveryKey}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void copy()}>
          Copy recovery key
        </Button>
        <Button variant="secondary" onClick={download}>
          Download as a file
        </Button>
      </div>
      <p role="status" className="text-sm">
        {note}
      </p>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100" role="note">
        <p className="font-medium">What happens if I lose it?</p>
        <p className="mt-1">
          If you forget your master password and also lose this key, the vault <strong>cannot be recovered</strong>. There is no account and no server-side reset.
          Keep a copy somewhere safe that is not this device.
        </p>
      </div>
      <Field
        label="Type the last four characters to confirm you saved it"
        hint="This proves you have the key, not just that you clicked a box."
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        error={typed !== '' && !proved ? 'Those characters don’t match the end of the key.' : undefined}
      />
      <Button disabled={!proved || busy} onClick={() => void finish()}>
        {busy ? 'Working…' : confirmLabel}
      </Button>
    </div>
  )
}
