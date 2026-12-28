import { HERE, isDesktop } from '../config'

export type PersistenceResult = 'granted' | 'denied' | 'unsupported'

export interface StorageManagerLike {
  persisted?(): Promise<boolean>
  persist?(): Promise<boolean>
  estimate?(): Promise<{ usage?: number; quota?: number }>
}

export interface PersistenceRecord {
  result: PersistenceResult
  at: number
}

export interface StorageEstimate {
  usage: number | null
  quota: number | null
}

export const PERSISTENCE_KEY = 'vk.persistence'
export const STALE_BACKUP_DAYS = 7

export interface RecordStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const defaultStorage = (): RecordStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readPersistenceRecord(storage: RecordStorage | null = defaultStorage()): PersistenceRecord | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(PERSISTENCE_KEY)
    if (raw === null) return null
    const value = JSON.parse(raw) as Partial<PersistenceRecord>
    if (value.result !== 'granted' && value.result !== 'denied' && value.result !== 'unsupported') return null
    if (typeof value.at !== 'number' || !Number.isFinite(value.at)) return null
    return { result: value.result, at: value.at }
  } catch {
    return null
  }
}

export function recordPersistence(
  result: PersistenceResult,
  now: number = Date.now(),
  storage: RecordStorage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(PERSISTENCE_KEY, JSON.stringify({ result, at: now } satisfies PersistenceRecord))
  } catch {
    /* preference only */
  }
}

export async function requestPersistenceWith(manager: StorageManagerLike | undefined): Promise<PersistenceResult> {
  if (!manager?.persist) return 'unsupported'
  try {
    return (await manager.persist()) ? 'granted' : 'denied'
  } catch {
    return 'denied'
  }
}

/** true/false when the browser can tell us; null when it cannot answer at all. */
export async function readPersistedWith(manager: StorageManagerLike | undefined): Promise<boolean | null> {
  if (!manager?.persisted) return null
  try {
    return await manager.persisted()
  } catch {
    return null
  }
}

export async function estimateStorageWith(manager: StorageManagerLike | undefined): Promise<StorageEstimate | null> {
  if (!manager?.estimate) return null
  try {
    const estimate = await manager.estimate()
    return {
      usage: typeof estimate.usage === 'number' ? estimate.usage : null,
      quota: typeof estimate.quota === 'number' ? estimate.quota : null,
    }
  } catch {
    return null
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return 'unknown'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`
}

export function estimateWarning(estimate: StorageEstimate | null): string | null {
  if (!estimate || estimate.usage === null || estimate.quota === null || estimate.quota <= 0) return null
  const ratio = estimate.usage / estimate.quota
  if (ratio < 0.8) return null
  return `VaultKey is using ${formatBytes(estimate.usage)} of the ${formatBytes(estimate.quota)} ${HERE} allows. When space runs low, saved data may be lost. Free some space and keep an up-to-date backup.`
}

export interface PersistenceAdvice {
  summary: string
  strongBackupWarning: boolean
}

/**
 * Honest wording: persistent storage is a request, not a promise, and the app cannot detect a
 * silent eviction later. The warning is stronger when no recent backup is recorded.
 */
export function describePersistence(
  granted: boolean | null,
  record: PersistenceRecord | null,
  lastBackupAt: number | null,
  now: number = Date.now(),
): PersistenceAdvice {
  if (isDesktop) {
    return {
      summary: 'Your vault is in your Windows user folder, under AppData\\Roaming\\VaultKey. A broken disk, a reset of Windows or a cleaning tool can remove it, and only a backup brings it back.',
      strongBackupWarning: lastBackupAt === null || now - lastBackupAt >= STALE_BACKUP_DAYS * 86_400_000,
    }
  }
  const stale = lastBackupAt === null || now - lastBackupAt >= STALE_BACKUP_DAYS * 86_400_000
  if (granted === true) {
    return {
      summary:
        'Your browser has granted persistent storage. It is less likely to clear VaultKey’s data when space is low, but this is not a guarantee. Keep an up-to-date backup.',
      strongBackupWarning: false,
    }
  }
  if (granted === false) {
    return {
      summary:
        'Your browser has not granted persistent storage. It may clear VaultKey’s data when space is low, or after you have not opened the app for a while. Installing VaultKey helps. Keep an up-to-date backup.',
      strongBackupWarning: stale,
    }
  }
  if (record?.result === 'unsupported') {
    return {
      summary: 'This browser cannot report or grant persistent storage. Keep an up-to-date backup, and do not rely on this browser as your only copy.',
      strongBackupWarning: stale,
    }
  }
  return {
    summary:
      'VaultKey cannot tell whether this browser has protected its saved data. Your browser may clear it when space is low or after a long time unused. Keep an up-to-date backup.',
    strongBackupWarning: stale,
  }
}
