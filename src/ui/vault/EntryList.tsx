import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { ITEM_TYPE_LABELS, itemType, type ItemType } from '../../vault/entry'
import { allCategories, allTags, countTypes, searchEntries, type SortKey } from '../../vault/search'
import { secretClipboard } from '../clipboard'
import { Alert, Button, CopyIconButton, EmptyState, Icon, Loading, PLUS, Screen, SearchField } from '../components'
import type { VaultApi } from '../useVault'
import { ItemIcon, Star, TYPE_SHAPES } from './ItemIcon'

interface Props {
  vault: VaultApi
  query: string
  onQuery: (q: string) => void
  tag: string | undefined
  onTag: (t: string | undefined) => void
  onOpen: (id: string) => void
  onAdd: () => void
  /** What is due, in one sentence, or an empty string. */
  due: string
  onReview: () => void
  /** Left out when Password health is offered beside the list. */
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
  /** What stands beside the list when the window has room: an open item, or the summary. */
  side?: ReactNode
  /** `side` is an open item, so the list is the narrow column next to it. */
  beside: boolean
  /** Only `side` is shown: a narrow window has no room for both. */
  alone: boolean
  selected?: string
}

// The order people look for things in, and the word they look for: a login is where a password lives.
const KINDS: [ItemType, string][] = [['login', 'Passwords'], ['card', 'Cards'], ['note', 'Secure notes'], ['wifi', 'Wi-Fi'], ['identity', 'Identities']]

// Rendering a very large vault all at once makes the list slow. Show batches; every item stays
// reachable by pressing the button, so keyboard access and E2E selectors are unchanged.
const PAGE_SIZE = 200
const FIRST_ROWS = 20 // more than fits on a screen

export function EntryList({ vault, query, onQuery, tag, onTag, onOpen, onAdd, due, onReview, onHealth, sort, onSort, favoritesOnly, onFavoritesOnly, category, onCategory, type, onType, onImport, side, beside, alone, selected }: Props) {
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
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersId = useId()
  const isTag = (t: string) => tag?.toLowerCase() === t.toLowerCase()
  const active = [tag, category, favoritesOnly].filter(Boolean).length
  const showAll = () => { onQuery(''); onTag(undefined); onCategory(undefined); onType(undefined); onFavoritesOnly(false) }
  const [note, setNote] = useState('')
  const copy = async (text: string, failed: string): Promise<boolean> => {
    try { await secretClipboard().copy(text); setNote(''); return true }
    catch { setNote(failed); return false }
  }
  const kinds = (types.size > 1 || type) && (
    <div role="group" aria-label="Type" className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={!type} onClick={() => onType(undefined)} className="pill">All <span className="tabular-nums">{vault.entries.length}</span></button>
      {KINDS.filter(([t]) => types.has(t) || t === type).map(([t, label]) => (
        <button key={t} type="button" aria-pressed={type === t} onClick={() => onType(t)} className="pill">
          <Icon size={16}>{TYPE_SHAPES[t]}</Icon>{label} <span className="tabular-nums">{types.get(t) ?? 0}</span>
        </button>
      ))}
    </div>
  )
  const bar = vault.entries.length > 0 && (
    <div className="flex gap-2">
      <SearchField value={query} onChange={onQuery} placeholder="Search your vault" />
      <Button variant="secondary" aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen(!filtersOpen)}>{active > 0 ? `Filters (${active})` : 'Filters'}</Button>
    </div>
  )
  return (
    <Screen
      title="Vault"
      wide={!alone}
      bare={alone}
      bar={bar}
      actions={vault.ready ? <>
        {onHealth && <Button variant="secondary" onClick={onHealth}>Password health</Button>}
        <Button onClick={onAdd}><Icon size={18}>{PLUS}</Icon>Add item</Button>
      </> : <></>}
    >
      {!alone && due && (
        <Alert className="!flex-row items-center justify-between !gap-3 !py-2 !pr-2">
          <p className="min-w-0 flex-1 font-medium">{due}</p>
          <Button variant="secondary" onClick={onReview}>Review</Button>
        </Alert>
      )}

      {!alone && vault.entries.length > 0 && (
        <div className="flex flex-col gap-3">
          {kinds}
          <div id={filtersId} className={`${filtersOpen ? 'enter-drop flex' : 'hidden'} flex-wrap gap-2`}>
            <select aria-label="Sort" className="select" value={sort} onChange={(e) => onSort(e.target.value as SortKey)}>
              <option value="title">Title (A–Z)</option>
              <option value="updated">Recently updated</option>
              <option value="recent">Recently used</option>
              <option value="created">Recently added</option>
            </select>
            {categories.length > 0 && (
              <select aria-label="Category" className="select" value={category ?? ''} onChange={(e) => onCategory(e.target.value || undefined)}>
                <option value="">All categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <button type="button" aria-pressed={favoritesOnly} onClick={() => onFavoritesOnly(!favoritesOnly)} className="pill"><Star size={15} filled={favoritesOnly} />Favorites only</button>
            {tags.length > 0 && (
              <div role="group" aria-label="Filter by tag" className="contents">
                {tags.map((t) => (
                  <button key={t} type="button" aria-pressed={isTag(t)} onClick={() => onTag(isTag(t) ? undefined : t)} className="pill">{t}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <p role="status" className="text-sm font-medium empty:-mt-5">{note}</p>

      <div className={!side || alone ? 'contents' : beside
        ? 'lg:grid lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:items-start lg:gap-6 2xl:grid-cols-[30rem_minmax(0,1fr)]'
        : 'items-start gap-6 xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] 2xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:gap-8'}>
        {!alone && <div className="flex min-w-0 flex-col gap-5">
      {!vault.ready ? <Loading>Opening your vault…</Loading> : vault.entries.length === 0 ? (
        <EmptyState>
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
        <EmptyState>
          <p role="status">Nothing matches your search.</p>
          <Button variant="secondary" onClick={showAll}>Show all items</Button>
        </EmptyState>
      ) : (
        <ul className={`flex flex-col gap-0.5 rounded-[var(--vk-radius)] bg-surface px-5 py-2.5 shadow-card ${opening && query === '' ? 'enter-rows' : ''}`}>
          {shown.slice(0, opening ? FIRST_ROWS : visibleCount).map((e) => (
            // The whole row opens the item; its copy button lies above that. The highlight belongs to the row.
            <li key={e.id} className={`row-link relative ${selected === e.id ? 'glow-green' : ''}`}>
              <button type="button" data-item={e.id} aria-current={selected === e.id ? 'true' : undefined} onClick={() => onOpen(e.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left after:absolute after:inset-0 after:rounded-xl">
                <ItemIcon entry={e} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-semibold">{e.favorite && <><Star /><span className="sr-only">Favorite:</span></>}<span className="truncate">{e.title}</span></span>
                  {(e.username || itemType(e) !== 'login') && <span className="block truncate text-sm text-muted-foreground">{e.username || ITEM_TYPE_LABELS[itemType(e)].one}</span>}
                </span>
                {(e.category || e.tags.length > 0) && <span className={`${beside ? 'hidden' : 'hidden sm:flex'} max-w-[40%] shrink-0 gap-1 text-xs text-muted-foreground`}>{[e.category, ...e.tags.slice(0, 2)].filter(Boolean).map((t, i) => <span key={i} className="min-w-0 truncate rounded-full bg-surface-2 px-2.5 py-1">{t}</span>)}</span>}
              </button>
              {(e.username || e.password) && (
                <span className="relative flex">
                  {/* With a pointer and room to spare. On a phone the item itself has it. */}
                  {e.username && !beside && <CopyIconButton person label={`Copy username for ${e.title}`} onCopy={() => copy(e.username, 'Couldn’t copy. Open the item and copy it yourself.')} className="hidden lg:grid" />}
                  {e.password !== '' && <CopyIconButton label={`Copy password for ${e.title}`} onCopy={() => copy(e.password, 'Couldn’t copy. Open the item, show the password and copy it yourself.')} />}
                </span>
              )}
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
        </div>}
        {side}
      </div>
    </Screen>
  )
}
