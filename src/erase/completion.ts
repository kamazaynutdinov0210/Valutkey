/**
 * A tiny non-secret hint that a successful erase happened on this origin. It powers the
 * first-run banner. It is cleared when the person starts using VaultKey again.
 */
export const ERASE_COMPLETED_KEY = 'vk.eraseCompletedAt'

export interface CompletionStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const defaultStorage = (): CompletionStorage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readEraseCompletedAt(storage: CompletionStorage | null = defaultStorage()): number | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(ERASE_COMPLETED_KEY)
    if (raw === null) return null
    const value = Number(raw)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

export function markEraseCompleted(now: number = Date.now(), storage: CompletionStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(ERASE_COMPLETED_KEY, String(now))
  } catch {
    /* the erase still succeeded; the banner is a convenience */
  }
}

export function clearEraseCompleted(storage: CompletionStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(ERASE_COMPLETED_KEY)
  } catch {
    /* ignore */
  }
}
