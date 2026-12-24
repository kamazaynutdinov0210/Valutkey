import { useEffect, useState, type ReactNode } from 'react'
import { describeDue } from '../../reminders/schedule'
import type { SecurityEvent } from '../../security/activity'
import { readActivity } from '../../security/activityStore'
import { buildDashboard } from '../../vault/dashboard'
import { ITEM_TYPES, ITEM_TYPE_LABELS, type Entry } from '../../vault/entry'
import { Alert, Button, Card, Screen } from '../components'
import { getLastBackupAt } from '../prefs'
import { useHealthReport } from '../useHealthReport'
import type { VaultApi } from '../useVault'
import { Star } from '../vault/ItemIcon'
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
}

function ItemList({ items, detail, empty, onOpen }: { items: Entry[]; detail: (e: Entry) => ReactNode; empty: string; onOpen: (id: string) => void }) {
  if (items.length === 0) return <p className="text-muted-foreground">{empty}</p>
  return (
    <ul className="flex flex-col">
      {items.map((entry) => (
        <li key={entry.id}>
          <button type="button" onClick={() => onOpen(entry.id)} className="row-link flex-wrap !gap-y-0">
            <span className="flex min-w-0 max-w-full items-center gap-1.5 font-semibold">{entry.favorite && <><Star /><span className="sr-only">Favorite:</span></>}<span className="truncate">{entry.title}</span></span>
            {detail(entry)}
          </button>
        </li>
      ))}
    </ul>
  )
}
const Small = ({ children }: { children: ReactNode }) => <span className="shrink-0 text-sm text-muted-foreground">{children}</span>

export function Dashboard({ vault, vaultKey, vaultId, lockMinutes, onAdd, onHealth, onOpenEntry, onReview, onBackup }: Props) {
  const { report: health, pending } = useHealthReport(vault.entries)
  const data = buildDashboard(vault.entries, Date.now(), getLastBackupAt(), health)
  const [events, setEvents] = useState<SecurityEvent[]>([])
  useEffect(() => {
    let cancelled = false
    void readActivity(vaultKey, vaultId).then((list) => { if (!cancelled) setEvents(list.slice(0, 5)) })
    return () => { cancelled = true }
  }, [vaultKey, vaultId])

  if (vault.error) return <Screen title="Overview"><p role="alert">{vault.error}</p></Screen>
  if (!vault.ready) return <Screen title="Overview"><p aria-busy="true">Opening your overview…</p></Screen>

  const kinds = ITEM_TYPES.filter((t) => data.types.has(t)).map((t) => {
    const n = data.types.get(t) ?? 0
    const label = n === 1 ? ITEM_TYPE_LABELS[t].one : ITEM_TYPE_LABELS[t].many
    return `${n} ${t === 'wifi' ? label : label.toLowerCase()}`
  })
  return (
    <Screen
      title="Overview"
      inSequence
      actions={<>
        <Button variant="secondary" onClick={onBackup}>Save a backup</Button>
        <Button onClick={onAdd}>Add item</Button>
      </>}
    >
      <p className="text-muted-foreground">
        {data.total > 0 && `${data.total === 1 ? '1 saved item' : `${data.total} saved items`}: ${kinds.join(', ')}. `}
        VaultKey locks after {lockMinutes} {lockMinutes === 1 ? 'minute' : 'minutes'} without use.{' '}
        {data.lastBackupAt === null ? 'No backup saved from this device yet.' : `Last backup from this device: ${date(data.lastBackupAt)}.`}
      </p>

      {data.upcoming.length > 0 && (
        <Alert className="!flex-row flex-wrap items-center justify-between !gap-3">
          <div className="min-w-0 flex-1 basis-52">
            <p className="font-semibold">{data.upcoming.length === 1 ? 'A reminder is due or coming up.' : 'Some reminders are due or coming up.'}</p>
            <ul>{data.upcoming.map(({ entry, status }) => <li key={entry.id} className="[overflow-wrap:anywhere]">{entry.title}: {describeDue(status)}</li>)}</ul>
          </div>
          <Button variant="secondary" onClick={onReview}>Review reminders</Button>
        </Alert>
      )}

      {/* What you act on has a surface. What is only worth knowing lies on the page itself. */}
      <div className={`grid items-start gap-5 ${data.suggestions.length > 0 ? 'lg:grid-cols-[3fr_2fr]' : ''}`}>
        <Card title="Password check">
          {pending > 0 ? (
            <p role="status">Checking your passwords… {pending} left.</p>
          ) : health.checked === 0 ? (
            <p>There are no passwords to check yet.</p>
          ) : data.findings.length === 0 ? (
            <p>No weak, reused or missing passwords among the {health.checked} checked.</p>
          ) : (
            <ul aria-label="Problems found" className="flex flex-col gap-1.5 text-lg font-semibold leading-snug">{data.findings.map((f) => <li key={f}>{f}</li>)}</ul>
          )}
          <p className="text-sm text-muted-foreground">This looks only at what is saved here. It cannot tell whether a password has leaked.</p>
          <Button variant="secondary" onClick={onHealth} className="self-start">Password health</Button>
        </Card>
        {data.suggestions.length > 0 && (
          <Card title="Suggestions" quiet>
            <ul className="flex flex-col gap-2 text-muted-foreground">{data.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
          </Card>
        )}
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
