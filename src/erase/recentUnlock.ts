/**
 * The unlocked key is never persisted, but a tab can stay unlocked for a while. Erasing is
 * destructive, so the unlocked entry point asks for the master password again when this
 * in-memory timestamp is older than the re-authentication window.
 */
export const REAUTH_WINDOW_MS = 2 * 60_000

let unlockedAt: number | null = null

export function markRecentlyUnlocked(now: number = Date.now()): void {
  unlockedAt = now
}

export function clearRecentUnlock(): void {
  unlockedAt = null
}

export function isRecentlyUnlocked(now: number = Date.now()): boolean {
  return unlockedAt !== null && now - unlockedAt <= REAUTH_WINDOW_MS
}

export function recentUnlockAgeMs(now: number = Date.now()): number | null {
  return unlockedAt === null ? null : Math.max(0, now - unlockedAt)
}
