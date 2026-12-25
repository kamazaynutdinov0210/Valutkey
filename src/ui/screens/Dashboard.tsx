import { useEffect, useState, type ReactNode } from 'react'
import { describeDue } from '../../reminders/schedule'
import type { SecurityEvent } from '../../security/activity'
import { readActivity } from '../../security/activityStore'
import { buildDashboard } from '../../vault/dashboard'
import { ITEM_TYPES, ITEM_TYPE_LABELS, type Entry } from '../../vault/entry'
import { Alert, Button, Card, Icon, Loading, PLUS, Screen } from '../components'
import { ScoreShield } from '../shell/Shield'
import { getLastBackupAt } from '../prefs'
import { useHealthReport } from '../useHealthReport'
import type { VaultApi } from '../useVault'
import { ItemIcon, Star } from '../vault/ItemIcon'
import { ACTIVITY_LABELS } from './ActivitySection'

const date = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

interface Props {
  vault: VaultApi
  vaultKey?: CryptoKey
  vaultId?: string
  lockMinutes: number
  onAdd: () => void
  onHealth: () => void
  onOpenEntry: (id: string) => void
  onReview: () => void
  onBackup: () => void
  onGenerate: () => void
}

function ItemList({ items, detail, empty, onOpen }: { items: Entry[]; detail: (e: Entry) => ReactNode; empty: string; onOpen: (id: string) => void }) {
  if (items.length === 0) return <p className="text-muted-foreground">{empty}</p>
  return (
    <ul className="flex flex-col">
      {items.map((entry) => (
        <li key={entry.id}>
          <button type="button" onClick={() => onOpen(entry.id)} className="row-link !justify-start">
            <ItemIcon entry={entry} />
            {/* The second line goes under the name when both do not fit beside each other. */}
            <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
            <span className="flex min-w-0 max-w-full items-center gap-1.5 font-semibold">{entry.favorite && <><Star /><span className="sr-only">Favorite:</span></>}<span className="truncate">{entry.title}</span></span>
            {detail(entry)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
/** How many passwords are strong, okay and weak, as one bar. Every part is named and counted below it. */
function StrengthSplit({ parts }: { parts: [label: string, count: number, colour: string][] }) {
  const shown = parts.filter(([, n]) => n > 0)
  return (
    <div className="mt-2">
      <div aria-hidden="true" className="flex h-2.5 gap-0.5">
        {shown.map(([label, n, colour]) => <span key={label} title={`${label}: ${n}`} style={{ flexGrow: n }} className={`min-w-2 rounded ${colour}`} />)}
      </div>
      <ul aria-label="Password strength" className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {shown.map(([label, n, colour]) => <li key={label} className="flex items-center gap-2 text-muted-foreground"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-sm ${colour}`} />{label} <strong className="text-foreground">{n}</strong></li>)}
      </ul>
    </div>
  )
}
const Small = ({ children }: { children: ReactNode }) => <span className="shrink-0 text-sm text-muted-foreground">{children}</span>

export function Dashboard({ vault, vaultKey, vaultId, lockMinutes, onAdd, onHealth, onOpenEntry, onReview, onBackup, onGenerate }: Props) {
  const { report: health, pending } = useHealthReport(vault.entries)
  const data = buildDashboard(vault.entries, Date.now(), getLastBackupAt(), health)
  const [events, setEvents] = useState<SecurityEvent[]>([])
  useEffect(() => {
    let cancelled = false
    void readActivity(vaultKey, vaultId).then((list) => { if (!cancelled) setEvents(list.slice(0, 5)) })
    return () => { cancelled = true }
  }, [vaultKey, vaultId])

  if (vault.error) return <Screen title="Overview"><p role="alert">{vault.error}</p></Screen>
  if (!vault.ready) return <Screen title="Overview"><Loading>Opening your overview…</Loading></Screen>

  const ideas = data.suggestions.filter((s) => s !== data.backupAdvice) // the Backup card has that one
  const kinds = ITEM_TYPES.filter((t) => data.types.has(t)).map((t) => {
    const n = data.types.get(t) ?? 0
    const label = n === 1 ? ITEM_TYPE_LABELS[t].one : ITEM_TYPE_LABELS[t].many
    return `${n}\u00a0${t === 'wifi' ? 'Wi\u2011Fi' : label.toLowerCase()}` // neither breaks over two lines
  })
  return (
    <Screen
      title="Overview"
      inSequence
      wide
      note={data.total > 0 ? `${data.total === 1 ? '1 saved item' : `${data.total} saved items`}: ${kinds.join(', ')}.` : undefined}
      actions={<>
        <Button variant="secondary" onClick={onGenerate}>Generate a password</Button>
        <Button onClick={onAdd}><Icon size={18}>{PLUS}</Icon>Add item</Button>
      </>}
    >
      {data.upcoming.length > 0 && (
        <Alert className="!flex-row flex-wrap items-center justify-between !gap-3">
          <div className="min-w-0 flex-1 basis-52">
            <p className="font-semibold">{data.upcoming.length === 1 ? 'A reminder is due or coming up.' : 'Some reminders are due or coming up.'}</p>
            <ul>{data.upcoming.map(({ entry, status }) => <li key={entry.id} className="[overflow-wrap:anywhere]">{entry.title}: {describeDue(status)}</li>)}</ul>
          </div>
          <Button variant="secondary" onClick={onReview}>Review reminders</Button>
        </Alert>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="lit !p-6">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <ScoreShield report={health} pending={pending} className="mx-auto w-36 sm:mx-0" />
            <div className="flex min-w-0 flex-1 basis-64 flex-col gap-3">
              <h2 className="text-lg font-bold tracking-tight">Password check</h2>
              {pending > 0 ? (
                <p role="status">Checking your passwords… {pending} left.</p>
              ) : health.checked === 0 ? (
                <p>There are no passwords to check yet.</p>
              ) : data.findings.length === 0 ? (
                <p>No weak, reused or missing passwords among the {health.checked} checked.</p>
              ) : (
                <ul aria-label="Problems found" className="flex flex-col gap-1.5 font-semibold leading-snug">{data.findings.map((f) => <li key={f}>{f}</li>)}</ul>
              )}
              {pending === 0 && health.checked > 0 && <StrengthSplit parts={[['Strong', health.strong, 'bg-accent'], ['Okay', health.okay, 'bg-deep'], ['Weak', health.weak, 'bg-warningtext'], ['None saved', health.missingPassword, 'bg-edge']]} />}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-1">
            <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
              {health.checked > 0 && 'The score is the share of these passwords with nothing to fix. '}This looks only at what is saved here. It cannot tell whether a password has leaked.
            </p>
            <Button variant="secondary" onClick={onHealth}>Password health</Button>
          </div>
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Backup" className="items-start">
            {data.lastBackupAt !== null && <p>Last backup from this device: {date(data.lastBackupAt)}.</p>}
            {data.backupAdvice && <p className="font-semibold text-warningtext">{data.backupAdvice}</p>}
            <p className="text-sm text-muted-foreground">A backup is the way back if this browser loses its data. VaultKey locks after {lockMinutes} {lockMinutes === 1 ? 'minute' : 'minutes'} without use.</p>
            <Button variant="secondary" onClick={onBackup}>Save a backup</Button>
          </Card>
          {ideas.length > 0 && (
            <Card title="Suggestions" quiet>
              <ul className="flex flex-col gap-2 text-muted-foreground">{ideas.map((s) => <li key={s}>{s}</li>)}</ul>
            </Card>
          )}
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Recently used">
          <ItemList items={data.recentlyUsed} onOpen={onOpenEntry} empty="Items you open will show here." detail={(e) => <Small>{date(e.lastAccessedAt!)}</Small>} />
        </Card>
        {data.favorites.length > 0 && (
          <Card title="Favorites">
            <ItemList items={data.favorites} onOpen={onOpenEntry} empty="" detail={(e) => e.username && <Small>{e.username.length > 28 ? `${e.username.slice(0, 27)}…` : e.username}</Small>} />
          </Card>
        )}
        <Card title="Recently updated" quiet>
          <ItemList items={data.recentlyUpdated} onOpen={onOpenEntry} empty="No items yet." detail={(e) => <Small>{date(e.updatedAt)}</Small>} />
        </Card>
        <Card title="Recent activity" quiet>
          {events.length === 0 ? <p className="text-muted-foreground">Nothing recorded yet.</p> : (
            <ul className="flex flex-col gap-2">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">{ACTIVITY_LABELS[e.type] ?? e.type}</span><Small>{date(e.at)}</Small></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Screen>
  )
}
