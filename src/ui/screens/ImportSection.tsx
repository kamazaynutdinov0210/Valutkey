import { useState } from 'react'
import { importCsv, type ImportPreview } from '../../sync/importCsv'
import { recordActivity } from '../../security/activityStore'
import type { EntryInput } from '../../vault/entry'
import type { VaultApi } from '../useVault'
import { Button, Card, Field } from '../components'
import { describeError } from '../messages'

export function ImportSection({ vault, vaultKey, vaultId }: { vault: VaultApi; vaultKey?: CryptoKey; vaultId?: string }) {
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [visibleCount, setVisibleCount] = useState(80)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const choose = async (file: File | undefined) => {
    setError(''); setNote(''); setPreview(null); setVisibleCount(80)
    if (!file) return
    try {
      const text = await file.text()
      const existing = vault.entries.map((e) => ({ title: e.title, username: e.username, url: e.url }))
      setPreview(importCsv(text, existing))
    } catch (e) { setError(describeError(e)) }
  }

  const toggle = (i: number) => setPreview((p) => p ? { ...p, records: p.records.map((r, idx) => idx === i && !r.invalid ? { ...r, selected: !r.selected } : r) } : p)

  const run = async () => {
    if (!preview || busy) return
    setBusy(true); setError('')
    try {
      const selected = preview.records.filter((r) => r.selected)
      const inputs: EntryInput[] = selected.map((r) => ({
        title: r.title || 'Imported',
        username: r.username,
        email: r.email ?? '',
        url: r.url,
        password: r.password,
        notes: r.notes,
        tags: r.tags,
        favorite: r.favorite ?? false,
        generator: { mode: 'password', length: 20, upper: true, lower: true, digits: true, symbols: true, excludeLookalikes: true },
      }))
      const created = await vault.createMany(inputs)
      await recordActivity('import-completed', `Imported ${created.length} item(s)`, vaultKey, vaultId)
      const notes = [...new Set(preview.records.filter((r) => r.errors.length > 0).flatMap((r) => r.errors))]
      setNote(`Imported ${created.length} item(s).${notes.length ? ` Validation notes: ${notes.slice(0, 3).join('; ')}` : ' Duplicates and unsafe URLs were skipped or cleaned.'}`)
      setPreview(null)
    } catch (e) { setError(describeError(e)) }
    finally { setBusy(false) }
  }

  return (
    <Card title="Import passwords" className="gap-3">
      <p className="text-sm text-[rgb(var(--vk-text-muted))]">Import a CSV file (including Bitwarden-compatible exports). Data stays local, nothing is saved until you press “Import selected”, you’ll see a preview, duplicates are skipped by default, and unsafe URL schemes are removed. If the CSV contains unencrypted passwords, handle the file carefully and delete it after import.</p>
      <Field label="Choose CSV file" type="file" accept=".csv,text/csv" onChange={(e) => void choose(e.target.files?.[0])} />
      {preview && (
        <div className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
          <p><strong>Detected:</strong> {preview.detectedFormat}. <strong>Rows:</strong> {preview.records.length}. Select items to import.</p>
          {preview.ignored.length > 0 && (
            <p className="text-amber-800 dark:text-amber-300 text-sm" role="status">
              Columns not imported: {preview.ignored.join(', ')} (for example TOTP or other unsupported fields are not stored.)
            </p>
          )}
          {preview.errors.map((e) => <p key={e} className="text-amber-800 dark:text-amber-300" role="status">{e}</p>)}
          <ul className="mt-2 max-h-56 space-y-1 overflow-auto" aria-label="Import preview">
            {preview.records.slice(0, visibleCount).map((r, i) => (
              <li key={i}><label className={`flex gap-2 rounded p-1 ${r.invalid ? 'cursor-not-allowed opacity-80' : 'cursor-pointer hover:bg-[rgb(var(--vk-surface))]'}`}><input type="checkbox" checked={r.selected} disabled={r.invalid} onChange={() => toggle(i)} /><span className="min-w-0"><span className="font-medium">{r.title}</span> {r.username ? <span className="text-[rgb(var(--vk-text-muted))]">({r.username})</span> : ''} {r.duplicateOf ? <em className="text-[rgb(var(--vk-text-muted))]">— {r.duplicateOf}</em> : ''} {r.errors.length ? <em className="text-amber-700 dark:text-amber-300">— {r.invalid ? 'Can’t be imported: ' : ''}{r.errors.join(' ')}</em> : ''}</span></label></li>
            ))}
          </ul>
          {preview.records.length > visibleCount && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[rgb(var(--vk-text-muted))]">
                Showing first {visibleCount} of {preview.records.length} rows.
                {` ${preview.records.slice(visibleCount).filter((r) => r.selected).length} selected row(s) are not shown.`}
              </p>
              <Button onClick={() => setVisibleCount((n) => n + 80)}>Show next 80 rows</Button>
            </div>
          )}
          <Button disabled={busy || !preview.records.some((r) => r.selected)} onClick={() => void run()} className="mt-3">{busy ? 'Importing…' : `Import selected (${preview.records.filter((r)=>r.selected).length})`}</Button>
        </div>
      )}
      <p role="status" aria-live="polite" className="min-h-5 text-sm">{note}</p>
      {error && <p role="alert" className="text-sm font-medium text-red-800 dark:text-red-300">{error}</p>}
    </Card>
  )
}
