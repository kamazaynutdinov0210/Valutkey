import { describe, expect, it } from 'vitest'
import {
  ERASE_MARKER_KEY,
  clearEraseMarker,
  readEraseMarker,
  writeEraseMarker,
  type MarkerStorage,
} from '../../src/erase/marker'

class FakeStorage implements MarkerStorage {
  readonly values = new Map<string, string>()
  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
  removeItem(key: string): void {
    this.values.delete(key)
  }
}

describe('erase marker', () => {
  it('is absent until an erase starts', () => {
    expect(readEraseMarker(new FakeStorage())).toBeNull()
  })

  it('round-trips the non-secret marker', () => {
    const storage = new FakeStorage()
    writeEraseMarker({ startedAt: 1000, version: '1.0.0', reason: 'settings' }, storage)
    expect(readEraseMarker(storage)).toEqual({ startedAt: 1000, version: '1.0.0', reason: 'settings' })
    expect(storage.values.get(ERASE_MARKER_KEY)).toContain('1000')
  })

  it('clears the marker', () => {
    const storage = new FakeStorage()
    writeEraseMarker({ startedAt: 1, version: 'v', reason: 'resume' }, storage)
    clearEraseMarker(storage)
    expect(readEraseMarker(storage)).toBeNull()
  })

  it('ignores malformed or incomplete values instead of starting an erase', () => {
    const storage = new FakeStorage()
    for (const raw of ['not json', '{}', '{"startedAt":1}', '{"startedAt":1,"version":"v","reason":"other"}', '{"startedAt":"1","version":"v","reason":"resume"}']) {
      storage.setItem(ERASE_MARKER_KEY, raw)
      expect(readEraseMarker(storage)).toBeNull()
    }
  })

  it('treats unavailable storage as no marker', () => {
    expect(readEraseMarker(null)).toBeNull()
    const broken: MarkerStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    }
    expect(readEraseMarker(broken)).toBeNull()
    expect(() => clearEraseMarker(broken)).not.toThrow()
  })

  it('refuses to pretend a marker was written when storage is unavailable', () => {
    expect(() => writeEraseMarker({ startedAt: 1, version: 'v', reason: 'settings' }, null)).toThrow('storage-unavailable')
  })
})
