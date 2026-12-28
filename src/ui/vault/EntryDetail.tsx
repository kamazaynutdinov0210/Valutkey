import { describeDue, describeRotation, effectiveRotationStatus } from '../../reminders/schedule'
import { hasPassword, itemType, ITEM_TYPE_LABELS, safeHttpUrl, type CustomField, type Entry } from '../../vault/entry'
import { TOTP_FIELD } from '../../vault/itemFields'
import { parseTotp } from '../../vault/totp'
import { secretClipboard } from '../clipboard'
import { Alert, BACK, Button, Card, CopyButton, EYE, EYE_OFF, Icon, Screen, Secret } from '../components'
import { Dialog } from '../Dialog'
import { getClipboardSeconds } from '../prefs'
import { useHealthReport } from '../useHealthReport'
import { describeIssues } from '../../vault/health'
import { Scene } from '../shell/Scene'
import { ItemIcon, Star } from './ItemIcon'
import { TotpRow } from './TotpRow'
import type { VaultApi } from '../useVault'
import { useMemo, useState, type ReactNode } from 'react'

const date = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Row({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  return (
    // The buttons sit beside their value, and move under it when it needs the width.
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-36">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <div className="text-base [overflow-wrap:anywhere]">{children}</div>
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  )
}

/** One value with its own copy button. A secret one starts hidden, and its value is not in the page until asked for. */
function ValueRow({ label, value, secret, onCopy, testId }: { label: string; value: string; secret?: boolean; onCopy: (value: string, label: string) => Promise<boolean>; testId?: string }) {
  const [show, setShow] = useState(false)
  const name = label.charAt(0).toLowerCase() + label.slice(1)
  return (
    <Row
      label={label}
      action={
        <>
          {secret && <Button variant="secondary" aria-pressed={show} aria-label={`${show ? 'Hide' : 'Show'} ${name}`} title={`${show ? 'Hide' : 'Show'} ${name}`} className="!px-3" onClick={() => setShow(!show)}><Icon>{show ? EYE_OFF : EYE}</Icon></Button>}
          <CopyButton variant={secret ? 'primary' : 'secondary'} aria-label={`Copy ${name}`} onCopy={() => onCopy(value, label)} />
        </>
      }
    >
      <span data-testid={testId} className={secret ? 'whitespace-pre-wrap break-all font-mono text-lg' : 'whitespace-pre-wrap'}>{!secret ? value : show ? <Secret value={value} /> : '••••••••••'}</span>
    </Row>
  )
}

/** An extra field. The one-time code secret shows its current code instead; the secret itself stays in Edit. */
function FieldValue({ field, onCopy }: { field: CustomField; onCopy: (value: string, label: string) => Promise<boolean> }) {
  const isTotp = field.label === TOTP_FIELD
  const totp = useMemo(() => (isTotp ? parseTotp(field.value) : null), [isTotp, field.value])
  if (totp) return <TotpRow config={totp} onCopy={onCopy} />
  return (
    <div className="flex flex-col gap-1">
      <ValueRow label={field.label} value={field.value} secret={field.secret} onCopy={onCopy} />
      {isTotp && <p className="text-sm text-muted-foreground">VaultKey can’t make codes from this kind of secret, so it only keeps it for you.</p>}
    </div>
  )
}

export function EntryDetail({ vault, entry, onBack, onEdit, onRotate, onRemoved }: { vault: VaultApi; entry: Entry; onBack: () => void; onEdit: () => void; onRotate: () => void; onRemoved: (entry: Entry) => void }) {
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [shownHistory, setShownHistory] = useState<Record<number, boolean>>({})
  const link = safeHttpUrl(entry.url)
  const type = itemType(entry)
  const withPassword = hasPassword(type) || entry.password !== ''
  // Only real problems. A suggestion, such as a password's age, is in Password health.
  const { report } = useHealthReport(vault.entries)
  const issues = report.findings.find((e) => e.entryId === entry.id)?.issues.filter((i) => i.kind === 'finding')
  const rotation = effectiveRotationStatus(entry, Date.now())

  const copy = async (text: string, what: string): Promise<boolean> => {
    try { await secretClipboard().copy(text); setNote(`${what} copied. VaultKey will clear the clipboard in ${getClipboardSeconds()} seconds if it is still open.`); return true }
    catch { setNote('Couldn’t copy. Select the text and copy it yourself.'); return false }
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
    try { await vault.restoreHistory(entry.id, confirmRestore); setNote('Earlier password restored.') }
    catch { setNote('Could not restore that password version.') }
    finally { setBusy(false); setConfirmRestore(null) }
  }

  return (
    <Screen title={entry.title} icon={<ItemIcon entry={entry} large />} className="item-card lit relative isolate rounded-[var(--vk-radius)] bg-surface p-5 shadow-card sm:p-6 md:pl-32"
      note={<span className="flex flex-wrap gap-1.5 text-sm">{[ITEM_TYPE_LABELS[type].one, entry.category].filter(Boolean).map((t, i) => <span key={i} className="rounded-full bg-surface-2 px-2.5 py-0.5">{t}</span>)}</span>}
      actions={<>
        <Button variant="secondary" aria-label="Back to vault" onClick={onBack}><Icon size={18}>{BACK}</Icon>Back</Button>
        <Button variant="secondary" onClick={() => void vault.toggleFavorite(entry.id)} aria-pressed={Boolean(entry.favorite)}><Star key={String(entry.favorite)} filled={Boolean(entry.favorite)} size={15} />{entry.favorite ? 'Favorited' : 'Favorite'}</Button>
        <Button variant="secondary" onClick={onEdit}>Edit</Button>
      </>}>
      {/* A window onto the valley, along the edge of the card. */}
      <div className="absolute inset-y-0 left-0 -z-10 hidden w-[6.5rem] overflow-hidden rounded-l-[var(--vk-radius)] bg-background-2 md:block"><Scene sparks className="scene-strip" /></div>
      {issues && <Alert><p className="font-semibold">{describeIssues(issues)}.</p></Alert>}

      <div className="flex min-w-0 flex-col gap-5">
        {entry.username && <ValueRow label="Username" value={entry.username} onCopy={copy} />}
        {entry.email && <ValueRow label="Email" value={entry.email} onCopy={copy} />}
        {withPassword && (entry.password
          ? <ValueRow label="Password" value={entry.password} secret testId="password-value" onCopy={copy} />
          : <Row label="Password">No password saved.</Row>)}
        {entry.fields?.map((f, i) => <FieldValue key={`${i}-${f.label}`} field={f} onCopy={copy} />)}
        {entry.url && <Row label="Website">{link ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">{entry.url}</a> : entry.url}</Row>}
        {entry.application && <Row label="Application">{entry.application}</Row>}
        {entry.accountStatus === 'inactive' && <Row label="Account status">Inactive</Row>}
        {entry.notes && <Row label="Notes"><span className="whitespace-pre-wrap text-base">{entry.notes}</span></Row>}
        {entry.tags.length > 0 && <Row label="Tags"><span className="flex flex-wrap gap-1">{entry.tags.map((t) => <span key={t} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm">{t}</span>)}</span></Row>}
        {rotation && <Row label="Reminder"><span className="text-base">Change it {describeRotation(entry.rotation!)}. {describeDue(rotation)}.</span></Row>}
      </div>

      {entry.history.length > 0 && (
        <Card quiet className="!px-0" title={`Password history (${entry.history.length})`}>
          <p className="text-sm font-medium">{entry.history.length === 1 ? '1 earlier password is kept.' : `${entry.history.length} earlier passwords are kept.`}</p>
          <p className="text-sm text-muted-foreground">Previous versions are encrypted. Restoring one keeps the current password in this list.</p>
          <ul className="flex flex-col gap-2">
            {entry.history.map((h, i) => (
              <li key={`${h.replacedAt}-${i}`} className="rounded-2xl bg-surface-2 p-4 text-sm">
                <p className="font-semibold">Replaced {date(h.replacedAt)} <span className="font-medium text-muted-foreground">({h.reason})</span></p>
                <p className="mt-1 break-all font-mono text-base">{shownHistory[i] ? <Secret value={h.password} /> : '••••••••••'}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="secondary" onClick={() => setShownHistory((s) => ({ ...s, [i]: !s[i] }))} aria-pressed={shownHistory[i] ?? false}>{shownHistory[i] ? 'Hide' : 'Show'}</Button>
                  <CopyButton variant="secondary" onCopy={() => copy(h.password, 'Earlier password')} />
                  <Button variant="secondary" disabled={busy} onClick={() => void restoreHistory(i)}>Restore</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <dl className="flex flex-col flex-wrap gap-x-10 gap-y-3 text-sm sm:flex-row">
        {([['Created', entry.createdAt], ['Last modified', entry.updatedAt], ['Last used', entry.lastAccessedAt]] as const).map(([label, at]) => at !== undefined && (
          <div key={label}><dt className="text-faint">{label}</dt><dd className="font-semibold text-muted-foreground">{date(at)}</dd></div>
        ))}
      </dl>
      <p role="status" aria-live="polite" className="text-sm empty:-mt-5">{note}</p>

      <Dialog open={confirming} onClose={() => setConfirming(false)} label="Delete item">
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="font-medium [overflow-wrap:anywhere]">Delete “{entry.title}”? You can undo this for a few seconds afterwards.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={busy} onClick={() => void remove()} className="flex-1">Yes, delete</Button>
            <Button data-autofocus variant="secondary" disabled={busy} onClick={() => setConfirming(false)} className="flex-1">Keep it</Button>
          </div>
        </div>
      </Dialog>
      <Dialog open={confirmRestore !== null} onClose={() => setConfirmRestore(null)} label="Restore previous password">
        <div className="flex w-full max-w-md flex-col gap-3">
          <p className="font-medium">Restore this previous password? The current password will be saved to history.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => void confirmRestoreHistory()} className="flex-1">Restore</Button>
            <Button data-autofocus variant="secondary" disabled={busy} onClick={() => setConfirmRestore(null)} className="flex-1">Cancel</Button>
          </div>
        </div>
      </Dialog>
      <div className="flex flex-wrap gap-2">
        {withPassword && entry.password && <Button variant="secondary" onClick={onRotate}>Change password</Button>}
        <Button variant="secondary" onClick={() => void duplicate()} disabled={busy}>Duplicate</Button>
        <Button variant="danger-quiet" onClick={() => setConfirming(true)}>Delete</Button>
      </div>
    </Screen>
  )
}
