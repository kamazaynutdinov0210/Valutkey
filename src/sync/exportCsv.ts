import { itemType, type Entry } from '../vault/entry'

/** Column names our own importer reads back, and that other password managers recognise. */
const COLUMNS = ['title', 'type', 'username', 'email', 'url', 'password', 'notes', 'category', 'tags', 'favorite', 'fields'] as const

const quote = (value: string): string => (/[",\r\n]|^\s|\s$/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)
const list = (tags: string[]): string => (tags.some((t) => /[;,]|^\[/.test(t)) ? JSON.stringify(tags) : tags.join(';'))

/**
 * Every item as plain, readable text. Values are written exactly as saved. Some guides suggest adding a character
 * before "=" or "+" to protect spreadsheets, but that would silently change passwords, so the screen warns instead.
 */
export function exportCsv(entries: Entry[]): string {
  const rows = entries
    .filter((e) => e.deletedAt === undefined)
    .map((e) => {
      const row: Record<(typeof COLUMNS)[number], string> = {
        title: e.title,
        type: itemType(e),
        username: e.username,
        email: e.email ?? '',
        url: e.url,
        password: e.password,
        notes: e.notes,
        category: e.category ?? '',
        tags: list(e.tags),
        favorite: e.favorite ? '1' : '',
        fields: e.fields?.length ? JSON.stringify(e.fields) : '',
      }
      return COLUMNS.map((c) => quote(row[c])).join(',')
    })
  return [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}
