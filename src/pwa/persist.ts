import {
  estimateStorageWith,
  readPersistenceRecord,
  readPersistedWith,
  recordPersistence,
  requestPersistenceWith,
  type PersistenceResult,
  type StorageEstimate,
} from './persistence'

export async function isPersisted(): Promise<boolean> {
  return (await readPersistedWith(navigator.storage)) ?? false
}

/** true/false when the browser can tell us; null when it cannot. */
export async function persistenceState(): Promise<boolean | null> {
  return readPersistedWith(navigator.storage)
}

/** Asks the browser not to clear our data when space is low. It may say no; that is fine. */
export async function requestPersistence(): Promise<PersistenceResult> {
  const result = await requestPersistenceWith(navigator.storage)
  recordPersistence(result)
  return result
}

/**
 * Called after setup or the first backup, never on page load. It asks once and records the
 * answer; the app works the same either way.
 */
export async function ensurePersistenceRequested(): Promise<PersistenceResult> {
  const recorded = readPersistenceRecord()
  if (recorded) return recorded.result
  return requestPersistence()
}

export async function storageEstimate(): Promise<StorageEstimate | null> {
  return estimateStorageWith(navigator.storage)
}
