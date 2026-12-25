import { useEffect, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'

/** A native modal dialog: Escape closes it, focus moves inside on open, and returns on close. */
export function Dialog({ open, onClose, children, label, className = '' }: { open: boolean; onClose: () => void; children: ReactNode; label?: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d || !open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!d.open) d.showModal()
    // Grow from the button that opened it. Quick find also opens from the keyboard, so it always grows from the top.
    if (previous instanceof HTMLButtonElement && !d.classList.contains('palette')) {
      const from = previous.getBoundingClientRect()
      const box = d.getBoundingClientRect()
      d.style.transformOrigin = `${Math.round(from.x + from.width / 2 - box.x)}px ${Math.round(from.y + from.height / 2 - box.y)}px`
    }
    // [data-autofocus] wins when a dialog has several controls.
    const target = d.querySelector<HTMLElement>('[data-autofocus]') ?? d.querySelector<HTMLElement>(FOCUSABLE)
    if (target) target.focus()
    return () => {
      if (d.open) d.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [open])
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose() }} className={`sheet max-w-[calc(100vw-2rem)] rounded-3xl bg-elevated p-6 text-foreground shadow-lg backdrop:bg-background/80 ${className}`}>
      {children}
    </dialog>
  )
}
