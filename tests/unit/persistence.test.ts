import { describe, expect, it } from 'vitest'
import {
  PERSISTENCE_KEY,
  STALE_BACKUP_DAYS,
  describePersistence,
  estimateStorageWith,
  estimateWarning,
  formatBytes,
  readPersistenceRecord,
  readPersistedWith,
  recordPersistence,
  requestPersistenceWith,
  type RecordStorage,
} from '../../src/pwa/persistence'

class FakeStorage implements RecordStorage {
  readonly values = new Map<string, string>()
  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

describe('browser storage persistence', () => {
  it('records and reads back granted, denied and unsupported results', () => {
    const storage = new FakeStorage()
    for (const result of ['granted', 'denied', 'unsupported'] as const) {
      recordPersistence(result, 42, storage)
      expect(readPersistenceRecord(storage)).toEqual({ result, at: 42 })
      expect(storage.values.get(PERSISTENCE_KEY)).toContain(`"result":"${result}"`)
    }
  })

  it('ignores a malformed persistence record', () => {
    const storage = new FakeStorage()
    for (const raw of ['nope', '{}', '{"result":"maybe","at":1}', '{"result":"granted"}']) {
      storage.setItem(PERSISTENCE_KEY, raw)
      expect(readPersistenceRecord(storage)).toBeNull()
    }
  })

  it('asks the browser and reports what it actually said', async () => {
    expect(await requestPersistenceWith(undefined)).toBe('unsupported')
    expect(await requestPersistenceWith({ persist: async () => true })).toBe('granted')
    expect(await requestPersistenceWith({ persist: async () => false })).toBe('denied')
    expect(
      await requestPersistenceWith({
        persist: async () => {
          throw new Error('denied')
        },
      }),
    ).toBe('denied')
  })

  it('reads the persisted state, or null when the browser cannot answer', async () => {
    expect(await readPersistedWith(undefined)).toBeNull()
    expect(await readPersistedWith({ persisted: async () => true })).toBe(true)
    expect(await readPersistedWith({ persisted: async () => false })).toBe(false)
    expect(
      await readPersistedWith({
        persisted: async () => {
          throw new Error('nope')
        },
      }),
    ).toBeNull()
  })

  it('reads a storage estimate when available', async () => {
    expect(await estimateStorageWith(undefined)).toBeNull()
    expect(await estimateStorageWith({ estimate: async () => ({ usage: 10, quota: 100 }) })).toEqual({ usage: 10, quota: 100 })
    expect(await estimateStorageWith({ estimate: async () => ({}) })).toEqual({ usage: null, quota: null })
    expect(
      await estimateStorageWith({
        estimate: async () => {
          throw new Error('nope')
        },
      }),
    ).toBeNull()
  })

  it('formats sizes for people', () => {
    expect(formatBytes(null)).toBe('unknown')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB')
  })

  it('warns only when a quota is nearly full', () => {
    expect(estimateWarning(null)).toBeNull()
    expect(estimateWarning({ usage: 10, quota: 100 })).toBeNull()
    expect(estimateWarning({ usage: 85, quota: 100 })).toContain('85 B')
    expect(estimateWarning({ usage: null, quota: 100 })).toBeNull()
    expect(estimateWarning({ usage: 10, quota: 0 })).toBeNull()
  })

  it('is honest about what persistent storage does and does not promise', () => {
    const now = 10 * STALE_BACKUP_DAYS * 86_400_000
    const fresh = now - 1_000
    const stale = now - STALE_BACKUP_DAYS * 86_400_000 - 1

    expect(describePersistence(true, null, fresh, now)).toEqual({
      summary: expect.stringContaining('less likely'),
      strongBackupWarning: false,
    })
    expect(describePersistence(false, null, fresh, now).strongBackupWarning).toBe(false)
    expect(describePersistence(false, null, stale, now).strongBackupWarning).toBe(true)
    expect(describePersistence(false, null, null, now).strongBackupWarning).toBe(true)
    expect(describePersistence(null, { result: 'unsupported', at: now }, fresh, now).summary).toContain('cannot report')
    expect(describePersistence(null, null, fresh, now).summary).toContain('cannot tell')
  })

  it('never claims that silent eviction can be detected', () => {
    const advice = describePersistence(false, null, Date.now(), Date.now())
    expect(advice.summary).toContain('may clear')
    expect(advice.summary).toContain('backup')
  })
})
