import { describe, expect, it } from 'vitest'
import { mergeHeaders, MAX_CLOCK_SKEW_MS } from '../../src/sync/headerMerge'
import { effectiveRotationStatus, dueEntries, SOON_DAYS } from '../../src/reminders/schedule'
import { buildDashboard } from '../../src/vault/dashboard'
import { analyzeVaultHealth } from '../../src/vault/health'
import { parseVaultFile, SyncError, MAX_RECORDS } from '../../src/sync/file'
import type { Entry } from '../../src/vault/entry'
import type { VaultHeader } from '../../src/crypto/types'

const NOW = 1_800_000_000_000

function header(over: Partial<VaultHeader> = {}): VaultHeader {
  return { formatVersion: 1, vaultId: 'v', verifier: 'v-local', kdf: { memKiB: 65536, iterations: 3, parallelism: 1 }, wrapped: { password: { iv: 'i', ct: 'c' }, recovery: { iv: 'i', ct: 'c' } }, changedAt: 100, ...over } as VaultHeader
}

function entry(over: Partial<Entry> = {}): Entry {
  return { id: 'e', title: 't', username: 'u', url: '', password: 'password-long-enough', notes: '', tags: [], createdAt: 1, updatedAt: 1, history: [], rotation: { every: 1, unit: 'day', lastRotatedAt: 1 }, ...over } as Entry
}

describe('SYNC-001 regression (R2)', () => {
  it('a remote header timestamp too far in the future does not auto-win', () => {
    const local = header({ verifier: 'v-local', changedAt: 100, passwordChangedAt: 100 })
    const remote = header({ verifier: 'v-remote', changedAt: NOW + 10 * 365 * 86400_000, passwordChangedAt: NOW + 10 * 365 * 86400_000 })
    const r = mergeHeaders(local, remote, NOW)
    expect(r.passwordFromRemote).toBe(false)
    expect(r.header.verifier).toBe('v-local')
  })
  it('a remote header timestamp within 24h skew still works', () => {
    const local = header({ verifier: 'v-local', changedAt: 100, passwordChangedAt: 100 })
    const remote = header({ verifier: 'v-remote', changedAt: NOW + MAX_CLOCK_SKEW_MS / 2, passwordChangedAt: NOW + MAX_CLOCK_SKEW_MS / 2 })
    const r = mergeHeaders(local, remote, NOW)
    expect(r.passwordFromRemote).toBe(true)
  })
  it('exposes the skew constant', () => { expect(MAX_CLOCK_SKEW_MS).toBe(86_400_000); expect(SOON_DAYS).toBe(7) })
})

describe('LOGIC-001 regression (R3)', () => {
  it('reminderEnabled=false + snoozed => overdue 0 everywhere', () => {
    const e = entry({ reminderEnabled: false, snoozedUntil: NOW + 10 * 86400_000 })
    expect(effectiveRotationStatus(e, NOW)).toBeNull()
    expect(dueEntries([e], NOW).overdue).toHaveLength(0)
    expect(buildDashboard([e], NOW).overdueCount).toBe(0)
    expect(analyzeVaultHealth([e], NOW).weakEntries.find((w) => w.entryId === e.id)?.issues.find((i) => i.id === 'rotation-overdue')).toBeUndefined()
  })
  it('snoozed active reminder is not overdue', () => {
    const e = entry({ snoozedUntil: NOW + 10 * 86400_000 })
    expect(effectiveRotationStatus(e, NOW)?.state).not.toBe('overdue')
    expect(buildDashboard([e], NOW).overdueCount).toBe(0)
    expect(analyzeVaultHealth([e], NOW).weakEntries.find((w) => w.entryId === e.id)?.issues.find((i) => i.id === 'rotation-overdue')).toBeUndefined()
  })
})

describe('DATA-001 regression (R1)', () => {
  it('not-a-vault-file for malformed input', () => {
    try { parseVaultFile('{not json'); throw new Error('x') } catch (e) { expect((e as SyncError).code).toBe('not-a-vault-file') }
  })
  it('MAX_RECORDS is 20000', () => { expect(MAX_RECORDS).toBe(20_000) })
})

describe('IMP-001 regression (R4)', () => {
  it('preserves email separately when a username column also exists', async () => {
    const { importCsv } = await import('../../src/sync/importCsv')
    const csv = 'username,email,title,password\nsam,sam@work.example,Bank,secret-pass-123'
    const prev = importCsv(csv)
    expect(prev.records[0]?.username).toBe('sam')
    expect(prev.records[0]?.email).toBe('sam@work.example')
  })
})