export interface IdleLockOptions {
  timeoutMs: number
  onLock: () => void
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
}

/** Longest wait between two looks at the clock. A timer does not count the time a computer sleeps. */
const MAX_TICK_MS = 15_000

/**
 * Locks after `timeoutMs` without activity, measured on the wall clock. `poke()` is cheap and safe to
 * call on every tap. It checks before it records: the first touch after a night asleep must lock the
 * vault, not start a new countdown. `check()` covers phones that freeze the page in the background.
 */
export function createIdleLock(options: IdleLockOptions) {
  const now = options.now ?? Date.now
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
  const clearTimer = options.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>))
  let timeoutMs = options.timeoutMs
  let last = now()
  let timer: unknown
  let done = false

  /** Time since the last activity. If the clock was set back, counting starts again from the new time. */
  const idleMs = (): number => {
    const time = now()
    if (time < last) last = time
    return time - last
  }
  const lock = () => {
    if (done) return
    done = true
    clearTimer(timer)
    options.onLock()
  }
  const tick = () => {
    const left = timeoutMs - idleMs()
    if (left <= 0) lock()
    else timer = setTimer(tick, Math.min(left, MAX_TICK_MS))
  }
  timer = setTimer(tick, Math.min(timeoutMs, MAX_TICK_MS))

  return {
    poke(): void {
      if (done) return
      if (idleMs() >= timeoutMs) lock()
      else last = now()
    },
    check(): void {
      if (!done && idleMs() >= timeoutMs) lock()
    },
    setTimeoutMs(ms: number): void {
      timeoutMs = ms
      last = now()
      clearTimer(timer)
      if (!done) timer = setTimer(tick, Math.min(timeoutMs, MAX_TICK_MS))
    },
    stop(): void {
      done = true
      clearTimer(timer)
    },
  }
}
