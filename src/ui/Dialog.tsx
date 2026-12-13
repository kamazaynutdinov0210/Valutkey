import { useEffect, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'

/** A native modal dialog: Escape closes it, focus moves inside on open, and returns on close. */
export function Dialog({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d || !open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!d.open) d.showModal()
    // [data-autofocus] wins when a dialog has several controls.
    const target = d.querySelector<HTMLElement>('[data-autofocus]') ?? d.querySelector<HTMLElement>(FOCUSABLE)
    if (target) target.focus()
    return () => {
      if (d.open) d.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [open])
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose() }} className="rounded-2xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-4 text-[rgb(var(--vk-text))] shadow-[var(--vk-shadow)] backdrop:bg-black/60">
      {children}
    </dialog>
  )
}
