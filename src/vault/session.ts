import type { Argon2Fn, KdfCosts, VaultHeader } from '../crypto/types'
import { CryptoError } from '../crypto/errors'
import { createVault, resetPasswordWithRecovery, unlockWithPassword, unlockWithRecovery } from '../crypto/wrap'
import type { EncryptedRecord } from '../crypto/types'
import type { GuardedHeaderSaver, HeaderStorage, RecordStorage, VaultReplacer } from './storage'
import { StaleSessionError } from './storage'
import type { TabSyncMessage } from './tabSync'
import { canonicalJson } from '../sync/canonical'

export type SessionState =
  | { status: 'loading' }
  | { status: 'no-vault' }
  | { status: 'locked'; header: VaultHeader }
  | { status: 'unlocked'; header: VaultHeader; vaultKey: CryptoKey }

/** A vault that exists only in memory until the person confirms they saved the recovery key. */
export interface PendingVault {
  header: VaultHeader
  vaultKey: CryptoKey
  recoveryKey: string
}

export interface SessionDeps {
  argon2: Argon2Fn
  storage: HeaderStorage
  guardedSaveHeader?: GuardedHeaderSaver // optimistic header write; production injects the IDB implementation
  records?: RecordStorage // only used to remove leftovers when a brand-new vault is created
  replacer?: VaultReplacer // atomic whole-vault replacement (new vault key, or replace from a file)
  scrubDeviceBindings?: () => Promise<void> // clear device-unlock/sync/hint state tied to the replaced vault
  costs?: KdfCosts // tests use cheaper settings; the app uses the default
  tabSync?: { publish: (msg: TabSyncMessage) => void }
  sleep?: (ms: number) => Promise<void> // tests inject a no-op/recorder; the app uses setTimeout
}

/** Third consecutive wrong password adds 1 s, then doubles to a 30 s cap. */
export function wrongPasswordDelayMs(failures: number): number {
  return failures < 3 ? 0 : Math.min(30_000, 2 ** (failures - 3) * 1_000)
}

/**
 * The one place that holds the unlocked Vault Key. Locking drops the only reference,
 * so the (non-extractable) key can be garbage-collected and cannot be exported meanwhile.
 */
export function createSession(deps: SessionDeps) {
  let state: SessionState = { status: 'loading' }
  let wrongPasswordFailures = 0
  const listeners = new Set<() => void>()
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const set = (next: SessionState) => {
    if (next.status === 'unlocked') wrongPasswordFailures = 0
    state = next
    listeners.forEach((listener) => listener())
  }
  const lockedHeader = (): VaultHeader => {
    if (state.status !== 'locked') throw new Error('not-locked')
    return state.header
  }
  /** Wrong passwords in a row make the next answer slower, wherever the password was asked for. */
  const slowed = async <T>(attempt: () => Promise<T>): Promise<T> => {
    try {
      return await attempt()
    } catch (error) {
      if (error instanceof CryptoError && error.code === 'wrong-password') {
        wrongPasswordFailures += 1
        const delay = wrongPasswordDelayMs(wrongPasswordFailures)
        if (delay > 0) await sleep(delay)
      }
      throw error
    }
  }
  const saveHeader = (next: VaultHeader, expectedBase: VaultHeader | null): Promise<void> =>
    deps.guardedSaveHeader ? deps.guardedSaveHeader(next, expectedBase) : deps.storage.save(next)

  return {
    getState: (): SessionState => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async init(): Promise<void> {
      wrongPasswordFailures = 0
      const header = await deps.storage.load()
      set(header ? { status: 'locked', header } : { status: 'no-vault' })
    },

    /** Step 1 of setup: make the vault in memory only. */
    prepareVault: (masterPassword: string): Promise<PendingVault> => createVault(deps.argon2, masterPassword, deps.costs),

    /** Step 2 of setup, after the recovery key is saved: persist and open. */
    async commitVault(pending: PendingVault): Promise<void> {
      if (state.status !== 'no-vault') throw new Error('vault-exists')
      // Atomic when a replacer is available: clear any leftover records and store the
      // header in one transaction. Otherwise clear leftovers (from a failed restore),
      // then save through the guarded writer.
      if (deps.replacer) await deps.replacer.replaceAll(pending.header, [], null)
      else {
        await deps.records?.clear()
        await saveHeader(pending.header, null)
      }
      set({ status: 'unlocked', header: pending.header, vaultKey: pending.vaultKey })
      deps.tabSync?.publish({ type: 'vault-changed', vaultId: pending.header.vaultId })
    },

    /** After a restore: the records are already stored, so only the header is saved. */
    async adoptVault(header: VaultHeader, vaultKey: CryptoKey): Promise<void> {
      if (state.status !== 'no-vault') throw new Error('vault-exists')
      await saveHeader(header, null) // ARCH-001: guarded
      set({ status: 'unlocked', header, vaultKey })
      deps.tabSync?.publish({ type: 'vault-changed', vaultId: header.vaultId })
    },

    /** The master password was changed on another device; the Vault Key itself is unchanged. HDR-001: `next` must derive from `expectedBase`; saved only if the session header and the stored header still match that base. */
    async replaceHeader(next: VaultHeader, expectedBase?: VaultHeader): Promise<void> {
      if (state.status !== 'unlocked') throw new Error('not-unlocked')
      const base = expectedBase ?? state.header
      // The session's own header must still be the header this change was derived from.
      if (canonicalJson(state.header) !== canonicalJson(base)) {
        throw new StaleSessionError()
      }
      await saveHeader(next, base)
      set({ status: 'unlocked', header: next, vaultKey: state.vaultKey })
      deps.tabSync?.publish({ type: 'header-changed', vaultId: next.vaultId })
    },

    /** Opens with a Vault Key obtained another way (biometric unlock). */
    async unlockWithKey(vaultKey: CryptoKey): Promise<void> {
      set({ status: 'unlocked', header: lockedHeader(), vaultKey })
    },

    /** Swaps in a whole different vault (new vault key, or a vault restored over this one), atomically. */
    async replaceVault(next: { header: VaultHeader; vaultKey: CryptoKey; records: EncryptedRecord[] }): Promise<void> {
      if (!deps.replacer) throw new Error('no-replacer')
      if (state.status === 'loading') throw new Error('loading')
      await deps.replacer.replaceAll(next.header, next.records, state.status === 'no-vault' ? null : state.header.vaultId)
      await deps.scrubDeviceBindings?.().catch(() => undefined)
      set({ status: 'unlocked', header: next.header, vaultKey: next.vaultKey })
      deps.tabSync?.publish({ type: 'vault-changed', vaultId: next.header.vaultId })
    },

    async unlock(password: string): Promise<void> {
      const header = lockedHeader()
      const vaultKey = await slowed(() => unlockWithPassword(deps.argon2, password, header))
      set({ status: 'unlocked', header, vaultKey })
    },

    /** Asks for the master password again before something sensitive. Throws `wrong-password` if it is not right. */
    async confirmPassword(password: string): Promise<void> {
      if (state.status !== 'unlocked') throw new Error('not-unlocked')
      const { header } = state
      await slowed(() => unlockWithPassword(deps.argon2, password, header))
      wrongPasswordFailures = 0
    },

    /** Forgot the master password: the recovery key sets a new one. */
    async resetWithRecovery(recoveryText: string, newPassword: string): Promise<void> {
      const header = lockedHeader()
      const next = await resetPasswordWithRecovery(deps.argon2, header, recoveryText, newPassword, deps.costs)
      const vaultKey = await unlockWithRecovery(recoveryText, next)
      await saveHeader(next, header)
      set({ status: 'unlocked', header: next, vaultKey })
      deps.tabSync?.publish({ type: 'header-changed', vaultId: next.vaultId })
    },

    lock(): void {
      if (state.status === 'unlocked') { deps.tabSync?.publish({ type: 'locked', vaultId: state.header.vaultId }); set({ status: 'locked', header: state.header }) }
    },
  }
}

export type Session = ReturnType<typeof createSession>
