/**
 * Device-local, non-secret backup status shown in Settings.
 * It holds only timestamps and a short plain-language result: no vault contents,
 * passwords, file paths, or secrets.
 */

export type AutoBackupResult = 'success' | 'error'

export interface AutoBackupRun {
  result: AutoBackupResult
  at: number
  message?: string
}

export interface BackupStatusInput {
  enabled: boolean
  now: number
  lastBackupAt: number | null
  intervalHours: number
  lastAutoBackup: AutoBackupRun | null
}

export interface BackupStatusText {
  lastBackup: string
  nextBackup: string
  lastScheduled: string
}

const HOUR_MS = 3_600_000
const MAX_STATUS_MESSAGE = 200

/** When the next automatic backup is due, or null when no valid interval is configured. */
export function nextBackupAt(now: number, lastBackupAt: number | null, intervalHours: number): number | null {
  if (!Number.isFinite(intervalHours) || intervalHours <= 0) return null
  if (lastBackupAt === null || !Number.isFinite(lastBackupAt)) return now
  return lastBackupAt + intervalHours * HOUR_MS
}

/** Accept only the small, safe shape this app writes from localStorage. */
export function normalizeAutoBackupRun(value: unknown): AutoBackupRun | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (raw.result !== 'success' && raw.result !== 'error') return null
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at) || raw.at <= 0) return null
  const trimmed = typeof raw.message === 'string' ? raw.message.trim().slice(0, MAX_STATUS_MESSAGE) : ''
  return { result: raw.result, at: raw.at, message: trimmed || undefined }
}

/** Format status for the Settings panel. A custom formatter keeps tests locale-independent. */
export function formatBackupStatus(input: BackupStatusInput, formatTime: (ts: number) => string): BackupStatusText {
  const validLast = input.lastBackupAt !== null && Number.isFinite(input.lastBackupAt) && input.lastBackupAt > 0
  const lastBackup = validLast ? formatTime(input.lastBackupAt as number) : 'Not yet on this device'

  let nextBackup: string
  if (!input.enabled) {
    nextBackup = 'Off'
  } else {
    const due = nextBackupAt(input.now, input.lastBackupAt, input.intervalHours)
    if (due === null) nextBackup = 'Not scheduled'
    else if (due <= input.now) nextBackup = 'Due now; VaultKey will try while it is open and unlocked'
    else nextBackup = formatTime(due)
  }

  let lastScheduled = 'No automatic backup has run yet'
  if (input.lastAutoBackup) {
    const run = input.lastAutoBackup
    const when = formatTime(run.at)
    lastScheduled = run.result === 'success'
      ? `Succeeded ${when}`
      : `Failed ${when}: ${run.message || 'Something went wrong. Please try again.'}`
  }

  return { lastBackup, nextBackup, lastScheduled }
}
