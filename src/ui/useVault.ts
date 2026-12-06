import { useEffect, useMemo, useState } from 'react'
import { createVaultService } from '../vault/entries'
import type { Entry, EntryInput } from '../vault/entry'
import { guardedPut, guardedPutMany, idbRecordStorage } from '../vault/storage'
import { useSessionState } from './hooks'
import { initialVaultLoadState, vaultEntriesChanged, vaultLoadFailed, vaultLoadSucceeded, vaultLoadStarted } from './vaultLoadState'

/** Holds the decrypted entries while the vault is unlocked. Lives in the Shell, so it is dropped on lock. */
export function useVault() {
  const state = useSessionState()
  const vaultKey = state.status === 'unlocked' ? state.vaultKey : null
  const vaultId = state.status === 'unlocked' ? state.header.vaultId : ''
  const service = useMemo(
    () => (vaultKey ? createVaultService({ vaultKey, vaultId, storage: idbRecordStorage, putGuarded: guardedPut, putManyGuarded: guardedPutMany }) : null),
    [vaultKey, vaultId],
  )
  const [load, setLoad] = useState(initialVaultLoadState)

  useEffect(() => {
    if (!service) return
    let cancelled = false
    setLoad(vaultLoadStarted)
    service
      .load()
      .then((result) => {
        if (!cancelled) setLoad((state) => vaultLoadSucceeded(state, service.list(), result.damaged))
      })
      .catch(() => {
        if (!cancelled) setLoad(vaultLoadFailed)
      })
    return () => {
      cancelled = true
    }
  }, [service])

  const need = () => {
    if (!service) throw new Error('locked')
    return service
  }
  const refresh = () => setLoad((state) => vaultEntriesChanged(state, need().list()))
  return {
    ready: load.ready,
    error: load.error,
    entries: load.entries,
    damaged: load.damaged,
    /** Re-reads everything from storage (after a sync or a merge changed it). */
    async reload(): Promise<void> {
      const svc = need()
      setLoad(vaultLoadStarted)
      try {
        const result = await svc.load()
        setLoad((state) => vaultLoadSucceeded(state, svc.list(), result.damaged))
      } catch (e) {
        setLoad(vaultLoadFailed)
        throw e
      }
    },
    async create(input: EntryInput): Promise<Entry> {
      const entry = await need().create(input)
      refresh()
      return entry
    },
    /** Bulk import: one storage transaction and one React state update for the whole batch. */
    async createMany(inputs: EntryInput[]): Promise<Entry[]> {
      const created = await need().createMany(inputs)
      refresh()
      return created
    },
    async update(id: string, input: EntryInput): Promise<Entry> {
      const entry = await need().update(id, input)
      refresh()
      return entry
    },
    async patch(id: string, changes: Partial<EntryInput>): Promise<Entry> {
      const entry = await need().patch(id, changes)
      refresh()
      return entry
    },
    async rotate(id: string, newPassword: string, opts?: { method?: 'manual' | 'assisted' | 'automatic' }): Promise<Entry> {
      const entry = await need().rotate(id, newPassword, opts)
      refresh()
      return entry
    },
    async restoreHistory(id: string, index: number): Promise<Entry> {
      const entry = await need().restoreHistory(id, index)
      refresh()
      return entry
    },
    async toggleFavorite(id: string): Promise<Entry> {
      const entry = await need().toggleFavorite(id)
      refresh()
      return entry
    },
    async markAccessed(id: string): Promise<void> {
      try {
        await need().markAccessed(id)
        refresh()
      } catch { /* ignore */ }
    },
    async remove(id: string): Promise<void> {
      await need().remove(id)
      refresh()
    },
    async duplicate(id: string): Promise<Entry> {
      const entry = await need().duplicate(id)
      refresh()
      return entry
    },
  }
}

export type VaultApi = ReturnType<typeof useVault>
