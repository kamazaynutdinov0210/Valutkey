import { describe, expect, it } from 'vitest'
import { ERASE_MARKER_KEY } from '../../src/erase/marker'
import { verifyEraseEvidence, type EraseEvidence } from '../../src/erase/verify'

const clean = (): EraseEvidence => ({
  databaseExists: false,
  headerPresent: false,
  recordCount: 0,
  metaKeys: [],
  localStorageKeys: [],
  sessionStorageKeys: [],
  cacheKeys: [],
  serviceWorkerCount: 0,
})

describe('erase verification', () => {
  it('passes only when every surface is empty', () => {
    expect(verifyEraseEvidence(clean())).toEqual({ ok: true, checks: expect.any(Array) })
  })

  it('fails when the database still exists with data in it', () => {
    for (const evidence of [
      { ...clean(), databaseExists: true, headerPresent: true },
      { ...clean(), databaseExists: true, recordCount: 1 },
      { ...clean(), databaseExists: true, metaKeys: ['syncState'] },
    ]) {
      const result = verifyEraseEvidence(evidence)
      expect(result.ok).toBe(false)
      expect(result.checks.find((check) => check.name === 'Vault database')?.ok).toBe(false)
    }
  })

  it('accepts an empty database that another tab re-created, and says so', () => {
    const result = verifyEraseEvidence({ ...clean(), databaseExists: true })
    expect(result.ok).toBe(true)
    expect(result.checks.find((check) => check.name === 'Vault database')?.detail).toMatch(/empty database/i)
  })

  it('fails when a header, records or device settings remain', () => {
    for (const evidence of [
      { ...clean(), databaseExists: null, headerPresent: true },
      { ...clean(), databaseExists: null, recordCount: 2 },
      { ...clean(), databaseExists: null, metaKeys: ['deviceUnlock'] },
    ]) {
      const result = verifyEraseEvidence(evidence)
      expect(result.ok).toBe(false)
    }
  })

  it('accepts the in-progress marker but no other local setting', () => {
    expect(verifyEraseEvidence({ ...clean(), localStorageKeys: [ERASE_MARKER_KEY] }).ok).toBe(true)
    const result = verifyEraseEvidence({ ...clean(), localStorageKeys: [ERASE_MARKER_KEY, 'vk.theme'] })
    expect(result.ok).toBe(false)
    expect(result.checks.find((check) => check.name === 'Local settings')?.detail).toBe('vk.theme')
  })

  it('fails for tab data, caches and service workers', () => {
    for (const evidence of [
      { ...clean(), sessionStorageKeys: ['x'] },
      { ...clean(), cacheKeys: ['workbox-precache'] },
      { ...clean(), serviceWorkerCount: 1 },
    ]) {
      expect(verifyEraseEvidence(evidence).ok).toBe(false)
    }
  })

  it('checks the stores themselves when the browser cannot list databases', () => {
    expect(verifyEraseEvidence({ ...clean(), databaseExists: null }).ok).toBe(true)
    const result = verifyEraseEvidence({ ...clean(), databaseExists: null, recordCount: 1, metaKeys: ['securityActivity'] })
    expect(result.ok).toBe(false)
    expect(result.checks.map((check) => check.name)).toEqual(
      expect.arrayContaining(['Vault header', 'Encrypted entries', 'Device settings in the vault database']),
    )
  })
})
