// Non-secret preferences. localStorage is fine here: nothing in it can open the vault.
import { normalizeAutoBackupRun, type AutoBackupRun } from '../sync/status'

export type ThemePref = 'system' | 'light' | 'dark'
export const AUTO_LOCK_CHOICES = [1, 2, 5, 10, 15] as const
export const AUTO_BACKUP_INTERVALS = [6, 12, 24, 72] as const
const DEFAULT_AUTO_LOCK_MINUTES = 5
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

export function getAutoLockMinutes(): number {
  const n = Number(read('vk.autoLockMinutes'))
  return (AUTO_LOCK_CHOICES as readonly number[]).includes(n) ? n : DEFAULT_AUTO_LOCK_MINUTES
}
export const setAutoLockMinutes = (minutes: number): void => write('vk.autoLockMinutes', String(minutes))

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

export function getAutoBackupIntervalHours(): number {
  const n = Number(read('vk.autoBackupHours'))
  return (AUTO_BACKUP_INTERVALS as readonly number[]).includes(n) ? n : DEFAULT_AUTO_BACKUP_HOURS
}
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
