type Cleanup = () => void | Promise<void>

let remoteLockCleanup: Cleanup | undefined

/** UI-owned cleanup (for example clipboard wiping) registered for cross-tab locks. */
export function setRemoteLockCleanup(cleanup: Cleanup | undefined): void {
  remoteLockCleanup = cleanup
}

/** Runs the registered cleanup without blocking the lock itself. */
export function runRemoteLockCleanup(): void {
  try {
    void Promise.resolve(remoteLockCleanup?.()).catch(() => undefined)
  } catch {
    /* cleanup must never prevent a lock */
  }
}
