import { useEffect, useState } from 'react'
import { secretClipboard } from './clipboard'

/**
 * Shows how long a copied secret stays on the clipboard, so the 30-second wipe is visible
 * rather than a promise in small print. Lives in the App so it works on every screen.
 */
export function ClipboardToast() {
  const [expiresAt, setExpiresAt] = useState<number | null>(null)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const clipboard = secretClipboard()
    // Take a fresh "now" with every change, so a new copy starts at 30s instead of
    // counting from a stale time until the next tick.
    setNow(Date.now())
    setExpiresAt(clipboard.expiresAt())
    return clipboard.subscribe((state) => {
      setNow(Date.now())
      setExpiresAt(state.expiresAt)
    })
  }, [])

  useEffect(() => {
    if (expiresAt === null) return
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [expiresAt])

  if (expiresAt === null) return null
  const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000))
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-3 text-center text-sm font-medium shadow-lg"
    >
      Copied. The clipboard is cleared in {seconds}s.
    </div>
  )
}
