import { openRecord, sealRecord } from '../crypto/records'
import type { EncryptedRecord, VaultHeader } from '../crypto/types'
import { assertHeader } from '../crypto/wrap'
import { assertAdoptsKdfParams } from '../crypto/kdf'
import { parseEntry } from '../vault/entry'
import type { RecordStorage } from '../vault/storage'
import { buildVaultFile, openManifest, parseVaultFile, assertWritableVaultFile, MAX_RECORDS, SyncError } from './file'
import { canonicalJson } from './canonical'
import { emptyStats, mergeEntries, type MergeStats, type Versioned } from './merge'
import { mergeHeaders } from './headerMerge'

/** Kept on this device only. */
export interface SyncStateData {
  deviceId: string
  revision: number // the highest file revision this device has seen or written
  lastSyncedAt: number | null // when this device last wrote the sync file
  sharedAt?: number // when the newest file this device took in was written, or when it saved its first backup
}
export interface SyncStateStore {
  load(): Promise<SyncStateData | null>
  save(state: SyncStateData): Promise<void>
}

/** A place a vault file can be read from and written to (a file in a cloud folder, for example). */
export interface SyncTarget {
  read(): Promise<string | null>
  write(text: string): Promise<void>
}

export interface SyncDeps {
  vaultKey: CryptoKey
  getHeader: () => VaultHeader
  /** Adopts a merged header, only if this device's header is still the base it was merged from. */
  adoptHeader: (header: VaultHeader, expectedBase: VaultHeader) => Promise<void>
  records: RecordStorage
  /** When available, writes records only if this device still sees the expected vault. */
  putManyGuarded?: (expectedVaultId: string, records: EncryptedRecord[]) => Promise<void>
  state: SyncStateStore
  now?: () => number
  newId?: () => string
}

export type MergeOutcome =
  | { status: 'older'; fileRevision: number; knownRevision: number }
  | { status: 'merged'; stats: MergeStats; damaged: number; headerAdopted: boolean; passwordAdopted: boolean; recoveryAdopted: boolean; changedHere: boolean; clockSkew: boolean }

export function createSyncService(deps: SyncDeps) {
  const now = deps.now ?? Date.now
  const newId = deps.newId ?? (() => crypto.randomUUID())

  async function ensureState(): Promise<SyncStateData> {
    const existing = await deps.state.load()
    if (existing) return existing
    const fresh: SyncStateData = { deviceId: newId(), revision: 0, lastSyncedAt: null }
    await deps.state.save(fresh)
    return fresh
  }

  /** Decrypts what it can. Anything unreadable is counted and kept aside, never silently dropped. */
  async function decryptAll(records: EncryptedRecord[]) {
    const items: Versioned[] = []
    const unreadable: EncryptedRecord[] = []
    for (const record of records) {
      try {
        const entry = parseEntry(await openRecord<unknown>(deps.vaultKey, deps.getHeader().vaultId, record))
        if (entry.id !== record.id) throw new Error('mismatch')
        items.push({ entry, record })
      } catch {
        unreadable.push(record)
      }
    }
    return { items, unreadable }
  }

  async function writeFile(target: SyncTarget): Promise<void> {
    const state = await ensureState()
    const revision = state.revision + 1
    const time = now()
    const file = await buildVaultFile({
      vaultKey: deps.vaultKey,
      header: deps.getHeader(),
      records: await deps.records.all(),
      revision,
      deviceId: state.deviceId,
      now: time,
    })
    const text = JSON.stringify(file)
    assertWritableVaultFile(text) // refuse to write a file we could never read back
    await target.write(text)
    await deps.state.save({ ...state, revision, lastSyncedAt: time }) // only after the write succeeded
  }

  async function mergeText(text: string, options: { acceptOlder?: boolean } = {}): Promise<MergeOutcome> {
    const file = parseVaultFile(text)
    const header = deps.getHeader()
    if (file.header.vaultId !== header.vaultId) throw new SyncError('different-vault')
    const manifest = await openManifest(deps.vaultKey, file)
    const state = await ensureState()
    if (manifest.revision < state.revision && !options.acceptOlder) {
      return { status: 'older', fileRevision: manifest.revision, knownRevision: state.revision }
    }

    const remote = await decryptAll(file.records)
    const local = await decryptAll(await deps.records.all())
    const { items, stats } = mergeEntries(local.items, remote.items, state.lastSyncedAt, now(), Math.max(state.lastSyncedAt ?? 0, state.sharedAt ?? 0) || null)

    // Decide the merged header and validate any adoption BEFORE writing
    // records, so a rejected header (weak-header, future timestamp, …) leaves
    // storage untouched (SYNC-002; SYNC-001 adds the future-timestamp check).
    // Header timestamps are stamped with the wall clock (Date.now), not the
    // service clock, so compare them against Date.now for the future-tolerance
    // check. Entry updatedAt still uses the service clock (now()).
    const mergeResult = mergeHeaders(header, file.header, Date.now())
    const headerWouldChange = canonicalJson(mergeResult.header) !== canonicalJson(header)
    const clockSkew = mergeResult.clockSkew
    let passwordAdopted = false
    let recoveryAdopted = false
    if (headerWouldChange) {
      passwordAdopted = mergeResult.passwordFromRemote
      recoveryAdopted = mergeResult.recoveryFromRemote
      if (passwordAdopted) {
        assertHeader(file.header)
        assertAdoptsKdfParams(file.header.kdf, header.kdf)
      }
    }

    const toWrite: EncryptedRecord[] = []
    for (const item of items) {
      if (item.origin === 'remote' && item.record) toWrite.push(item.record)
      if (item.origin === 'merged') toWrite.push(await sealRecord(deps.vaultKey, header.vaultId, item.entry.id, item.entry))
    }
    // Keep records we cannot read (for example from a newer app version) so writing the file back does not destroy them.
    const known = new Set([...local.items.map((v) => v.entry.id), ...local.unreadable.map((r) => r.id)])
    const keptAside = remote.unreadable.filter((r) => !known.has(r.id))
    toWrite.push(...keptAside)
    if (items.length + local.unreadable.length + keptAside.length > MAX_RECORDS) throw new SyncError('too-many-records')

    // Nothing was written above; only after all validation do we mutate storage, then adopt header.
    if (toWrite.length) {
      // Prefer the guarded writer: another tab may have replaced this vault while we were merging.
      if (deps.putManyGuarded) await deps.putManyGuarded(header.vaultId, toWrite)
      else await deps.records.putMany(toWrite)
    }

    let headerAdopted = false
    if (headerWouldChange) {
      await deps.adoptHeader(mergeResult.header, header) // HDR-001: pass original base
      headerAdopted = true
    }
    await deps.state.save({ ...state, revision: Math.max(state.revision, manifest.revision), sharedAt: Math.max(state.sharedAt ?? 0, Math.min(manifest.writtenAt, now())) })
    return { status: 'merged', stats, damaged: remote.unreadable.length, headerAdopted, passwordAdopted, recoveryAdopted, changedHere: toWrite.length > 0 || headerAdopted, clockSkew }
  }

  return {
    /** A snapshot of this device's vault as a file text (a backup). */
    async exportFile(): Promise<string> {
      const state = await ensureState()
      const time = now()
      const file = await buildVaultFile({
        vaultKey: deps.vaultKey,
        header: deps.getHeader(),
        records: await deps.records.all(),
        revision: state.revision,
        deviceId: state.deviceId,
        now: time,
      })
      const text = JSON.stringify(file)
      assertWritableVaultFile(text) // refuse to export a file we could never read back
      // The first backup may be how another device gets this vault, so changes count from here. Later ones must not move
      // the mark: another device may not have seen what they hold, and a conflict would go unnoticed.
      const latest = await ensureState()
      if (latest.lastSyncedAt === null && latest.sharedAt === undefined) await deps.state.save({ ...latest, sharedAt: time })
      return text
    },

    mergeText,

    /**
     * Reads the target, merges what it holds, then writes the combined result back.
     * A file that is not a VaultKey file, or belongs to another vault, is refused and left untouched.
     */
    async syncWith(target: SyncTarget, options: { acceptOlder?: boolean } = {}): Promise<MergeOutcome> {
      const text = await target.read()
      let outcome: MergeOutcome = { status: 'merged', stats: emptyStats(), damaged: 0, headerAdopted: false, passwordAdopted: false, recoveryAdopted: false, changedHere: false, clockSkew: false }
      if (text !== null && text.trim() !== '') {
        const merged = await mergeText(text, options)
        if (merged.status === 'older') return merged // nothing is written until the person confirms
        outcome = merged
      }
      await writeFile(target)
      return outcome
    },
  }
}

export type SyncService = ReturnType<typeof createSyncService>
