import { describe, expect, it } from 'vitest'
import {
  appleStorageSplitNote,
  erasePlatformNote,
  isAndroid,
  isAppleMobile,
  phoneStorageNote,
  platformFrom,
  readPlatform,
} from '../../src/pwa/platform'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

describe('device family detection', () => {
  it('recognises iPhone, iPad and an iPadOS device that reports itself as a Mac', () => {
    expect(isAppleMobile(IPHONE)).toBe(true)
    expect(isAppleMobile(IPAD)).toBe(true)
    expect(isAppleMobile(MAC, 5)).toBe(true)
    expect(isAppleMobile(MAC, 0)).toBe(false)
  })

  it('recognises Android without treating desktop Linux as Android', () => {
    expect(isAndroid(ANDROID)).toBe(true)
    expect(isAndroid('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36')).toBe(false)
    expect(isAndroid(WINDOWS)).toBe(false)
  })

  it('combines display mode and device family', () => {
    expect(platformFrom({ standalone: true, userAgent: IPHONE })).toEqual({ installed: true, appleMobile: true, android: false })
    expect(platformFrom({ standalone: false, userAgent: ANDROID })).toEqual({ installed: false, appleMobile: false, android: true })
    expect(platformFrom({ standalone: false, userAgent: WINDOWS })).toEqual({ installed: false, appleMobile: false, android: false })
  })

  it('returns a safe desktop default outside a browser', () => {
    expect(readPlatform()).toEqual({ installed: false, appleMobile: false, android: false })
  })
})

describe('erase wording for an installed app', () => {
  it('says the icon/app remains and the first load needs the network', () => {
    const note = erasePlatformNote({ installed: true, appleMobile: true, android: false })
    expect(note.installedNote).toContain('does not uninstall VaultKey')
    expect(note.installedNote).toContain('Home Screen')
    expect(note.firstReloadNote).toContain('internet connection')
    expect(note.firstReloadNote).toContain('error page')
  })

  it('uses reload wording in an ordinary browser tab', () => {
    const note = erasePlatformNote({ installed: false, appleMobile: false, android: false })
    expect(note.installedNote).toBeNull()
    expect(note.firstReloadNote).toContain('Reload VaultKey')
    expect(note.firstReloadNote).not.toContain('error page')
  })
})

describe('phone storage wording', () => {
  it('is honest about iPhone/iPad with and without an installed app', () => {
    const installed = phoneStorageNote({ installed: true, appleMobile: true, android: false })
    const tab = phoneStorageNote({ installed: false, appleMobile: true, android: false })
    expect(installed).toContain('Home Screen')
    expect(installed).toContain('does not publish a fixed eviction schedule')
    expect(tab).toContain('add VaultKey to the Home Screen')
    expect(tab).toContain('Apple does not publish a fixed schedule')
  })

  it('mentions Android but not a fixed schedule', () => {
    expect(phoneStorageNote({ installed: true, appleMobile: false, android: true })).toContain('Android may still clear app storage')
    expect(phoneStorageNote({ installed: false, appleMobile: false, android: true })).toContain('installing VaultKey')
  })

  it('stays quiet on desktop', () => {
    expect(phoneStorageNote({ installed: false, appleMobile: false, android: false })).toBeNull()
  })

  it('warns that iOS may keep Home Screen and Safari storage apart', () => {
    const split = appleStorageSplitNote({ installed: true, appleMobile: true, android: false })
    expect(split).toContain('separate from Safari tabs')
    expect(appleStorageSplitNote({ installed: false, appleMobile: false, android: true })).toBeNull()
  })
})
