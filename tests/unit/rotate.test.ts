import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { argon2idRaw } from '../../src/crypto/argon2'
import { importAesKey } from '../../src/crypto/aead'
import { CryptoError } from '../../src/crypto/errors'
import { wipe } from '../../src/crypto/ct'
import { openRecord, sealRecord } from '../../src/crypto/records'
import { reencryptRecords, rotateVaultKey } from '../../src/crypto/rotate'
import type { EncryptedRecord, VaultHeader } from '../../src/crypto/types'
import { createVault, rotateRecoveryKey, unwrapVaultKeyBytes, unlockWithPassword, unlockWithRecovery } from '../../src/crypto/wrap'
import { codeOf, TEST_COSTS } from './helpers'

const PASSWORD = 'correct horse battery staple'
let vault: { header: VaultHeader; vaultKey: CryptoKey; recoveryKey: string }
let records: EncryptedRecord[]

beforeAll(async () => {
  vault = await createVault(argon2idRaw, PASSWORD, TEST_COSTS)
  records = [
    await sealRecord(vault.vaultKey, vault.header.vaultId, 'e1', { title: 'Bank', password: 'p1' }),
    await sealRecord(vault.vaultKey, vault.header.vaultId, 'e2', { title: 'Mail', password: 'p2' }),
  ]
})

describe('a new recovery key', () => {
  it('replaces the old one, keeps the master password and the data', async () => {
    await new Promise((r) => setTimeout(r, 5))
    const { header, recoveryKey } = await rotateRecoveryKey(argon2idRaw, vault.header, PASSWORD)
    expect(recoveryKey).not.toBe(vault.recoveryKey)
    expect(await codeOf(unlockWithRecovery(vault.recoveryKey, header))).toBe('wrong-recovery-key')
    const viaNew = await unlockWithRecovery(recoveryKey, header)
    expect(await openRecord(viaNew, header.vaultId, records[0] as EncryptedRecord)).toEqual({ title: 'Bank', password: 'p1' })
    expect(await codeOf(unlockWithPassword(argon2idRaw, PASSWORD, header))).toBe('no-error')
    expect(header.vaultId).toBe(vault.header.vaultId)
    expect((header.changedAt ?? 0) > (vault.header.changedAt ?? 0)).toBe(true)
  })
  it('needs the current master password', async () => {
    expect(await codeOf(rotateRecoveryKey(argon2idRaw, vault.header, 'not the password'))).toBe('wrong-password')
  })
})

describe('header timestamps', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('stamps creation with one instant', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'))
    const created = await createVault(argon2idRaw, PASSWORD, TEST_COSTS)
    const at = Date.parse('2026-06-15T12:00:00Z')

    expect(created.header.changedAt).toBe(at)
    expect(created.header.passwordChangedAt).toBe(at)
    expect(created.header.recoveryChangedAt).toBe(at)
  })

  it('stamps recovery rotation once and keeps the original password time', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'))
    const created = await createVault(argon2idRaw, PASSWORD, TEST_COSTS)
    vi.setSystemTime(new Date('2026-07-01T09:00:00Z'))

    const { header } = await rotateRecoveryKey(argon2idRaw, created.header, PASSWORD)
    expect(header.changedAt).toBe(header.recoveryChangedAt)
    expect(header.recoveryChangedAt).toBe(Date.parse('2026-07-01T09:00:00Z'))
    expect(header.passwordChangedAt).toBe(created.header.passwordChangedAt)
  })
})

describe('a new vault key', () => {
  it('re-encrypts everything: the new key reads it, the old key cannot, and the id changes', async () => {
    const next = await rotateVaultKey(argon2idRaw, vault.header, PASSWORD, records, TEST_COSTS)
    expect(next.header.vaultId).not.toBe(vault.header.vaultId)
    expect(next.records.map((r) => r.id)).toEqual(['e1', 'e2'])
    expect(await openRecord(next.vaultKey, next.header.vaultId, next.records[1] as EncryptedRecord)).toEqual({ title: 'Mail', password: 'p2' })
    expect(await codeOf(openRecord(vault.vaultKey, next.header.vaultId, next.records[0] as EncryptedRecord))).toBe('decrypt-failed')
    expect(await codeOf(openRecord(vault.vaultKey, vault.header.vaultId, next.records[0] as EncryptedRecord))).toBe('decrypt-failed')
  })

  it('keeps the master password, and makes the old recovery key useless', async () => {
    const next = await rotateVaultKey(argon2idRaw, vault.header, PASSWORD, records, TEST_COSTS)
    const key = await unlockWithPassword(argon2idRaw, PASSWORD, next.header)
    expect(await openRecord(key, next.header.vaultId, next.records[0] as EncryptedRecord)).toEqual({ title: 'Bank', password: 'p1' })
    expect(await codeOf(unlockWithRecovery(vault.recoveryKey, next.header))).toBe('wrong-recovery-key')
    expect(await codeOf(unlockWithRecovery(next.recoveryKey, next.header))).toBe('no-error')
    expect(next.header.kdf.salt).not.toBe(vault.header.kdf.salt)
  })

  it('works on an empty vault', async () => {
    const next = await rotateVaultKey(argon2idRaw, vault.header, PASSWORD, [], TEST_COSTS)
    expect(next.records).toEqual([])
  })

  it('needs the master password', async () => {
    expect(await codeOf(rotateVaultKey(argon2idRaw, vault.header, 'nope nope nope', records, TEST_COSTS))).toBe('wrong-password')
  })

  it('refuses to continue if a record cannot be read, rather than losing it', async () => {
    const damaged = [...records, { ...(records[0] as EncryptedRecord), id: 'e3', ct: (records[0] as EncryptedRecord).ct.slice(0, -4) + 'AAAA' }]
    let error: unknown
    try {
      await rotateVaultKey(argon2idRaw, vault.header, PASSWORD, damaged, TEST_COSTS)
    } catch (e) {
      error = e
    }
    expect(error instanceof CryptoError && error.code === 'corrupt').toBe(true)
  })

  it('KEY-001: records added after the snapshot are re-encrypted under the new key at Finish', async () => {
    const oldBytes = await unwrapVaultKeyBytes(argon2idRaw, vault.header, PASSWORD)
    let oldKey: CryptoKey
    try {
      oldKey = await importAesKey(oldBytes, ['encrypt', 'decrypt'])
    } finally {
      wipe(oldBytes)
    }
    const next = await rotateVaultKey(argon2idRaw, vault.header, PASSWORD, records, TEST_COSTS)
    // a record added while the person was confirming the key rotation
    const late = await sealRecord(vault.vaultKey, vault.header.vaultId, 'late', { title: 'Late', password: 'lp' })
    const fresh = [...records, late]
    const reencrypted = await reencryptRecords(oldKey, vault.header.vaultId, fresh, next.vaultKey, next.header.vaultId)
    // every fresh record, including the late one, opens under the new key
    for (const r of reencrypted) {
      await openRecord<{ title: string; password: string }>(next.vaultKey, next.header.vaultId, r as EncryptedRecord)
      expect(fresh.some((f) => f.id === r.id)).toBe(true)
    }
    const opened = await openRecord<{ title: string; password: string }>(next.vaultKey, next.header.vaultId, reencrypted.find((r) => r.id === 'late')!)
    expect(opened.title).toBe('Late')
    // the displayed recovery key wraps next.vaultKey and stays valid
    expect(await codeOf(unlockWithRecovery(next.recoveryKey, next.header))).toBe('no-error')
  })
})
