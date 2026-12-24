import type { EncryptedRecord, VaultHeader } from '../crypto/types'
import { canonicalJson } from '../sync/canonical'

export class StaleSessionError extends Error {
  constructor() { super('stale-session'); this.name = 'StaleSessionError' }
}

/** Where the (non-secret) vault header lives. Swappable so tests can use memory. */
export interface HeaderStorage {
  load(): Promise<VaultHeader | null>
  save(header: VaultHeader): Promise<void>
}

/** Where encrypted entries live. Only ciphertext ever reaches this layer. */
export interface RecordStorage {
  all(): Promise<EncryptedRecord[]>
  put(record: EncryptedRecord): Promise<void>
  putMany(records: EncryptedRecord[]): Promise<void>
  clear(): Promise<void>
}

/**
 * Replaces the header and every record in one transaction: all of it happens, or none of it.
 * `expectedVaultId` is the vault this tab believes is stored (null for none). If storage holds a different
 * one, nothing is written: another tab made or replaced it, and its contents would be lost.
 */
export interface VaultReplacer {
  replaceAll(header: VaultHeader, records: EncryptedRecord[], expectedVaultId: string | null): Promise<void>
}

const DB_NAME = 'vaultkey'
const DB_VERSION = 2 // v1 had only "meta"; v2 adds "records"
const META = 'meta'
const RECORDS = 'records'
const HEADER_KEY = 'header'

// Connections are opened per operation. They must still yield promptly if another
// context upgrades or deletes the database, or that upgrade stays blocked forever.
const closedConnections = new WeakSet<IDBDatabase>()

function closeDb(db: IDBDatabase): void {
  if (closedConnections.has(db)) return
  closedConnections.add(db)
  db.onversionchange = null
  db.close()
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    let settled = false
    const fail = (): void => {
      if (settled) return
      settled = true
      reject(new Error('storage-unavailable'))
    }

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META)
      if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS, { keyPath: 'id' })
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => closeDb(db)
      // A blocked open may already have rejected; do not leak the late connection.
      if (settled) {
        closeDb(db)
        return
      }
      settled = true
      resolve(db)
    }
    request.onerror = () => fail()
    request.onblocked = () => fail()
  })
}

function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode)
        const request = action(tx.objectStore(store))
        tx.oncomplete = () => {
          closeDb(db)
          resolve(request.result)
        }
        tx.onerror = tx.onabort = () => {
          closeDb(db)
          reject(new Error('storage-unavailable'))
        }
      }),
  )
}

/** IndexedDB holds only the header here: salts, wrapped keys, a verifier. Nothing that opens the vault by itself. */
export const idbHeaderStorage: HeaderStorage = {
  load: async () => (await run<VaultHeader | undefined>(META, 'readonly', (s) => s.get(HEADER_KEY))) ?? null,
  save: async (header) => {
    await run(META, 'readwrite', (s) => s.put(header, HEADER_KEY))
  },
}

export async function guardedPut(expectedVaultId: string, record: EncryptedRecord): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([META, RECORDS], 'readwrite')
    const metaStore = tx.objectStore(META)
    const req = metaStore.get(HEADER_KEY)
    req.onsuccess = () => {
      const header = req.result as VaultHeader | undefined
      if (!header || header.vaultId !== expectedVaultId) { reject(new StaleSessionError()); return }
      tx.objectStore(RECORDS).put(record)
    }
    tx.oncomplete = () => { closeDb(db); resolve() }
    tx.onerror = tx.onabort = () => { closeDb(db); reject(new Error('storage-unavailable')) }
  })
}

export async function guardedPutMany(expectedVaultId: string, records: EncryptedRecord[]): Promise<void> {
  if (records.length === 0) return
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([META, RECORDS], 'readwrite')
    const metaStore = tx.objectStore(META)
    const req = metaStore.get(HEADER_KEY)
    req.onsuccess = () => {
      const header = req.result as VaultHeader | undefined
      if (!header || header.vaultId !== expectedVaultId) { reject(new StaleSessionError()); return }
      const store = tx.objectStore(RECORDS)
      for (const r of records) store.put(r)
    }
    tx.oncomplete = () => { closeDb(db); resolve() }
    tx.onerror = tx.onabort = () => { closeDb(db); reject(new Error('storage-unavailable')) }
  })
}

export type GuardedHeaderSaver = (next: VaultHeader, expectedBase: VaultHeader | null) => Promise<void>

export async function guardedSaveHeader(next: VaultHeader, expectedBase: VaultHeader | null): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(META, 'readwrite')
    const store = tx.objectStore(META)
    const req = store.get(HEADER_KEY)
    req.onsuccess = () => {
      const current = req.result as VaultHeader | undefined
      if (canonicalJson(current ?? null) !== canonicalJson(expectedBase)) { reject(new StaleSessionError()); return }
      store.put(next, HEADER_KEY)
    }
    tx.oncomplete = () => { closeDb(db); resolve() }
    tx.onerror = tx.onabort = () => { closeDb(db); reject(new Error('storage-unavailable')) }
  })
}

export const idbRecordStorage: RecordStorage = {
  all: () => run<EncryptedRecord[]>(RECORDS, 'readonly', (s) => s.getAll()),
  put: async (record) => {
    await run(RECORDS, 'readwrite', (s) => s.put(record))
  },
  // one transaction, so a bulk write either fully happens or not at all
  putMany: async (records) => {
    if (records.length === 0) return
    await run(RECORDS, 'readwrite', (s) => {
      let last: IDBRequest<IDBValidKey> | undefined
      for (const record of records) last = s.put(record)
      return last as IDBRequest<IDBValidKey> // the list is not empty, so there is a last request
    })
  },
  clear: async () => {
    await run(RECORDS, 'readwrite', (s) => s.clear())
  },
}

/** Small non-secret values kept on this device (for example the next-reminder hint). */
export const readMeta = <T>(key: string): Promise<T | undefined> => run<T | undefined>(META, 'readonly', (s) => s.get(key))
export const writeMeta = async (key: string, value: unknown): Promise<void> => {
  await run(META, 'readwrite', (s) => s.put(value, key))
}

/** Every key in the meta store. Used only to verify that an erase left nothing behind. */
export const readMetaKeys = (): Promise<IDBValidKey[]> => run<IDBValidKey[]>(META, 'readonly', (s) => s.getAllKeys())

/** Whether this browser can tell us that the whole database is gone. */
export async function vaultDatabaseExists(): Promise<boolean | null> {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') return null
  try {
    const databases = await indexedDB.databases()
    return databases.some((database) => database.name === DB_NAME)
  } catch {
    return null
  }
}

function deleteVaultDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(new Error('storage-unavailable'))
    request.onblocked = () => reject(new Error('storage-blocked'))
  })
}

/** Clears both stores in one transaction. Used only when the browser cannot delete a database. */
async function clearVaultStores(): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([META, RECORDS], 'readwrite')
    tx.objectStore(META).clear()
    tx.objectStore(RECORDS).clear()
    tx.oncomplete = () => {
      closeDb(db)
      resolve()
    }
    tx.onerror = tx.onabort = () => {
      closeDb(db)
      reject(new Error('storage-unavailable'))
    }
  })
}

/**
 * Removes the vault database. On browsers that expose `indexedDB.databases()` we delete the
 * whole database; older browsers get the strongest equivalent: clear every store. This is the
 * only destructive storage primitive; it is separate from the crypto and vault-format code.
 */
export async function eraseVaultStorage(): Promise<void> {
  if (typeof indexedDB === 'undefined') throw new Error('storage-unavailable')
  if (typeof indexedDB.databases === 'function') {
    await deleteVaultDatabase()
    return
  }
  await clearVaultStores()
}

export const idbVaultReplacer: VaultReplacer = {
  replaceAll: async (header, records, expectedVaultId) => {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([META, RECORDS], 'readwrite')
      const meta = tx.objectStore(META)
      const current = meta.get(HEADER_KEY)
      current.onsuccess = () => {
        const stored = (current.result as VaultHeader | undefined)?.vaultId ?? null
        if (stored !== expectedVaultId) { reject(new StaleSessionError()); return }
        const store = tx.objectStore(RECORDS)
        store.clear()
        for (const record of records) store.put(record)
        meta.put(header, HEADER_KEY)
      }
      tx.oncomplete = () => {
        closeDb(db)
        resolve()
      }
      tx.onerror = tx.onabort = () => {
        closeDb(db)
        reject(new Error('storage-unavailable'))
      }
    })
  },
}
