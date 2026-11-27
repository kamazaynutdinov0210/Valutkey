import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      if (!d.open) d.showModal()
    } else {
      if (d.open) d.close()
    }
  }, [open])
  return (
    <dialog ref={ref} aria-label={label} onCancel={(e) => { e.preventDefault(); onClose() }} className="rounded-xl p-4">
      {children}
    </dialog>
  )
}