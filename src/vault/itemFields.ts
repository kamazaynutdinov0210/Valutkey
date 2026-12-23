import type { CustomField, Entry, ItemType } from './entry'

export interface PresetField {
  label: string
  secret?: boolean
  hint?: string
}

/** The fields each type starts with. They are ordinary extra fields, so any version that reads those can show them. */
export const PRESET_FIELDS: Record<ItemType, PresetField[]> = {
  login: [],
  note: [],
  card: [
    { label: 'Name on card' },
    { label: 'Card number', secret: true },
    { label: 'Expiry date', hint: 'Month and year, like 04/29.' },
    { label: 'Security code', secret: true },
    { label: 'Card PIN', secret: true },
  ],
  identity: [{ label: 'Full name' }, { label: 'Phone' }, { label: 'Address' }, { label: 'Date of birth' }, { label: 'ID number', secret: true }],
  wifi: [{ label: 'Network name' }, { label: 'Security type', hint: 'For example WPA2 or WPA3.' }],
}

/** Name of the field that keeps the secret behind one-time codes when it comes from another app. */
export const TOTP_FIELD = 'One-time code secret'

/** The fields to show in the form: the type's own first, then any others the item already has. */
export function fieldsForForm(type: ItemType, saved: CustomField[]): CustomField[] {
  const presets = PRESET_FIELDS[type].map((p) => saved.find((f) => f.label === p.label) ?? { label: p.label, value: '', ...(p.secret ? { secret: true } : {}) })
  return [...presets, ...saved.filter((f) => !presets.includes(f))]
}

export const isPreset = (type: ItemType, label: string): boolean => PRESET_FIELDS[type].some((p) => p.label === label)

/** The moment a card stops working (the end of its month), or null if the date cannot be read. */
export function cardExpiresAt(entry: Pick<Entry, 'fields'>): number | null {
  const text = entry.fields?.find((f) => f.label === 'Expiry date')?.value ?? ''
  const match = /^\s*(\d{1,2})\s*[/\-. ]\s*(\d{2}|\d{4})\s*$/.exec(text)
  if (!match) return null
  const month = Number(match[1])
  const year = Number(match[2]) + (match[2]!.length === 2 ? 2000 : 0)
  return month >= 1 && month <= 12 ? new Date(year, month, 1).getTime() : null
}
