import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAutoLockMinutes, getClipboardSeconds, getSessionLimitHours, setClipboardSeconds, setSessionLimitHours } from '../../src/ui/prefs'

const saved = new Map<string, string>()
beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) }))
afterEach(() => { vi.unstubAllGlobals(); saved.clear() })

describe('settings that affect security', () => {
  it('start with safe values', () => {
    expect([getAutoLockMinutes(), getSessionLimitHours(), getClipboardSeconds()]).toEqual([5, 12, 30])
  })
  it('keep a choice, including "no limit"', () => {
    setSessionLimitHours(0); setClipboardSeconds(10)
    expect([getSessionLimitHours(), getClipboardSeconds()]).toEqual([0, 10])
  })
  it.each(['', '-1', 'Infinity', '999999', 'abc'])('ignore a saved value that was never offered: %j', (value) => {
    for (const key of ['vk.autoLockMinutes', 'vk.sessionLimitHours', 'vk.clipboardSeconds']) saved.set(key, value)
    expect([getAutoLockMinutes(), getSessionLimitHours(), getClipboardSeconds()]).toEqual([5, 12, 30])
  })
})
