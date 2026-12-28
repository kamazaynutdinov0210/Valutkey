import { HERE } from '../../config'
import { useEffect, useState, type ReactNode } from 'react'
import { describeDue } from '../../reminders/schedule'
import type { SecurityEvent } from '../../security/activity'
import { readActivity } from '../../security/activityStore'
import { buildDashboard } from '../../vault/dashboard'
import { ITEM_TYPES, ITEM_TYPE_LABELS, type Entry } from '../../vault/entry'
import type { SortKey } from '../../vault/search'
import { securityScore } from '../../vault/health'
import { Alert, BULB, Button, Card, CHECK_SHIELD, Icon, Loading, NEXT, PLUS, Screen } from '../components'
import { ScoreRing, scoreWord } from '../shell/Shield'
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
  onActivity: () => void
  /** Opens the vault with this order or filter. */
  onList: (list: { favoritesOnly?: boolean; sort?: SortKey }) => void
}

/** The button at the end of a card that leads on. */
const More = ({ children, onClick, label }: { children: string; onClick: () => void; label?: string }) => (
  <Button variant="ghost" aria-label={label} onClick={onClick} className="-mx-3 mt-auto self-start !px-3 !text-accent">{children}<Icon size={18} className="arrow">{NEXT}</Icon></Button>
)

function ItemList({ items, detail, empty, onOpen }: { items: Entry[]; detail: (e: Entry) => ReactNode; empty: string; onOpen: (id: string) => void }) {
  if (items.length === 0) return <p className="text-muted-foreground">{empty}</p>
  return (
    <ul className="flex flex-col">
      {items.map((entry) => (
        <li key={entry.id}>
          <button type="button" onClick={() => onOpen(entry.id)} className="row-link !justify-start">
            <ItemIcon entry={entry} />
            <span className="flex min-w-0 flex-1 flex-col">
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
const Small = ({ children }: { children: ReactNode }) => <span className="max-w-full truncate text-sm text-muted-foreground">{children}</span>

export function Dashboard({ vault, vaultKey, vaultId, lockMinutes, onAdd, onHealth, onOpenEntry, onReview, onBackup, onGenerate, onActivity, onList }: Props) {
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

  const score = pending > 0 ? null : securityScore(health)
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

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)]">
        <Card className="glow-green !p-6">
          <div className="flex items-start gap-4">
            <span className="tile bob h-14 w-14 rounded-2xl"><Icon size={30}>{CHECK_SHIELD}</Icon></span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h2 className="text-lg font-bold tracking-tight">Password check</h2>
              {pending > 0 ? (
                <p role="status">Checking your passwords… {pending} left.</p>
              ) : health.checked === 0 ? (
                <p>There are no passwords to check yet.</p>
              ) : data.findings.length === 0 ? (
                <p>No weak, reused or missing passwords among the {health.checked} checked.</p>
              ) : (
                <ul aria-label="Problems found" className="flex flex-col gap-1.5 leading-snug">{data.findings.map((f) => <li key={f}>{f}</li>)}</ul>
              )}
            </div>
          </div>
          {pending === 0 && health.checked > 0 && <StrengthSplit parts={[['Strong', health.strong, 'bg-accent'], ['Okay', health.okay, 'bg-deep'], ['Weak', health.weak, 'bg-warningtext'], ['None saved', health.missingPassword, 'bg-edge']]} />}
          <Button className="mt-auto self-start" onClick={onHealth}>Password health<Icon size={18} className="arrow">{NEXT}</Icon></Button>
        </Card>
        <Card className="glow-violet !p-6">
          <div className="flex items-start gap-4">
            <span className="tile tile-violet bob bob-2 h-14 w-14 rounded-2xl"><Icon size={30}>{BULB}</Icon></span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h2 className="text-lg font-bold tracking-tight">Suggestions</h2>
              {data.suggestions.length === 0 ? <p>Nothing to suggest right now.</p> : (
                <ul className="flex flex-col gap-1.5 leading-snug">{data.suggestions.map((s) => <li key={s}>{s}</li>)}</ul>
              )}
            </div>
          </div>
          {data.backupAdvice
            ? <Button variant="secondary" className="mt-auto self-start !text-suggest" onClick={onBackup}>Save a backup<Icon size={18} className="arrow">{NEXT}</Icon></Button>
            : data.suggestions.length > 0 && <Button variant="secondary" className="mt-auto self-start !text-suggest" onClick={onHealth}>View suggestions<Icon size={18} className="arrow">{NEXT}</Icon></Button>}
        </Card>
        <Card className="lit items-center text-center lg:col-span-2 lg:flex-row lg:gap-6 lg:text-left xl:col-span-1 xl:flex-col xl:gap-3 xl:text-center">
          <ScoreRing report={health} pending={pending} className="w-36" />
          <div className="min-w-0">
            <h2 className="font-bold tracking-tight">Password score</h2>
            {score !== null && <p className="font-semibold text-accent">{scoreWord(score)}</p>}
            <p className="mt-1 text-pretty text-sm text-muted-foreground">{score === null ? 'It shows here once there are passwords to check.' : 'The share of these passwords with nothing to fix. It cannot tell whether one has leaked.'}</p>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Favorites">
          <ItemList items={data.favorites} onOpen={onOpenEntry} empty="Press the star on an item to keep it here." detail={(e) => e.username && <Small>{e.username.length > 28 ? `${e.username.slice(0, 27)}…` : e.username}</Small>} />
          {data.favorites.length > 0 && <More label="View all favorites" onClick={() => onList({ favoritesOnly: true })}>View all</More>}
        </Card>
        <Card title="Recently used">
          <ItemList items={data.recentlyUsed} onOpen={onOpenEntry} empty="Items you open will show here." detail={(e) => <Small>{date(e.lastAccessedAt!)}</Small>} />
          {data.recentlyUsed.length > 0 && <More label="View all, recently used first" onClick={() => onList({ sort: 'recent' })}>View all</More>}
        </Card>
        <Card title="Recent activity" className="lg:col-span-2 xl:col-span-1">
          {events.length === 0 ? <p className="text-muted-foreground">Nothing recorded yet.</p> : (
            <ul className="flex flex-col gap-3">
              {events.map((e) => (
                <li key={e.id} className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Icon size={18}>{CHECK_SHIELD}</Icon></span>
                  <span className="min-w-0"><span className="block font-semibold leading-snug">{ACTIVITY_LABELS[e.type] ?? e.type}</span><Small>{date(e.at)}</Small></span>
                </li>
              ))}
            </ul>
          )}
          {events.length > 0 && <More label="View all activity" onClick={onActivity}>View all</More>}
        </Card>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Recently updated" quiet>
          <ItemList items={data.recentlyUpdated} onOpen={onOpenEntry} empty="No items yet." detail={(e) => <Small>{date(e.updatedAt)}</Small>} />
        </Card>
        <Card title="Backup" quiet className="items-start">
          {data.lastBackupAt !== null && <p>Last backup from this device: {date(data.lastBackupAt)}.</p>}
          <p className="text-sm text-muted-foreground">A backup is the way back if {HERE} loses its data. VaultKey locks after {lockMinutes} {lockMinutes === 1 ? 'minute' : 'minutes'} without use.</p>
          <Button variant="secondary" onClick={onBackup}>Save a backup</Button>
        </Card>
      </div>
    </Screen>
  )
}
