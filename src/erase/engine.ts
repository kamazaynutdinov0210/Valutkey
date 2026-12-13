import type { EraseMarker, EraseReason } from './marker'
import type { EraseVerification } from './verify'

export type EraseStage =
  | 'marker'
  | 'lock'
  | 'clipboard'
  | 'local-storage'
  | 'session-storage'
  | 'vault-storage'
  | 'reset-session'
  | 'cleanup'
  | 'caches'
  | 'service-worker'
  | 'verify'
  | 'finish'

export interface EraseDeps {
  now: () => number
  version: string
  marker: {
    read(): EraseMarker | null
    write(marker: EraseMarker): void
    clear(): void
  }
  lock: () => void
  clearClipboard: () => Promise<void>
  clearLocalStorage: () => void
  clearSessionStorage: () => void
  eraseVaultStorage: () => Promise<void>
  clearCaches: () => Promise<void>
  unregisterServiceWorkers: () => Promise<void>
  /** `session.init()`: reads the now-empty storage and moves the app to the first-run state. */
  resetSession: () => Promise<void>
  verify: () => Promise<EraseVerification>
  markCompleted: () => void
  cleanUrl?: () => void
  onProgress?: (stage: EraseStage) => void
  /** E2E only. Compiled out of the production bundle. */
  fault?: (stage: EraseStage) => void | Promise<void>
}

export class EraseFailure extends Error {
  stage: EraseStage
  verification?: EraseVerification
  constructor(stage: EraseStage, message: string, verification?: EraseVerification) {
    super(message)
    this.name = 'EraseFailure'
    this.stage = stage
    this.verification = verification
  }
}

/**
 * The erase sequence: mark first, lock, clear memory and settings, remove the vault database,
 * clear the app cache and service worker, start from a clean session, then read everything
 * back. Success is reported only when the verification step passes.
 */
export async function eraseAllData(deps: EraseDeps, options: { reason?: Exclude<EraseReason, 'resume'> } = {}): Promise<void> {
  const existing = deps.marker.read()
  const marker: EraseMarker = existing ?? {
    startedAt: deps.now(),
    version: deps.version,
    reason: options.reason ?? 'resume',
  }

  const step = async (stage: EraseStage, action: () => void | Promise<void>): Promise<void> => {
    deps.onProgress?.(stage)
    try {
      await deps.fault?.(stage)
      await action()
    } catch (error) {
      if (error instanceof EraseFailure) throw error
      throw new EraseFailure(stage, error instanceof Error ? error.message : String(error))
    }
  }

  // The marker must exist before anything is changed. If it cannot be written, stop here.
  await step('marker', () => deps.marker.write(marker))
  await step('lock', () => deps.lock())
  await step('clipboard', () => deps.clearClipboard())
  await step('local-storage', () => {
    try {
      deps.clearLocalStorage()
    } finally {
      // localStorage.clear() removes the marker too; put it back immediately.
      deps.marker.write(marker)
    }
  })
  await step('session-storage', () => deps.clearSessionStorage())
  await step('vault-storage', () => deps.eraseVaultStorage())
  await step('reset-session', () => deps.resetSession())
  // session.init() opens the database again, which can recreate an empty one.
  await step('cleanup', () => deps.eraseVaultStorage())
  await step('caches', () => deps.clearCaches())
  await step('service-worker', () => deps.unregisterServiceWorkers())
  await step('verify', async () => {
    const verification = await deps.verify()
    if (!verification.ok) throw new EraseFailure('verify', 'verification-failed', verification)
  })

  deps.cleanUrl?.()
  try {
    deps.markCompleted()
  } catch {
    /* the erase already succeeded; the first-run banner is optional */
  }
  deps.marker.clear()
  deps.onProgress?.('finish')
}
