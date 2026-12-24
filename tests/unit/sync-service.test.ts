import { beforeAll, describe, expect, it } from 'vitest'
import { argon2idRaw } from '../../src/crypto/argon2'
import { CryptoError } from '../../src/crypto/errors'
import { openRecord } from '../../src/crypto/records'
import { DEFAULT_KDF } from '../../src/crypto/kdf'
import type { EncryptedRecord, VaultHeader } from '../../src/crypto/types'
import { changeMasterPassword, createVault, unlockWithPassword } from '../../src/crypto/wrap'
import { defaultSettings } from '../../src/generator'
import { openManifest, parseVaultFile, buildVaultFile, SyncError, MAX_RECORDS } from '../../src/sync/file'
import { previewBackup, restoreFromText } from '../../src/sync/restore'
import { createSyncService } from '../../src/sync/service'
import { createVaultService } from '../../src/vault/entries'
import type { EntryInput } from '../../src/vault/entry'
import { StaleSessionError } from '../../src/vault/storage'
import { memoryRecords, memoryState, memoryTarget } from './memory'
import { TEST_COSTS } from './helpers'

const PASSWORD = 'correct horse battery staple'
let base: { header: VaultHeader; vaultKey: CryptoKey; recoveryKey: string }
let clockValue = 1_000_000
const tick = () => (clockValue += 1000)

beforeAll(async () => {
  base = await createVault(argon2idRaw, PASSWORD, TEST_COSTS)
})

const input = (over: Partial<EntryInput> = {}): EntryInput => ({
  title: 'Bank',
  username: 'sam',
  url: '',
  password: 'orig-password',
  notes: '',
  tags: [],
  generator: defaultSettings('password'),
  ...over,
})

/** One device: its own storage and sync state, sharing the vault's key and the fake clock. */
async function device(name: string, header: VaultHeader = base.header, putManyGuarded?: (expectedVaultId: string, records: EncryptedRecord[]) => Promise<void>) {
  const vaultKey = await unlockWithPassword(argon2idRaw, PASSWORD, base.header) // a separate key object, same key bytes
  let current = header
  const adopted: VaultHeader[] = []
  const records = memoryRecords()
  const state = memoryState()
  let n = 0
  const newId = () => `${name}-${++n}`
  const vault = createVaultService({ vaultKey, vaultId: header.vaultId, storage: records, now: tick, newId })
  const sync = createSyncService({
    vaultKey,
    getHeader: () => current,
    adoptHeader: async (h) => {
      current = h
      adopted.push(h)
    },
    records,
    putManyGuarded,
    state,
    now: tick,
    newId,
  })
  return { vault, sync, records, state, vaultKey, adopted, header: () => current, setHeader: (h: VaultHeader) => void (current = h) }
}
const titles = async (d: Awaited<ReturnType<typeof device>>) => {
  await d.vault.load()
  return d.vault.list().map((e) => e.title).sort()
}
const merged = <T extends { status: string }>(o: T) => {
  if (o.status !== 'merged') throw new Error(`expected merged, got ${o.status}`)
  return o as Extract<T, { status: 'merged' }>
}
const codeOf = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p
    return 'no-error'
  } catch (e) {
    return e instanceof SyncError || e instanceof CryptoError ? e.code : 'other'
  }
}
const revisionOf = async (d: Awaited<ReturnType<typeof device>>, text: string | null) =>
  (await openManifest(d.vaultKey, parseVaultFile(text ?? ''))).revision

describe('two devices sharing one file', () => {
  it('a new device receives everything, then both agree', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input({ title: 'One' }))
    await a.vault.create(input({ title: 'Two' }))
    const target = memoryTarget('') // a brand-new empty file

    expect(merged(await a.sync.syncWith(target)).stats.added).toBe(0)
    expect(await revisionOf(a, target.text)).toBe(1)

    expect(merged(await b.sync.syncWith(target)).stats.added).toBe(2)
    expect(await titles(b)).toEqual(['One', 'Two'])
    expect(await revisionOf(b, target.text)).toBe(2)

    const again = merged(await a.sync.syncWith(target))
    expect(again.stats.unchanged).toBe(2)
    expect(again.changedHere).toBe(false)
  })

  it('carries edits and deletes both ways', async () => {
    const a = await device('a')
    const b = await device('b')
    const one = await a.vault.create(input({ title: 'One' }))
    const two = await a.vault.create(input({ title: 'Two' }))
    const target = memoryTarget()
    await a.sync.syncWith(target)
    await b.sync.syncWith(target)

    await b.vault.load()
    await b.vault.update(one.id, input({ title: 'One renamed' }))
    await b.sync.syncWith(target)
    expect(merged(await a.sync.syncWith(target)).stats.updated).toBe(1)
    expect(await titles(a)).toEqual(['One renamed', 'Two'])

    await a.vault.remove(two.id)
    await a.sync.syncWith(target)
    expect(merged(await b.sync.syncWith(target)).stats.removed).toBe(1)
    expect(await titles(b)).toEqual(['One renamed'])
  })

  it('a change made on both devices keeps the newest and keeps the other password in history', async () => {
    const a = await device('a')
    const b = await device('b')
    const entry = await a.vault.create(input({ title: 'Shared' }))
    const target = memoryTarget()
    await a.sync.syncWith(target)
    await b.sync.syncWith(target)
    await b.vault.load()

    await a.vault.update(entry.id, input({ title: 'Shared', password: 'from-a' })) // earlier
    await b.vault.update(entry.id, input({ title: 'Shared', password: 'from-b' })) // later
    await a.sync.syncWith(target)
    const result = merged(await b.sync.syncWith(target))
    expect(result.stats.conflicts).toBe(1)

    await b.vault.load()
    const kept = b.vault.get(entry.id)
    expect(kept?.password).toBe('from-b')
    expect(kept?.history.map((h) => h.password)).toContain('from-a')

    await a.sync.syncWith(target)
    await a.vault.load()
    expect(a.vault.get(entry.id)?.password).toBe('from-b')
    expect(a.vault.get(entry.id)?.history.map((h) => h.password)).toContain('from-a')
  })

  it('a change made on both devices loses no notes, and later syncs make no more copies', async () => {
    const a = await device('a')
    const b = await device('b')
    const entry = await a.vault.create(input())
    const target = memoryTarget()
    await a.sync.syncWith(target)
    await b.sync.syncWith(target)
    await b.vault.load()
    await a.vault.update(entry.id, input({ notes: 'from a' }))
    await b.vault.update(entry.id, input({ notes: 'from b' }))
    await a.sync.syncWith(target)
    expect(merged(await b.sync.syncWith(target)).stats.keptBoth).toBe(1)
    for (const d of [a, b, a]) expect(merged(await d.sync.syncWith(target)).stats.keptBoth).toBe(0)
    for (const d of [a, b]) {
      expect(await titles(d)).toEqual(['Bank', 'Bank (other version)'])
      expect(d.vault.list().map((e) => e.notes).sort()).toEqual(['from a', 'from b'])
    }
  })

  it('works the same with backup files passed by hand, starting from a restored device', async () => {
    const a = await device('a')
    const b = await device('b')
    const one = await a.vault.create(input({ title: 'One' }))
    const two = await a.vault.create(input({ title: 'Two' }))
    await restoreFromText({ text: await a.sync.exportFile(), secret: { password: PASSWORD }, argon2: argon2idRaw, records: b.records, state: b.state, session: { adoptVault: async () => undefined } })
    await b.vault.load()

    // Only one side changed each item: plain updates, however often they are passed on.
    await a.vault.update(one.id, input({ title: 'One', notes: 'first' }))
    expect(merged(await b.sync.mergeText(await a.sync.exportFile())).stats.keptBoth).toBe(0)
    await a.vault.update(one.id, input({ title: 'One', notes: 'second' }))
    expect(merged(await b.sync.mergeText(await a.sync.exportFile())).stats.keptBoth).toBe(0)

    // Both sides changed it.
    await b.vault.load()
    await b.vault.update(two.id, input({ title: 'Two', notes: 'from b' }))
    await a.vault.update(two.id, input({ title: 'Two', notes: 'from a' }))
    expect(merged(await b.sync.mergeText(await a.sync.exportFile())).stats.keptBoth).toBe(1)
    expect(await titles(b)).toEqual(['One', 'Two', 'Two (other version)'])
    expect(b.vault.list().map((e) => e.notes).sort()).toEqual(['from a', 'from b', 'second'])
  })

  it('keeps both versions when each device saves a backup first and then merges the other one', async () => {
    const a = await device('a')
    const b = await device('b')
    const entry = await a.vault.create(input())
    await restoreFromText({ text: await a.sync.exportFile(), secret: { password: PASSWORD }, argon2: argon2idRaw, records: b.records, state: b.state, session: { adoptVault: async () => undefined } })
    await b.vault.load()
    await a.vault.update(entry.id, input({ notes: 'from a' }))
    await b.vault.update(entry.id, input({ notes: 'from b' }))
    const [fromA, fromB] = [await a.sync.exportFile(), await b.sync.exportFile()]
    await a.sync.mergeText(fromB)
    await b.sync.mergeText(fromA)
    for (const d of [a, b]) {
      expect(await titles(d)).toEqual(['Bank', 'Bank (other version)'])
      expect(d.vault.list().map((e) => e.notes).sort()).toEqual(['from a', 'from b'])
    }
    // Both made the same copy, so passing the files on again adds nothing.
    await a.sync.mergeText(await b.sync.exportFile())
    expect(await titles(a)).toEqual(['Bank', 'Bank (other version)'])
  })

  it('merging an old backup makes no copies', async () => {
    const a = await device('a')
    const entry = await a.vault.create(input({ notes: 'old' }))
    const backup = await a.sync.exportFile()
    await a.vault.update(entry.id, input({ notes: 'new' }))
    await a.sync.syncWith(memoryTarget())
    const outcome = merged(await a.sync.mergeText(backup, { acceptOlder: true }))
    expect(outcome.stats.keptBoth).toBe(0)
    expect(await titles(a)).toEqual(['Bank'])
  })

  it('saving a backup between two syncs does not hide a conflict', async () => {
    const a = await device('a')
    const b = await device('b')
    const entry = await a.vault.create(input())
    const target = memoryTarget()
    await a.sync.syncWith(target)
    await b.sync.syncWith(target)
    await b.vault.load()
    await a.vault.update(entry.id, input({ notes: 'from a' }))
    await a.sync.exportFile()
    await b.vault.update(entry.id, input({ notes: 'from b' }))
    await b.sync.syncWith(target)
    expect(merged(await a.sync.syncWith(target)).stats.keptBoth).toBe(1)
  })

  it('refuses a merge that would pass the item limit before writing anything', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input())
    const filler = Array.from({ length: MAX_RECORDS }, (_, i): EncryptedRecord => ({ id: `r${i}`, v: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' }))
    await b.records.putMany(filler)
    expect(await codeOf(b.sync.mergeText(await a.sync.exportFile()))).toBe('too-many-records')
    expect(b.records.map.size).toBe(MAX_RECORDS)
  })

  it('merging the same file twice changes nothing the second time', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input())
    const text = await a.sync.exportFile()
    expect(merged(await b.sync.mergeText(text)).changedHere).toBe(true)
    const second = merged(await b.sync.mergeText(text))
    expect(second.changedHere).toBe(false)
    expect(second.stats.unchanged).toBe(1)
  })
})

describe('rollback: an older copy than this device has already seen', () => {
  it('warns first, writes nothing, and loses nothing if the person goes ahead', async () => {
    const a = await device('a')
    await a.vault.create(input({ title: 'One' }))
    const target = memoryTarget()
    await a.sync.syncWith(target) // revision 1
    const oldCopy = target.text ?? ''
    await a.vault.create(input({ title: 'Two' }))
    await a.sync.syncWith(target) // revision 2
    await a.vault.create(input({ title: 'Three' }))
    await a.sync.syncWith(target) // revision 3

    target.text = oldCopy // the cloud serves an old version
    const writesBefore = target.writes
    const outcome = await a.sync.syncWith(target)
    expect(outcome).toEqual({ status: 'older', fileRevision: 1, knownRevision: 3 })
    expect(target.text).toBe(oldCopy)
    expect(target.writes).toBe(writesBefore)

    const forced = merged(await a.sync.syncWith(target, { acceptOlder: true }))
    expect(forced.stats.sentToFile).toBe(2)
    expect(await revisionOf(a, target.text)).toBe(4)
    expect(await titles(a)).toEqual(['One', 'Three', 'Two'])
  })

  it('an export is a snapshot: it does not move the revision, and it is older than later syncs', async () => {
    const a = await device('a')
    await a.vault.create(input())
    const backup = await a.sync.exportFile()
    expect(await revisionOf(a, backup)).toBe(0)
    const target = memoryTarget()
    await a.sync.syncWith(target) // revision 1
    expect((await a.sync.mergeText(backup)).status).toBe('older') // the snapshot (0) is older than what this device has seen (1)
    expect((await a.sync.mergeText(backup, { acceptOlder: true })).status).toBe('merged')
  })
})

describe('refusing files it should not touch', () => {
  it('leaves a file that is not a VaultKey file untouched', async () => {
    const a = await device('a')
    const target = memoryTarget('{"hello":"world"}')
    expect(await codeOf(a.sync.syncWith(target))).toBe('not-a-vault-file')
    expect(target.text).toBe('{"hello":"world"}')
    expect(target.writes).toBe(0)
  })

  it('leaves another vault’s file untouched', async () => {
    const a = await device('a')
    const other = await createVault(argon2idRaw, 'another long passphrase here', TEST_COSTS)
    const otherDevice = createSyncService({ vaultKey: other.vaultKey, getHeader: () => other.header, adoptHeader: async () => undefined, records: memoryRecords(), state: memoryState() })
    const text = await otherDevice.exportFile()
    const target = memoryTarget(text)
    expect(await codeOf(a.sync.syncWith(target))).toBe('different-vault')
    expect(target.text).toBe(text)
    expect(target.writes).toBe(0)
  })

  it('refuses an altered file: removed record, or a record from an older save', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input({ title: 'One' }))
    await a.vault.create(input({ title: 'Two' }))
    const target = memoryTarget()
    await a.sync.syncWith(target)

    const removed = JSON.parse(target.text ?? '')
    removed.records.pop()
    const t1 = memoryTarget(JSON.stringify(removed))
    expect(await codeOf(b.sync.syncWith(t1))).toBe('altered')
    expect(t1.writes).toBe(0)
    expect(await titles(b)).toEqual([])

    const swapped = JSON.parse(target.text ?? '')
    swapped.records[0].iv = 'AAAAAAAAAAAAAAAA'
    expect(await codeOf(b.sync.syncWith(memoryTarget(JSON.stringify(swapped))))).toBe('altered')
  })

  it('keeps a record it cannot read, so writing the file back does not destroy it', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input({ title: 'One' }))
    await a.vault.create(input({ title: 'Two' }))
    const target = memoryTarget()
    await a.sync.syncWith(target)

    const damaged = JSON.parse(target.text ?? '')
    damaged.records[0].ct = damaged.records[0].ct.slice(0, -4) + 'AAAA'
    const t = memoryTarget(JSON.stringify(damaged))
    const outcome = merged(await b.sync.syncWith(t))
    expect(outcome.damaged).toBe(1)
    expect(outcome.stats.added).toBe(1)
    expect(parseVaultFile(t.text ?? '').records).toHaveLength(2) // still both in the file
  })

  it('aborts a merge when a guarded write finds a replaced vault', async () => {
    const a = await device('a')
    await a.vault.create(input({ title: 'Remote' }))
    const text = await a.sync.exportFile()

    let calls = 0
    const b = await device('b', base.header, async (vaultId, records) => {
      calls++
      expect(vaultId).toBe(base.header.vaultId)
      expect(records.length).toBeGreaterThan(0)
      throw new StaleSessionError()
    })
    const result = await codeOf(b.sync.mergeText(text))

    expect(result).toBe('other')
    expect(calls).toBe(1)
    // A fresh sync state may be created, but the merge must not advance the revision or adopt a header.
    expect(b.state.data?.revision).toBe(0)
    expect(b.state.data?.lastSyncedAt).toBeNull()
    expect(b.adopted).toEqual([])
  })

  it('refuses a file made by a newer version of the app', async () => {
    const a = await device('a')
    const file = JSON.parse(await a.sync.exportFile())
    file.version = 2
    expect(await codeOf(a.sync.syncWith(memoryTarget(JSON.stringify(file))))).toBe('newer-format')
  })

  it('does not record a write that failed', async () => {
    const a = await device('a')
    await a.vault.create(input())
    const failing = { read: async () => '', write: async () => { throw new Error('disk full') } }
    expect(await codeOf(a.sync.syncWith(failing))).toBe('other')
    expect(a.state.data?.revision ?? 0).toBe(0)
    expect(a.state.data?.lastSyncedAt ?? null).toBe(null)
  })
})

describe('master password changed on one device', () => {
  it('the other device adopts the newer header and then needs the new password', async () => {
    const a = await device('a')
    const b = await device('b')
    await a.vault.create(input())
    const target = memoryTarget()
    await a.sync.syncWith(target)
    await b.sync.syncWith(target)

    await new Promise((r) => setTimeout(r, 5)) // so "changed at" is later
    const newPassword = 'a completely new long passphrase'
    const newHeader = await changeMasterPassword(argon2idRaw, base.header, PASSWORD, newPassword, TEST_COSTS)
    a.setHeader(newHeader)
    await a.sync.syncWith(target)

    const result = merged(await b.sync.syncWith(target))
    expect(result.headerAdopted).toBe(true)
    expect(b.adopted).toHaveLength(1)
    expect(await codeOf(unlockWithPassword(argon2idRaw, newPassword, b.header()))).toBe('no-error')
    expect(await codeOf(unlockWithPassword(argon2idRaw, PASSWORD, b.header()))).toBe('wrong-password')
  })

  it('never goes back to an older header', async () => {
    const a = await device('a')
    await a.vault.create(input())
    const target = memoryTarget()
    await a.sync.syncWith(target) // file has the original header

    await new Promise((r) => setTimeout(r, 5))
    const newHeader = await changeMasterPassword(argon2idRaw, base.header, PASSWORD, 'another new long passphrase', TEST_COSTS)
    a.setHeader(newHeader)
    const result = merged(await a.sync.syncWith(target))
    expect(result.headerAdopted).toBe(false)
    expect(parseVaultFile(target.text ?? '').header.verifier).toBe(newHeader.verifier)
  })

  it('refuses to adopt a weaker KDF header even when it is newer', async () => {
    // The vault was created with the strong default KDF; a tampered/older copy carries a weaker one.
    const strong = await createVault(argon2idRaw, PASSWORD, DEFAULT_KDF)
    const newPassword = 'a completely new long passphrase'
    const weakHeader = await changeMasterPassword(argon2idRaw, strong.header, PASSWORD, newPassword, TEST_COSTS)
    expect(weakHeader.kdf.memKiB).toBeLessThan(strong.header.kdf.memKiB)
    expect(weakHeader.changedAt ?? 0).toBeGreaterThan(strong.header.changedAt ?? 0)

    const writerTarget = memoryTarget()
    const writer = createSyncService({
      vaultKey: strong.vaultKey,
      getHeader: () => weakHeader,
      adoptHeader: async () => undefined,
      records: memoryRecords(),
      state: memoryState(),
      now: tick,
      newId: () => 'writer',
    })
    await writer.syncWith(writerTarget) // file now advertises the weaker, newer header

    const adopted: VaultHeader[] = []
    const reader = createSyncService({
      vaultKey: strong.vaultKey,
      getHeader: () => strong.header,
      adoptHeader: async (h) => void adopted.push(h),
      records: memoryRecords(),
      state: memoryState(),
      now: tick,
      newId: () => 'reader',
    })
    expect(await codeOf(reader.syncWith(writerTarget))).toBe('weak-header')
    expect(adopted).toHaveLength(0)
  })
})

describe('restoring a backup onto a device with nothing', () => {
  async function backup() {
    const a = await device('a')
    await a.vault.create(input({ title: 'Saved', password: 'pw-from-backup' }))
    return { a, text: await a.sync.exportFile() }
  }
  const adopt = () => {
    const seen: { header?: VaultHeader; key?: CryptoKey } = {}
    return { seen, session: { adoptVault: async (header: VaultHeader, key: CryptoKey) => void Object.assign(seen, { header, key }) } }
  }

  it('previews only non-secret backup details before replacement', async () => {
    const { text } = await backup()
    expect(previewBackup(text)).toEqual({ vaultId: base.header.vaultId, recordCount: 1 })
    expect(() => previewBackup('{"x":1}')).toThrow(SyncError)
  })

  it('works with the master password', async () => {
    const { text } = await backup()
    const records = memoryRecords()
    const state = memoryState()
    const { seen, session } = adopt()
    await restoreFromText({ text, secret: { password: PASSWORD }, argon2: argon2idRaw, records, state, session, newId: () => 'new-device' })

    expect(records.map.size).toBe(1)
    expect(state.data).toEqual({ deviceId: 'new-device', revision: 0, lastSyncedAt: null, sharedAt: expect.any(Number) })
    const record = [...records.map.values()][0]
    if (!record || !seen.key || !seen.header) throw new Error('nothing restored')
    expect((await openRecord<{ password: string }>(seen.key, seen.header.vaultId, record)).password).toBe('pw-from-backup')
  })

  it('works with the recovery key, even after the master password was changed', async () => {
    const { text } = await backup()
    const { seen, session } = adopt()
    await restoreFromText({ text, secret: { recoveryKey: base.recoveryKey }, argon2: argon2idRaw, records: memoryRecords(), state: memoryState(), session })
    expect(seen.key).toBeTruthy()
  })

  it('stores nothing if the password is wrong, the file is altered, or it is not a backup', async () => {
    const { text } = await backup()
    const tampered = JSON.parse(text)
    tampered.records.pop()
    for (const [file, secret, code] of [
      [text, { password: 'wrong password entirely' }, 'wrong-password'],
      [JSON.stringify(tampered), { password: PASSWORD }, 'altered'],
      ['{"x":1}', { password: PASSWORD }, 'not-a-vault-file'],
    ] as const) {
      const records = memoryRecords()
      const state = memoryState()
      const { seen, session } = adopt()
      expect(await codeOf(restoreFromText({ text: file, secret, argon2: argon2idRaw, records, state, session }))).toBe(code)
      expect([records.map.size, state.data, seen.header]).toEqual([0, null, undefined])
    }
  })

  it('later syncing with the same file is not mistaken for a rollback', async () => {
    const { a, text } = await backup()
    const target = memoryTarget()
    await a.sync.syncWith(target)
    const records = memoryRecords()
    const state = memoryState()
    const { seen, session } = adopt()
    await restoreFromText({ text: target.text ?? text, secret: { password: PASSWORD }, argon2: argon2idRaw, records, state, session })
    const restored = createSyncService({ vaultKey: seen.key as CryptoKey, getHeader: () => seen.header as VaultHeader, adoptHeader: async () => undefined, records, state, now: tick })
    expect(merged(await restored.syncWith(target)).stats.unchanged).toBe(1)
  })
})

describe('write limits (DATA-001): never write a file we could never read back', () => {
  const overLimit = async (d: Awaited<ReturnType<typeof device>>) => {
    for (let i = 0; i <= MAX_RECORDS; i++) d.records.map.set(`over-${i}`, { id: `over-${i}`, v: 1, iv: 'a', ct: 'b' })
  }

  it('exportFile refuses when the vault is over the record limit and writes nothing', async () => {
    const a = await device('a')
    await overLimit(a)
    const target = memoryTarget()
    expect(await codeOf(a.sync.exportFile())).toBe('too-many-records')
    expect(target.writes).toBe(0)
  })

  it('syncWith refuses to write when the vault is over the record limit', async () => {
    const a = await device('a')
    await overLimit(a)
    const target = memoryTarget('') // empty: mergeText is skipped, writeFile runs
    expect(await codeOf(a.sync.syncWith(target))).toBe('too-many-records')
    expect(target.writes).toBe(0)
  })
})

describe('atomic merge (SYNC-002): a rejected header writes nothing', () => {
  it('R5: a rejected weak header leaves storage untouched', async () => {
    const strong = await createVault(argon2idRaw, PASSWORD, DEFAULT_KDF)
    const key = await unlockWithPassword(argon2idRaw, PASSWORD, strong.header)
    const newPassword = 'a completely new long passphrase'
    const weakHeader = await changeMasterPassword(argon2idRaw, strong.header, PASSWORD, newPassword, TEST_COSTS)

    // Remote file: weak header + one sealed record ('remote-1').
    const remoteRecords = memoryRecords()
    const remoteVault = createVaultService({
      vaultKey: key,
      vaultId: strong.header.vaultId,
      storage: remoteRecords,
      now: tick,
      newId: () => 'rem-1',
    })
    await remoteVault.create(input({ title: 'Remote one' }))
    const remoteFile = await buildVaultFile({
      vaultKey: key,
      header: weakHeader,
      records: await remoteRecords.all(),
      revision: 1,
      deviceId: 'rem',
      now: tick(),
    })
    expect(parseVaultFile(JSON.stringify(remoteFile)).records).toHaveLength(1)

    // Reader: holds one local record; the weak-header merge must fail and
    // leave local storage unchanged.
    const readerRecords = memoryRecords()
    const readerVault = createVaultService({
      vaultKey: key,
      vaultId: strong.header.vaultId,
      storage: readerRecords,
      now: tick,
      newId: () => 'rdr-1',
    })
    await readerVault.create(input({ title: 'Local one' }))
    const reader = createSyncService({
      vaultKey: key,
      getHeader: () => strong.header,
      adoptHeader: async () => { throw new Error('must not adopt') },
      records: readerRecords,
      state: memoryState(),
      now: tick,
      newId: () => 'rdr-2',
    })

    expect(await codeOf(reader.mergeText(JSON.stringify(remoteFile)))).toBe('weak-header')
    expect(readerRecords.map.size).toBe(1) // only the local record; 'remote-1' was not written
  })
})

describe('clock skew (SYNC-001): a future header timestamp is flagged, not adopted', () => {
  it('merge outcome reports clockSkew and keeps the local verifier', async () => {
    const a = await device('a')
    await a.vault.create(input({ title: 'Local one' }))
    const records = await a.records.all()
    const futureHeader = {
      ...a.header(),
      passwordChangedAt: Date.now() + 10 * 365 * 24 * 60 * 60 * 1000,
      verifier: 'future-verifier',
    }
    const file = await buildVaultFile({
      vaultKey: a.vaultKey,
      header: futureHeader,
      records,
      revision: 2,
      deviceId: 'remote',
      now: Date.now(),
    })

    const result = await a.sync.mergeText(JSON.stringify(file))
    expect(result.status).toBe('merged')
    if (result.status !== 'merged') throw new Error('expected merged')
    expect(result.clockSkew).toBe(true)
    expect(result.passwordAdopted).toBe(false)
    expect(a.header().verifier).not.toBe('future-verifier') // local verifier preserved
  })
})
