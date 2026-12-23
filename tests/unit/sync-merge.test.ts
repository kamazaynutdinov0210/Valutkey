import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../../src/generator'
import { describeMerge, emptyStats, mergeEntries, noChanges, type Versioned } from '../../src/sync/merge'
import { mergeHeaders } from '../../src/sync/headerMerge'
import type { Entry } from '../../src/vault/entry'
import type { VaultHeader } from '../../src/crypto/types'

let counter = 0
/** One side's copy of an entry. `iv` stands in for "which saved version this is". */
const v = (id: string, over: Partial<Entry> = {}, iv = `iv${++counter}`): Versioned => ({
  entry: {
    id,
    title: id,
    username: '',
    url: '',
    password: 'pw',
    notes: '',
    tags: [],
    createdAt: 1,
    updatedAt: 100,
    generator: defaultSettings('password'),
    history: [],
    ...over,
  },
  record: { id, v: 1, iv, ct: `ct-${iv}` },
})
const gone = (id: string, at: number) => v(id, { title: '', password: '', deletedAt: at, updatedAt: at })
const merge = (l: Versioned[], r: Versioned[], since: number | null = 50) => mergeEntries(l, r, since)
const byId = (items: ReturnType<typeof merge>['items'], id: string) => items.find((i) => i.entry.id === id)

describe('entries that exist on one side only', () => {
  it('sends local-only entries to the file and takes remote-only entries', () => {
    const { items, stats } = merge([v('a')], [v('b')])
    expect(byId(items, 'a')?.origin).toBe('local')
    expect(byId(items, 'b')?.origin).toBe('remote')
    expect([stats.sentToFile, stats.added]).toEqual([1, 1])
  })
  it('keeps a remote delete marker without counting it as something added', () => {
    const { items, stats } = merge([], [gone('x', 120)])
    expect(items).toHaveLength(1)
    expect(stats.added).toBe(0)
  })
})

describe('the same entry on both sides', () => {
  it('is unchanged when both copies are the same saved version', () => {
    const a = v('a', {}, 'same')
    const { stats, items } = merge([a], [v('a', {}, 'same')])
    expect(stats.unchanged).toBe(1)
    expect(noChanges(stats)).toBe(true)
    expect(items[0]?.origin).toBe('local')
  })
  it('takes the newer edit from the file, or keeps the newer local one', () => {
    const newerRemote = merge([v('a', { updatedAt: 100, title: 'old' })], [v('a', { updatedAt: 200, title: 'new' })], 150)
    expect(newerRemote.stats.updated).toBe(1)
    expect(byId(newerRemote.items, 'a')?.origin).toBe('remote')
    const newerLocal = merge([v('a', { updatedAt: 300, title: 'mine' })], [v('a', { updatedAt: 200, title: 'theirs' })], 250)
    expect(newerLocal.stats.sentToFile).toBe(1)
    expect(byId(newerLocal.items, 'a')?.entry.title).toBe('mine')
  })
  it('respects deletes: a newer delete removes, a newer edit survives an older delete', () => {
    const removed = merge([v('a', { updatedAt: 100 })], [gone('a', 200)], 150)
    expect(removed.stats.removed).toBe(1)
    expect(byId(removed.items, 'a')?.entry.deletedAt).toBe(200)

    const resurrected = merge([gone('a', 100)], [v('a', { updatedAt: 200 })], 150)
    expect(resurrected.stats.added).toBe(1)
    expect(byId(resurrected.items, 'a')?.entry.deletedAt).toBe(undefined)

    const localDeleteWins = merge([gone('a', 300)], [v('a', { updatedAt: 200 })], 250)
    expect(byId(localDeleteWins.items, 'a')?.entry.deletedAt).toBe(300)
  })
  it('breaks an exact tie the same way on both devices: a delete wins, then the larger IV', () => {
    const live = v('a', { updatedAt: 100 }, 'iv-b')
    const del = gone('a', 100)
    expect(byId(merge([live], [del], 50).items, 'a')?.entry.deletedAt).toBe(100)
    expect(byId(merge([del], [live], 50).items, 'a')?.entry.deletedAt).toBe(100)

    const x = v('a', { updatedAt: 100, title: 'X' }, 'iv-1')
    const y = v('a', { updatedAt: 100, title: 'Y' }, 'iv-2')
    expect(byId(merge([x], [y], 50).items, 'a')?.entry.title).toBe('Y')
    expect(byId(merge([y], [x], 50).items, 'a')?.entry.title).toBe('Y')
  })
})

describe('conflicts (changed on both devices since the last sync)', () => {
  it('keeps the newest version and keeps the other password in history', () => {
    const local = v('a', { updatedAt: 200, password: 'mine', history: [{ password: 'orig', replacedAt: 150, reason: 'edit' }] })
    const remote = v('a', { updatedAt: 300, password: 'theirs', history: [{ password: 'orig', replacedAt: 250, reason: 'edit' }] })
    const { items, stats } = merge([local], [remote], 100)
    const merged = byId(items, 'a')
    expect(stats.conflicts).toBe(1)
    expect(merged?.origin).toBe('merged')
    expect(merged?.record).toBe(null) // must be encrypted again
    expect(merged?.entry.password).toBe('theirs')
    const history = merged?.entry.history.map((h) => `${h.password}/${h.reason}`).sort()
    expect(history).toEqual(['mine/import', 'orig/edit'])
  })
  it('is not a conflict when only one side changed since the last sync', () => {
    const { stats, items } = merge([v('a', { updatedAt: 100, password: 'old' })], [v('a', { updatedAt: 300, password: 'new' })], 200)
    expect(stats.conflicts).toBe(0)
    expect(byId(items, 'a')?.origin).toBe('remote')
  })
  it('counts a conflict but needs no re-encryption when only non-password fields differ', () => {
    const { items, stats } = merge([v('a', { updatedAt: 200, notes: 'mine' })], [v('a', { updatedAt: 300, notes: 'theirs' })], 100)
    expect(stats.conflicts).toBe(1)
    expect(byId(items, 'a')?.origin).toBe('remote')
  })
  it('history never contains the current password, has no duplicates, and stays within 20', () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ password: `p${i}`, replacedAt: 1000 + i, reason: 'edit' as const }))
    const local = v('a', { updatedAt: 200, password: 'mine', history: many })
    const remote = v('a', { updatedAt: 300, password: 'p3', history: [{ password: 'p4', replacedAt: 5, reason: 'edit' }] })
    const merged = byId(merge([local], [remote], 100).items, 'a')?.entry.history ?? []
    expect(merged).toHaveLength(20)
    expect(merged.some((h) => h.password === 'p3')).toBe(false)
    expect(new Set(merged.map((h) => h.password)).size).toBe(20)
    expect(merged[0]?.replacedAt).toBe(1024)
  })
  it('is symmetric: both devices end with the same entry', () => {
    const a = v('a', { updatedAt: 200, password: 'one' })
    const b = v('a', { updatedAt: 300, password: 'two' })
    const x = byId(merge([a], [b], 100).items, 'a')?.entry
    const y = byId(merge([b], [a], 100).items, 'a')?.entry
    expect(x).toEqual(y)
  })
})

describe('one-time code secrets survive a conflict', () => {
  const secret = (value: string, label = 'One-time code secret') => ({ label, value, secret: true })
  const other = { label: 'Member number', value: '7' }

  it('puts the secret back when only the older version has it', () => {
    const { items } = merge([v('a', { updatedAt: 200, fields: [other] })], [v('a', { updatedAt: 150, fields: [secret('AAA')] })])
    expect(items[0]).toMatchObject({ origin: 'merged', record: null, entry: { updatedAt: 201, fields: [other, secret('AAA')] } })
  })
  it('keeps both when they differ, and both devices agree', () => {
    const newer = v('a', { updatedAt: 200, fields: [secret('NEW')] })
    const older = v('a', { updatedAt: 150, fields: [secret('OLD')] })
    const here = merge([newer], [older]).items[0]
    expect(here?.entry.fields).toEqual([secret('NEW'), secret('OLD', 'Earlier one-time code secret')])
    expect(merge([older], [newer]).items[0]?.entry).toEqual(here?.entry)
  })
  it('changes nothing when they match, nothing was in conflict, or the item was deleted', () => {
    const newer = v('a', { updatedAt: 200, fields: [secret('AAA')] })
    expect(merge([newer], [v('a', { updatedAt: 150, fields: [secret('AAA')] })]).items[0]?.record).toBe(newer.record)
    expect(merge([v('a', { updatedAt: 200 })], [v('a', { updatedAt: 40, fields: [secret('AAA')] })]).items[0]?.entry.fields).toBeUndefined()
    expect(merge([gone('a', 200)], [v('a', { updatedAt: 150, fields: [secret('AAA')] })]).items[0]?.entry.fields).toBeUndefined()
  })
})

describe('the older version of a conflict is kept as its own item', () => {
  const copies = (r: ReturnType<typeof merge>) => r.items.filter((i) => i.entry.title.endsWith('(other version)'))
  const older = (over: Partial<Entry> = {}) => v('a', { title: 'Bank', updatedAt: 150, ...over })
  const newer = (over: Partial<Entry> = {}) => v('a', { title: 'Bank', updatedAt: 200, ...over })

  it('when its notes, names, address or extra fields would be lost', () => {
    const lost: Partial<Entry>[] = [{ notes: 'n' }, { username: 'u' }, { email: 'e@example.com' }, { url: 'https://a.example' }, { title: 'Old bank' }, { fields: [{ label: 'PIN', value: '1', secret: true }] }]
    for (const over of lost) {
      const result = merge([older(over)], [newer()])
      expect(result.stats.keptBoth).toBe(1)
      expect(copies(result)).toHaveLength(1)
      expect(copies(result)[0]).toMatchObject({ origin: 'merged', record: null, entry: { ...over, title: `${over.title ?? 'Bank'} (other version)`, password: 'pw' } })
      expect(byId(result.items, 'a')?.entry.title).toBe('Bank')
    }
  })
  it('is the same item on both devices, with an id a file may hold', () => {
    const a = older({ notes: 'mine' })
    const b = newer({ notes: 'theirs' })
    const here = copies(merge([a], [b]))[0]?.entry
    expect(copies(merge([b], [a]))[0]?.entry).toEqual(here)
    const long = 'x'.repeat(100)
    const id = copies(merge([v(long, { notes: 'mine', updatedAt: 150 })], [v(long, { updatedAt: 200 })]))[0]?.entry.id
    expect(id?.length).toBeLessThanOrEqual(100)
    expect(id).not.toBe(long)
  })
  it('keeps the title within its limit', () => {
    const copy = copies(merge([older({ title: 'T'.repeat(200), notes: 'n' })], [newer()]))[0]
    expect(copy?.entry.title).toHaveLength(200)
  })
  it('is not made when nothing would be lost', () => {
    const totp = { label: 'One-time code secret', value: 'AAA', secret: true }
    const pairs: [Partial<Entry>, Partial<Entry>][] = [
      [{ password: 'x' }, {}], // kept in the history
      [{ fields: [totp] }, {}], // kept as a field
      [{}, { notes: 'only the newer one has notes' }],
      [{ favorite: true, lastAccessedAt: 5 }, {}],
    ]
    for (const [o, n] of pairs) expect(copies(merge([older(o)], [newer(n)]))).toHaveLength(0)
  })
  it('is not made for a plain update, a deleted item, or a device that has shared nothing yet', () => {
    expect(copies(merge([older({ notes: 'n' })], [newer()], 160))).toHaveLength(0)
    expect(copies(merge([older({ notes: 'n' })], [gone('a', 200)]))).toHaveLength(0)
    expect(copies(merge([older({ notes: 'n' })], [newer()], null))).toHaveLength(0)
  })
  it('does not come back once it exists, even if it was deleted', () => {
    const a = older({ notes: 'mine' })
    const b = newer()
    const id = copies(merge([a], [b]))[0]!.entry.id
    for (const known of [v(id, { title: 'Renamed' }), gone(id, 300)]) {
      const again = merge([a, known], [b])
      expect(again.stats.keptBoth).toBe(0)
      expect(again.items.filter((i) => i.entry.id === id)).toHaveLength(1)
    }
  })
})

describe('describeMerge', () => {
  it('speaks plainly', () => {
    expect(describeMerge(emptyStats())).toBe('Everything was already up to date.')
    expect(describeMerge({ ...emptyStats(), added: 2, updated: 1 })).toBe('From the file: added 2 items, updated 1 item.')
    expect(describeMerge({ ...emptyStats(), sentToFile: 1 })).toContain('1 change from this device was included in the file.')
    expect(describeMerge({ ...emptyStats(), conflicts: 2 })).toContain('2 items were changed in both places')
    expect(describeMerge({ ...emptyStats(), conflicts: 1, keptBoth: 1 })).toContain('1 older version is saved as its own item, marked “(other version)”.')
  })
})

describe('future timestamps (SYNC-001)', () => {
  const NOW = 1_000_000_000_000
  const future10y = NOW + 10 * 365 * 24 * 60 * 60 * 1000
  const future1h = NOW + 60 * 60 * 1000

  const vaultHeader = (over: Partial<{ passwordChangedAt?: number; recoveryChangedAt?: number; verifier?: string }> = {}): VaultHeader => ({
    formatVersion: 1,
    vaultId: 'vault-1',
    changedAt: 100,
    kdf: { alg: 'argon2id', salt: 'AAAAAAAAAAAAAAAAAAAAAA', memKiB: 19456, iterations: 2, parallelism: 1 },
    verifier: 'LOCAL',
    wrapped: { password: { iv: 'a', ct: 'b' }, recovery: { iv: 'c', ct: 'd' } },
    ...over,
  })

  it('R2 header: a remote password timestamp far in the future is not adopted', () => {
    const local = vaultHeader({ passwordChangedAt: NOW, verifier: 'LOCAL' })
    const remote = vaultHeader({ passwordChangedAt: future10y, verifier: 'OLD' })
    const result = mergeHeaders(local, remote, NOW)
    expect(result.passwordFromRemote).toBe(false)
    expect(result.header.verifier).toBe('LOCAL')
    expect(result.clockSkew).toBe(true)
  })

  it('header: within tolerance (now + 1 h) the remote still wins', () => {
    const local = vaultHeader({ passwordChangedAt: NOW, verifier: 'LOCAL' })
    const remote = vaultHeader({ passwordChangedAt: future1h, verifier: 'REMOTE' })
    const result = mergeHeaders(local, remote, NOW)
    expect(result.passwordFromRemote).toBe(true)
    expect(result.header.verifier).toBe('REMOTE')
    expect(result.clockSkew).toBe(false)
  })

  it('record: a remote entry stamped in the future does not overwrite a local entry', () => {
    const local = v('a', { updatedAt: NOW, title: 'mine' })
    const remote = v('a', { updatedAt: future10y, title: 'theirs' })
    const { items, stats } = mergeEntries([local], [remote], null, NOW)
    expect(byId(items, 'a')?.entry.title).toBe('mine')
    expect(stats.conflicts).toBe(1)
  })

  it('record: within tolerance the newer remote entry still wins', () => {
    const local = v('a', { updatedAt: NOW, title: 'mine' })
    const remote = v('a', { updatedAt: future1h, title: 'theirs' })
    const { items } = mergeEntries([local], [remote], null, NOW)
    expect(byId(items, 'a')?.entry.title).toBe('theirs')
  })
})
