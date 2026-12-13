import { beforeEach, describe, expect, it } from 'vitest'
import {
  REAUTH_WINDOW_MS,
  clearRecentUnlock,
  isRecentlyUnlocked,
  markRecentlyUnlocked,
  recentUnlockAgeMs,
} from '../../src/erase/recentUnlock'

describe('recent unlock for destructive actions', () => {
  beforeEach(() => clearRecentUnlock())

  it('is false until this tab has unlocked', () => {
    expect(isRecentlyUnlocked(0)).toBe(false)
    expect(recentUnlockAgeMs(0)).toBeNull()
  })

  it('is true inside the window and false after it', () => {
    markRecentlyUnlocked(1_000)
    expect(isRecentlyUnlocked(1_000)).toBe(true)
    expect(isRecentlyUnlocked(1_000 + REAUTH_WINDOW_MS)).toBe(true)
    expect(isRecentlyUnlocked(1_001 + REAUTH_WINDOW_MS)).toBe(false)
    expect(recentUnlockAgeMs(1_500)).toBe(500)
  })

  it('can be cleared when the vault locks', () => {
    markRecentlyUnlocked(1_000)
    clearRecentUnlock()
    expect(isRecentlyUnlocked(1_000)).toBe(false)
  })
})
