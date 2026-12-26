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

type Look = [tile: string, shape: ReactNode]
const TYPE_TILES: Record<ItemType, string> = { login: '', note: 'tile-violet', card: 'tile-lime', identity: 'tile-blue', wifi: '' }
// Words that say what a login is for. They are looked for on this device, in the name and the category only.
const THINGS: [words: RegExp, look: Look][] = [
  [/\b(bank|banking|savings|finance)\b/i, ['tile-blue', <><path d="M3 9.5 12 4l9 5.5z" /><path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7M3.5 20h17" /></>]],
  [/\b(e-?mail|mail|gmail|outlook|inbox)\b/i, ['tile-blue', <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></>]],
  [/\b(photos?|pictures?|camera)\b/i, ['tile-blue', <><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m4 17 5-4.5 3.5 3L16 11l5 5" /></>]],
  [/\b(shop|shopping|store|market)\b/i, ['tile-lime', <><path d="M5 8h14l1 12.5H4z" /><path d="M8.5 11V7a3.5 3.5 0 0 1 7 0v4" /></>]],
  [/\b(train|travel|flights?|airline|hotel|tickets?)\b/i, ['tile-violet', <><path d="M3.5 7.5h17v3a2 2 0 0 0 0 3.5v3h-17v-3a2 2 0 0 0 0-3.5z" /><path d="M14 8v1M14 11.7v1M14 15.4v1" /></>]],
  [/\b(music|radio|video|movies?|films?|streaming)\b/i, ['tile-violet', <><rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="m10 9 5 3-5 3z" /></>]],
]
function lookOf(entry: Entry): Look {
  const type = itemType(entry)
  if (type !== 'login') return [TYPE_TILES[type], TYPE_SHAPES[type]]
  return THINGS.find(([words]) => words.test(entry.title))?.[1] ?? THINGS.find(([words]) => entry.category && words.test(entry.category))?.[1] ?? ['', null]
}

/** A login shows what it is for when its name says so, otherwise its first letter; the other types show what they are.
    Decorative: the name is next to it. */
export function ItemIcon({ entry, large }: { entry: Entry; large?: boolean }) {
  const [tile, shape] = lookOf(entry)
  return (
    <span aria-hidden="true" className={`tile ${tile} font-bold ${large ? 'h-14 w-14 rounded-2xl text-2xl' : 'h-10 w-10 rounded-xl text-base'}`}>
      {shape ? <Icon size={large ? 28 : 21}>{shape}</Icon> : (entry.title.trim().charAt(0) || '?').toUpperCase()}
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
