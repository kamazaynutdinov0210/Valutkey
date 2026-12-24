import { itemType, ITEM_TYPE_LABELS, type Entry, type ItemType } from './entry'

export type SortKey = 'title' | 'updated' | 'recent' | 'created'

export interface SearchOptions {
  sort?: SortKey
  favoritesOnly?: boolean
  category?: string
  type?: ItemType
  includeArchived?: boolean
}

/** Everything about an item that may be searched. Passwords, old passwords and secret fields never are. */
function searchText(e: Entry): string {
  const fields = (e.fields ?? []).flatMap((f) => (f.secret ? [f.label] : [f.label, f.value]))
  return [e.title, e.username, e.email ?? '', e.url, e.application ?? '', e.notes, e.category ?? '', ITEM_TYPE_LABELS[itemType(e)].one, ...e.tags, ...fields].join('\n').toLowerCase()
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })
// One shared collator: calling localeCompare for every pair is slow in a vault with thousands of items.
const titles = new Intl.Collator(undefined, { sensitivity: 'base' })
const byTitle = (a: Entry, b: Entry) => titles.compare(a.title, b.title)
const ORDER: Record<SortKey, (a: Entry, b: Entry) => number> = {
  title: byTitle,
  updated: (a, b) => b.updatedAt - a.updatedAt || byTitle(a, b),
  created: (a, b) => b.createdAt - a.createdAt || byTitle(a, b),
  recent: (a, b) => (b.lastAccessedAt ?? 0) - (a.lastAccessedAt ?? 0) || b.updatedAt - a.updatedAt || byTitle(a, b),
}

/** Case-insensitive; every word typed must appear somewhere. */
export function searchEntries(entries: Entry[], query: string, tag?: string, options: SearchOptions = {}): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const wantedTag = tag?.toLowerCase()
  const wantedCat = options.category?.trim().toLowerCase()
  return entries
    .filter((e) => {
      if (e.deletedAt !== undefined || (!options.includeArchived && e.archivedAt !== undefined)) return false
      if (options.favoritesOnly && e.favorite !== true) return false
      if (options.type && itemType(e) !== options.type) return false
      if (wantedTag && !e.tags.some((t) => t.toLowerCase() === wantedTag)) return false
      if (wantedCat && (e.category ?? '').toLowerCase() !== wantedCat) return false
      if (words.length === 0) return true
      const text = searchText(e)
      return words.every((w) => text.includes(w))
    })
    .sort(ORDER[options.sort ?? 'title'])
}

export function allTags(entries: Entry[]): string[] {
  const byLower = new Map<string, string>()
  for (const e of entries) {
    if (e.deletedAt !== undefined || e.archivedAt !== undefined) continue
    for (const t of e.tags) if (!byLower.has(t.toLowerCase())) byLower.set(t.toLowerCase(), t)
  }
  return [...byLower.values()].sort(byName)
}

export function allCategories(entries: Entry[]): string[] {
  const byLower = new Map<string, string>()
  for (const e of entries) {
    if (e.deletedAt !== undefined || e.archivedAt !== undefined) continue
    const c = e.category?.trim()
    if (c && !byLower.has(c.toLowerCase())) byLower.set(c.toLowerCase(), c)
  }
  return [...byLower.values()].sort(byName)
}

/** How many items of each type there are, leaving out archived ones. */
export function countTypes(entries: Entry[]): Map<ItemType, number> {
  const counts = new Map<ItemType, number>()
  for (const e of entries) {
    if (e.deletedAt !== undefined || e.archivedAt !== undefined) continue
    const type = itemType(e)
    counts.set(type, (counts.get(type) ?? 0) + 1)
  }
  return counts
}
