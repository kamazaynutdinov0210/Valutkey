import { ITEM_TYPES, LIMITS, normalizeInput, safeHttpUrl, type CustomField, type EntryInput, type ItemType } from '../vault/entry'
import { TOTP_FIELD } from '../vault/itemFields'
import { defaultSettings } from '../generator'
import { MAX_RECORDS } from './file'

export interface ImportRecord {
  title: string
  username: string
  email?: string // IMP-001: preserve email separately when a username column also exists
  url: string
  password: string
  notes: string
  tags: string[]
  favorite?: boolean
  type?: ItemType
  category?: string
  fields: CustomField[]
  sourceLine?: number
}

export interface ImportPreview {
  records: (ImportRecord & { selected: boolean; duplicateOf?: string; errors: string[]; /** Fails validation, so it cannot be imported. */ invalid?: boolean })[]
  detectedFormat: string
  mapping: Record<string, string>
  /** Columns that will not be imported. The preview names them, so nothing is lost without a word. */
  ignored: string[]
  errors: string[]
}

/** Largest CSV we will attempt to import (about 10 MB of text). */
export const MAX_CSV_CHARS = 10 * 1024 * 1024
/** Most rows a single import may add (aligned with the vault entry limit). */
export const MAX_CSV_ROWS = MAX_RECORDS

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i] ?? ''
    const n = text[i + 1]
    if (q) {
      if (c === '"' && n === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && n === '\n') i++; row.push(cell); if (row.some((x) => x !== '')) rows.push(row); row = []; cell = '' }
    else cell += c
  }
  row.push(cell)
  if (row.some((x) => x !== '')) rows.push(row)
  return rows
}

type Target = Exclude<keyof ImportRecord, 'sourceLine'> | 'totp'
const FIELD_ALIASES: Record<string, Target> = {
  title: 'title', name: 'title', 'login name': 'title',
  username: 'username', 'login_username': 'username', 'login username': 'username', user: 'username',
  email: 'email',
  url: 'url', uri: 'url', 'login_uri': 'url', 'login uri': 'url', website: 'url',
  password: 'password', 'login_password': 'password', 'login password': 'password',
  notes: 'notes', note: 'notes', 'extra': 'notes', comments: 'notes',
  tags: 'tags',
  folder: 'tags', grouping: 'tags', // LastPass calls folders "grouping"
  favorite: 'favorite', fav: 'favorite',
  type: 'type', category: 'category',
  fields: 'fields',
  totp: 'totp', otp: 'totp', otpauth: 'totp', login_totp: 'totp', 'login totp': 'totp',
}

const jsonList = (text: string): unknown[] | null => {
  if (!text.trim().startsWith('[')) return null
  try {
    const value: unknown = JSON.parse(text)
    return Array.isArray(value) ? value : null
  } catch {
    return null
  }
}

/** Our own export writes extra fields as JSON; Bitwarden writes one "name: value" per line. */
function parseFieldCell(text: string): CustomField[] {
  const list = jsonList(text)
  if (list) {
    return list.flatMap((item) => {
      const f = item as Partial<CustomField> | null
      return f && typeof f.label === 'string' && typeof f.value === 'string' ? [{ label: f.label, value: f.value, ...(f.secret === true ? { secret: true } : {}) }] : []
    })
  }
  return text.split(/\r?\n/).flatMap((line) => {
    if (!line.trim()) return []
    const colon = line.indexOf(': ')
    const at = colon <= LIMITS.fieldLabel ? colon : -1
    // Another app does not say which of its fields were hidden, so all of them are.
    return [{ label: at > 0 ? line.slice(0, at).trim() : 'Imported field', value: at > 0 ? line.slice(at + 2) : line, secret: true }]
  })
}

function parseType(text: string): ItemType | undefined {
  const t = text.trim().toLowerCase()
  return t === 'securenote' || t === 'secure note' ? 'note' : ITEM_TYPES.find((x) => x === t)
}

export function detectMapping(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const h of headers) {
    const k = h.trim().toLowerCase()
    if (!k) continue
    const field = FIELD_ALIASES[k]
    if (field) map[h] = field
  }
  return map
}

/** What will be saved for a row. The preview checks exactly this, so what it accepts can be imported. */
export function toInput(r: ImportRecord): EntryInput {
  return {
    title: r.title || 'Imported',
    username: r.username,
    email: r.email ?? '',
    url: r.url,
    password: r.password,
    notes: r.notes,
    tags: r.tags,
    favorite: r.favorite ?? false,
    ...(r.type ? { type: r.type } : {}),
    ...(r.category ? { category: r.category } : {}),
    ...(r.fields.length ? { fields: r.fields } : {}),
    generator: defaultSettings('password'),
  }
}

export function importCsv(text: string, existing: { title: string; username: string; url: string }[] = []): ImportPreview {
  const errors: string[] = []
  if (text.length > MAX_CSV_CHARS) {
    errors.push(`File is too large to import (limit ${Math.round(MAX_CSV_CHARS / 1_048_576)} MB).`)
    return { records: [], detectedFormat: 'unknown', mapping: {}, ignored: [], errors }
  }
  const rows = parseCsv(text.replace(/^\uFEFF/, ''))
  if (rows.length < 1) return { records: [], detectedFormat: 'unknown', mapping: {}, ignored: [], errors: ['File is empty.'] }
  if (rows.length - 1 > MAX_CSV_ROWS) {
    errors.push(`Too many rows to import (limit ${MAX_CSV_ROWS} per import).`)
    return { records: [], detectedFormat: 'unknown', mapping: {}, ignored: [], errors }
  }
  const headers = rows[0] ?? []
  const mapping = detectMapping(headers)
  const ignored = headers.filter((h) => h.trim() && !mapping[h])
  const format = headers.some((h) => /login_uri|login_username|login_password/i.test(h)) ? 'Bitwarden-compatible CSV'
    : headers.some((h) => /^Title$/i.test(h) && headers.some((x) => /^Url$/i.test(x))) ? 'Generic/1Password-like CSV'
    : 'Generic CSV'
  if (!Object.values(mapping).includes('title') && !Object.values(mapping).includes('password')) errors.push('Could not confidently map required columns. Review the preview before importing.')
  const existingKeys = new Set(existing.map((e) => `${e.title}\u0000${e.username}\u0000${safeHttpUrl(e.url) ?? e.url}`.toLowerCase()))
  const records = rows.slice(1).map((row, i) => {
    const rec: ImportPreview['records'][number] = { title: '', username: '', email: '', url: '', password: '', notes: '', tags: [], fields: [], sourceLine: i + 2, selected: true, errors: [] }
    headers.forEach((h, idx) => {
      const field = mapping[h]
      const val = row[idx] ?? ''
      if (!field) return
      const k = h.trim().toLowerCase()
      if (field === 'tags' && (k === 'folder' || k === 'grouping')) {
        if (val.trim()) rec.tags = [val.trim()]
      } else if (field === 'tags') {
        const own = jsonList(val)?.filter((t): t is string => typeof t === 'string')
        rec.tags = own ?? val.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
      } else if (field === 'title') rec.title = val
      else if (field === 'username') rec.username = val
      else if (field === 'email') rec.email = val
      else if (field === 'url') rec.url = val
      else if (field === 'password') rec.password = val
      else if (field === 'notes') rec.notes = val
      else if (field === 'favorite') rec.favorite = /^(1|true|yes|y)$/i.test(val.trim())
      else if (field === 'category') rec.category = val.trim() || undefined
      else if (field === 'type') rec.type = parseType(val)
      else if (field === 'fields') rec.fields.push(...parseFieldCell(val))
      else if (field === 'totp' && val.trim()) rec.fields.push({ label: TOTP_FIELD, value: val.trim(), secret: true })
    })
    if (!rec.title.trim()) rec.title = rec.url.trim() || `Imported item ${i + 1}`
    if (rec.url && !/^https?:\/\//i.test(rec.url) && !/^[a-z][a-z0-9+.-]*:/i.test(rec.url)) rec.url = `https://${rec.url}`
    if (/^(javascript|data|vbscript):/i.test(rec.url.trim())) { rec.errors.push('Unsafe URL scheme removed.'); rec.url = '' }
    // validate against the same rules as manual entry
    try {
      normalizeInput(toInput(rec))
    } catch (e) {
      rec.errors.push(e instanceof Error ? e.message : 'Invalid row.')
      rec.selected = false
      rec.invalid = true
    }
    // dedup within file
    const normUrl = safeHttpUrl(rec.url) ?? rec.url
    const key = `${rec.title}\u0000${rec.username}\u0000${normUrl}`.toLowerCase()
    if (existingKeys.has(key)) { rec.duplicateOf = 'Existing entry'; rec.selected = false }
    existingKeys.add(key)
    if (!rec.password && !rec.username && !rec.notes && !rec.fields.length) rec.errors.push('Row has little useful data.')
    return rec
  }).filter((r) => r.title || r.password || r.username)
  return { records, detectedFormat: format, mapping, ignored, errors }
}
