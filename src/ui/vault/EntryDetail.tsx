import { describeDue, describeRotation, effectiveRotationStatus } from '../../reminders/schedule'
import { safeHttpUrl, type Entry } from '../../vault/entry'
import { secretClipboard } from '../clipboard'
import { Button, Card, Screen } from '../components'
import { Dialog } from '../Dialog'
import type { VaultApi } from '../useVault'
import { useState, type ReactNode } from 'react'

const date = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Row({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[rgb(var(--vk-border))] pb-3 last:border-0 last:pb-0">
      <span className="text-sm font-medium text-[rgb(var(--vk-text-muted))]">{label}</span>
      <div className="break-all text-base">{children}</div>
      {action && <div className="flex flex-wrap gap-2 pt-1">{action}</div>}
    </div>
  )
}

export function EntryDetail({ vault, entry, onBack, onEdit, onRotate, onRemoved }: { vault: VaultApi; entry: Entry; onBack: () => void; onEdit: () => void; onRotate: () => void; onRemoved: (entry: Entry) => void }) {
  const [show, setShow] = useState(false)
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [shownHistory, setShownHistory] = useState<Record<number, boolean>>({})
  const link = safeHttpUrl(entry.url)
  const rotation = effectiveRotationStatus(entry, Date.now())

  const copy = async (text: string, what?: string) => {
    try { await secretClipboard().copy(text); if (what) setNote(`${what} copied. It will be cleared from your clipboard in 30 seconds.`) }
    catch { setNote('Couldn’t copy. Select the text and copy it yourself.') }
  }
  const remove = async () => {
    setBusy(true)
    try {
      const removed = await vault.remove(entry.id)
      setConfirming(false)
      onRemoved(removed)
    } catch {
      setNote('Couldn’t delete this. Please try again.')
      setBusy(false)
    }
  }
  const duplicate = async () => { setBusy(true); try { const copy = await vault.duplicate(entry.id); setNote(`Duplicated as “${copy.title}”.`) } catch { setNote('Couldn’t duplicate this. Please try again.') } finally { setBusy(false) } }
  const restoreHistory = async (index: number) => {
    setConfirmRestore(index)
  }
  const confirmRestoreHistory = async () => {
    if (confirmRestore === null) return
    setBusy(true)
    try { await vault.restoreHistory(entry.id, confirmRestore); setNote('Previous password restored and re-encrypted.') }
    catch { setNote('Could not restore that password version.') }
    finally { setBusy(false); setConfirmRestore(null) }
  }

  return (
    <Screen title={entry.title}>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onBack}>Back to vault</Button>
        <Button variant="secondary" onClick={() => void vault.toggleFavorite(entry.id)} aria-pressed={Boolean(entry.favorite)} className="inline-flex items-center gap-2"><svg width="15" height="15" viewBox="0 0 24 24" fill={entry.favorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0 text-[rgb(var(--vk-accent))]"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" /></svg>{entry.favorite ? 'Favorited' : 'Favorite'}</Button>
      </div>

      <Card className="gap-4">
        {entry.username && <Row label="Username" action={<Button variant="secondary" onClick={() => void copy(entry.username)}>Copy username</Button>}>{entry.username}</Row>}
        <Row label="Password" action={<><Button variant="secondary" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</Button><Button onClick={() => void copy(entry.password)}>Copy password</Button></>}>
          <span data-testid="password-value" className="font-mono text-lg">{show ? entry.password : '••••••••••'}</span>
        </Row>
        {entry.url && <Row label="Website">{link ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-[rgb(var(--vk-accent))] underline underline-offset-2">{entry.url}</a> : entry.url}</Row>}
        {entry.category && <Row label="Category">{entry.category}</Row>}
        {entry.notes && <Row label="Notes"><span className="whitespace-pre-wrap text-base">{entry.notes}</span></Row>}
        {entry.tags.length > 0 && <Row label="Tags"><span className="flex flex-wrap gap-1">{entry.tags.map((t) => <span key={t} className="rounded-full bg-[rgb(var(--vk-surface-2))] px-2.5 py-0.5 text-sm">{t}</span>)}</span></Row>}
        {rotation && <Row label="Reminder" action={<Button variant="secondary" onClick={onRotate}>Change password</Button>}><span className="text-base">Change it {describeRotation(entry.rotation!)}. {describeDue(rotation)}.</span></Row>}
      </Card>

      {entry.history.length > 0 && (
        <Card title={`Password history (${entry.history.length})`}>
          <p className="text-sm font-medium">{entry.history.length === 1 ? '1 earlier password is kept.' : `${entry.history.length} earlier passwords are kept.`}</p>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">Previous versions are encrypted. Restoring saves the current password to history and re-encrypts the entry.</p>
          <ul className="flex flex-col gap-2">
            {entry.history.map((h, i) => (
              <li key={`${h.replacedAt}-${i}`} className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
                <p className="font-medium">Replaced {date(h.replacedAt)} <span className="font-normal text-[rgb(var(--vk-text-muted))]">({h.reason})</span></p>
                <p className="mt-1 font-mono break-all">{shownHistory[i] ? h.password : '••••••••••'}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setShownHistory((s) => ({ ...s, [i]: !s[i] }))}>{shownHistory[i] ? 'Hide' : 'Reveal'}</Button>
                  <Button variant="secondary" onClick={() => void copy(h.password, 'Historical password')}>Copy</Button>
                  <Button variant="secondary" disabled={busy} onClick={() => void restoreHistory(i)}>Restore</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-sm text-[rgb(var(--vk-text-muted))]">Saved {date(entry.createdAt)}. Last changed {date(entry.updatedAt)}{entry.lastAccessedAt ? `. Last used ${date(entry.lastAccessedAt)}.` : '.'}</p>
      <p role="status" aria-live="polite" className="min-h-6 text-sm">{note}</p>

      <Dialog open={confirming} onClose={() => setConfirming(false)} label="Delete password">
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="font-medium">Delete “{entry.title}”? You can undo this for a few seconds afterwards.</p>
          <div className="flex gap-2">
            <Button variant="danger" disabled={busy} onClick={() => void remove()} className="flex-1">Yes, delete</Button>
            <Button data-autofocus variant="secondary" disabled={busy} onClick={() => setConfirming(false)} className="flex-1">Keep it</Button>
          </div>
        </div>
      </Dialog>
      <Dialog open={confirmRestore !== null} onClose={() => setConfirmRestore(null)} label="Restore previous password">
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="font-medium">Restore this previous password? The current password will be saved to history.</p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => void confirmRestoreHistory()} className="flex-1">Restore</Button>
            <Button data-autofocus variant="secondary" disabled={busy} onClick={() => setConfirmRestore(null)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Dialog>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onEdit} className="flex-1">Edit</Button>
        <Button variant="secondary" onClick={() => void duplicate()} disabled={busy} className="flex-1">Duplicate</Button>
        <Button variant="secondary" onClick={() => setConfirming(true)} className="flex-1">Delete</Button>
      </div>
    </Screen>
  )
}
