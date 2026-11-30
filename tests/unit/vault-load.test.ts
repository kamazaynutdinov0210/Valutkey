import { describe, expect, it } from 'vitest'
import {
  VAULT_LOAD_ERROR,
  initialVaultLoadState,
  vaultEntriesChanged,
  vaultLoadFailed,
  vaultLoadStarted,
  vaultLoadSucceeded,
} from '../../src/ui/vaultLoadState'
import type { Entry } from '../../src/vault/entry'

const entry = { id: 'entry-1', title: 'Example' } as Entry

describe('vault load state', () => {
  it('starts a load by clearing the previous error and hiding stale content', () => {
    const failed = vaultLoadFailed({ ...initialVaultLoadState(), entries: [entry], damaged: 2, ready: true })
    expect(failed.error).toBe(VAULT_LOAD_ERROR)

    expect(vaultLoadStarted(failed)).toEqual({ entries: [entry], damaged: 2, ready: false, error: '' })
  })

  it('clears the error when a retry succeeds', () => {
    const started = vaultLoadStarted(vaultLoadFailed(initialVaultLoadState()))
    expect(started.error).toBe('')

    expect(vaultLoadSucceeded(started, [entry], 3)).toEqual({ entries: [entry], damaged: 3, ready: true, error: '' })
  })

  it('keeps loaded entries when other vault actions refresh the list', () => {
    const ready = vaultLoadSucceeded(initialVaultLoadState(), [entry], 0)
    expect(vaultEntriesChanged(ready, [])).toEqual({ entries: [], damaged: 0, ready: true, error: '' })
  })
})
