import { afterEach, describe, expect, it, vi } from 'vitest'
import { readMeta } from '../../src/vault/storage'

type Handler = (() => void) | null

class FakeRequest<T> {
  result!: T
  onsuccess: Handler = null
  onerror: Handler = null
  onblocked: Handler = null
  onupgradeneeded: Handler = null
}

class FakeStore {
  get(): IDBRequest<unknown> {
    const request = new FakeRequest<unknown>()
    request.result = undefined
    return request as unknown as IDBRequest<unknown>
  }
}

class FakeTransaction {
  oncomplete: Handler = null
  onerror: Handler = null
  onabort: Handler = null

  objectStore(): IDBObjectStore {
    return new FakeStore() as unknown as IDBObjectStore
  }
}

class FakeDb {
  objectStoreNames = { contains: () => true }
  onversionchange: Handler = null
  closeCalls = 0
  private readonly tx = new FakeTransaction()

  transaction(): IDBTransaction {
    return this.tx as unknown as IDBTransaction
  }

  close(): void {
    this.closeCalls += 1
  }

  complete(): void {
    this.tx.oncomplete?.()
  }
}

function stubOpen(request: FakeRequest<IDBDatabase>): void {
  vi.stubGlobal('indexedDB', { open: () => request } as unknown as IDBFactory)
}

describe('IndexedDB connection lifecycle', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('closes an active connection when another context upgrades the database', async () => {
    const db = new FakeDb()
    const open = new FakeRequest<IDBDatabase>()
    open.result = db as unknown as IDBDatabase
    stubOpen(open)

    const pending = readMeta<string>('hint')
    await vi.waitFor(() => expect(open.onsuccess).not.toBeNull())
    open.onsuccess?.()
    await vi.waitFor(() => expect(db.onversionchange).not.toBeNull())

    db.onversionchange?.()
    expect(db.closeCalls).toBe(1)
    expect(db.onversionchange).toBeNull()

    db.complete()
    await expect(pending).resolves.toBeUndefined()
    expect(db.closeCalls).toBe(1)
  })

  it('rejects a blocked open and closes a late connection instead of leaking it', async () => {
    const db = new FakeDb()
    const open = new FakeRequest<IDBDatabase>()
    stubOpen(open)

    const pending = readMeta<string>('hint')
    await vi.waitFor(() => expect(open.onblocked).not.toBeNull())
    open.onblocked?.()
    await expect(pending).rejects.toThrow('storage-unavailable')

    open.result = db as unknown as IDBDatabase
    open.onsuccess?.()
    expect(db.closeCalls).toBe(1)
    expect(db.onversionchange).toBeNull()
  })
})
