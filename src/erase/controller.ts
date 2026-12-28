import { isDesktop } from '../config'
import { notifyDeviceErased } from '../vault/instance'
import { browserEraseDeps } from './browser'
import { eraseAllData, EraseFailure } from './engine'
import { eraseStore } from './eraseStore'
import type { EraseReason } from './marker'

interface LocksLike {
  request(name: string, options: { mode: 'exclusive' }, callback: () => Promise<void>): Promise<void>
}

let inFlight: Promise<void> | null = null

const byHand = isDesktop ? 'close VaultKey and delete its folder, as described below' : 'clear this site’s data in your browser settings'

function failureMessage(failure: EraseFailure): string {
  if (failure.stage === 'verify') {
    return `VaultKey couldn’t confirm that everything was erased. Some data may remain. Try again, or ${byHand}.`
  }
  if (failure.stage === 'vault-storage' || failure.stage === 'marker') {
    return `VaultKey couldn’t start or finish deleting the saved vault. Nothing has been reported as erased. Try again, or ${byHand}.`
  }
  return `The erase did not finish. Some data may already be gone. Try again to finish, or ${byHand}.`
}

/**
 * Runs the erase once per tab, and at most once at a time. The marker and the Web Locks API
 * (where available) keep two tabs from interleaving the destructive steps.
 */
export function runErase(reason: EraseReason = 'resume'): Promise<void> {
  if (inFlight) return inFlight
  const deps = browserEraseDeps()
  deps.onProgress = (stage) => eraseStore.set({ status: 'running', stage })
  eraseStore.set({ status: 'running', stage: 'marker' })

  const run = async (): Promise<void> => {
    try {
      await eraseAllData(deps, reason === 'resume' ? {} : { reason })
      try {
        notifyDeviceErased()
      } catch {
        /* another tab may be closed or the browser may not support BroadcastChannel */
      }
      eraseStore.set({ status: 'done', at: Date.now() })
    } catch (error) {
      const failure =
        error instanceof EraseFailure
          ? error
          : new EraseFailure('vault-storage', error instanceof Error ? error.message : String(error))
      eraseStore.set({
        status: 'failed',
        stage: failure.stage,
        message: failureMessage(failure),
        verification: failure.verification,
      })
    }
  }

  const locks = typeof navigator === 'undefined' ? undefined : (navigator as unknown as { locks?: LocksLike }).locks
  const granted = locks ? locks.request('vaultkey-erase', { mode: 'exclusive' }, run) : run()
  // If the lock request itself fails, still attempt the erase in this tab.
  const started = granted.then(() => undefined, run).then(() => undefined)
  inFlight = started.finally(() => {
    inFlight = null
  })
  return inFlight
}

export function retryErase(): Promise<void> {
  return runErase('resume')
}
