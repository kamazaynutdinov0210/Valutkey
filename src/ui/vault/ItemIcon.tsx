import type { ReactNode } from 'react'
import { Icon } from '../components'
import { itemType, type Entry, type ItemType } from '../../vault/entry'

export const TYPE_SHAPES: Record<ItemType, ReactNode> = {
  login: <><circle cx="7.5" cy="16.5" r="4.5" /><path d="M10.7 13.3 20 4M16 8l3 3M13 11l2 2" /></>,
  note: <><path d="M6 3h8l5 5v13H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></>,
  card: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6 15h4" /></>,
  identity: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></>,
  wifi: <><path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.4a4.2 4.2 0 0 1 6 0" /><path d="M12 20h.01" /></>,
}

/** A login shows the first letter of its name; the other types show what they are. Decorative: the name is next to it. */
export function ItemIcon({ entry, large }: { entry: Entry; large?: boolean }) {
  const type = itemType(entry)
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-accent-soft font-bold text-accent ${large ? 'h-14 w-14 rounded-2xl text-2xl' : 'h-10 w-10 rounded-xl text-base'}`}>
      {type === 'login' ? (
        (entry.title.trim().charAt(0) || '?').toUpperCase()
      ) : (
        <Icon size={large ? 28 : 20}>{TYPE_SHAPES[type]}</Icon>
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
