import { useState, type FormEvent } from 'react'
import { todayKey } from '../../reminders/notify'
import { recordActivity } from '../../security/activityStore'
import { exportCsv } from '../../sync/exportCsv'
import { session } from '../../vault/instance'
import { Alert, Button, Card, Field, Toggle } from '../components'
import { Dialog } from '../Dialog'
import { saveTextFile } from '../download'
import { describeError } from '../messages'
import type { VaultApi } from '../useVault'

/** Saves a readable copy, for moving to another password manager. Always asks for the master password first. */
export function ExportSection({ vault }: { vault: VaultApi }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const close = () => { setOpen(false); setPassword(''); setUnderstood(false); setError('') }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!password || !understood || busy) return
    setBusy(true); setError('')
    try {
      await session.confirmPassword(password)
      const state = session.getState()
      if (state.status !== 'unlocked') return // it locked while the password was being checked
      saveTextFile(`vaultkey-unencrypted-${todayKey()}.csv`, exportCsv(vault.entries))
      void recordActivity('plaintext-exported', undefined, state.vaultKey, state.header.vaultId)
      close()
      setNote('Saved to your downloads. Delete the file as soon as you have used it.')
    } catch (e) { setError(describeError(e)); setPassword('') }
    finally { setBusy(false) }
  }

  return (
    <Card title="Export without encryption" className="gap-3">
      <p className="text-sm text-muted-foreground">
        Saves a CSV file for moving to another password manager. Anyone who opens the file can read every password in it. To keep a safe copy of your vault, save an encrypted backup instead.
      </p>
      <Button variant="secondary" className="self-start" disabled={!vault.ready} onClick={() => { setNote(''); setOpen(true) }}>Export as CSV</Button>
      <p role="status" aria-live="polite" className="text-sm">{note}</p>
      <Dialog open={open} onClose={() => { if (!busy) close() }} label="Export without encryption">
        <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-4">
          <h2 className="text-lg font-bold">Export without encryption?</h2>
          <Alert role="note">
            <p>The file holds every password, note and hidden field as readable text. Anyone or any program that can open it can read them, and cloud folders may keep a copy after you delete it.</p>
            <p>Don’t open it in a spreadsheet program: a saved value that starts with = or + could run as a formula.</p>
          </Alert>
          <p className="text-sm text-muted-foreground">Earlier passwords, reminders and archive status are not included.</p>
          <Toggle label="I understand that this file is not protected" checked={understood} disabled={busy} onChange={(e) => setUnderstood(e.target.checked)} />
          <Field data-autofocus label="Your master password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={error || undefined} autoComplete="current-password" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" disabled={!password || !understood || busy} className="flex-1">{busy ? 'Checking…' : 'Export'}</Button>
            <Button variant="secondary" disabled={busy} onClick={close} className="flex-1">Cancel</Button>
          </div>
        </form>
      </Dialog>
    </Card>
  )
}
