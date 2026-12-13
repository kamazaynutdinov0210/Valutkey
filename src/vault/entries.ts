import { openRecord, sealRecord } from '../crypto/records'
import type { EncryptedRecord } from '../crypto/types'
import { MAX_RECORDS } from '../sync/file'
import { LIMITS, normalizeInput, parseEntry, toEntryInput, EntryError, type Entry, type EntryInput, type HistoryItem } from './entry'
import type { RecordStorage } from './storage'
import { recordActivity } from '../security/activityStore'

export interface VaultServiceDeps {
  vaultKey: CryptoKey
  vaultId: string
  storage: RecordStorage
  /** Guarded writes that fail if the vault in storage is not the expected one. */
  putGuarded?: (expectedVaultId: string, record: EncryptedRecord) => Promise<void>
  putManyGuarded?: (expectedVaultId: string, records: EncryptedRecord[]) => Promise<void>
  now?: () => number
  newId?: () => string
  /** ARCH-001: injected guarded writers; production injects IDB, tests inject memory. Falls back to IDB-when-present else storage. */
  persistGuarded?: (vaultId: string, record: EncryptedRecord) => Promise<void>
  persistManyGuarded?: (vaultId: string, records: EncryptedRecord[]) => Promise<void>
}

const MAX_VAULT_RECORDS = 20_000 // DATA-001: keep total (incl. tombstones) within sync-file limit
const pushHistory = (old: Entry, time: number, reason: HistoryItem['reason']): HistoryItem[] =>
  [{ password: old.password, replacedAt: time, reason }, ...old.history].slice(0, LIMITS.history)

/** Create, read, update and delete encrypted entries. Plain text exists only in this object's memory. */
export function createVaultService(deps: VaultServiceDeps) {
  const now = deps.now ?? Date.now
  const newId = deps.newId ?? (() => crypto.randomUUID())
  const cache = new Map<string, Entry>()

  const persist = async (entry: Entry) => {
    const record = await sealRecord(deps.vaultKey, deps.vaultId, entry.id, entry)
    if (deps.persistGuarded) await deps.persistGuarded(deps.vaultId, record)
    else if (deps.putGuarded) await deps.putGuarded(deps.vaultId, record)
    else await deps.storage.put(record)
    cache.set(entry.id, entry)
  }
  const live = (id: string): Entry => {
    const entry = cache.get(id)
    if (!entry || entry.deletedAt !== undefined) throw new EntryError('That password no longer exists.')
    return entry
  }

  return {
    /** Decrypts everything once. A damaged item is counted and skipped, never fatal. */
    async load(): Promise<{ damaged: number }> {
      cache.clear()
      let damaged = 0
      for (const record of await deps.storage.all()) {
        try {
          const entry = parseEntry(await openRecord<unknown>(deps.vaultKey, deps.vaultId, record))
          if (entry.id !== record.id) throw new EntryError('mismatch')
          cache.set(entry.id, entry)
        } catch {
          damaged++
        }
      }
      return { damaged }
    },

    list: (): Entry[] => [...cache.values()].filter((e) => e.deletedAt === undefined),
    get: (id: string): Entry | undefined => cache.get(id),

    async create(input: EntryInput): Promise<Entry> {
      const existing = await deps.storage.all()
      if (existing.length >= MAX_RECORDS) throw new EntryError('This vault has reached its entry limit. Delete some entries first.')
      const { rotation, ...clean } = normalizeInput(input)
      const time = now()
      if (cache.size + 1 > MAX_VAULT_RECORDS) throw new EntryError('Too many passwords to sync; remove some first.')
      const entry: Entry = { ...clean, id: newId(), createdAt: time, updatedAt: time, history: [] }
      if (rotation) entry.rotation = { ...rotation, lastRotatedAt: time }
      if (entry.lastPasswordChangeAt === undefined) entry.lastPasswordChangeAt = time
      await persist(entry)
      void recordActivity('entry-created', undefined, deps.vaultKey, deps.vaultId)
      return entry
    },

    async update(id: string, input: EntryInput): Promise<Entry> {
      const old = live(id)
      const { rotation, ...clean } = normalizeInput(input)
      const time = now()
      const passwordChanged = clean.password !== old.password
      const entry: Entry = {
        ...old,
        ...clean,
        updatedAt: time,
        history: passwordChanged ? pushHistory(old, time, 'edit') : old.history,
      }
      // remove keys that were explicitly set to undefined
      for (const k of Object.keys(entry)) {
        if ((entry as unknown as Record<string, unknown>)[k] === undefined) delete (entry as unknown as Record<string, unknown>)[k]
      }
      if (Object.prototype.hasOwnProperty.call(input, 'rotation')) {
        if (rotation) {
          entry.rotation = { ...rotation, lastRotatedAt: passwordChanged || !old.rotation ? time : old.rotation.lastRotatedAt }
        } else {
          delete entry.rotation
        }
      } else if (old.rotation) {
        entry.rotation = old.rotation
      }
      if (passwordChanged) entry.lastPasswordChangeAt = time
      else if (old.lastPasswordChangeAt !== undefined && entry.lastPasswordChangeAt === undefined) entry.lastPasswordChangeAt = old.lastPasswordChangeAt
      if (entry.snoozedUntil !== undefined && passwordChanged) delete entry.snoozedUntil
      await persist(entry)
      void recordActivity('entry-updated', undefined, deps.vaultKey, deps.vaultId)
      return entry
    },

    /** Replaces the password with a new one the person has confirmed. The old one goes to history.
     * One record write: password, history, change metadata and snooze clear are stored together.
     * Accepts either `{ method }` options or a `Partial<Entry>` extra (e.g. lastChange* fields,
     * APP-004), written in the SAME atomic record. */
    async rotate(id: string, newPassword: string, extraOrOpts: (Partial<Entry> & { method?: 'manual' | 'assisted' | 'automatic' }) = {}): Promise<Entry> {
      const old = live(id)
      if (!newPassword || newPassword.length > LIMITS.password) throw new EntryError('Enter the new password.')
      if (newPassword === old.password) throw new EntryError('That is the same password as before.')
      const time = now()
      const entry: Entry = { ...old, password: newPassword, updatedAt: time, history: pushHistory(old, time, 'rotation') }
      if (old.rotation) entry.rotation = { ...old.rotation, lastRotatedAt: time }
      entry.lastPasswordChangeAt = time
      delete entry.snoozedUntil
      const { method, ...extra } = extraOrOpts
      if (method !== undefined) {
        entry.lastChangeMethod = method
        entry.lastChangeStatus = 'success'
        delete entry.lastChangeError
      } else if (Object.keys(extra).length > 0) {
        for (const k of Object.keys(extra)) { const v = (extra as Record<string, unknown>)[k]; if (v === undefined) delete (entry as unknown as Record<string, unknown>)[k]; else (entry as unknown as Record<string, unknown>)[k] = v }
      } else {
        entry.lastChangeMethod = 'manual'
        entry.lastChangeStatus = 'success'
        delete entry.lastChangeError
      }
      await persist(entry)
      return entry
    },

    async restoreHistory(id: string, index: number): Promise<Entry> {
      const old = live(id)
      const item = old.history[index]
      if (!item) throw new EntryError('That password version was not found.')
      if (item.password === old.password) throw new EntryError('That is the same password as before.')
      const time = now()
      const history = [{ password: old.password, replacedAt: time, reason: 'edit' as const }, ...old.history.filter((_, i) => i !== index)].slice(0, LIMITS.history)
      const entry: Entry = { ...old, password: item.password, updatedAt: time, history }
      if (old.rotation) entry.rotation = { ...old.rotation, lastRotatedAt: time }
      entry.lastPasswordChangeAt = time
      delete entry.snoozedUntil
      await persist(entry)
      return entry
    },

    async patch(id: string, changes: Partial<EntryInput>): Promise<Entry> {
      const old = live(id)
      const input = { ...toEntryInput(old), ...changes } as EntryInput
      return this.update(id, input)
    },

    async createMany(inputs: EntryInput[]): Promise<Entry[]> {
      const existing = await deps.storage.all()
      if (existing.length + inputs.length > MAX_RECORDS) throw new EntryError('This vault has reached its entry limit. Delete some entries first.')
      const normalized = inputs.map((i) => normalizeInput(i))
      const time = now()
      const entries: Entry[] = normalized.map((clean) => {
        const { rotation, ...rest } = clean
        const entry: Entry = { ...rest, id: newId(), createdAt: time, updatedAt: time, history: [] }
        if (rotation) entry.rotation = { ...rotation, lastRotatedAt: time }
        if (entry.lastPasswordChangeAt === undefined) entry.lastPasswordChangeAt = time
        return entry
      })
      // DATA-001: reject before touching storage if total (incl. tombstones) would exceed the sync-file limit.
      if (cache.size + entries.length > MAX_VAULT_RECORDS) throw new EntryError('Too many passwords to sync; remove some first.')
      // Validate and seal everything before touching storage. A failure leaves no partial import.
      for (const e of entries) {
        if (!e.title) throw new EntryError('Give this password a title.')
      }
      const records = await Promise.all(entries.map((e) => sealRecord(deps.vaultKey, deps.vaultId, e.id, e)))
      if (deps.persistManyGuarded) await deps.persistManyGuarded(deps.vaultId, records)
      else if (deps.putManyGuarded) await deps.putManyGuarded(deps.vaultId, records)
      else await deps.storage.putMany(records)
      for (const e of entries) cache.set(e.id, e)
      return entries
    },

    async toggleFavorite(id: string): Promise<Entry> {
      const old = live(id)
      const entry: Entry = { ...old, favorite: !old.favorite, updatedAt: now() }
      await persist(entry)
      return entry
    },

    /** Copies an entry under a new id. The copy starts with no history and is not marked as recently used. */
    async duplicate(id: string): Promise<Entry> {
      const old = live(id)
      const time = now()
      const title = `${old.title} (copy)`.slice(0, LIMITS.title)
      const copy: Entry = { ...old, id: newId(), title, createdAt: time, updatedAt: time, history: [], lastAccessedAt: undefined }
      await persist(copy)
      return copy
    },

    async markAccessed(id: string): Promise<Entry> {
      const old = live(id)
      const t = now()
      if (old.lastAccessedAt !== undefined && t - old.lastAccessedAt < 60_000) return old
      const entry: Entry = { ...old, lastAccessedAt: t }
      await persist(entry)
      return entry
    },

    /** Replaces the entry with an empty tombstone, so no secret remains in storage.
     * Returns the removed entry so the UI can offer a short undo. */
    async remove(id: string): Promise<Entry> {
      const old = live(id)
      const time = now()
      void recordActivity('entry-deleted', undefined, deps.vaultKey, deps.vaultId)
      await persist({
        id: old.id,
        title: '',
        username: '',
        url: '',
        password: '',
        notes: '',
        tags: [],
        createdAt: old.createdAt,
        updatedAt: time,
        generator: old.generator,
        history: [],
        deletedAt: time,
      })
      return old
    },

    /** Puts a just-deleted entry back. Used by the short-lived undo in the UI. */
    async restore(entry: Entry): Promise<Entry> {
      const restored: Entry = { ...entry, updatedAt: now() }
      delete restored.deletedAt
      await persist(restored)
      return restored
    },
  }
}

export type VaultService = ReturnType<typeof createVaultService>
