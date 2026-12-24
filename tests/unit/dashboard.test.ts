import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../../src/generator'
import { buildDashboard } from '../../src/vault/dashboard'
import type { Entry } from '../../src/vault/entry'

function e(partial: Partial<Entry>): Entry {
  return {
    id: partial.id ?? crypto.randomUUID(),
    title: partial.title ?? 'Entry',
    username: partial.username ?? 'user',
    url: partial.url ?? '',
    password: partial.password ?? 'LongUniquePassword!123',
    notes: '',
    tags: [],
    createdAt: partial.createdAt ?? Date.now(),
    updatedAt: partial.updatedAt ?? Date.now(),
    generator: defaultSettings('password'),
    history: [],
    ...partial,
  } as Entry
}

describe('dashboard', () => {
  it('excludes archived and deleted records from totals and recent activity', () => {
    const now = Date.now()
    const data = buildDashboard([
      e({ id: 'active', title: 'Active', updatedAt: now - 1_000 }),
      e({ id: 'archived', title: 'Archived', archivedAt: 1, updatedAt: now }),
      e({ id: 'deleted', title: 'Deleted', deletedAt: 1, updatedAt: now }),
    ], now, null)

    expect(data.total).toBe(1)
    expect(data.recentlyUpdated.map((entry) => entry.id)).toEqual(['active'])
    expect(data.types).toEqual(new Map([['login', 1]]))
  })

  it('R3 inverted: overdueCount ignores disabled and snoozed reminders', () => {
    const now = Date.now()
    const overdueRot = { every: 1, unit: 'day' as const, lastRotatedAt: now - 40 * 86_400_000 }
    const data = buildDashboard([
      e({ id: 'd', title: 'Disabled', rotation: overdueRot, reminderEnabled: false }),
      e({ id: 's', title: 'Snoozed', rotation: overdueRot, snoozedUntil: now + 7 * 86_400_000 }),
      e({ id: 'a', title: 'Active', rotation: overdueRot }),
    ], now, null)
    expect(data.overdueCount).toBe(1) // only the active reminder counts
    expect(data.upcoming.map((u) => u.entry.id)).toEqual(['a'])
  })

  it('separates security findings from suggestions', () => {
    const data = buildDashboard([e({ id: 'a', password: '' }), e({ id: 'b', username: '' })], Date.now(), Date.now())
    expect(data.findings).toEqual(['1 item has no password saved.'])
    expect(data.suggestions).toEqual(['1 login has no username.'])
  })

  it('lists recently used items by last use, and leaves out items never opened', () => {
    const data = buildDashboard([e({ id: 'never' }), e({ id: 'old', lastAccessedAt: 1 }), e({ id: 'new', lastAccessedAt: 2 })])
    expect(data.recentlyUsed.map((x) => x.id)).toEqual(['new', 'old'])
  })

  it('flags a backup older than 30 days, but not a recent one', () => {
    const now = Date.now()
    const stale = buildDashboard([], now, now - 31 * 86_400_000)
    expect(stale.backupStale).toBe(true)
    expect(stale.suggestions).toContain('Your last backup was over 30 days ago. Save a fresh one.')

    const recent = buildDashboard([], now, now - 2 * 86_400_000)
    expect(recent.backupStale).toBe(false)
    expect(recent.suggestions.join(' ')).not.toContain('over 30 days')

    const never = buildDashboard([], now, null)
    expect(never.backupStale).toBe(false)
    expect(never.suggestions).toEqual([]) // nothing to back up yet
    expect(buildDashboard([e({})], now, null).suggestions).toContain('You haven’t saved a backup from this device yet.')
  })
})
