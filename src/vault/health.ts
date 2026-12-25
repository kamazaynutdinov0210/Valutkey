import { type Strength } from '../generator/strength'
import { effectiveRotationStatus } from '../reminders/schedule'
import { hasPassword, itemType, passwordSetAt, safeHttpUrl, type Entry } from './entry'
import { cardExpiresAt } from './itemFields'

/**
 * A finding is a security problem that can be seen in the saved data: a guessable or reused password, a missing
 * one, an address without encryption. Advice is a suggestion, and is never counted as a problem.
 */
export type IssueKind = 'finding' | 'advice'
export interface HealthIssue {
  id: 'weak' | 'reused' | 'missing-password' | 'insecure-url' | 'duplicate' | 'short' | 'old' | 'rotation-overdue' | 'rotation-soon' | 'missing-username' | 'card-expired' | 'card-expiring'
  kind: IssueKind
  label: string
}

/** One line for several issues: "Weak password, password used on more than one account". */
export const describeIssues = (issues: Pick<HealthIssue, 'label'>[]): string =>
  issues.map(({ label }, i) => (i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1))).join(', ')

export interface EntryHealth {
  entryId: string
  title: string
  issues: HealthIssue[]
}

export interface HealthGroup {
  entryIds: string[]
  titles: string[]
}

/** Counts only what is in the vault. */
export interface HealthReport {
  total: number // items of every type
  checked: number // items that should have a password
  strong: number
  okay: number
  weak: number
  pending: number // passwords not rated yet
  missingPassword: number
  reused: number
  old: number
  missingUsername: number
  insecureUrls: number
  expiringCards: number // expired, or within two months of it
  withFindings: number
  reusedGroups: HealthGroup[]
  duplicateGroups: HealthGroup[]
  /** Items with at least one finding, most findings first. */
  findings: EntryHealth[]
  /** Items with advice but no findings. */
  advice: EntryHealth[]
}

/** The share of checked passwords with nothing to fix, in percent, or null with nothing to check. It is rounded down, so
    100 always means every one of them. It says nothing about leaks, which VaultKey cannot see. */
export const securityScore = ({ checked, withFindings }: Pick<HealthReport, 'checked' | 'withFindings'>): number | null =>
  checked === 0 ? null : Math.floor(((checked - withFindings) / checked) * 100)

const WEAK_LEVEL_MAX = 1 // Very weak, Weak
const OKAY_LEVEL = 2
const OLD_DAYS = 180
const CARD_WARNING_DAYS = 60
const DAY = 86_400_000

function groupBy(entries: Entry[], key: (e: Entry) => string | null): HealthGroup[] {
  const groups = new Map<string, Entry[]>()
  for (const e of entries) {
    const k = key(e)
    if (k === null) continue
    const list = groups.get(k)
    if (list) list.push(e)
    else groups.set(k, [e])
  }
  return [...groups.values()].filter((g) => g.length > 1).map((g) => ({ entryIds: g.map((e) => e.id), titles: g.map((e) => e.title) }))
}

const hostOf = (url: string): string | null => {
  const safe = safeHttpUrl(url)
  return safe ? new URL(safe).host : null
}

export function analyzeVaultHealth(entries: Entry[], now = Date.now(), ratings: ReadonlyMap<string, Strength> = new Map()): HealthReport {
  const live = entries.filter((e) => e.deletedAt === undefined && e.archivedAt === undefined)
  const checked = live.filter((e) => hasPassword(itemType(e)))
  // The same login saved twice is one duplicate, not a password shared between two accounts.
  const duplicateGroups = groupBy(checked, (e) => {
    const host = hostOf(e.url)
    return host && e.password ? JSON.stringify([host, e.username.toLowerCase(), e.password]) : null
  })
  const accounts = new Map<string, string>()
  duplicateGroups.forEach((g, i) => g.entryIds.forEach((id) => accounts.set(id, `duplicate-${i}`)))
  const reusedGroups = groupBy(checked, (e) => e.password || null).filter((g) => new Set(g.entryIds.map((id) => accounts.get(id) ?? id)).size > 1)
  const reused = new Set(reusedGroups.flatMap((g) => g.entryIds))

  const count = { strong: 0, okay: 0, weak: 0, pending: 0, missingPassword: 0, old: 0, missingUsername: 0, insecureUrls: 0, expiringCards: 0 }
  const all: EntryHealth[] = []
  for (const entry of checked) {
    const issues: HealthIssue[] = []
    const add = (id: HealthIssue['id'], kind: IssueKind, label: string) => issues.push({ id, kind, label })
    const login = itemType(entry) === 'login'

    if (!entry.password) {
      count.missingPassword++
      add('missing-password', 'finding', 'No password saved')
    } else {
      const rating = ratings.get(entry.id)
      if (!rating) count.pending++
      else if (rating.level <= WEAK_LEVEL_MAX) {
        count.weak++
        add('weak', 'finding', 'Weak password')
      } else if (rating.level === OKAY_LEVEL) count.okay++
      else count.strong++
      if (reused.has(entry.id)) add('reused', 'finding', 'Password used on more than one account')
      if (entry.password.length < 12 && !(rating && rating.level <= WEAK_LEVEL_MAX)) add('short', 'advice', 'Shorter than 12 characters')
      const ageDays = Math.floor((now - passwordSetAt(entry)) / DAY)
      if (ageDays > OLD_DAYS) {
        count.old++
        add('old', 'advice', `Not changed in ${ageDays} days`)
      }
    }
    if (safeHttpUrl(entry.url)?.startsWith('http:')) {
      count.insecureUrls++
      add('insecure-url', 'finding', 'Website address is not encrypted (HTTP)')
    }
    if (accounts.has(entry.id)) add('duplicate', 'advice', 'Saved more than once')
    const due = effectiveRotationStatus(entry, now)?.state
    if (due === 'overdue') add('rotation-overdue', 'advice', 'Reminder is overdue')
    else if (due === 'soon') add('rotation-soon', 'advice', 'Reminder is due soon')
    if (login && !entry.username.trim() && !entry.email?.trim()) {
      count.missingUsername++
      add('missing-username', 'advice', 'No username')
    }
    if (issues.length) all.push({ entryId: entry.id, title: entry.title, issues })
  }

  for (const entry of live) {
    if (itemType(entry) !== 'card') continue
    const at = cardExpiresAt(entry)
    if (at === null || at - now > CARD_WARNING_DAYS * DAY) continue
    count.expiringCards++
    const issue: HealthIssue = at <= now ? { id: 'card-expired', kind: 'advice', label: 'Card has expired' } : { id: 'card-expiring', kind: 'advice', label: 'Card expires soon' }
    all.push({ entryId: entry.id, title: entry.title, issues: [issue] })
  }

  const problems = (e: EntryHealth) => e.issues.filter((i) => i.kind === 'finding').length
  const findings = all.filter((e) => problems(e) > 0).sort((a, b) => problems(b) - problems(a) || a.title.localeCompare(b.title))
  return {
    ...count,
    total: live.length,
    checked: checked.length,
    reused: reused.size,
    withFindings: findings.length,
    reusedGroups,
    duplicateGroups,
    findings,
    advice: all.filter((e) => problems(e) === 0),
  }
}
