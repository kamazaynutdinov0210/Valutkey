import { useState, type ReactNode } from 'react'
import { describeDue, describeRotation, dueEntries, type DueItem } from '../../reminders/schedule'
import type { Entry } from '../../vault/entry'
import { Button, Card, EmptyState, Icon, Loading, PLUS, Screen, Stats } from '../components'
import { ReminderDialog } from '../ReminderDialog'
import { ItemIcon } from '../vault/ItemIcon'
import { RotateView } from '../vault/RotateView'
import type { VaultApi } from '../useVault'

const DONE_DAYS = 30
const DAY = 86_400_000
const SHOWN = 5

/** When a suggested or confirmed new password last replaced the old one, or 0. */
const lastDone = (e: Entry): number => e.history.find((h) => h.reason === 'rotation')?.replacedAt ?? 0

/** How soon something is due is said in words; the colour only repeats it. */
const TONES = { overdue: 'bg-danger-surface text-dangertext', soon: 'bg-warning-surface text-warningtext', later: 'bg-surface-2 text-muted-foreground' }

function Group({ title, items, actions }: { title: string; items: DueItem[]; actions: (item: DueItem) => ReactNode }) {
  const [all, setAll] = useState(false)
  if (items.length === 0) return null
  return (
    <Card title={title}>
      <ul className="flex flex-col gap-6 pt-1">
        {(all ? items : items.slice(0, SHOWN)).map((item) => { const { entry, status } = item; return (
          <li key={entry.id} className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
              <ItemIcon entry={entry} />
              <div className="min-w-0">
                <p className="font-semibold [overflow-wrap:anywhere]">{entry.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  <strong className={`rounded-full px-2.5 py-0.5 ${TONES[status.state]}`}>{describeDue(status)}</strong>
                  {entry.rotation && <span>Changes {describeRotation(entry.rotation)}{entry.category ? `, ${entry.category}` : ''}.</span>}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-3.5 gap-y-1">{actions(item)}</div>
          </li>
        ) })}
      </ul>
      {items.length > SHOWN && !all && <Button variant="ghost" className="self-start" onClick={() => setAll(true)}>Show all {items.length}</Button>}
    </Card>
  )
}

export function Reminders({ vault, onSettings }: { vault: VaultApi; onSettings: () => void }) {
  const [rotatingId, setRotatingId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Entry | 'new' | null>(null)
  const [note, setNote] = useState('')
  if (!vault.ready) return <Screen title="Reminders"><Loading>Opening your passwords…</Loading></Screen>
  const rotating = rotatingId ? vault.entries.find((e) => e.id === rotatingId) : undefined
  if (rotating) return <RotateView vault={vault} entry={rotating} onDone={() => setRotatingId(null)} onCancel={() => setRotatingId(null)} />
  const now = Date.now()
  const { overdue, soon, later } = dueEntries(vault.entries, now)
  const hasAny = overdue.length + soon.length + later.length > 0
  const done = vault.entries.filter((e) => now - lastDone(e) < DONE_DAYS * DAY).sort((a, b) => lastDone(b) - lastDone(a))
  const snooze = async (entry: Entry) => {
    try { await vault.patch(entry.id, { snoozedUntil: Date.now() + 7 * DAY }); setNote(`“${entry.title}” will come back in 7 days.`) }
    catch { setNote('Couldn’t save. Please try again.') }
  }
  const actions = ({ entry, status }: DueItem) => (
    <>
      <Button variant={status.state === 'overdue' ? 'primary' : 'secondary'} aria-label={`Change password for ${entry.title}`} onClick={() => setRotatingId(entry.id)}>Change password</Button>
      <div className="-mx-2.5 flex">
        {status.state !== 'later' && <Button variant="ghost" className="!px-2.5 !text-sm" aria-label={`Snooze ${entry.title} for 7 days`} onClick={() => void snooze(entry)}>Snooze</Button>}
        <Button variant="ghost" className="!px-2.5 !text-sm" aria-label={`Edit reminder for ${entry.title}`} onClick={() => setEditing(entry)}>Edit</Button>
      </div>
    </>
  )
  return (
    <Screen title="Reminders" wide note="When to change a password, for the ones you choose." actions={<Button onClick={() => setEditing('new')}><Icon size={18}>{PLUS}</Icon>Add a reminder</Button>}>
      <p role="status" className="text-sm font-medium empty:-mt-5">{note}</p>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-5">
          {!hasAny && <EmptyState><p>No reminders yet. Add one here, or open a password and choose “Remind me to change this password”.</p></EmptyState>}
          {hasAny && overdue.length + soon.length === 0 && <Card><p>Nothing is due.{later.length > 0 && ' Upcoming reminders are listed below.'}</p></Card>}
          <Group title="Overdue" items={overdue} actions={actions} />
          <Group title="Due soon" items={soon} actions={actions} />
          <Group title="Coming up" items={later} actions={actions} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {hasAny && <Card><Stats label="Reminders" items={[['Overdue', overdue.length], ['Due soon', soon.length], ['Coming up', later.length], ['Changed lately', done.length]]} className="!grid-cols-2" /></Card>}
          {done.length > 0 && (
            <Card title={`Changed in the last ${DONE_DAYS} days`}>
              <ul className="flex flex-col gap-3">
                {done.slice(0, SHOWN).map((e) => (
                  <li key={e.id} className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate font-semibold">{e.title}</span><span className="shrink-0 text-sm text-muted-foreground">{new Date(lastDone(e)).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span></li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Notifications" quiet className="items-start">
            <p className="text-sm text-muted-foreground">VaultKey can tell you once a day that something is due. It never names the password.</p>
            <Button variant="secondary" onClick={onSettings}>Reminder settings</Button>
          </Card>
        </div>
      </div>
      <ReminderDialog vault={vault} target={editing} onClose={() => setEditing(null)} />
    </Screen>
  )
}
