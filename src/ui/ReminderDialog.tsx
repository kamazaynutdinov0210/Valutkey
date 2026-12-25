import { useState, type FormEvent } from 'react'
import { EntryError, hasPassword, itemType, ROTATION_MAX, type Entry, type RotationUnit } from '../vault/entry'
import { Button, Field } from './components'
import { Dialog } from './Dialog'
import type { VaultApi } from './useVault'

/** Adds a reminder to an item that has none, or changes or removes the one it has. `target` is the item, or 'new' to choose one. */
export function ReminderDialog({ vault, target, onClose }: { vault: VaultApi; target: Entry | 'new' | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onClose={onClose} label={target === 'new' ? 'Add a reminder' : 'Edit reminder'}>
      {target && <Form vault={vault} entry={target === 'new' ? undefined : target} onClose={onClose} />}
    </Dialog>
  )
}

function Form({ vault, entry, onClose }: { vault: VaultApi; entry?: Entry; onClose: () => void }) {
  const choices = vault.entries
    .filter((e) => e.archivedAt === undefined && e.password !== '' && hasPassword(itemType(e)) && (!e.rotation || e.reminderEnabled === false))
    .sort((a, b) => a.title.localeCompare(b.title))
  const [id, setId] = useState(entry?.id ?? choices[0]?.id ?? '')
  const [every, setEvery] = useState(String(entry?.rotation?.every ?? 3))
  const [unit, setUnit] = useState<RotationUnit>(entry?.rotation?.unit ?? 'month')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (rotation: { every: number; unit: RotationUnit } | undefined) => {
    setBusy(true); setError('')
    try { await vault.patch(id, rotation ? { rotation, reminderEnabled: true } : { rotation }); onClose() }
    catch (e) { setError(e instanceof EntryError ? e.message : 'Couldn’t save. Please try again.'); setBusy(false) }
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void save({ every: Number(every), unit }) }

  if (!entry && choices.length === 0) {
    return (
      <div className="flex max-w-md flex-col gap-4">
        <p>Every saved password already has a reminder, or there is no password to remind you of yet.</p>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    )
  }
  return (
    <form onSubmit={submit} className="flex w-[26rem] max-w-full flex-col gap-4">
      <h2 className="text-xl font-bold tracking-tight [overflow-wrap:anywhere]">{entry ? `Reminder for ${entry.title}` : 'Add a reminder'}</h2>
      <p className="text-sm text-muted-foreground">A strong password that only one account uses needs no regular change. Set a reminder where a site or your work asks for one.</p>
      {!entry && (
        <label className="flex flex-col gap-1.5"><span className="text-sm font-semibold">Password</span>
          <select className="select" value={id} onChange={(e) => setId(e.target.value)}>{choices.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select>
        </label>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-28 flex-1"><Field label="Remind me every" type="number" inputMode="numeric" min={1} max={ROTATION_MAX[unit]} value={every} onChange={(e) => setEvery(e.target.value)} /></div>
        <label className="flex min-w-32 flex-1 flex-col gap-1.5"><span className="text-sm font-semibold">Unit</span>
          <select className="select" value={unit} onChange={(e) => setUnit(e.target.value as RotationUnit)}>
            <option value="day">days</option><option value="week">weeks</option><option value="month">months</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="font-medium text-dangertext">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy} className="flex-1">Save reminder</Button>
        <Button variant="secondary" disabled={busy} onClick={onClose} className="flex-1">Cancel</Button>
      </div>
      {entry && <Button variant="danger-quiet" disabled={busy} onClick={() => void save(undefined)}>Remove reminder</Button>}
    </form>
  )
}
