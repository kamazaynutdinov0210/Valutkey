import { defaultSettings, parseSettings, type GeneratorSettings } from '../generator'

export type RotationUnit = 'day' | 'week' | 'month'

/** Before items had types, a secure note was an entry with this category and no password. */
export const NOTE_CATEGORY = 'Secure note'

export const ITEM_TYPES = ['login', 'note', 'card', 'identity', 'wifi'] as const
export type ItemType = (typeof ITEM_TYPES)[number]
export const ITEM_TYPE_LABELS: Record<ItemType, { one: string; many: string }> = {
  login: { one: 'Login', many: 'Logins' },
  note: { one: 'Secure note', many: 'Secure notes' },
  card: { one: 'Card', many: 'Cards' },
  identity: { one: 'Identity', many: 'Identities' },
  wifi: { one: 'Wi-Fi', many: 'Wi-Fi' },
}

/** An extra field on an item. A secret one is hidden until asked for, and is never searched or previewed. */
export interface CustomField {
  label: string
  value: string
  secret?: boolean
}

export interface Rotation {
  every: number
  unit: RotationUnit
  lastRotatedAt: number
}
/** Longest reminder interval allowed per unit (about ten years). */
export const ROTATION_MAX: Record<RotationUnit, number> = { day: 3650, week: 520, month: 120 }
export function isValidRotation(every: unknown, unit: unknown): boolean {
  return (
    (unit === 'day' || unit === 'week' || unit === 'month') &&
    typeof every === 'number' &&
    Number.isInteger(every) &&
    every >= 1 &&
    every <= ROTATION_MAX[unit]
  )
}

export interface HistoryItem {
  password: string
  replacedAt: number
  reason: 'rotation' | 'edit' | 'import'
}

/** One saved item. Lives only inside an encrypted record. */
export interface Entry {
  id: string
  type?: ItemType // missing on items made before types existed; read it with itemType()
  fields?: CustomField[]
  title: string
  username: string
  url: string
  password: string
  notes: string
  tags: string[]
  category?: string
  favorite?: boolean
  lastAccessedAt?: number
  createdAt: number
  updatedAt: number
  generator: GeneratorSettings // reused to suggest a new password at rotation time
  rotation?: Rotation
  history: HistoryItem[] // previous passwords, newest first
  deletedAt?: number // a deleted entry stays as an empty "tombstone" so deletes can sync
  archivedAt?: number // soft archive for applications/accounts
  // Application & account management (optional; backward compatible)
  email?: string
  application?: string // grouping name for multiple accounts under one application
  accountStatus?: 'active' | 'inactive'
  icon?: string // emoji or data URL
  automationEnabled?: boolean
  automationMode?: 'manual' | 'assisted' | 'automatic'
  requireConfirmation?: boolean
  reminderEnabled?: boolean
  lastPasswordChangeAt?: number
  nextPasswordChangeAt?: number
  reminderIntervalDays?: number
  snoozedUntil?: number
  automationLastRunAt?: number
  automationLastStatus?: 'success' | 'failed' | 'pending'
  lastChangeMethod?: 'manual' | 'assisted' | 'automatic'
  lastChangeStatus?: 'success' | 'failed' | 'pending'
  lastChangeError?: string
  changeHistoryCount?: number
}

/** What the person types in the form. */
export interface EntryInput {
  type?: ItemType
  fields?: CustomField[]
  title: string
  username: string
  url: string
  password: string
  notes: string
  tags: string[]
  category?: string
  favorite?: boolean
  generator: GeneratorSettings
  /** Remind me to change it every N days/weeks/months. The clock itself (lastRotatedAt) is kept by the vault service. */
  rotation?: { every: number; unit: RotationUnit }
  // Application & account management (optional)
  email?: string
  application?: string
  accountStatus?: 'active' | 'inactive'
  icon?: string
  automationEnabled?: boolean
  automationMode?: 'manual' | 'assisted' | 'automatic'
  requireConfirmation?: boolean
  reminderEnabled?: boolean
  lastPasswordChangeAt?: number
  snoozedUntil?: number
  archivedAt?: number
  lastChangeMethod?: 'manual' | 'assisted' | 'automatic'
  lastChangeStatus?: 'success' | 'failed' | 'pending'
  lastChangeError?: string
}

export const LIMITS = { title: 200, username: 200, url: 2000, password: 1024, notes: 10_000, tag: 40, tags: 20, history: 20, category: 40, email: 200, application: 200, icon: 512, fields: 40, fieldLabel: 60, fieldValue: 4000 } as const

/** Messages are written for the person, so the form can show them as they are. */
export class EntryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EntryError'
  }
}

export function itemType(e: Pick<Entry, 'type' | 'category' | 'password'>): ItemType {
  // A type from a newer version is kept as it is and shown as a login.
  if (e.type) return ITEM_TYPES.includes(e.type) ? e.type : 'login'
  return e.category === NOTE_CATEGORY && !e.password ? 'note' : 'login'
}

/** Only these have a password of their own, so only these are rated, reused or due for a change. */
export const hasPassword = (type: ItemType): boolean => type === 'login' || type === 'wifi'

/** Empty rows are dropped. A value without a name is refused, because it would be shown without meaning. */
export function normalizeFields(fields: CustomField[]): CustomField[] {
  const out = fields
    .map((f) => ({ label: f.label.trim(), value: f.value, ...(f.secret ? { secret: true } : {}) }))
    .filter((f) => f.value.trim() !== '')
  if (out.some((f) => !f.label)) throw new EntryError('Give each extra field a name.')
  if (out.length > LIMITS.fields) throw new EntryError(`Use up to ${LIMITS.fields} extra fields.`)
  if (out.some((f) => f.label.length > LIMITS.fieldLabel)) throw new EntryError(`A field name is too long (up to ${LIMITS.fieldLabel} characters).`)
  if (out.some((f) => f.value.length > LIMITS.fieldValue)) throw new EntryError(`A field is too long (up to ${LIMITS.fieldValue} characters).`)
  return out
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    const tag = raw.trim().replace(/\s+/g, ' ')
    if (!tag || seen.has(tag.toLowerCase())) continue
    seen.add(tag.toLowerCase())
    out.push(tag)
  }
  if (out.length > LIMITS.tags || out.some((t) => t.length > LIMITS.tag)) {
    throw new EntryError(`Use up to ${LIMITS.tags} tags of ${LIMITS.tag} characters or fewer.`)
  }
  return out
}

export function parseTagText(text: string): string[] {
  return normalizeTags(text.split(','))
}

/** Checks and tidies form input before it is saved. */
export function normalizeInput(input: EntryInput): EntryInput {
  const title = input.title.trim()
  if (!title) throw new EntryError('Give this item a title.')
  const tooLong = (value: string, max: number, name: string) => {
    if (value.length > max) throw new EntryError(`${name} is too long (up to ${max} characters).`)
  }
  tooLong(title, LIMITS.title, 'The title')
  tooLong(input.username, LIMITS.username, 'The username')
  tooLong(input.url, LIMITS.url, 'The website')
  tooLong(input.password, LIMITS.password, 'The password')
  tooLong(input.notes, LIMITS.notes, 'The notes')
  if (input.rotation && !isValidRotation(input.rotation.every, input.rotation.unit)) {
    throw new EntryError('Choose a whole number of days, weeks or months for the reminder.')
  }
  const category = input.category?.trim()
  if (category) tooLong(category, LIMITS.category, 'The category')
  const email = input.email?.trim()
  if (email) tooLong(email, LIMITS.email, 'The email')
  const application = input.application?.trim()
  if (application) tooLong(application, LIMITS.application, 'The application')
  const icon = input.icon?.trim()
  if (icon) tooLong(icon, LIMITS.icon, 'The icon')
  if (input.accountStatus !== undefined && input.accountStatus !== 'active' && input.accountStatus !== 'inactive') throw new EntryError('Choose a valid account status.')
  if (input.automationMode !== undefined && !['manual', 'assisted', 'automatic'].includes(input.automationMode)) throw new EntryError('Choose a valid automation mode.')
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k)
  const out: EntryInput = {
    title,
    username: input.username.trim(),
    url: input.url.trim(),
    password: input.password,
    notes: input.notes,
    tags: normalizeTags(input.tags),
    generator: input.generator,
  }
  if (has('type')) out.type = input.type
  if (has('fields')) {
    const fields = normalizeFields(input.fields ?? [])
    out.fields = fields.length ? fields : undefined
  }
  if (has('category')) out.category = category || undefined
  if (has('favorite')) out.favorite = Boolean(input.favorite)
  if (has('rotation')) out.rotation = input.rotation
  if (has('email')) out.email = email || undefined
  if (has('application')) out.application = application || undefined
  if (has('icon')) out.icon = icon || undefined
  if (has('accountStatus')) out.accountStatus = input.accountStatus
  if (has('automationEnabled')) out.automationEnabled = input.automationEnabled === undefined ? undefined : Boolean(input.automationEnabled)
  if (has('automationMode')) out.automationMode = input.automationMode
  if (has('requireConfirmation')) out.requireConfirmation = input.requireConfirmation === undefined ? undefined : Boolean(input.requireConfirmation)
  if (has('reminderEnabled')) out.reminderEnabled = input.reminderEnabled === undefined ? undefined : Boolean(input.reminderEnabled)
  if (has('lastPasswordChangeAt')) out.lastPasswordChangeAt = input.lastPasswordChangeAt
  if (has('snoozedUntil')) out.snoozedUntil = input.snoozedUntil
  if (has('archivedAt')) out.archivedAt = input.archivedAt
  if (has('lastChangeMethod')) out.lastChangeMethod = input.lastChangeMethod
  if (has('lastChangeStatus')) out.lastChangeStatus = input.lastChangeStatus
  if (has('lastChangeError')) out.lastChangeError = input.lastChangeError
  return out
}

/** Convert a stored entry back into form input (only defined keys pass through). */
export function toEntryInput(entry: Entry): EntryInput {
  const out: EntryInput = {
    title: entry.title,
    username: entry.username,
    url: entry.url,
    password: entry.password,
    notes: entry.notes,
    tags: [...entry.tags],
    generator: entry.generator,
  }
  if (entry.type !== undefined) out.type = entry.type
  if (entry.fields !== undefined) out.fields = entry.fields.map((f) => ({ ...f }))
  if (entry.category !== undefined) out.category = entry.category
  if (entry.favorite !== undefined) out.favorite = entry.favorite
  if (entry.rotation !== undefined) out.rotation = { every: entry.rotation.every, unit: entry.rotation.unit }
  if (entry.email !== undefined) out.email = entry.email
  if (entry.application !== undefined) out.application = entry.application
  if (entry.icon !== undefined) out.icon = entry.icon
  if (entry.accountStatus !== undefined) out.accountStatus = entry.accountStatus
  if (entry.automationEnabled !== undefined) out.automationEnabled = entry.automationEnabled
  if (entry.automationMode !== undefined) out.automationMode = entry.automationMode
  if (entry.requireConfirmation !== undefined) out.requireConfirmation = entry.requireConfirmation
  if (entry.reminderEnabled !== undefined) out.reminderEnabled = entry.reminderEnabled
  if (entry.lastPasswordChangeAt !== undefined) out.lastPasswordChangeAt = entry.lastPasswordChangeAt
  if (entry.snoozedUntil !== undefined) out.snoozedUntil = entry.snoozedUntil
  if (entry.archivedAt !== undefined) out.archivedAt = entry.archivedAt
  if (entry.lastChangeMethod !== undefined) out.lastChangeMethod = entry.lastChangeMethod
  if (entry.lastChangeStatus !== undefined) out.lastChangeStatus = entry.lastChangeStatus
  if (entry.lastChangeError !== undefined) out.lastChangeError = entry.lastChangeError
  return out
}

export function passwordSetAt(e: Entry): number {
  return e.lastPasswordChangeAt ?? e.history[0]?.replacedAt ?? e.createdAt
}

/**
 * Makes a link we are willing to open. Only http and https: a saved "javascript:" address
 * must never become a clickable link. A bare "example.com" is treated as https.
 */
export function safeHttpUrl(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  // Only "scheme://" counts as a scheme. Anything else ("example.com", "localhost:3000", "javascript:x")
  // is treated as a host, and "javascript:x" then fails to parse as a host and port.
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

// ---- reading entries back from storage: never trust the shape, even after decryption ----

function fail(): never {
  throw new EntryError('A saved item is damaged.')
}
const asRecord = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : fail())
const str = (r: Record<string, unknown>, k: string, max: number): string => {
  const v = r[k]
  return typeof v === 'string' && v.length <= max ? v : fail()
}
const num = (r: Record<string, unknown>, k: string): number => {
  const v = r[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : fail()
}

// Every key this version reads. Anything else was written by a newer version, and is carried along
// untouched so that editing an item here does not delete what that version saved.
const KNOWN_KEYS = new Set([
  'id', 'type', 'fields', 'title', 'username', 'url', 'password', 'notes', 'tags', 'category', 'favorite', 'lastAccessedAt', 'createdAt', 'updatedAt',
  'generator', 'rotation', 'history', 'deletedAt', 'archivedAt', 'email', 'application', 'accountStatus', 'icon', 'automationEnabled', 'automationMode',
  'requireConfirmation', 'reminderEnabled', 'lastPasswordChangeAt', 'nextPasswordChangeAt', 'reminderIntervalDays', 'snoozedUntil', 'automationLastRunAt',
  'automationLastStatus', 'lastChangeMethod', 'lastChangeStatus', 'lastChangeError', 'changeHistoryCount',
  '__proto__', 'constructor', 'prototype', // never copied: they would change the object itself
])

function parseFields(raw: unknown): CustomField[] {
  if (!Array.isArray(raw) || raw.length > LIMITS.fields) fail()
  return (raw as unknown[]).map((item) => {
    const f = asRecord(item)
    return { label: str(f, 'label', LIMITS.fieldLabel), value: str(f, 'value', LIMITS.fieldValue), ...(f.secret === true ? { secret: true } : {}) }
  })
}

export function parseEntry(raw: unknown): Entry {
  const r = asRecord(raw)
  const tags = Array.isArray(r.tags) && r.tags.every((t) => typeof t === 'string' && t.length <= LIMITS.tag) && r.tags.length <= LIMITS.tags ? (r.tags as string[]) : fail()
  const history = Array.isArray(r.history) && r.history.length <= LIMITS.history ? r.history.map(parseHistory) : fail()

  let generator: GeneratorSettings
  try {
    generator = parseSettings(r.generator)
  } catch {
    generator = defaultSettings('password') // damaged settings must not lock someone out of their password
  }

  const entry: Entry = {
    id: str(r, 'id', 100),
    title: str(r, 'title', LIMITS.title),
    username: str(r, 'username', LIMITS.username),
    url: str(r, 'url', LIMITS.url),
    password: str(r, 'password', LIMITS.password),
    notes: str(r, 'notes', LIMITS.notes),
    tags,
    createdAt: num(r, 'createdAt'),
    updatedAt: num(r, 'updatedAt'),
    generator,
    history,
  }
  for (const key of Object.keys(r)) if (!KNOWN_KEYS.has(key)) (entry as unknown as Record<string, unknown>)[key] = r[key]
  if (typeof r.type === 'string' && r.type.length <= 40) entry.type = r.type as ItemType
  if (r.fields !== undefined) entry.fields = parseFields(r.fields)
  if (typeof r.category === 'string' && r.category.length <= LIMITS.category) entry.category = r.category
  if (r.favorite === true) entry.favorite = true
  if (typeof r.lastAccessedAt === 'number' && Number.isFinite(r.lastAccessedAt)) entry.lastAccessedAt = r.lastAccessedAt
  if (r.rotation !== undefined) entry.rotation = parseRotation(r.rotation)
  else if (typeof r.reminderIntervalDays === 'number' && Number.isInteger(r.reminderIntervalDays) && r.reminderIntervalDays >= 1 && r.reminderIntervalDays <= 3650) {
    const base = typeof r.lastPasswordChangeAt === 'number' ? r.lastPasswordChangeAt : (typeof r.updatedAt === 'number' ? r.updatedAt : 0)
    entry.rotation = { every: r.reminderIntervalDays, unit: 'day', lastRotatedAt: base }
  }
  if (r.deletedAt !== undefined) entry.deletedAt = num(r, 'deletedAt')
  if (typeof r.email === 'string' && r.email.length <= LIMITS.email) entry.email = r.email
  if (typeof r.application === 'string' && r.application.length <= LIMITS.application) entry.application = r.application
  if (r.accountStatus === 'active' || r.accountStatus === 'inactive') entry.accountStatus = r.accountStatus
  if (r.automationEnabled === true) entry.automationEnabled = true
  if (r.automationEnabled === false) entry.automationEnabled = false
  if (r.automationMode === 'manual' || r.automationMode === 'assisted' || r.automationMode === 'automatic') entry.automationMode = r.automationMode
  if (r.reminderEnabled === true) entry.reminderEnabled = true
  if (r.reminderEnabled === false) entry.reminderEnabled = false
  if (typeof r.lastPasswordChangeAt === 'number' && Number.isFinite(r.lastPasswordChangeAt)) entry.lastPasswordChangeAt = r.lastPasswordChangeAt
  if (typeof r.nextPasswordChangeAt === 'number' && Number.isFinite(r.nextPasswordChangeAt)) entry.nextPasswordChangeAt = r.nextPasswordChangeAt
  if (typeof r.reminderIntervalDays === 'number' && Number.isFinite(r.reminderIntervalDays)) entry.reminderIntervalDays = r.reminderIntervalDays
  if (typeof r.snoozedUntil === 'number' && Number.isFinite(r.snoozedUntil)) entry.snoozedUntil = r.snoozedUntil
  if (typeof r.automationLastRunAt === 'number' && Number.isFinite(r.automationLastRunAt)) entry.automationLastRunAt = r.automationLastRunAt
  if (r.automationLastStatus === 'success' || r.automationLastStatus === 'failed' || r.automationLastStatus === 'pending') entry.automationLastStatus = r.automationLastStatus
  if (typeof r.archivedAt === 'number' && Number.isFinite(r.archivedAt)) entry.archivedAt = r.archivedAt
  if (typeof r.icon === 'string' && r.icon.length <= LIMITS.icon) entry.icon = r.icon
  if (r.requireConfirmation === true) entry.requireConfirmation = true
  if (r.requireConfirmation === false) entry.requireConfirmation = false
  if (r.lastChangeMethod === 'manual' || r.lastChangeMethod === 'assisted' || r.lastChangeMethod === 'automatic') entry.lastChangeMethod = r.lastChangeMethod
  if (r.lastChangeStatus === 'success' || r.lastChangeStatus === 'failed' || r.lastChangeStatus === 'pending') entry.lastChangeStatus = r.lastChangeStatus
  if (typeof r.lastChangeError === 'string' && r.lastChangeError.length <= 500) entry.lastChangeError = r.lastChangeError
  if (entry.deletedAt === undefined && !entry.title) fail()
  return entry
}

function parseHistory(raw: unknown): HistoryItem {
  const r = asRecord(raw)
  const reason = r.reason
  if (reason !== 'rotation' && reason !== 'edit' && reason !== 'import') fail()
  return { password: str(r, 'password', LIMITS.password), replacedAt: num(r, 'replacedAt'), reason }
}

function parseRotation(raw: unknown): Rotation {
  const r = asRecord(raw)
  const unit = r.unit
  const every = num(r, 'every')
  if (!isValidRotation(every, unit)) fail()
  return { every, unit: unit as RotationUnit, lastRotatedAt: num(r, 'lastRotatedAt') }
}
