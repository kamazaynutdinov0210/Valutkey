import type { Entry } from '../vault/entry'

export interface VaultLoadState {
  entries: Entry[]
  damaged: number
  ready: boolean
  error: string
}

export const VAULT_LOAD_ERROR = 'VaultKey couldn’t open your saved passwords. Close it and try again.'

export const initialVaultLoadState = (): VaultLoadState => ({ entries: [], damaged: 0, ready: false, error: '' })

/** A new load hides stale content and clears the previous error before it starts. */
export const vaultLoadStarted = (state: VaultLoadState): VaultLoadState => ({ ...state, ready: false, error: '' })

export const vaultLoadSucceeded = (state: VaultLoadState, entries: Entry[], damaged: number): VaultLoadState => ({
  ...state,
  entries,
  damaged,
  ready: true,
  error: '',
})

export const vaultLoadFailed = (state: VaultLoadState): VaultLoadState => ({ ...state, ready: false, error: VAULT_LOAD_ERROR })

export const vaultEntriesChanged = (state: VaultLoadState, entries: Entry[]): VaultLoadState => ({ ...state, entries })
