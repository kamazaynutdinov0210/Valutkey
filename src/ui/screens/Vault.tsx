import { useEffect, useRef, useState } from 'react'
import type { GeneratorSettings } from '../../generator'
import type { Entry, ItemType } from '../../vault/entry'
import type { SortKey } from '../../vault/search'
import { Button, Screen } from '../components'
import { PasswordHealth } from './PasswordHealth'
import { EntryDetail } from '../vault/EntryDetail'
import { EntryForm } from '../vault/EntryForm'
import { EntryList } from '../vault/EntryList'
import { RotateView } from '../vault/RotateView'
import type { VaultApi } from '../useVault'

type View = { kind: 'list' } | { kind: 'health' } | { kind: 'detail'; id: string } | { kind: 'form'; id?: string } | { kind: 'rotate'; id: string }

/** What another part of the app asked the Vault to show. It counts once: coming back later shows the list. */
export type VaultRequest = { kind: 'detail'; id: string } | { kind: 'health' } | { kind: 'form' }

const UNDO_MS = 10_000

export function Vault({ vault, due, onReview, request, onArrived, onImport, newGenerator }: { vault: VaultApi; due: string; onReview: () => void; request: VaultRequest | null; onArrived: () => void; onImport: () => void; newGenerator: GeneratorSettings }) {
  const [view, setView] = useState<View>({ kind: 'list' })
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | undefined>(undefined)
  const [sort, setSort] = useState<SortKey>('title')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [category, setCategory] = useState<string | undefined>(undefined)
  const [type, setType] = useState<ItemType | undefined>(undefined)
  const [undo, setUndo] = useState<Entry | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)
  // The list pane is only mounted beside the detail on wide screens; on narrow screens
  // the detail replaces the list (one copy of each control in the DOM at any size).
  const [wide, setWide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)

  useEffect(() => () => {
    if (undoTimer.current !== undefined) window.clearTimeout(undoTimer.current)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!request) return
    setView(request)
    onArrived()
  }, [request, onArrived])

  if (vault.error) {
    return (
      <Screen title="Vault">
        <p role="alert">{vault.error}</p>
      </Screen>
    )
  }
  if (!vault.ready) {
    return (
      <Screen title="Vault">
        <p aria-busy="true">Opening your vault…</p>
      </Screen>
    )
  }

  const toList = () => setView({ kind: 'list' })
  const current = view.kind !== 'list' && view.kind !== 'health' && view.id ? vault.entries.find((e) => e.id === view.id) : undefined
  const toDetail = (id: string) => setView({ kind: 'detail', id })

  const onRemoved = (entry: Entry) => {
    setView({ kind: 'list' })
    setUndo(entry)
    if (undoTimer.current !== undefined) window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }
  const undoDelete = async () => {
    const entry = undo
    setUndo(null)
    if (undoTimer.current !== undefined) window.clearTimeout(undoTimer.current)
    if (entry) await vault.restore(entry).catch(() => undefined)
  }

  const undoBanner = undo && (
    <div role="status" aria-live="polite" className="enter-small fixed inset-x-4 bottom-36 z-30 mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-2xl bg-elevated p-4 shadow-lg md:bottom-6">
      <p className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">Deleted “{undo.title || 'item'}”.</p>
      <Button variant="secondary" onClick={() => void undoDelete()}>Undo</Button>
    </div>
  )

  if (view.kind === 'health') return <><PasswordHealth entries={vault.entries} onOpen={toDetail} onBack={toList} />{undoBanner}</>

  const listPane = (beside: boolean) => (
    <EntryList
      vault={vault}
      query={query}
      onQuery={setQuery}
      tag={tag}
      onTag={setTag}
      onOpen={(id) => { void vault.markAccessed(id); toDetail(id) }}
      onAdd={() => setView({ kind: 'form' })}
      due={due}
      onReview={onReview}
      onHealth={() => setView({ kind: 'health' })}
      sort={sort}
      onSort={setSort}
      favoritesOnly={favoritesOnly}
      onFavoritesOnly={setFavoritesOnly}
      category={category}
      onCategory={setCategory}
      type={type}
      onType={setType}
      onImport={onImport}
      beside={beside}
    />
  )

  // Master–detail on wide screens: the list stays put while the selected entry (or its
  // edit/rotate form) shows beside it. Below `lg` the detail pane replaces the list,
  // exactly as before, and the list pane is not mounted at all.
  const detailPane =
    view.kind === 'detail' && current ? (
      <EntryDetail
        key={current.id}
        vault={vault}
        entry={current}
        onBack={toList}
        onEdit={() => setView({ kind: 'form', id: current.id })}
        onRotate={() => setView({ kind: 'rotate', id: current.id })}
        onRemoved={onRemoved}
      />
    ) : view.kind === 'form' ? (
      <EntryForm key={current ? `edit-${current.id}` : 'new'} vault={vault} entry={current} newGenerator={newGenerator} onCancel={() => (current ? toDetail(current.id) : toList())} onSaved={(entry) => toDetail(entry.id)} />
    ) : view.kind === 'rotate' && current ? (
      <RotateView key={current.id} vault={vault} entry={current} onDone={() => toDetail(current.id)} onCancel={() => toDetail(current.id)} />
    ) : null

  if (detailPane) {
    return (
      <>
        <div className={wide ? 'lg:grid lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:items-start lg:gap-6' : undefined}>
          {wide && <div className="min-w-0">{listPane(true)}</div>}
          {/* Beside a long list the details stay in view and scroll on their own. The padding leaves room for focus rings. */}
          <div className={wide ? 'min-w-0 lg:sticky lg:top-0 lg:-mx-3 lg:-my-4 lg:max-h-svh lg:overflow-y-auto lg:px-3 lg:py-4' : 'min-w-0'}>{detailPane}</div>
        </div>
        {undoBanner}
      </>
    )
  }

  return (
    <>
      {undoBanner}
      {listPane(false)}
    </>
  )
}
