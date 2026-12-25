import { useEffect, useRef, useState } from 'react'
import type { GeneratorSettings } from '../../generator'
import type { Entry, ItemType } from '../../vault/entry'
import type { SortKey } from '../../vault/search'
import { Button, Card, Screen } from '../components'
import { useMediaQuery } from '../hooks'
import { getLastBackupAt } from '../prefs'
import { ScoreRing } from '../shell/Shield'
import { useHealthReport } from '../useHealthReport'
import { PasswordHealth } from './PasswordHealth'
import { EntryDetail } from '../vault/EntryDetail'
import { EntryForm } from '../vault/EntryForm'
import { EntryList } from '../vault/EntryList'
import { RotateView } from '../vault/RotateView'
import type { VaultApi } from '../useVault'

type View = { kind: 'list' } | { kind: 'health' } | { kind: 'detail'; id: string } | { kind: 'form'; id?: string; from?: 'health' } | { kind: 'rotate'; id: string; from?: 'health' }

/** What another part of the app asked the Vault to show. It counts once: coming back later shows the list. */
export type VaultRequest = { kind: 'list'; favoritesOnly?: boolean; sort?: SortKey } | { kind: 'detail'; id: string } | { kind: 'health' } | { kind: 'form' }

const UNDO_MS = 10_000

export function Vault({ vault, due, onReview, request, onArrived, onImport, onBackup, newGenerator }: { vault: VaultApi; due: string; onReview: () => void; request: VaultRequest | null; onArrived: () => void; onImport: () => void; onBackup: () => void; newGenerator: GeneratorSettings }) {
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
  const wide = useMediaQuery('(min-width: 1024px)')
  const roomy = useMediaQuery('(min-width: 1280px)')

  useEffect(() => () => {
    if (undoTimer.current !== undefined) window.clearTimeout(undoTimer.current)
  }, [])

  useEffect(() => {
    if (!request) return
    if (request.kind === 'list') {
      setView({ kind: 'list' })
      setFavoritesOnly(request.favoritesOnly ?? false)
      if (request.sort) setSort(request.sort)
    } else setView(request)
    onArrived()
  }, [request, onArrived])

  if (vault.error) {
    return (
      <Screen title="Vault">
        <p role="alert">{vault.error}</p>
      </Screen>
    )
  }

  // Closing the item beside the list puts the focus back on its row, or on the title when the row is gone.
  const toList = () => {
    const closed = view.kind !== 'list' && view.kind !== 'health' ? view.id : undefined
    setView({ kind: 'list' })
    requestAnimationFrame(() => {
      const row = wide && closed ? document.querySelector<HTMLElement>(`[data-item="${CSS.escape(closed)}"]`) : null
      const next = row ?? document.querySelector<HTMLElement>('main h1')
      next?.focus({ preventScroll: true })
      if (!wide) window.scrollTo(0, 0)
    })
  }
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

  if (view.kind === 'health') {
    return (
      <>
        <PasswordHealth
          entries={vault.entries}
          onOpen={toDetail}
          onFix={(id) => setView({ kind: 'rotate', id, from: 'health' })}
          onEdit={(id) => setView({ kind: 'form', id, from: 'health' })}
          onBack={toList}
        />
        {undoBanner}
      </>
    )
  }
  // Someone working through Password health goes back to it after each fix.
  const after = (id: string) => ((view.kind === 'form' || view.kind === 'rotate') && view.from === 'health' ? setView({ kind: 'health' }) : toDetail(id))

  // Master and detail on wide screens: the list stays put while the selected item (or its form) shows beside it.
  // Below `lg` the detail replaces the list. It
  // keeps its place in the page either way, so turning a tablet never empties a half-filled form.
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
      <EntryForm key={current ? `edit-${current.id}` : 'new'} vault={vault} entry={current} newGenerator={newGenerator} onCancel={() => (current ? after(current.id) : toList())} onSaved={(entry) => after(entry.id)} />
    ) : view.kind === 'rotate' && current ? (
      <RotateView key={current.id} vault={vault} entry={current} onDone={() => after(current.id)} onCancel={() => after(current.id)} />
    ) : null

  const side = detailPane ? (
    // Beside a long list the details stay in view and scroll on their own. The padding leaves room for focus rings.
    <div className="min-w-0 lg:sticky lg:top-0 lg:-mx-3 lg:-my-4 lg:max-h-svh lg:overflow-y-auto lg:px-3 lg:py-4">{detailPane}</div>
  ) : roomy && vault.entries.length > 0 ? (
    <AtAGlance entries={vault.entries} onHealth={() => setView({ kind: 'health' })} onBackup={onBackup} />
  ) : null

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
        due={due}
        onReview={onReview}
        onHealth={side ? undefined : () => setView({ kind: 'health' })}
        sort={sort}
        onSort={setSort}
        favoritesOnly={favoritesOnly}
        onFavoritesOnly={setFavoritesOnly}
        category={category}
        onCategory={setCategory}
        type={type}
        onType={setType}
        onImport={onImport}
        side={side}
        beside={Boolean(detailPane)}
        alone={Boolean(detailPane) && !wide}
        selected={detailPane ? current?.id : undefined}
      />
    </>
  )
}

/** Beside the list, while nothing is open there and the window has room. */
function AtAGlance({ entries, onHealth, onBackup }: { entries: Entry[]; onHealth: () => void; onBackup: () => void }) {
  const { report, pending } = useHealthReport(entries)
  const last = getLastBackupAt()
  return (
    <aside aria-label="At a glance" className="sticky top-9 flex flex-col gap-5">
      <Card className="lit items-start !gap-4">
        <ScoreRing report={report} pending={pending} className="w-32 self-center" />
        <p className="text-pretty">
          {pending > 0 ? `Checking your passwords. ${pending} left.`
            : report.checked === 0 ? 'There are no passwords to check yet.'
              : report.withFindings === 0 ? `Nothing to fix among the ${report.checked} checked.`
                : `${report.withFindings} of ${report.checked} checked items ${report.withFindings === 1 ? 'has' : 'have'} something to fix.`}
        </p>
        <Button variant="secondary" className="w-full" onClick={onHealth}>Password health</Button>
      </Card>
      <Card title="Backup" className="items-start">
        <p className="text-sm text-muted-foreground">{last === null ? 'No backup saved from this device yet. This browser holds the only copy.' : `Last saved ${new Date(last).toLocaleDateString(undefined, { dateStyle: 'medium' })}.`}</p>
        <Button variant="secondary" className="w-full" onClick={onBackup}>Save a backup</Button>
      </Card>
    </aside>
  )
}
