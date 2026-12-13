import { afterEach, describe, expect, it, vi } from 'vitest'
import { importAesKey, randomBytes } from '../../src/crypto/aead'
import { appendEvent } from '../../src/security/activity'
import { readPending, readActivity, recordActivity } from '../../src/security/activityStore'

describe('security activity', () => {
  it('keeps metadata only and enforces retention', () => {
    let events: ReturnType<typeof appendEvent> = []
    for (let i = 0; i < 205; i++) events = appendEvent(events, 'unlock-success', i)
    expect(events.length).toBe(200)
    expect(events[0]?.type).toBe('unlock-success')
  })

  // readMeta/writeMeta/recordActivity/readActivity talk to real IndexedDB, which
  // is not available in the Node test environment, so we stub it with a minimal
  // fake that is enough to round-trip put/get on the META store.
  function installFakeIDB(): Map<string, unknown> {
    const data = new Map<string, unknown>()

    class FakeReq<T> {
      result!: T
      onsuccess: (() => void) | null = null
      onerror: (() => void) | null = null
    }

    const tx = {
      objectStore: () => store,
      oncomplete: null as (() => void) | null,
    }
    const store = {
      get: (key: string): FakeReq<unknown> => {
        const r = new FakeReq<unknown>()
        r.result = data.get(key)
        queueMicrotask(() => tx.oncomplete?.())
        return r
      },
      put: (value: unknown, key: string): FakeReq<unknown> => {
        data.set(key, value)
        const r = new FakeReq<unknown>()
        r.result = key
        queueMicrotask(() => tx.oncomplete?.())
        return r
      },
    }
    const db = { transaction: () => tx, close: () => undefined } as unknown as IDBDatabase
    const openReq = new FakeReq<IDBDatabase>()
    openReq.result = db

    vi.stubGlobal(
      'indexedDB',
      {
        open: () => {
          queueMicrotask(() => openReq.onsuccess?.())
          return openReq as unknown as IDBOpenDBRequest
        },
      } as unknown as IDBFactory,
    )

    return data
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('activityStore: writes to the sealed journal when a key is available', async () => {
    installFakeIDB()
    const key = await importAesKey(randomBytes(32), ['encrypt', 'decrypt'])
    await recordActivity('password-changed', undefined, key, 'vault-1')
    const events = await readActivity(key, 'vault-1')
    expect(events.some((e) => e.type === 'password-changed')).toBe(true)
    expect(await readPending()).toEqual([])
  })

  it('activityStore: buffers without a key, then seals into the journal on read', async () => {
    installFakeIDB()
    const key = await importAesKey(randomBytes(32), ['encrypt', 'decrypt'])
    await recordActivity('device-unlock-enabled') // no key: pending only
    expect((await readPending()).some((e) => e.type === 'device-unlock-enabled')).toBe(true)
    const events = await readActivity(key, 'vault-1')
    expect(events.some((e) => e.type === 'device-unlock-enabled')).toBe(true)
    expect(await readPending()).toEqual([])
  })

  it('activityStore: never breaks the app', async () => {
    installFakeIDB()
    await expect(recordActivity('vault-locked')).resolves.toBeUndefined()
  })
})
