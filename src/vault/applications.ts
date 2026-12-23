import { effectiveRotationStatus, rotationStatus } from '../reminders/schedule'
import { itemType, type Entry } from './entry'

export type AppFilter = 'all' | 'active' | 'archived' | 'due' | 'overdue' | 'favorites'
export type AppSort = 'name' | 'lastChange' | 'nextChange' | 'status'

export function appName(e: Entry): string {
  return (e.application || e.title || 'Unnamed').trim() || 'Unnamed'
}

/** Logins, plus anything archived: this is the only screen that can bring an archived item back. */
export const isAccount = (e: Entry): boolean => itemType(e) === 'login' || e.archivedAt !== undefined

export function isOverdue(e: Entry, now = Date.now()): boolean {
  if (!e.rotation) return false
  if (e.reminderEnabled === false) return false
  if (e.archivedAt !== undefined || e.deletedAt !== undefined) return false
  const st = rotationStatus(e.rotation, now, { snoozedUntil: e.snoozedUntil })
  return st.state === 'overdue'
}

export function isDueSoon(e: Entry, now = Date.now()): boolean {
  if (!e.rotation) return false
  if (e.reminderEnabled === false) return false
  if (e.archivedAt !== undefined || e.deletedAt !== undefined) return false
  const st = rotationStatus(e.rotation, now, { snoozedUntil: e.snoozedUntil })
  return st.state === 'soon'
}

export function isActive(e: Entry): boolean {
  return e.accountStatus !== 'inactive' && e.archivedAt === undefined && e.deletedAt === undefined
}

/** The reminder flag after one click: undefined (default = on) → off, off → on, on → off. */
export function nextReminderEnabled(current: Entry['reminderEnabled']): boolean {
  return current === false
}

function matchesQuery(e: Entry, name: string, q: string): boolean {
  if (!q) return true
  const haystack = [name, e.username, e.email, e.title].filter(Boolean).join(' ').toLowerCase()
  return haystack.includes(q)
}

function matchesFilter(e: Entry, filter: AppFilter, now = Date.now()): boolean {
  const archived = e.archivedAt !== undefined
  if (filter === 'archived') return archived
  if (archived) return false
  switch (filter) {
    case 'active': return e.accountStatus !== 'inactive'
    case 'due': return isDueSoon(e, now)
    case 'overdue': return isOverdue(e, now)
    case 'favorites': return e.favorite === true
    default: return true
  }
}

/** Effective due date in ms (respects reminderEnabled and snooze); Infinity when there is no active reminder. */
export function nextChangeMs(e: Entry, now: number): number {
  const status = effectiveRotationStatus(e, now)
  if (!status) return Infinity
  let at = new Date(status.due.y, status.due.m - 1, status.due.d).getTime()
  if (e.snoozedUntil !== undefined && e.snoozedUntil > now) at = Math.max(at, e.snoozedUntil)
  return at
}

function sortAccounts(accounts: Entry[], sort: AppSort, now: number): Entry[] {
  const copy = [...accounts]
  if (sort === 'lastChange') return copy.sort((a, b) => (b.lastPasswordChangeAt ?? 0) - (a.lastPasswordChangeAt ?? 0))
  if (sort === 'nextChange') return copy.sort((a, b) => nextChangeMs(a, now) - nextChangeMs(b, now))
  if (sort === 'status') return copy.sort((a, b) => (a.accountStatus ?? 'active').localeCompare(b.accountStatus ?? 'active'))
  return copy
}

export function buildApplicationGroups(
  entries: Entry[],
  filter: AppFilter,
  query: string,
  sort: AppSort,
  now = Date.now(),
): [string, Entry[]][] {
  const q = query.trim().toLowerCase()
  const map = new Map<string, Entry[]>()
  for (const e of entries) {
    if (e.deletedAt !== undefined || !isAccount(e)) continue
    const key = appName(e)
    const arr = map.get(key) ?? []
    arr.push(e)
    map.set(key, arr)
  }
  const result: [string, Entry[]][] = []
  for (const [name, accounts] of map) {
    const shown = accounts.filter((e) => matchesQuery(e, name, q) && matchesFilter(e, filter, now))
    if (shown.length === 0) continue
    result.push([name, sortAccounts(shown, sort, now)])
  }
  if (sort === 'name') result.sort((a, b) => a[0].localeCompare(b[0]))
  else if (sort === 'lastChange') result.sort((a, b) => (b[1].reduce((m, e) => Math.max(m, e.lastPasswordChangeAt ?? 0), 0)) - (a[1].reduce((m, e) => Math.max(m, e.lastPasswordChangeAt ?? 0), 0)))
  else if (sort === 'nextChange') result.sort((a, b) => (a[1].reduce((m, e) => Math.min(m, nextChangeMs(e, now)), Infinity)) - (b[1].reduce((m, e) => Math.min(m, nextChangeMs(e, now)), Infinity)))
  else if (sort === 'status') result.sort((a, b) => (a[1][0]?.accountStatus ?? 'active').localeCompare(b[1][0]?.accountStatus ?? 'active'))
  return result
}