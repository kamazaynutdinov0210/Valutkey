/**
 * A non-secret marker that survives a reload. It is written before any destructive step, so
 * the next load knows to finish the erase before showing anything else. It contains no vault
 * data, password, key or entry.
 */
export const ERASE_MARKER_KEY = 'vk.eraseInProgress'

export type EraseReason = 'settings' | 'lock-screen' | 'resume'

export interface EraseMarker {
  startedAt: number
  version: string
  reason: EraseReason
}

export interface MarkerStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const defaultStorage = (): MarkerStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** Reads the marker. A malformed value is ignored: it must never cause an erase by accident. */
export function readEraseMarker(storage: MarkerStorage | null = defaultStorage()): EraseMarker | null {
  if (!storage) return null
  let raw: string | null
  try {
    raw = storage.getItem(ERASE_MARKER_KEY)
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    const value = JSON.parse(raw) as Partial<EraseMarker>
    if (typeof value.startedAt !== 'number' || !Number.isFinite(value.startedAt)) return null
    if (typeof value.version !== 'string') return null
    if (value.reason !== 'settings' && value.reason !== 'lock-screen' && value.reason !== 'resume') return null
    return { startedAt: value.startedAt, version: value.version, reason: value.reason }
  } catch {
    return null
  }
}

export function writeEraseMarker(marker: EraseMarker, storage: MarkerStorage | null = defaultStorage()): void {
  if (!storage) throw new Error('storage-unavailable')
  storage.setItem(ERASE_MARKER_KEY, JSON.stringify(marker))
}

export function clearEraseMarker(storage: MarkerStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(ERASE_MARKER_KEY)
  } catch {
    /* nothing else we can do */
  }
}
