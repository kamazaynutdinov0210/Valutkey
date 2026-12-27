import { getClipboardSeconds } from './prefs'

export const CLIPBOARD_CLEAR_MS = 30_000

export interface ClipboardLike {
  writeText(text: string): Promise<void>
}

export interface CleanerDeps {
  clipboard: ClipboardLike
  /** How long a copy stays. Read at each copy, so a changed setting counts from the next one. */
  delayMs?: () => number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
  now?: () => number
  /** Calls `retry` once the page is focused or visible again; returns a function that stops listening. */
  onReturn?: (retry: () => void) => () => void
}

/** Browsers refuse clipboard writes while the page is not focused, so a failed wipe waits for the person to come back. */
function onPageReturn(retry: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined
  const onFocus = () => retry()
  const onVisible = () => {
    if (document.visibilityState === 'visible') retry()
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisible)
  }
}

/** When the copied secret will be wiped, so the UI can show a real countdown. */
export interface ClipboardState {
  expiresAt: number | null
}

/**
 * Copies a secret and overwrites the clipboard after a delay. We never read the clipboard
 * (that triggers permission prompts), so if the person copies something else from another
 * app within the window it is overwritten too. Clearing only works while the app is open.
 */
export function createClipboardCleaner(deps: CleanerDeps) {
  const delay = deps.delayMs ?? (() => CLIPBOARD_CLEAR_MS)
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
  const clearTimer = deps.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>))
  const now = deps.now ?? (() => Date.now())
  const onReturn = deps.onReturn ?? onPageReturn
  const listeners = new Set<(state: ClipboardState) => void>()
  let timer: unknown
  let pending = false
  let expiresAt: number | null = null
  let stopRetry: (() => void) | null = null

  const cancelRetry = () => {
    stopRetry?.()
    stopRetry = null
  }

  const emit = () => {
    const state: ClipboardState = { expiresAt }
    for (const listener of listeners) listener(state)
  }

  const wipe = async () => {
    pending = false
    expiresAt = null
    emit()
    cancelRetry()
    try {
      await deps.clipboard.writeText('')
    } catch {
      // The browser refused, usually because the person switched to another app to paste.
      // The secret is still on the clipboard: wipe it as soon as they come back.
      if (!pending && !stopRetry) stopRetry = onReturn(() => void wipe())
    }
  }

  return {
    async copy(text: string): Promise<void> {
      await deps.clipboard.writeText(text)
      cancelRetry() // the old secret was just overwritten
      if (pending) clearTimer(timer)
      pending = true
      const delayMs = delay()
      expiresAt = now() + delayMs
      emit()
      timer = setTimer(() => void wipe(), delayMs)
    },
    /** Called when the vault locks. */
    async clearNow(): Promise<void> {
      if (!pending && !stopRetry) return
      clearTimer(timer)
      await wipe()
    },
    isPending: (): boolean => pending,
    /** True while a refused wipe is waiting for the page to be focused again. */
    isRetryPending: (): boolean => stopRetry !== null,
    expiresAt: (): number | null => expiresAt,
    /** Listen for copies and wipes. Returns an unsubscribe function. */
    subscribe(listener: (state: ClipboardState) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

let shared: ReturnType<typeof createClipboardCleaner> | undefined
export function secretClipboard() {
  // The Windows app can empty the clipboard while another window is in front; a page may not.
  const clipboard: ClipboardLike = { writeText: (text) => (text === '' && window.vaultkeyDesktop ? window.vaultkeyDesktop.clearClipboard() : navigator.clipboard.writeText(text)) }
  shared ??= createClipboardCleaner({ clipboard, delayMs: () => getClipboardSeconds() * 1000 })
  return shared
}
