/**
 * In-app scheduler for automatic encrypted backups to the already-chosen sync file.
 * It never prompts, never writes outside that file, and cannot run while locked.
 * Browsers do not guarantee execution when the app is closed, so this is best-effort
 * while VaultKey is open and unlocked.
 */

import type { AutoBackupRun } from './status'

export interface AutoBackupDeps {
  enabled(): boolean
  intervalMs(): number
  lastBackupAt(): number | null
  now(): number
  run(): Promise<void>
  checkMs?: number
  setTimer?(fn: () => void, ms: number): unknown
  clearTimer?(handle: unknown): void
  onResult?(result: AutoBackupRun): void
  describeError?(error: unknown): string
}

export function autoBackupDue(now: number, lastBackupAt: number | null, intervalMs: number): boolean {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) return false
  if (lastBackupAt === null || !Number.isFinite(lastBackupAt)) return true
  return now - lastBackupAt >= intervalMs
}

export function createAutoBackupRunner(deps: AutoBackupDeps) {
  const checkMs = deps.checkMs ?? 60_000
  const setTimer = deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms))
  const clearTimer = deps.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>))
  let timer: unknown = null
  let stopped = true
  let running = false

  const check = async (): Promise<void> => {
    if (stopped || !deps.enabled() || running) return
    if (!autoBackupDue(deps.now(), deps.lastBackupAt(), deps.intervalMs())) return
    running = true
    try {
      await deps.run()
      deps.onResult?.({ result: 'success', at: deps.now() })
    } catch (error) {
      // A failed automatic attempt must never break the unlocked session.
      // The next check can retry. Only a short plain-language result is kept locally.
      deps.onResult?.({
        result: 'error',
        at: deps.now(),
        message: deps.describeError ? deps.describeError(error) : 'Something went wrong. Please try again.',
      })
    } finally {
      running = false
    }
  }

  return {
    check,
    start(): void {
      if (!stopped) return
      stopped = false
      void check()
      timer = setTimer(() => void check(), checkMs)
    },
    stop(): void {
      stopped = true
      if (timer !== null) clearTimer(timer)
      timer = null
    },
  }
}
