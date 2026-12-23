import { describe, expect, it } from 'vitest'
import { exportCsv } from '../../src/sync/exportCsv'
import { importCsv, MAX_CSV_CHARS, MAX_CSV_ROWS, toInput } from '../../src/sync/importCsv'
import { defaultSettings } from '../../src/generator'
import type { Entry } from '../../src/vault/entry'

describe('CSV import', () => {
  it('parses Bitwarden-like CSV and detects duplicates', () => {
    const csv = `name,login_username,login_password,login_uri,notes\nGitHub,alice,secret,https://github.com,\n`
    const p = importCsv(csv, [{ title: 'GitHub', username: 'alice', url: 'https://github.com' }])
    expect(p.detectedFormat).toMatch(/Bitwarden/)
    expect(p.records[0]?.duplicateOf).toBeTruthy()
    expect(p.records[0]?.selected).toBe(false)
  })

  it('maps generic columns and removes unsafe URLs', () => {
    const csv = `title,username,password,url\nSite,u,p,javascript:alert(1)\n`
    const p = importCsv(csv)
    expect(p.records[0]?.url).toBe('')
    expect(p.records[0]?.errors.join(' ')).toMatch(/Unsafe/)
  })

  it('R4: email column is stored in Entry.email when username is present', () => {
    const csv = `title,username,email,password\nSite,u,alice@example.com,secret\n`
    const p = importCsv(csv)
    expect(p.records[0]?.email).toBe('alice@example.com')
    expect(p.records[0]?.username).toBe('u')
  })

  it('unsupported columns are listed as ignored, not silently dropped', () => {
    const csv = `title,reprompt,favorite,Passkey\nSite,0,1,abc\n`
    const p = importCsv(csv)
    expect(p.ignored).toEqual(['reprompt', 'Passkey'])
    expect(p.records[0]?.favorite).toBe(true)
  })

  it('keeps one-time code secrets, custom fields and item types from Bitwarden', () => {
    const csv = `folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n,,login,Site,,"PIN: 1234\nHint: a: b",0,https://a.example,sam,pw,JBSWY3DPEHPK3PXP\n,,note,Door,Code 7,,0,,,,\n`
    const p = importCsv(csv)
    expect(p.ignored).toEqual(['reprompt'])
    expect(p.records[0]).toMatchObject({
      type: 'login',
      fields: [
        { label: 'PIN', value: '1234', secret: true },
        { label: 'Hint', value: 'a: b', secret: true },
        { label: 'One-time code secret', value: 'JBSWY3DPEHPK3PXP', secret: true },
      ],
    })
    expect(p.records[1]).toMatchObject({ type: 'note', title: 'Door', notes: 'Code 7', selected: true, errors: [] })
  })

  it('brings back everything our own export wrote, however awkward', () => {
    const base = { url: '', tags: [], createdAt: 1, updatedAt: 1, generator: defaultSettings('password'), history: [] }
    const entries: Entry[] = [
      { ...base, id: '1', title: 'Quote "x", comma', username: ' spaced ', password: '=1+1,"\r\n', notes: 'two\nlines', tags: ['a;b', 'c'], favorite: true, category: 'Banking', email: 'a@b.example', url: 'https://x.example/' },
      { ...base, id: '2', type: 'card', title: 'Card', username: '', password: '', notes: '', fields: [{ label: 'Card number', value: '4000 0000', secret: true }, { label: 'Colour', value: 'é: 漢\n2' }] },
      { ...base, id: '3', title: 'Deleted', username: '', password: 'gone', notes: '', deletedAt: 5 },
    ]
    const text = exportCsv(entries)
    expect(text).not.toContain('gone')
    const { records, ignored } = importCsv(text)
    expect(ignored).toEqual([])
    expect(records).toHaveLength(2)
    expect(toInput(records[0]!)).toMatchObject({ type: 'login', title: 'Quote "x", comma', username: ' spaced ', password: '=1+1,"\r\n', notes: 'two\nlines', tags: ['a;b', 'c'], favorite: true, category: 'Banking', email: 'a@b.example' })
    expect(toInput(records[1]!)).toMatchObject({ type: 'card', fields: entries[1]!.fields })
  })

  it('Bitwarden favorite 1 becomes favorite: true', () => {
    const csv = `title,favorite,password\nSite,1,secret\n`
    const p = importCsv(csv)
    expect(p.records[0]?.favorite).toBe(true)
  })

  it('folder column becomes one tag, not split by commas', () => {
    const csv = `title,folder,password\nSite,Work / Finance,secret\n`
    const p = importCsv(csv)
    expect(p.records[0]?.tags).toEqual(['Work / Finance'])
  })

  it('tags column splits by semicolon', () => {
    const csv = `title,tags,password\nSite,a;b;c,secret\n`
    const p = importCsv(csv)
    expect(p.records[0]?.tags).toEqual(['a', 'b', 'c'])
  })

  it('refuses files over the size limit', () => {
    const p = importCsv('x'.repeat(MAX_CSV_CHARS + 1))
    expect(p.errors.join(' ')).toMatch(/too large/i)
    expect(p.records).toHaveLength(0)
  })

  it('refuses more than MAX_CSV_ROWS rows', () => {
    const rows = ['title,password'].concat(Array.from({ length: MAX_CSV_ROWS + 1 }, (_, i) => `t${i},p${i}`)).join('\n')
    const p = importCsv(rows)
    expect(p.errors.join(' ')).toMatch(/Too many rows/i)
    expect(p.records).toHaveLength(0)
  })

  it('keeps LastPass folders (grouping) as a tag and the fav flag as a favorite', () => {
    const csv = `url,username,password,totp,extra,name,grouping,fav\nhttps://example.com,bob,pw1,,a note,Example,Work,1\nhttps://other.example,amy,pw2,,,Other,,0\n`
    const p = importCsv(csv)
    expect(p.mapping).toMatchObject({ grouping: 'tags', fav: 'favorite', extra: 'notes', name: 'title' })
    expect(p.records[0]).toMatchObject({ title: 'Example', tags: ['Work'], favorite: true, notes: 'a note' })
    expect(p.records[1]).toMatchObject({ title: 'Other', tags: [], favorite: false })
    expect(p.ignored).not.toContain('grouping')
    expect(p.ignored).not.toContain('fav')
  })

  it('marks rows that fail validation as invalid so they cannot be selected', () => {
    const long = 'x'.repeat(100_000)
    const csv = `title,password\nOk,pw\nBad,${long}\n`
    const p = importCsv(csv)
    expect(p.records[0]?.invalid).toBeUndefined()
    expect(p.records[1]).toMatchObject({ invalid: true, selected: false })
  })
})
