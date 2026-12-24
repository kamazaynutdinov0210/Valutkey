import type { ReactNode } from 'react'
import { itemType, type Entry, type ItemType } from '../../vault/entry'

const SHAPES: Record<Exclude<ItemType, 'login'>, ReactNode> = {
  note: <><path d="M6 3h8l5 5v13H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>,
  card: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></>,
  identity: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></>,
  wifi: <><path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.4a4.2 4.2 0 0 1 6 0" /><path d="M12 20h.01" /></>,
}

/** A login shows the first letter of its name; the other types show what they are. Decorative: the name is next to it. */
export function ItemIcon({ entry }: { entry: Entry }) {
  const type = itemType(entry)
  return (
    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-sm font-bold text-accent">
      {type === 'login' ? (
        (entry.title.trim().charAt(0) || '?').toUpperCase()
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" focusable={false}>{SHAPES[type]}</svg>
      )}
    </span>
  )
}

export function Star({ filled = true, size = 14 }: { filled?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={filled ? 0 : 2} strokeLinejoin="round" aria-hidden="true" focusable={false} className="pop shrink-0 text-accent">
      <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" />
    </svg>
  )
}
