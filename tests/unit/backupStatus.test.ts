import { describe, expect, it } from 'vitest'
import { formatBackupStatus, nextBackupAt, normalizeAutoBackupRun } from '../../src/sync/status'

const T = Date.UTC(2026, 0, 2, 3, 4, 5)
const HOUR = 3_600_000
const iso = (ts: number) => new Date(ts).toISOString()

describe('local backup status', () => {
  it('computes the next automatic backup time from the last successful backup', () => {
    expect(nextBackupAt(T, null, 6)).toBe(T)
    expect(nextBackupAt(T, T, 6)).toBe(T + 6 * HOUR)
    expect(nextBackupAt(T, T, 0)).toBeNull()
    expect(nextBackupAt(T, Number.NaN, 6)).toBe(T)
  })

  it('formats a saved backup, the next time, and a successful scheduled run', () => {
    const text = formatBackupStatus({
      enabled: true,
      now: T,
      lastBackupAt: T,
      intervalHours: 6,
      lastAutoBackup: { result: 'success', at: T },
    }, iso)

    expect(text.lastBackup).toBe(iso(T))
    expect(text.nextBackup).toBe(iso(T + 6 * HOUR))
    expect(text.lastScheduled).toBe(`Succeeded ${iso(T)}`)
  })

  it('says a backup is due now when this device has never saved one', () => {
    const text = formatBackupStatus({
      enabled: true,
      now: T,
      lastBackupAt: null,
      intervalHours: 24,
      lastAutoBackup: null,
    }, iso)

    expect(text.lastBackup).toBe('Not yet on this device')
    expect(text.nextBackup).toContain('Due now')
    expect(text.lastScheduled).toBe('No automatic backup has run yet')
  })

  it('says when automatic backups are off and shows plain-language failures', () => {
    const text = formatBackupStatus({
      enabled: false,
      now: T,
      lastBackupAt: T,
      intervalHours: 6,
      lastAutoBackup: { result: 'error', at: T, message: 'The chosen sync file is not available.' },
    }, iso)

    expect(text.nextBackup).toBe('Off')
    expect(text.lastScheduled).toBe(`Failed ${iso(T)}: The chosen sync file is not available.`)
  })

  it('normalizes only short, safe stored results', () => {
    const longMessage = `  ${'x'.repeat(250)}  `
    const run = normalizeAutoBackupRun({ result: 'error', at: T, message: longMessage })
    expect(run).toEqual({ result: 'error', at: T, message: 'x'.repeat(200) })

    expect(normalizeAutoBackupRun({ result: 'success', at: T })).toEqual({ result: 'success', at: T, message: undefined })
    expect(normalizeAutoBackupRun({ result: 'other', at: T })).toBeNull()
    expect(normalizeAutoBackupRun({ result: 'success', at: 0 })).toBeNull()
    expect(normalizeAutoBackupRun(null)).toBeNull()
  })
})
