import type { EncryptedRecord } from '../crypto/types'
import { LIMITS, type CustomField, type Entry, type HistoryItem } from '../vault/entry'
import { EARLIER_TOTP_FIELD, TOTP_FIELD } from '../vault/itemFields'
import { HEADER_FUTURE_TOLERANCE_MS } from './headerMerge'

export interface Versioned {
  entry: Entry
  record: EncryptedRecord
}

export interface MergeItem {
  entry: Entry
  record: EncryptedRecord | null // null: the merged entry is new and must be encrypted again
  origin: 'local' | 'remote' | 'merged'
}

export interface MergeStats {
  added: number // new here, taken from the file
  updated: number // the file had a newer version
  removed: number // the file says it was deleted
  sentToFile: number // this device's newer or new items that the file did not have
  conflicts: number // changed on both sides since the last sync
  keptBoth: number // conflicts whose older version was also saved as its own item
  unchanged: number
}

export const emptyStats = (): MergeStats => ({ added: 0, updated: 0, removed: 0, sentToFile: 0, conflicts: 0, keptBoth: 0, unchanged: 0 })

const isLive = (e: Entry) => e.deletedAt === undefined
const sameVersion = (a: Versioned, b: Versioned) => a.record.iv === b.record.iv && a.record.ct === b.record.ct

export const MAX_CLOCK_SKEW_MS = 86_400_000 // SYNC-001: 24h tolerance; farther-future timestamps never auto-win
const clampedUpdatedAt = (e: Entry, now: number) => Math.min(e.updatedAt, now + MAX_CLOCK_SKEW_MS)
const isFuture = (e: Entry, now: number) => e.updatedAt > now + MAX_CLOCK_SKEW_MS

/** Newest edit wins. On an exact tie a delete wins, then the larger IV, so both devices pick the same one. SYNC-001: timestamps further in the future than `now + 24h` are treated as suspicious and do not auto-win; they lose to the other side. */
function pickWinner(a: Versioned, b: Versioned, now: number): 'a' | 'b' {
  const aFuture = isFuture(a.entry, now)
  const bFuture = isFuture(b.entry, now)
  if (aFuture !== bFuture) return aFuture ? 'b' : 'a' // future timestamp does not auto-win
  const aU = clampedUpdatedAt(a.entry, now)
  const bU = clampedUpdatedAt(b.entry, now)
  if (aU !== bU) return aU > bU ? 'a' : 'b'
  if (isLive(a.entry) !== isLive(b.entry)) return isLive(a.entry) ? 'b' : 'a'
  return a.record.iv >= b.record.iv ? 'a' : 'b'
}

/** The winner's history plus anything the loser knew that would otherwise vanish, newest first, capped. */
function mergeHistory(winner: Entry, loser: Entry): HistoryItem[] {
  const items = [...winner.history, ...loser.history]
  if (loser.password && loser.password !== winner.password) {
    items.push({ password: loser.password, replacedAt: loser.updatedAt, reason: 'import' })
  }
  const newest = new Map<string, HistoryItem>()
  for (const item of items) {
    if (item.password === winner.password) continue
    const seen = newest.get(item.password)
    if (!seen || item.replacedAt > seen.replacedAt) newest.set(item.password, item)
  }
  return [...newest.values()].sort((a, b) => b.replacedAt - a.replacedAt).slice(0, LIMITS.history)
}

/** The winner's fields plus the loser's one-time code secret, or null if nothing would be lost. Without that secret someone can be locked out of an account. */
function rescueTotp(winner: Entry, loser: Entry): CustomField[] | null {
  const fields = winner.fields ?? []
  const lost = loser.fields?.find((f) => f.label === TOTP_FIELD)
  if (!lost || fields.length >= LIMITS.fields || fields.some((f) => f.value === lost.value)) return null
  return [...fields, { ...lost, label: fields.some((f) => f.label === TOTP_FIELD) ? EARLIER_TOTP_FIELD : TOTP_FIELD, secret: true }]
}

const OTHER_VERSION = ' (other version)'

/** True when the older version holds something that neither the winner, its history nor its fields would keep. */
function wouldLose(lose: Entry, win: Entry, fields: CustomField[]): boolean {
  const texts = ['title', 'username', 'email', 'url', 'notes'] as const
  return (
    texts.some((k) => lose[k] && lose[k] !== win[k]) ||
    (lose.fields ?? []).some((f) => !fields.some((g) => g.value === f.value && (g.label === f.label || f.label === TOTP_FIELD)))
  )
}

/** The older version as an item of its own. Everything in it, the id too, follows from that version, so every device makes the same one. */
function otherVersion(lose: Entry): Entry {
  const copy: Entry = { ...lose, id: `${lose.id.slice(0, 80)}~${lose.updatedAt}`, title: lose.title.slice(0, LIMITS.title - OTHER_VERSION.length) + OTHER_VERSION }
  delete copy.lastAccessedAt
  return copy
}

/**
 * Merges two copies of one vault, entry by entry. `lastSyncedAt` tells which side changed since
 * the last time the two agreed: if both did, that is a conflict (the newest still wins, but the
 * older password is kept in history and its one-time code secret as a field). `now` is the local clock: a
 * remote entry stamped further ahead than `now + tolerance` is treated as a conflict and never
 * silently overwrites a local entry (SYNC-001).
 *
 * `sharedAt` is when this device last wrote or read a shared file. If both versions are newer than that, neither
 * was made from the other, so what the older one alone holds is saved as a second item. Null (nothing shared yet)
 * makes no copies: an old backup would otherwise copy every item that has changed since.
 */
export function mergeEntries(local: Versioned[], remote: Versioned[], lastSyncedAt: number | null, now: number = Date.now(), sharedAt: number | null = lastSyncedAt): { items: MergeItem[]; stats: MergeStats } {
  const since = lastSyncedAt ?? 0
  const stats = emptyStats()
  const localById = new Map(local.map((v) => [v.entry.id, v]))
  const remoteById = new Map(remote.map((v) => [v.entry.id, v]))
  const items: MergeItem[] = []

  for (const id of new Set([...localById.keys(), ...remoteById.keys()])) {
    const l = localById.get(id)
    const r = remoteById.get(id)

    if (l && !r) {
      items.push({ entry: l.entry, record: l.record, origin: 'local' })
      stats.sentToFile++
    } else if (r && !l) {
      items.push({ entry: r.entry, record: r.record, origin: 'remote' })
      if (isLive(r.entry)) stats.added++
    } else if (l && r) {
      if (sameVersion(l, r)) {
        items.push({ entry: l.entry, record: l.record, origin: 'local' })
        stats.unchanged++
        continue
      }
      // SYNC-001: a remote entry stamped in the future must not silently overwrite a
      // local entry: treat it as a conflict and keep the local version. (pickWinner
      // likewise never lets a future timestamp win.)
      const remoteFromFuture = r.entry.updatedAt > now + HEADER_FUTURE_TOLERANCE_MS
      const remoteWins = remoteFromFuture ? false : pickWinner(l, r, now) === 'b'
      const conflict = remoteFromFuture || (l.entry.updatedAt > since && r.entry.updatedAt > since)
      if (conflict) stats.conflicts++
      const [win, lose] = remoteWins ? [r, l] : [l, r]

      if (remoteWins) {
        if (!isLive(r.entry)) stats.removed++
        else if (!isLive(l.entry)) stats.added++
        else stats.updated++
      } else {
        stats.sentToFile++
      }

      const bothLive = conflict && isLive(win.entry) && isLive(lose.entry)
      const fields = bothLive ? rescueTotp(win.entry, lose.entry) : null
      if (bothLive && (fields || lose.entry.password !== win.entry.password)) {
        items.push({ entry: { ...win.entry, ...(fields ? { fields } : {}), updatedAt: Math.max(l.entry.updatedAt, r.entry.updatedAt) + 1, history: mergeHistory(win.entry, lose.entry) }, record: null, origin: 'merged' })
      } else {
        items.push({ entry: win.entry, record: win.record, origin: remoteWins ? 'remote' : 'local' })
      }

      const apart = sharedAt !== null && l.entry.updatedAt > sharedAt && r.entry.updatedAt > sharedAt
      if (bothLive && apart && wouldLose(lose.entry, win.entry, fields ?? win.entry.fields ?? [])) {
        const copy = otherVersion(lose.entry)
        // Made before, here or on the other device. If it was deleted since, it stays deleted.
        if (!localById.has(copy.id) && !remoteById.has(copy.id)) {
          items.push({ entry: copy, record: null, origin: 'merged' })
          stats.keptBoth++
        }
      }
    }
  }
  return { items, stats }
}

export const noChanges = (s: MergeStats): boolean => s.added + s.updated + s.removed + s.sentToFile + s.conflicts === 0

export function describeMerge(s: MergeStats): string {
  if (noChanges(s)) return 'Everything was already up to date.'
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
  const parts: string[] = []
  if (s.added) parts.push(`added ${n(s.added, 'item')}`)
  if (s.updated) parts.push(`updated ${n(s.updated, 'item')}`)
  if (s.removed) parts.push(`removed ${n(s.removed, 'deleted item')}`)
  let text = parts.length ? `From the file: ${parts.join(', ')}.` : ''
  if (s.sentToFile) text += `${text ? ' ' : ''}${n(s.sentToFile, 'change')} from this device ${s.sentToFile === 1 ? 'was' : 'were'} included in the file.`
  if (s.conflicts) {
    text += ` ${n(s.conflicts, 'item')} ${s.conflicts === 1 ? 'was' : 'were'} changed in both places. VaultKey kept the newest version, and older passwords are in each item’s history.`
  }
  if (s.keptBoth) text += ` ${n(s.keptBoth, 'older version')} ${s.keptBoth === 1 ? 'is saved as its own item' : 'are saved as their own items'}, marked “(other version)”.`
  return text
}
