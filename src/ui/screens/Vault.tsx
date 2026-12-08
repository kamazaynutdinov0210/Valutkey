import { useEffect, useRef, useState } from 'react'
import type { Entry } from '../../vault/entry'
import type { SortKey } from '../../vault/search'
import { Button, Screen } from '../components'
import { PasswordHealth } from './PasswordHealth'
import { EntryDetail } from '../vault/EntryDetail'
import { EntryForm } from '../vault/EntryForm'
import { EntryList } from '../vault/EntryList'
import { RotateView } from '../vault/RotateView'
import type { VaultApi } from '../useVault'

type View = { kind: 'list' } | { kind: 'health' } | { kind: 'detail'; id: string } | { kind: 'form'; id?: string } | { kind: 'rotate'; id: string }

const UNDO_MS = 10_000

export function Vault({ vault, dueCount, onReview, focusEntryId, healthSignal }: { vault: VaultApi; dueCount: number; onReview: () => void; focusEntryId?: string; healthSignal?: number }) {
  const [view, setView] = useState<View>({ kind: 'list' })
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | undefined>(undefined)
  const [sort, setSort] = useState<SortKey>('title')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [category, setCategory] = useState<string | undefined>(undefined)
  const [undo, setUndo] = useState<Entry | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => {
    if (undoTimer.current !== undefined) window.clearTimeout(undoTimer.current)
  }, [])

  useEffect(() => {
    if (focusEntryId) setView({ kind: 'detail', id: focusEntryId })
  }, [focusEntryId])
  useEffect(() => {
    if (healthSignal) setView({ kind: 'health' })
  }, [healthSignal])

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
        <p aria-busy="true">Opening your passwords…</p>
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
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-3 shadow-lg md:bottom-6">
      <p className="flex-1 text-sm">Deleted “{undo.title || 'item'}”.</p>
      <Button variant="secondary" onClick={() => void undoDelete()}>Undo</Button>
    </div>
  )

  if (view.kind === 'health') return <><PasswordHealth entries={vault.entries} onOpen={toDetail} onBack={toList} />{undoBanner}</>
  if (view.kind === 'form') {
    return <EntryForm vault={vault} entry={current} onCancel={() => (current ? toDetail(current.id) : toList())} onSaved={(entry) => toDetail(entry.id)} />
  }
  if (view.kind === 'rotate' && current) {
    return <RotateView vault={vault} entry={current} onDone={() => toDetail(current.id)} onCancel={() => toDetail(current.id)} />
  }
  if (view.kind === 'detail' && current) {
    return (
      <>
        <EntryDetail
          vault={vault}
          entry={current}
          onBack={toList}
          onEdit={() => setView({ kind: 'form', id: current.id })}
          onRotate={() => setView({ kind: 'rotate', id: current.id })}
          onRemoved={onRemoved}
        />
        {undoBanner}
      </>
    )
  }
  return (
    <>
      {undoBanner}
      <EntryList
        vault={vault}
        query={query}
        onQuery={setQuery}
        tag={tag}
        onTag={setTag}
        onOpen={(id) => { void vault.markAccessed(id); toDetail(id) }}
        onAdd={() => setView({ kind: 'form' })}
        dueCount={dueCount}
        onReview={onReview}
        onHealth={() => setView({ kind: 'health' })}
        sort={sort}
        onSort={setSort}
        favoritesOnly={favoritesOnly}
        onFavoritesOnly={setFavoritesOnly}
        category={category}
        onCategory={setCategory}
      />
    </>
  )
}
