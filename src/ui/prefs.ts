// Non-secret preferences. localStorage is fine here: nothing in it can open the vault.
import { defaultSettings, parseSettings, type GeneratorSettings } from '../generator'
import { normalizeAutoBackupRun, type AutoBackupRun } from '../sync/status'

export type ThemePref = 'system' | 'light' | 'dark'
export const THEME_OPTIONS: readonly (readonly [ThemePref, string])[] = [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match my device']]
export const AUTO_LOCK_CHOICES = [1, 2, 5, 10, 15] as const
export const CLIPBOARD_CHOICES = [10, 20, 30, 60, 90] as const
/** Hours after unlocking when the vault locks even if it is in use. 0 is no limit. */
export const SESSION_LIMIT_CHOICES = [1, 4, 12, 0] as const
export const AUTO_BACKUP_INTERVALS = [6, 12, 24, 72] as const
const DEFAULT_AUTO_LOCK_MINUTES = 5
const DEFAULT_CLIPBOARD_SECONDS = 30
const DEFAULT_SESSION_LIMIT_HOURS = 12
const DEFAULT_AUTO_BACKUP_HOURS = 24

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode: preference just won't persist */
  }
}

export const getAutoLockMinutes = (): number => readChoice('vk.autoLockMinutes', AUTO_LOCK_CHOICES, DEFAULT_AUTO_LOCK_MINUTES)
export const setAutoLockMinutes = (minutes: number): void => write('vk.autoLockMinutes', String(minutes))

/** A saved number, if it is one of the choices offered. Anything else counts as not set. */
function readChoice(key: string, choices: readonly number[], fallback: number): number {
  const raw = read(key)
  return raw !== null && raw !== '' && choices.includes(Number(raw)) ? Number(raw) : fallback
}
export const getClipboardSeconds = (): number => readChoice('vk.clipboardSeconds', CLIPBOARD_CHOICES, DEFAULT_CLIPBOARD_SECONDS)
export const setClipboardSeconds = (seconds: number): void => write('vk.clipboardSeconds', String(seconds))
export const getSessionLimitHours = (): number => readChoice('vk.sessionLimitHours', SESSION_LIMIT_CHOICES, DEFAULT_SESSION_LIMIT_HOURS)
export const setSessionLimitHours = (hours: number): void => write('vk.sessionLimitHours', String(hours))

/** Fewer movements than the device asks for. A device that asks for less motion always gets it. */
export const getReduceMotion = (): boolean => read('vk.motion') === 'reduce'
export function setReduceMotion(on: boolean): void {
  write('vk.motion', on ? 'reduce' : 'system')
  applyMotion(on)
}
export function applyMotion(reduce: boolean): void {
  if (reduce) document.documentElement.setAttribute('data-motion', 'reduce')
  else document.documentElement.removeAttribute('data-motion')
}

/** The generator settings new items start with. They describe a password; they are not one. */
export function getGeneratorDefault(): GeneratorSettings {
  try {
    return parseSettings(JSON.parse(read('vk.generator') ?? ''))
  } catch {
    return defaultSettings('password')
  }
}
export const setGeneratorDefault = (settings: GeneratorSettings): void => write('vk.generator', JSON.stringify(settings))

export function getTheme(): ThemePref {
  const v = read('vk.theme')
  return v === 'light' || v === 'dark' ? v : 'system'
}
export function setTheme(theme: ThemePref): void {
  write('vk.theme', theme)
  applyTheme(theme)
}
/** "system" removes the override, so the device setting (and no JavaScript) decides. */
export function applyTheme(theme: ThemePref): void {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
}

export const getNotifyEnabled = (): boolean => read('vk.notify') === '1'
export const setNotifyEnabled = (on: boolean): void => write('vk.notify', on ? '1' : '0')
export const getLastNotifiedDay = (): string | null => read('vk.lastNotifiedDay')
export const setLastNotifiedDay = (day: string): void => write('vk.lastNotifiedDay', day)

export const getBackgroundEnabled = (): boolean => read('vk.background') === '1'
export const setBackgroundEnabled = (on: boolean): void => write('vk.background', on ? '1' : '0')

/** When the last encrypted backup was saved on this device (ms), or null. Non-secret. */
export function getLastBackupAt(): number | null {
  const n = Number(read('vk.lastBackupAt'))
  return Number.isFinite(n) && n > 0 ? n : null
}
export const setLastBackupAt = (ts: number): void => write('vk.lastBackupAt', String(ts))

/** Opt-in automatic backup to the chosen sync file. Runs only while the app is open and unlocked. */
export const getAutoBackupEnabled = (): boolean => read('vk.autoBackup') === '1'
export const setAutoBackupEnabled = (on: boolean): void => write('vk.autoBackup', on ? '1' : '0')

export const getAutoBackupIntervalHours = (): number => readChoice('vk.autoBackupHours', AUTO_BACKUP_INTERVALS, DEFAULT_AUTO_BACKUP_HOURS)
export const setAutoBackupIntervalHours = (hours: number): void => write('vk.autoBackupHours', String(hours))

/** Last automatic-backup attempt, kept locally as a short result only. */
export function getAutoBackupRun(): AutoBackupRun | null {
  try {
    const raw = read('vk.autoBackupRun')
    return raw ? normalizeAutoBackupRun(JSON.parse(raw)) : null
  } catch {
    return null
  }
}
export function setAutoBackupRun(run: AutoBackupRun): void {
  const safe = normalizeAutoBackupRun(run)
  if (safe) write('vk.autoBackupRun', JSON.stringify(safe))
}
