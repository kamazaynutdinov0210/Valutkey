import { describe, expect, it } from 'vitest'
import { argon2idRaw } from '../../src/crypto/argon2'
import { openRecord, sealRecord } from '../../src/crypto/records'
import type { VaultHeader } from '../../src/crypto/types'
import { createSession } from '../../src/vault/session'
import type { TabSyncMessage } from '../../src/vault/tabSync'
import { StaleSessionError } from '../../src/vault/storage'
import type { HeaderStorage } from '../../src/vault/storage'
import { memoryRecords } from './memory'
import { codeOf, TEST_COSTS } from './helpers'

const memoryStorage = (): HeaderStorage & { saved: VaultHeader | null; saves: number } => {
  const s = {
    saved: null as VaultHeader | null,
    saves: 0,
    load: async () => s.saved,
    save: async (h: VaultHeader) => {
      s.saved = structuredClone(h)
      s.saves++
    },
  }
  return s
}
const make = (storage = memoryStorage(), sleep?: (ms: number) => Promise<void>) => ({
  storage,
  session: createSession({ argon2: argon2idRaw, storage, costs: TEST_COSTS, sleep }),
})
const PASSWORD = 'correct horse battery staple'

describe('session lifecycle', () => {
  it('starts as loading, then reports whether a vault exists', async () => {
    const { session } = make()
    expect(session.getState().status).toBe('loading')
    await session.init()
    expect(session.getState().status).toBe('no-vault')
  })

  it('does not save anything until the recovery key is confirmed', async () => {
    const { session, storage } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    expect(storage.saves).toBe(0)
    expect(session.getState().status).toBe('no-vault')
    expect(pending.recoveryKey).toMatch(/^([0-9A-Z]{4}-){13}[0-9A-Z]{4}$/)
    await session.commitVault(pending)
    expect(storage.saves).toBe(1)
    expect(session.getState().status).toBe('unlocked')
  })

  it('locks, drops the key, and unlocks again with the same data', async () => {
    const { session, storage } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    const first = session.getState()
    if (first.status !== 'unlocked') throw new Error('expected unlocked')
    const record = await sealRecord(first.vaultKey, first.header.vaultId, 'e1', { secret: 'x' })

    session.lock()
    expect(session.getState().status).toBe('locked')
    expect('vaultKey' in session.getState()).toBe(false)

    // a fresh app start sees the stored header and starts locked
    const restart = make(storage)
    await restart.session.init()
    expect(restart.session.getState().status).toBe('locked')
    await restart.session.unlock(PASSWORD)
    const again = restart.session.getState()
    if (again.status !== 'unlocked') throw new Error('expected unlocked')
    expect(await openRecord(again.vaultKey, again.header.vaultId, record)).toEqual({ secret: 'x' })
  })

  it('stays locked after a wrong password', async () => {
    const { session, storage } = make()
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    session.lock()
    expect(await codeOf(session.unlock('nope nope nope nope'))).toBe('wrong-password')
    expect(session.getState().status).toBe('locked')
    expect(storage.saves).toBe(1)
  })

  it('backs off repeated wrong passwords in memory only', async () => {
    const delays: number[] = []
    const { session, storage } = make(memoryStorage(), async (ms) => { delays.push(ms) })
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    session.lock()

    for (let i = 0; i < 8; i++) expect(await codeOf(session.unlock('nope nope nope nope'))).toBe('wrong-password')

    expect(delays).toEqual([1000, 2000, 4000, 8000, 16000, 30000])
    expect(storage.saves).toBe(1)
    expect(session.getState().status).toBe('locked')
  })

  it('clears the password backoff after a successful unlock', async () => {
    const delays: number[] = []
    const { session } = make(memoryStorage(), async (ms) => { delays.push(ms) })
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    session.lock()

    for (let i = 0; i < 5; i++) expect(await codeOf(session.unlock('nope nope nope nope'))).toBe('wrong-password')
    expect(delays).toEqual([1000, 2000, 4000])

    expect(await codeOf(session.unlock(PASSWORD))).toBe('no-error')
    session.lock()
    expect(await codeOf(session.unlock('nope nope nope nope'))).toBe('wrong-password')
    expect(delays).toEqual([1000, 2000, 4000])
  })

  it('clears the password backoff after a recovery reset', async () => {
    const delays: number[] = []
    const { session } = make(memoryStorage(), async (ms) => { delays.push(ms) })
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    session.lock()

    for (let i = 0; i < 5; i++) expect(await codeOf(session.unlock('nope nope nope nope'))).toBe('wrong-password')
    expect(delays).toEqual([1000, 2000, 4000])

    await session.resetWithRecovery(pending.recoveryKey, 'brand new long passphrase')
    session.lock()
    expect(await codeOf(session.unlock(PASSWORD))).toBe('wrong-password')
    expect(delays).toEqual([1000, 2000, 4000])
  })

  it('refuses to create a second vault over an existing one', async () => {
    const { session } = make()
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    const other = await session.prepareVault('another long passphrase')
    let failed = false
    try {
      await session.commitVault(other)
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })

  it('resets a forgotten password with the recovery key and saves the new header', async () => {
    const { session, storage } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    session.lock()

    await session.resetWithRecovery(pending.recoveryKey, 'brand new long passphrase')
    expect(session.getState().status).toBe('unlocked')
    expect(storage.saves).toBe(2)

    session.lock()
    expect(await codeOf(session.unlock(PASSWORD))).toBe('wrong-password')
    expect(await codeOf(session.unlock('brand new long passphrase'))).toBe('no-error')
  })

  it('notifies subscribers on every change and stops after unsubscribe', async () => {
    const { session } = make()
    let calls = 0
    const off = session.subscribe(() => calls++)
    await session.init()
    expect(calls).toBe(1)
    off()
    session.lock()
    await session.init()
    expect(calls).toBe(1)
  })
})

describe('restore and sync support', () => {
  it('adoptVault saves the header and opens, but only when there is no vault', async () => {
    const source = make()
    await source.session.init()
    const pending = await source.session.prepareVault(PASSWORD)

    const target = make()
    await target.session.init()
    await target.session.adoptVault(pending.header, pending.vaultKey)
    expect(target.session.getState().status).toBe('unlocked')
    expect(target.storage.saves).toBe(1)
    let failed = false
    try {
      await target.session.adoptVault(pending.header, pending.vaultKey)
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })

  it('replaceHeader swaps the header, keeps the same key, and needs an unlocked vault', async () => {
    const { session, storage } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    const before = session.getState()
    if (before.status !== 'unlocked') throw new Error('expected unlocked')
    const next = { ...before.header, changedAt: 99 }
    await session.replaceHeader(next, before.header)
    const after = session.getState()
    if (after.status !== 'unlocked') throw new Error('expected unlocked')
    expect(after.header.changedAt).toBe(99)
    expect(after.vaultKey).toBe(before.vaultKey)
    expect(storage.saved?.changedAt).toBe(99)

    session.lock()
    let failed = false
    try {
      await session.replaceHeader(next, before.header)
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })

  it('replaceHeader writes only when the stored header still matches the open one', async () => {
    const storage = memoryStorage()
    const published: TabSyncMessage[] = []
    let guardedBase: VaultHeader | null = null
    let failGuard = false
    const session = createSession({
      argon2: argon2idRaw,
      storage,
      costs: TEST_COSTS,
      tabSync: { publish: (msg) => published.push(msg) },
      guardedSaveHeader: async (next, base) => {
        guardedBase = base
        if (failGuard) throw new Error('stale-session')
        await storage.save(next)
      },
    })
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    const before = session.getState()
    if (before.status !== 'unlocked') throw new Error('expected unlocked')
    const next = { ...before.header, changedAt: 99 }

    await session.replaceHeader(next, before.header)
    expect(guardedBase).toEqual(before.header)
    expect(published.at(-1)).toEqual({ type: 'header-changed', vaultId: next.vaultId })

    const publishedCount = published.length
    failGuard = true
    await expect(session.replaceHeader({ ...next, changedAt: 100 }, before.header)).rejects.toThrow('stale-session')
    const afterFailure = session.getState()
    if (afterFailure.status !== 'unlocked') throw new Error('expected unlocked')
    expect(afterFailure.header).toEqual(next)
    expect(published).toHaveLength(publishedCount)
  })

  it('replaceHeader refuses when the session header moved on since the form was opened', async () => {
    const { session } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    const before = session.getState()
    if (before.status !== 'unlocked') throw new Error('expected unlocked')
    const next = { ...before.header, changedAt: 99 }
    // another tab/device replaced the header first, based on the same base
    const hijacked = { ...before.header, changedAt: 77 }
    await session.replaceHeader(hijacked, before.header)
    // the original form (still derived from before.header) is now stale
    await expect(session.replaceHeader(next, before.header)).rejects.toThrow('stale-session')
    const afterState = session.getState()
    if (afterState.status !== 'unlocked') throw new Error('expected unlocked')
    expect(afterState.header.changedAt).toBe(77)
  })

  it('replaceHeader refuses when IndexedDB no longer holds the expected base header', async () => {
    const storage = memoryStorage()
    const session = createSession({
      argon2: argon2idRaw,
      storage,
      costs: TEST_COSTS,
      guardedSaveHeader: async (next, base) => {
        const current = storage.saved
        if (current !== null && JSON.stringify(current) !== JSON.stringify(base)) throw new StaleSessionError()
        await storage.save(next)
      },
    })
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    const before = session.getState()
    if (before.status !== 'unlocked') throw new Error('expected unlocked')
    const next = { ...before.header, changedAt: 99 }
    // IndexedDB is silently moved to a different header
    storage.saved = { ...before.header, changedAt: 55 }
    await expect(session.replaceHeader(next, before.header)).rejects.toThrow('stale-session')
  })

  it('guards the recovery reset against a header changed since unlock', async () => {
    const storage = memoryStorage()
    let guardedBase: VaultHeader | null = null
    const session = createSession({
      argon2: argon2idRaw,
      storage,
      costs: TEST_COSTS,
      guardedSaveHeader: async (next, base) => {
        guardedBase = base
        await storage.save(next)
      },
    })
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    session.lock()
    const original = structuredClone(pending.header)

    await session.resetWithRecovery(pending.recoveryKey, 'brand new long passphrase')
    expect(guardedBase).toEqual(original)
    expect(session.getState().status).toBe('unlocked')
  })

  it('creating a brand-new vault removes leftover records from a failed restore', async () => {
    const storage = memoryStorage()
    const records = memoryRecords()
    await records.put({ id: 'orphan', v: 1, iv: 'a', ct: 'b' })
    const session = createSession({ argon2: argon2idRaw, storage, records, costs: TEST_COSTS })
    await session.init()
    await session.commitVault(await session.prepareVault(PASSWORD))
    expect(records.map.size).toBe(0)
  })
})

describe('biometric unlock and whole-vault replacement', () => {
  it('unlockWithKey opens a locked vault with a key obtained another way', async () => {
    const { session } = make()
    await session.init()
    const pending = await session.prepareVault(PASSWORD)
    await session.commitVault(pending)
    session.lock()
    await session.unlockWithKey(pending.vaultKey)
    const state = session.getState()
    expect(state.status).toBe('unlocked')
    expect(state.status === 'unlocked' && state.vaultKey === pending.vaultKey).toBe(true)
  })

  it('unlockWithKey is refused when there is nothing to unlock', async () => {
    const { session } = make()
    await session.init()
    let failed = false
    try {
      await session.unlockWithKey({} as CryptoKey)
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })

  it('replaceVault swaps header and records together and opens with the new key', async () => {
    const calls: unknown[] = []
    const replacer = { replaceAll: async (h: VaultHeader, r: unknown[], expected: string | null) => void calls.push([h.vaultId, r.length, expected]) }
    const storage = memoryStorage()
    const session = createSession({ argon2: argon2idRaw, storage, replacer, costs: TEST_COSTS })
    await session.init()
    const first = await session.prepareVault(PASSWORD)
    await session.commitVault(first)
    const second = await session.prepareVault('a different long passphrase')
    await session.replaceVault({ header: second.header, vaultKey: second.vaultKey, records: [] })
    const state = session.getState()
    expect(state.status === 'unlocked' && state.header.vaultId === second.header.vaultId).toBe(true)
    expect(calls).toEqual([[first.header.vaultId, 0, null], [second.header.vaultId, 0, first.header.vaultId]])
  })

  it('confirmPassword accepts only the master password, and wrong ones slow down like unlocking does', async () => {
    const waits: number[] = []
    const { session } = make(memoryStorage(), async (ms) => void waits.push(ms))
    await session.init()
    await expect(session.confirmPassword(PASSWORD)).rejects.toThrow() // nothing is unlocked
    await session.commitVault(await session.prepareVault(PASSWORD))
    await session.confirmPassword(PASSWORD)
    for (let i = 0; i < 4; i++) expect(await codeOf(session.confirmPassword('nope nope nope'))).toBe('wrong-password')
    expect(waits).toEqual([1000, 2000])
    expect(session.getState().status).toBe('unlocked')
    await session.confirmPassword(PASSWORD) // starts the count again
    expect(await codeOf(session.confirmPassword('nope nope nope'))).toBe('wrong-password')
    expect(waits).toHaveLength(2)
  })

  it('replaceVault needs an atomic replacer', async () => {
    const { session } = make()
    await session.init()
    let failed = false
    try {
      const p = await session.prepareVault(PASSWORD)
      await session.replaceVault({ header: p.header, vaultKey: p.vaultKey, records: [] })
    } catch {
      failed = true
    }
    expect(failed).toBe(true)
  })
})
