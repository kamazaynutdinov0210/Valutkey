import { describe, expect, it } from 'vitest'
import { analyzeVaultHealth, describeIssues, securityScore } from '../../src/vault/health'
import { defaultSettings, type PasswordSettings } from '../../src/generator'
import type { Entry } from '../../src/vault/entry'

function e(partial: Partial<Entry>): Entry {
  return {
    id: partial.id ?? crypto.randomUUID(),
    title: partial.title ?? 't',
    username: partial.username ?? 'u',
    url: partial.url ?? '',
    password: partial.password ?? 'LongUniquePassword!123',
    notes: '',
    tags: [],
    createdAt: partial.createdAt ?? Date.now(),
    updatedAt: partial.updatedAt ?? Date.now(),
    generator: partial.generator ?? defaultSettings('password'),
    history: [],
    ...partial,
  } as Entry
}

describe('password health', () => {
  it('lists several issues as one line, with a capital only at the start', () => {
    expect(describeIssues([{ label: 'Weak password' }, { label: 'Password used on more than one account' }, { label: 'Website address is not encrypted (HTTP)' }]))
      .toBe('Weak password, password used on more than one account, website address is not encrypted (HTTP)')
    expect(describeIssues([{ label: 'No username' }])).toBe('No username')
    expect(describeIssues([])).toBe('')
  })

  it('reports reuse and weak patterns', () => {
    const now = Date.now()
    const pwGen: PasswordSettings = { ...defaultSettings('password') as PasswordSettings, length: 16 }
    const r = analyzeVaultHealth([
      e({ id: 'a', password: 'same-password-12345', generator: pwGen }),
      e({ id: 'b', password: 'same-password-12345', generator: pwGen }),
      e({ id: 'c', password: 'short', username: '', url: 'http://example.com', createdAt: now - 200 * 86_400_000, updatedAt: now - 200 * 86_400_000 }),
    ], now)
    expect(r.reused).toBe(2)
    expect(r.missingUsername).toBe(1)
    expect(r.insecureUrls).toBe(1)
    expect(r.old).toBeGreaterThanOrEqual(1)
  })

  it('never gives an overall score, and says how many passwords it looked at', () => {
    const report = analyzeVaultHealth([], Date.now())
    expect(report).not.toHaveProperty('score')
    expect(report).toMatchObject({ total: 0, checked: 0, withFindings: 0 })
  })

  it('counts an unrated password as pending, not as fine', () => {
    expect(analyzeVaultHealth([e({ id: 'a' })])).toMatchObject({ pending: 1, strong: 0, weak: 0 })
  })

  it('does not judge notes, cards and identities by a password they do not have', () => {
    const report = analyzeVaultHealth([
      e({ id: 'note', type: 'note', password: '', username: '' }),
      e({ id: 'old-note', category: 'Secure note', password: '', username: '' }),
      e({ id: 'card', type: 'card', password: '', username: '' }),
      e({ id: 'id', type: 'identity', password: '', username: '' }),
    ])
    expect(report).toMatchObject({ total: 4, checked: 0, missingPassword: 0, missingUsername: 0, withFindings: 0, findings: [], advice: [] })
  })

  it('reports a login without a password as a finding of its own, not as weak', () => {
    const report = analyzeVaultHealth([e({ id: 'a', password: '' })])
    expect(report).toMatchObject({ missingPassword: 1, weak: 0, pending: 0 })
    expect(report.findings[0]?.issues).toEqual([{ id: 'missing-password', kind: 'finding', label: 'No password saved' }])
  })

  it('scores only what was checked, and never rounds up to a perfect score', () => {
    expect(securityScore({ checked: 0, withFindings: 0 })).toBeNull() // nothing checked is not a good score
    expect(securityScore({ checked: 8, withFindings: 3 })).toBe(62)
    expect(securityScore({ checked: 1000, withFindings: 1 })).toBe(99)
    expect(securityScore({ checked: 4, withFindings: 0 })).toBe(100)
    expect(securityScore({ checked: 2, withFindings: 2 })).toBe(0)
  })

  it('tells the same login saved twice from one password on two accounts', () => {
    const twice = [e({ id: 'a', url: 'https://x.example/login' }), e({ id: 'b', url: 'x.example' })]
    expect(analyzeVaultHealth(twice)).toMatchObject({ reused: 0, duplicateGroups: [{ entryIds: ['a', 'b'] }], withFindings: 0 })
    expect(analyzeVaultHealth([...twice, e({ id: 'c', url: 'y.example' })])).toMatchObject({ reused: 3, reusedGroups: [{ entryIds: ['a', 'b', 'c'] }] })
  })

  it('keeps age and reminders out of the findings', () => {
    const now = Date.now()
    const report = analyzeVaultHealth([e({ id: 'a', createdAt: now - 400 * 86_400_000, updatedAt: now })], now)
    expect(report).toMatchObject({ old: 1, withFindings: 0 })
    expect(report.advice[0]?.issues[0]).toMatchObject({ id: 'old', kind: 'advice' })
  })

  it('reads the expiry date of cards', () => {
    const now = new Date(2026, 5, 15).getTime()
    const card = (id: string, value: string) => e({ id, type: 'card', password: '', fields: [{ label: 'Expiry date', value }] })
    const report = analyzeVaultHealth([card('gone', '05/26'), card('this-month', '06/2026'), card('later', '12/29'), card('unreadable', 'soon'), card('bad', '13/26')], now)
    expect(report.expiringCards).toBe(2)
    expect(report.advice.map((a) => [a.entryId, a.issues[0]?.id])).toEqual([['gone', 'card-expired'], ['this-month', 'card-expiring']])
  })

  it('excludes archived and deleted records from the report', () => {
    const now = Date.now()
    const report = analyzeVaultHealth([
      e({ id: 'archived', password: 'short', archivedAt: 1 }),
      e({ id: 'deleted', password: 'short', deletedAt: 1 }),
      e({ id: 'active', password: 'LongUniquePassword!123' }),
    ], now)
    expect(report.total).toBe(1)
    expect(report.findings).toEqual([])
  })

  it('R3 inverted: no rotation-overdue issue for disabled or snoozed reminders', () => {
    const now = Date.now()
    const overdueRot = { every: 1, unit: 'day' as const, lastRotatedAt: now - 40 * 86_400_000 }
    const report = analyzeVaultHealth([
      e({ id: 'd', title: 'Disabled', rotation: overdueRot, reminderEnabled: false }),
      e({ id: 's', title: 'Snoozed', rotation: overdueRot, snoozedUntil: now + 7 * 86_400_000 }),
      e({ id: 'a', title: 'Active', rotation: overdueRot }),
    ], now)
    expect([...report.findings, ...report.advice].filter((w) => w.issues.some((i) => i.id === 'rotation-overdue')).map((w) => w.entryId)).toEqual(['a'])
  })
})
