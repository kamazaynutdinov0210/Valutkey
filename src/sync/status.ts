import { createStore, type Store } from '../pwa/store'
import { readMeta, writeMeta } from '../vault/storage'

export interface SyncStatus {
  lastAttemptAt: number | null
  lastSuccessAt: number | null
  lastError?: string
}

const KEY = 'syncStatus'

export function createSyncStatusStore(initial: SyncStatus = { lastAttemptAt: null, lastSuccessAt: null }): Store<SyncStatus> & { load: () => Promise<void>; save: () => Promise<void> } {
  const store = createStore<SyncStatus>(initial)
  return {
    ...store,
    async load() {
      const v = await readMeta<SyncStatus>(KEY)
      if (v) store.set(v)
    },
    async save() {
      await writeMeta(KEY, store.get())
    },
  }
}