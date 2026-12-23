import { useEffect, useMemo, useState } from 'react'
import { ITEM_TYPES, ITEM_TYPE_LABELS, itemType, type ItemType } from '../../vault/entry'
import { allCategories, allTags, countTypes, searchEntries, type SortKey } from '../../vault/search'
import { Alert, Button, EmptyState, Field, Screen, Toggle } from '../components'
import type { VaultApi } from '../useVault'
import { ItemIcon, Star } from './ItemIcon'

interface Props {
  vault: VaultApi
  query: string
  onQuery: (q: string) => void
  tag: string | undefined
  onTag: (t: string | undefined) => void
  onOpen: (id: string) => void
  onAdd: () => void
  dueCount: number
  onReview: () => void
  onHealth?: () => void
  sort: SortKey
  onSort: (s: SortKey) => void
  favoritesOnly: boolean
  onFavoritesOnly: (v: boolean) => void
  category: string | undefined
  onCategory: (c: string | undefined) => void
  type: ItemType | undefined
  onType: (t: ItemType | undefined) => void
  onImport: () => void
}

// Rendering a very large vault all at once makes the list slow. Show batches; every item stays
// reachable by pressing the button, so keyboard access and E2E selectors are unchanged.
const PAGE_SIZE = 200
const FIRST_ROWS = 20 // more than fits on a screen

export function EntryList({ vault, query, onQuery, tag, onTag, onOpen, onAdd, dueCount, onReview, onHealth, sort, onSort, favoritesOnly, onFavoritesOnly, category, onCategory, type, onType, onImport }: Props) {
  const tags = useMemo(() => allTags(vault.entries), [vault.entries])
  const categories = useMemo(() => allCategories(vault.entries), [vault.entries])
  const shown = useMemo(() => searchEntries(vault.entries, query, tag, { sort, favoritesOnly, category, type }), [vault.entries, query, tag, sort, favoritesOnly, category, type])
  const types = useMemo(() => countTypes(vault.entries), [vault.entries])
  // The first rows appear in sequence when the screen opens, and never while someone is searching. The rest are drawn
  // just after, so that they do not hold up the movement. A page that is scrolled down keeps its full length.
  const [opening, setOpening] = useState(() => window.scrollY < 1)
  useEffect(() => {
    if (!vault.ready) return
    const timer = window.setTimeout(() => setOpening(false), 400)
    return () => window.clearTimeout(timer)
  }, [vault.ready])
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  useEffect(() => { setVisibleCount(PAGE_SIZE) }, [query, tag, sort, favoritesOnly, category, type])
  return (
    <Screen title="Vault">
      {dueCount > 0 && (
        <Alert>
          <p className="font-medium">{dueCount === 1 ? '1 password is due for a change.' : `${dueCount} passwords are due for a change.`}</p>
          <Button variant="secondary" onClick={onReview} className="self-start">Review</Button>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={onAdd} className="flex-auto sm:flex-none">Add item</Button>
        {onHealth && <Button variant="secondary" onClick={onHealth} className="flex-auto sm:flex-none">Password health</Button>}
      </div>

      {vault.entries.length > 0 && (
        <div className="flex flex-col gap-3 rounded-[var(--vk-radius)] bg-background-2 p-5">
          <Field label="Search" type="search" value={query} onChange={(e) => onQuery(e.target.value)} autoComplete="off" spellCheck={false} />
          <div className="flex flex-wrap gap-2">
            <label className="flex flex-col gap-1 text-sm font-medium">Sort
              <select className="select" value={sort} onChange={(e) => onSort(e.target.value as SortKey)}>
                <option value="title">Title (A–Z)</option>
                <option value="updated">Recently updated</option>
                <option value="recent">Recently used</option>
                <option value="created">Recently added</option>
              </select>
            </label>
            {(types.size > 1 || type) && (
              <label className="flex flex-col gap-1 text-sm font-medium">Type
                <select className="select" value={type ?? ''} onChange={(e) => onType((e.target.value || undefined) as ItemType | undefined)}>
                  <option value="">All types</option>
                  {ITEM_TYPES.filter((t) => types.has(t) || t === type).map((t) => <option key={t} value={t}>{ITEM_TYPE_LABELS[t].many} ({types.get(t) ?? 0})</option>)}
                </select>
              </label>
            )}
            {categories.length > 0 && (
              <label className="flex flex-col gap-1 text-sm font-medium">Category
                <select className="select" value={category ?? ''} onChange={(e) => onCategory(e.target.value || undefined)}>
                  <option value="">All categories</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            )}
          </div>
          <Toggle label="Favorites only" checked={favoritesOnly} onChange={(e) => onFavoritesOnly(e.target.checked)} />
          {tags.length > 0 && (
            <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <button key={t} type="button" aria-pressed={tag?.toLowerCase() === t.toLowerCase()} onClick={() => onTag(tag?.toLowerCase() === t.toLowerCase() ? undefined : t)}
                  className="min-h-11 max-w-full truncate rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent">{t}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {vault.entries.length === 0 ? (
        <EmptyState className="flex flex-col gap-4">
          <div>
            <p className="text-lg font-bold text-foreground">Your vault is ready</p>
            <p className="mt-1">Save your first item, or bring your passwords in from another app or browser.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onAdd}>Add your first item</Button>
            <Button variant="secondary" onClick={onImport}>Import a file</Button>
          </div>
          <p>This browser will hold the only copy, so save a backup in Settings once you have added something.</p>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState><p role="status">Nothing matches your search.</p></EmptyState>
      ) : (
        <ul className={`flex flex-col rounded-[var(--vk-radius)] bg-surface px-5 py-2 shadow-card ${opening && query === '' ? 'enter-rows' : ''}`}>
          {shown.slice(0, opening ? FIRST_ROWS : visibleCount).map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => onOpen(e.id)} className="row-link">
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <ItemIcon entry={e} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">{e.favorite && <><Star /><span className="sr-only">Favorite:</span></>}<span className="truncate">{e.title}</span></span>
                    {(e.username || itemType(e) !== 'login') && <span className="block truncate text-sm text-muted-foreground">{e.username || ITEM_TYPE_LABELS[itemType(e)].one}</span>}
                    {(e.category || e.tags.length > 0) && <span className="mt-1 flex flex-wrap gap-1 text-xs text-muted-foreground">{e.category && <span className="max-w-full truncate rounded-full bg-surface-2 px-2 py-0.5">{e.category}</span>}{e.tags.slice(0,2).map((t)=><span key={t} className="max-w-full truncate rounded-full bg-surface-2 px-2 py-0.5">{t}</span>)}</span>}
                  </span>
                </span>
                <span aria-hidden="true" className="text-muted-foreground">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {shown.length > visibleCount && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-sm text-muted-foreground">Showing first {visibleCount} of {shown.length} items.</p>
          <Button variant="secondary" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>Show next {PAGE_SIZE} items</Button>
        </div>
      )}

      {vault.damaged > 0 && (
        <p role="alert" className="font-medium text-dangertext">
          {vault.damaged} saved {vault.damaged === 1 ? 'item' : 'items'} couldn’t be read and {vault.damaged === 1 ? 'was' : 'were'} skipped. If you have a backup, you can restore it.
        </p>
      )}
    </Screen>
  )
}
