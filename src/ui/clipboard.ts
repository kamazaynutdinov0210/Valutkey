export const CLIPBOARD_CLEAR_MS = 30_000

export interface ClipboardLike {
  writeText(text: string): Promise<void>
}

export interface CleanerDeps {
  clipboard: ClipboardLike
  delayMs?: number
  setTimer?: (fn: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
  now?: () => number
}

/**
 * Copies a secret and overwrites the clipboard after a delay. We never read the clipboard
 * (that triggers permission prompts), so if the person copies something else from another
 * app within the window it is overwritten too. Clearing only works while the app is open.
 */
/** When the copied secret will be wiped, so the UI can show a real countdown. */
export interface ClipboardState {
  expiresAt: number | null
}

export function createClipboardCleaner(deps: CleanerDeps) {
  const delayMs = deps.delayMs ?? CLIPBOARD_CLEAR_MS
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms))
  const clearTimer = deps.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>))
  const now = deps.now ?? (() => Date.now())
  const listeners = new Set<(state: ClipboardState) => void>()
  let timer: unknown
  let pending = false
  let expiresAt: number | null = null

  const emit = () => {
    const state: ClipboardState = { expiresAt }
    for (const listener of listeners) listener(state)
  }

  const wipe = async () => {
    pending = false
    expiresAt = null
    emit()
    try {
      await deps.clipboard.writeText('')
    } catch {
      /* the browser refused (page not focused); nothing more we can do */
    }
  }

  return {
    async copy(text: string): Promise<void> {
      await deps.clipboard.writeText(text)
      if (pending) clearTimer(timer)
      pending = true
      expiresAt = now() + delayMs
      emit()
      timer = setTimer(() => void wipe(), delayMs)
    },
    /** Called when the vault locks. */
    async clearNow(): Promise<void> {
      if (!pending) return
      clearTimer(timer)
      await wipe()
    },
    isPending: (): boolean => pending,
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
  shared ??= createClipboardCleaner({ clipboard: navigator.clipboard })
  return shared
}
