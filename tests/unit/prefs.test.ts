import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetOldTheme, getAutoLockMinutes, getClipboardSeconds, getNarrowSidebar, getSessionLimitHours, setClipboardSeconds, setNarrowSidebar, setSessionLimitHours } from '../../src/ui/prefs'

const saved = new Map<string, string>()
beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) }))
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

describe('how the app looks', () => {
  it('forgets a theme an older version saved, and nothing else', () => {
    saved.set('vk.theme', 'light'); saved.set('vk.motion', 'reduce')
    forgetOldTheme()
    expect([...saved]).toEqual([['vk.motion', 'reduce']])
  })
  it('remembers a sidebar choice, and has none to begin with', () => {
    expect(getNarrowSidebar()).toBeNull()
    setNarrowSidebar(true)
    expect(getNarrowSidebar()).toBe(true)
    setNarrowSidebar(false)
    expect(getNarrowSidebar()).toBe(false)
  })
})
