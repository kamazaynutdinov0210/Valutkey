import { isDesktop } from '../config'

export interface Platform {
  /** Running from an installed app / Home Screen icon rather than an ordinary browser tab. */
  installed: boolean
  /** iPhone, iPad or an iPadOS device that reports itself as a Mac. */
  appleMobile: boolean
  android: boolean
}

export interface PlatformInput {
  standalone: boolean
  userAgent: string
  maxTouchPoints?: number
}

/** Pure, so the wording can be tested without a browser. */
export function isAppleMobile(userAgent: string, maxTouchPoints = 0): boolean {
  const iPhoneOrIPod = /iPhone|iPod|iPad/.test(userAgent)
  const iPadAsMac = /Macintosh/.test(userAgent) && maxTouchPoints > 1
  return iPhoneOrIPod || iPadAsMac
}

export function isAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent)
}

export function platformFrom(input: PlatformInput): Platform {
  return {
    installed: input.standalone,
    appleMobile: isAppleMobile(input.userAgent, input.maxTouchPoints),
    android: isAndroid(input.userAgent),
  }
}

/** Reads the current display mode and device family. Safe outside a browser (tests). */
export function readPlatform(): Platform {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { installed: false, appleMobile: false, android: false }
  }
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as { standalone?: boolean }).standalone === true
  return platformFrom({ standalone, userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints })
}

/**
 * What an erase changes about the installed app. Removing the icon/app is an operating-system
 * action, and the first load after an erase has no offline copy to fall back on.
 */
export function erasePlatformNote(platform: Platform): { installedNote: string | null; firstReloadNote: string | null } {
  if (isDesktop) return { installedNote: 'Erasing does not uninstall VaultKey. To remove the program too, uninstall it in Windows Settings → Apps, or delete the file if you use the version that needs no installation.', firstReloadNote: null }
  return {
    installedNote: platform.installed
      ? 'Erasing does not uninstall VaultKey. The VaultKey icon or app stays on your Home Screen or app list until you remove it there.'
      : null,
    firstReloadNote: platform.installed
      ? 'Open VaultKey with an internet connection the first time after erasing. The offline copy was removed, so an installed app opened offline may show the browser’s error page instead of VaultKey.'
      : 'Reload VaultKey with an internet connection the first time after erasing. The offline copy was removed, so VaultKey needs the network once before it works offline again.',
  }
}

/** Honest, platform-specific persistence wording. Returns null on desktop. */
export function phoneStorageNote(platform: Platform): string | null {
  if (platform.appleMobile) {
    return platform.installed
      ? 'Installed on the Home Screen. Apple treats Home Screen web apps differently from ordinary Safari tabs, but it does not publish a fixed eviction schedule. Keep an up-to-date encrypted backup.'
      : 'On iPhone and iPad, add VaultKey to the Home Screen, open it regularly, and keep an up-to-date encrypted backup. Safari may clear data for sites you have not opened recently; Apple does not publish a fixed schedule.'
  }
  if (platform.android) {
    return platform.installed
      ? 'Installed as an app. Android may still clear app storage when space runs low or the app is unused for a long time. Keep an up-to-date encrypted backup.'
      : 'On Android, installing VaultKey from the browser menu can make its storage more durable. Keep an up-to-date encrypted backup.'
  }
  return null
}

/**
 * iOS may give a Home Screen app storage separate from Safari tabs. Do not promise that
 * erasing in one place also clears the other.
 */
export function appleStorageSplitNote(platform: Platform): string | null {
  if (!platform.appleMobile) return null
  return 'Depending on the iOS version, a Home Screen app can keep storage separate from Safari tabs. If you used VaultKey in both places, erase or clear its data in both.'
}
