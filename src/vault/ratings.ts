import { ratePassword, type Strength } from '../generator/strength'
import { hasPassword, itemType, type Entry } from './entry'

/**
 * Ratings already worked out, for as long as the item itself is in memory. An edited item is a new object and is
 * rated again; when the vault locks its items go, and their ratings with them.
 */
const ratings = new WeakMap<Entry, Strength>()

export const ratingOf = (entry: Entry): Strength | undefined => ratings.get(entry)

export const unrated = (entries: Entry[]): Entry[] =>
  entries.filter((e) => e.deletedAt === undefined && e.archivedAt === undefined && e.password !== '' && hasPassword(itemType(e)) && !ratings.has(e))

const SLICE_MS = 8 // about half a frame, so the page keeps moving
const REPORT_MS = 250

interface Options {
  onProgress: () => void
  stopped: () => boolean
  /** Hands control back to the browser. Awaiting a finished promise does not: nothing would be drawn until the end. */
  pause?: () => Promise<void>
  now?: () => number
}

/** Rates what has not been rated yet, a slice at a time. */
export async function rateEntries(entries: Entry[], { onProgress, stopped, pause = () => new Promise((done) => setTimeout(done)), now = () => performance.now() }: Options): Promise<void> {
  let slice = now()
  let reported = slice
  for (const entry of unrated(entries)) {
    ratings.set(entry, await ratePassword(entry.password, [entry.title, entry.username]))
    if (stopped()) return
    if (now() - slice < SLICE_MS) continue
    if (now() - reported >= REPORT_MS) {
      onProgress()
      reported = now()
    }
    await pause()
    if (stopped()) return
    slice = now()
  }
  onProgress()
}
