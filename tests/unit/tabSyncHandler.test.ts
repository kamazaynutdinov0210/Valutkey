import { describe, expect, it } from 'vitest'
import type { VaultHeader } from '../../src/crypto/types'
import type { SessionState } from '../../src/vault/session'
import { handleTabMessage, type TabSyncSession } from '../../src/vault/tabSyncHandler'

const header = (vaultId: string) => ({ vaultId } as VaultHeader)

function fakeSession(state: SessionState) {
  let locks = 0
  let inits = 0
  const session: TabSyncSession = {
    getState: () => state,
    lock: () => { locks++ },
    init: async () => { inits++ },
  }
  return { session, locks: () => locks, inits: () => inits }
}

describe('tab sync lock handling', () => {
  it('locks and reloads the current tab for any vault-changed message, even from another vault id', () => {
    const { session, locks, inits } = fakeSession({ status: 'unlocked', header: header('old'), vaultKey: {} as CryptoKey })
    handleTabMessage(session, { type: 'vault-changed', vaultId: 'new' })
    expect(locks()).toBe(1)
    expect(inits()).toBe(1)
  })

  it('still locks for same-vault messages', () => {
    for (const type of ['header-changed', 'locked', 'update-applying'] as const) {
      const { session, locks } = fakeSession({ status: 'unlocked', header: header('same'), vaultKey: {} as CryptoKey })
      handleTabMessage(session, { type, vaultId: 'same' })
      expect(locks(), type).toBe(1)
    }
  })

  it('runs cleanup before every remote lock', () => {
    const calls: string[] = []
    const deps = { onRemoteLock: () => calls.push('cleanup') }
    const session = {
      getState: () => ({ status: 'unlocked' as const, header: header('same'), vaultKey: {} as CryptoKey }),
      lock: () => calls.push('lock'),
      init: async () => undefined,
    }
    handleTabMessage(session, { type: 'locked', vaultId: 'same' }, deps)
    handleTabMessage(session, { type: 'vault-changed', vaultId: 'other' }, deps)
    expect(calls).toEqual(['cleanup', 'lock', 'cleanup', 'lock'])
  })

  it('ignores non-replacement messages from a different vault', () => {
    for (const type of ['header-changed', 'locked', 'update-applying'] as const) {
      const { session, locks } = fakeSession({ status: 'unlocked', header: header('current'), vaultKey: {} as CryptoKey })
      handleTabMessage(session, { type, vaultId: 'other' })
      expect(locks(), type).toBe(0)
    }
  })

  it('does not lock a locked tab but still reloads the new header', () => {
    const { session, locks, inits } = fakeSession({ status: 'locked', header: header('same') })
    handleTabMessage(session, { type: 'vault-changed', vaultId: 'other' })
    expect(locks()).toBe(0)
    expect(inits()).toBe(1)
  })
})
