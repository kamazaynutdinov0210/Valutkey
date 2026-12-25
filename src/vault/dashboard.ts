import { effectiveRotationStatus, type RotationStatus } from '../reminders/schedule'
import { analyzeVaultHealth, type HealthReport } from './health'
import type { Entry, ItemType } from './entry'
import { countTypes } from './search'

export interface UpcomingRotation {
  entry: Entry
  status: RotationStatus
}

export interface DashboardData {
  total: number
  types: Map<ItemType, number>
  favorites: Entry[]
  recentlyUsed: Entry[]
  recentlyUpdated: Entry[]
  overdueCount: number
  upcoming: UpcomingRotation[]
  lastBackupAt: number | null
  backupStale: boolean
  /** The suggestion about backups, for a screen that shows it on its own. It is also the first of `suggestions`. */
  backupAdvice: string | null
  /** Security problems seen in the saved data. */
  findings: string[]
  /** Ideas for improvement. They are not problems, and the screen never presents them as such. */
  suggestions: string[]
}

/** A backup older than this is called out on the dashboard. */
export const BACKUP_STALE_MS = 30 * 86_400_000
const SHOWN = 5

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/**
 * Builds the overview from real, already-decrypted items. Every number comes from stored data.
 * `lastBackupAt` is a non-secret local timestamp (null if never saved).
 */
export function buildDashboard(entries: Entry[], now: number = Date.now(), lastBackupAt: number | null = null, healthReport?: HealthReport): DashboardData {
  const health = healthReport ?? analyzeVaultHealth(entries, now)
  const live = entries.filter((e) => e.deletedAt === undefined && e.archivedAt === undefined)

  const upcoming: UpcomingRotation[] = []
  let overdueCount = 0
  for (const entry of live) {
    const status = effectiveRotationStatus(entry, now)
    if (!status) continue
    if (status.state === 'overdue') overdueCount += 1
    if (status.state !== 'later') upcoming.push({ entry, status })
  }
  upcoming.sort((a, b) => a.status.daysUntilDue - b.status.daysUntilDue || a.entry.title.localeCompare(b.entry.title))

  const findings: string[] = []
  if (health.weak > 0) findings.push(`${count(health.weak, 'weak password')}. ${health.weak === 1 ? 'Make a stronger one.' : 'Make a stronger one for each.'}`)
  if (health.reused > 0) findings.push(`${count(health.reused, 'item')} ${health.reused === 1 ? 'shares' : 'share'} a password with another account. Give each its own.`)
  if (health.missingPassword > 0) findings.push(`${count(health.missingPassword, 'item')} ${health.missingPassword === 1 ? 'has' : 'have'} no password saved.`)
  if (health.insecureUrls > 0) findings.push(`${count(health.insecureUrls, 'saved website')} ${health.insecureUrls === 1 ? 'uses' : 'use'} an address without encryption (HTTP).`)

  const suggestions: string[] = []
  const backupStale = lastBackupAt !== null && now - lastBackupAt > BACKUP_STALE_MS
  const backupAdvice = live.length > 0 && lastBackupAt === null ? 'You haven’t saved a backup from this device yet.'
    : backupStale ? 'Your last backup was over 30 days ago. Save a fresh one.' : null
  if (backupAdvice) suggestions.push(backupAdvice)
  if (overdueCount > 0) suggestions.push(`${count(overdueCount, 'password')} ${overdueCount === 1 ? 'is' : 'are'} past the date you set for a change.`)
  if (health.expiringCards > 0) suggestions.push(`${count(health.expiringCards, 'card')} ${health.expiringCards === 1 ? 'has' : 'have'} expired or will within two months.`)
  if (health.duplicateGroups.length > 0) suggestions.push(`${count(health.duplicateGroups.length, 'login')} ${health.duplicateGroups.length === 1 ? 'is' : 'are'} saved more than once.`)
  if (health.missingUsername > 0) suggestions.push(`${count(health.missingUsername, 'login')} ${health.missingUsername === 1 ? 'has' : 'have'} no username.`)
  if (health.old > 0) suggestions.push(`${count(health.old, 'password')} ${health.old === 1 ? 'has' : 'have'} not changed in over 180 days. A strong, unique password does not need changing because of its age.`)

  return {
    total: health.total,
    types: countTypes(live),
    favorites: live.filter((e) => e.favorite).sort((a, b) => a.title.localeCompare(b.title)).slice(0, SHOWN),
    recentlyUsed: live.filter((e) => e.lastAccessedAt !== undefined).sort((a, b) => b.lastAccessedAt! - a.lastAccessedAt!).slice(0, SHOWN),
    recentlyUpdated: [...live].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, SHOWN),
    overdueCount,
    upcoming: upcoming.slice(0, SHOWN),
    lastBackupAt,
    backupStale,
    backupAdvice,
    findings,
    suggestions,
  }
}
