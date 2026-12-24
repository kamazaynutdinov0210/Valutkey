import { LIMITS, type CustomField, type ItemType } from '../../vault/entry'
import { isPreset, PRESET_FIELDS } from '../../vault/itemFields'
import { Button, Field, Toggle } from '../components'

/** `id` only keeps rows apart while editing and is never saved. A row added by hand has a negative one, so that
 * typing a name such as "Phone" does not move the row away under the person's fingers. */
export type FieldRow = CustomField & { id: number }
const PRIVATE = { autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } as const

export function PresetFields({ type, rows, onChange }: { type: ItemType; rows: FieldRow[]; onChange: (rows: FieldRow[]) => void }) {
  return rows.filter((r) => isPreset(type, r.label) && r.id >= 0).map((row) => (
    <Field
      key={row.id}
      label={row.label}
      hint={PRESET_FIELDS[type].find((p) => p.label === row.label)?.hint}
      type={row.secret ? 'password' : 'text'}
      reveal={row.secret}
      value={row.value}
      onChange={(e) => onChange(rows.map((r) => (r === row ? { ...r, value: e.target.value } : r)))}
      {...PRIVATE}
    />
  ))
}

export function ExtraFields({ type, rows, onChange }: { type: ItemType; rows: FieldRow[]; onChange: (rows: FieldRow[]) => void }) {
  const extra = rows.filter((r) => !isPreset(type, r.label) || r.id < 0)
  const change = (row: FieldRow, patch: Partial<CustomField>) => onChange(rows.map((r) => (r === row ? { ...r, ...patch } : r)))
  return (
    <>
      {extra.map((row, i) => (
        <fieldset key={row.id} className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
          <legend className="sr-only">Extra field {i + 1}</legend>
          <Field label="Field name" value={row.label} onChange={(e) => change(row, { label: e.target.value })} autoComplete="off" />
          <Field label="Value" type={row.secret ? 'password' : 'text'} reveal={row.secret} value={row.value} onChange={(e) => change(row, { value: e.target.value })} {...PRIVATE} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Toggle label="Hide this value" checked={row.secret ?? false} onChange={(e) => change(row, { secret: e.target.checked })} />
            <Button variant="secondary" onClick={() => onChange(rows.filter((r) => r !== row))}>Remove field</Button>
          </div>
        </fieldset>
      ))}
      {rows.length < LIMITS.fields && (
        <Button variant="secondary" className="self-start" onClick={() => onChange([...rows, { id: -Date.now(), label: '', value: '' }])}>Add a field</Button>
      )}
    </>
  )
}
