import { useState } from 'react'
import { strengthFromBits } from '../../generator'
import { suggestPassword } from '../../reminders/suggest'
import { recordActivity } from '../../security/activityStore'
import { EntryError, safeHttpUrl, type Entry } from '../../vault/entry'
import { secretClipboard } from '../clipboard'
import { Alert, Button, Card, CopyButton, Icon, REFRESH, Screen, Secret, StrengthMeter } from '../components'
import type { VaultApi } from '../useVault'
import { useSessionState } from '../hooks'

/**
 * Suggests a new password made with this entry's own settings. Nothing changes until the person
 * confirms, because the password must also be changed on the website; saving one that was never
 * set there would lock them out.
 */
export function RotateView({ vault, entry, onDone, onCancel }: { vault: VaultApi; entry: Entry; onDone: () => void; onCancel: () => void }) {
  const [suggestion, setSuggestion] = useState(() => suggestPassword(entry))
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const state = useSessionState()
  const link = safeHttpUrl(entry.url)

  const copy = async (text: string) => {
    try { await secretClipboard().copy(text); return true }
    catch { setNote('Couldn’t copy. Select the text and copy it yourself.'); return false }
  }
  const save = async () => {
    setBusy(true); setError('')
    try { await vault.rotate(entry.id, suggestion.value); if (state.status === 'unlocked') void recordActivity('rotation-confirmed', undefined, state.vaultKey, state.header.vaultId); onDone() }
    catch (e) { setError(e instanceof EntryError ? e.message : 'Couldn’t save. Please try again.'); setBusy(false) }
  }

  return (
    <Screen title={`Change password: ${entry.title}`}>
      <Alert role="note">
        <p className="text-base">Here is a new password for this account. <strong>Change it on the website first</strong>, then tap “Save new password” so VaultKey keeps the right one. Until you save, your current password stays as it is.</p>
        {link && <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center min-h-11 rounded-xl bg-surface px-4 text-sm font-semibold text-accent underline underline-offset-2">Open the website</a>}
      </Alert>
      <Card className="lit gap-3">
        <p data-testid="suggested-password" className="break-all rounded-2xl bg-field p-5 font-mono text-2xl leading-relaxed"><Secret value={suggestion.value} /></p>
        <StrengthMeter strength={strengthFromBits(suggestion.entropyBits)} />
        <div className="flex flex-wrap gap-2">
          <CopyButton variant="secondary" className="flex-1" label="Copy new password" onCopy={() => copy(suggestion.value)} />
          <Button variant="secondary" className="flex-1" onClick={() => setSuggestion(suggestPassword(entry))}><Icon size={18}>{REFRESH}</Icon>Make another</Button>
        </div>
        <CopyButton variant="secondary" className="self-start" label="Copy current password" onCopy={() => copy(entry.password)} />
      </Card>
      <p role="status" aria-live="polite" className="min-h-6 text-sm">{note}</p>
      {error && <p role="alert" className="font-medium text-dangertext">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void save()} className="flex-1">{busy ? 'Saving…' : 'Save new password'}</Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel} className="flex-1">Cancel</Button>
      </div>
    </Screen>
  )
}
