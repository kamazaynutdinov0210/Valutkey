import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { hasPassword, itemType, ITEM_TYPE_LABELS, type Entry } from '../vault/entry'
import { searchEntries } from '../vault/search'
import { Dialog } from './Dialog'

export interface Command {
  id: string
  label: string
  detail?: string
  run: () => void
}

const MAX_ITEMS = 8

interface Props {
  open: boolean
  onClose: () => void
  entries: Entry[]
  commands: Command[]
  onOpenEntry: (id: string) => void
  onCopyPassword: (entry: Entry) => void
}

/**
 * Finds items and actions from the keyboard. Results show names and user names only; the search itself
 * never looks at passwords or hidden fields (see vault/search.ts), and nothing typed here is kept.
 */
export function CommandPalette({ open, onClose, ...rest }: Props) {
  return (
    <Dialog open={open} onClose={onClose} label="Quick find" className="palette">
      {open && <Palette onClose={onClose} {...rest} />}
    </Dialog>
  )
}

function Palette({ onClose, entries, commands, onOpenEntry, onCopyPassword }: Omit<Props, 'open'>) {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const options = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    const items = searchEntries(entries, query, undefined, { sort: words.length ? 'title' : 'recent' })
      .filter((e) => words.length > 0 || e.lastAccessedAt !== undefined)
      .slice(0, MAX_ITEMS)
      .map((entry) => ({ id: entry.id, label: entry.title, detail: entry.username || ITEM_TYPE_LABELS[itemType(entry)].one, entry, run: () => onOpenEntry(entry.id) }))
    const actions = commands.filter((c) => words.every((w) => c.label.toLowerCase().includes(w))).map((c) => ({ ...c, entry: undefined }))
    return [...items, ...actions]
  }, [entries, commands, query, onOpenEntry])
  const current = options[Math.min(active, options.length - 1)]
  const canCopy = Boolean(current?.entry?.password && hasPassword(itemType(current.entry)))

  const choose = (option = current) => {
    if (!option) return
    onClose()
    option.run()
  }
  const move = (to: number) => {
    const next = (to + options.length) % options.length
    setActive(next)
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing || options.length === 0) return
    if (e.key === 'ArrowDown') move(active + 1)
    else if (e.key === 'ArrowUp') move(active - 1)
    else if (e.key === 'Enter') {
      if (e.shiftKey && canCopy && current?.entry) { onClose(); onCopyPassword(current.entry) }
      else choose()
    } else return
    e.preventDefault()
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        type="text"
        role="combobox"
        aria-label="Search items and actions"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={current ? `${listId}-${options.indexOf(current)}` : undefined}
        aria-autocomplete="list"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0) }}
        onKeyDown={onKeyDown}
        placeholder="Search items and actions"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="min-h-12 w-full min-w-0 rounded-xl border border-edge bg-background px-4 text-lg text-foreground"
      />
      <ul id={listId} role="listbox" aria-label="Results" className="-mx-2 max-h-[50svh] overflow-y-auto px-2">
        {options.map((o, i) => (
          <li
            key={o.id}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={o === current}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(o)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2 ${o === current ? 'bg-accent-soft' : ''}`}
          >
            <span className="min-w-0 truncate font-semibold">{o.label}</span>
            {o.detail && <span className="min-w-0 truncate text-sm text-muted-foreground">{o.detail}</span>}
          </li>
        ))}
      </ul>
      {options.length === 0 && <p className="px-1 text-muted-foreground">Nothing matches.</p>}
      <p role="status" className="sr-only">{options.length === 1 ? '1 result' : `${options.length} results`}</p>
      <p className="hidden px-1 text-sm text-muted-foreground sm:block">Enter to open{canCopy ? ', Shift and Enter to copy the password' : ''}. Esc to close.</p>
    </div>
  )
}
