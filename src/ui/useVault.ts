import { useEffect, useMemo, useState } from 'react'
import { createVaultService } from '../vault/entries'
import type { Entry, EntryInput } from '../vault/entry'
import { guardedPut, guardedPutMany, idbRecordStorage } from '../vault/storage'
import { useSessionState } from './hooks'
import { initialVaultLoadState, vaultEntriesChanged, vaultLoadFailed, vaultLoadSucceeded, vaultLoadStarted } from './vaultLoadState'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** Holds the decrypted entries while the vault is unlocked. Lives in the Shell, so it is dropped on lock. */
export function useVault() {
  const state = useSessionState()
  const vaultKey = state.status === 'unlocked' ? state.vaultKey : null
  const vaultId = state.status === 'unlocked' ? state.header.vaultId : ''
  const service = useMemo(
    () => (vaultKey ? createVaultService({ vaultKey, vaultId, storage: idbRecordStorage, persistGuarded: guardedPut, persistManyGuarded: guardedPutMany, putGuarded: guardedPut, putManyGuarded: guardedPutMany }) : null),
    [vaultKey, vaultId],
  )
  const [load, setLoad] = useState(initialVaultLoadState)
  const [saveState, setSaveState] = useState<SaveState>('idle')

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

  /** Every write goes through here so the UI can show saving / saved / failed honestly. */
  const write = async <T,>(job: () => Promise<T>): Promise<T> => {
    setSaveState('saving')
    try {
      const result = await job()
      setSaveState('saved')
      return result
    } catch (e) {
      setSaveState('error')
      throw e
    }
  }

  return {
    ready: load.ready,
    error: load.error,
    entries: load.entries,
    damaged: load.damaged,
    saveState,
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
      const entry = await write(() => need().create(input))
      refresh()
      return entry
    },
    /** Bulk import: one storage transaction and one React state update for the whole batch. */
    async createMany(inputs: EntryInput[]): Promise<Entry[]> {
      const created = await write(() => need().createMany(inputs))
      refresh()
      return created
    },
    async update(id: string, input: EntryInput): Promise<Entry> {
      const entry = await write(() => need().update(id, input))
      refresh()
      return entry
    },
    async patch(id: string, changes: Partial<EntryInput>): Promise<Entry> {
      const entry = await write(() => need().patch(id, changes))
      refresh()
      return entry
    },
    async rotate(id: string, newPassword: string, extraOrOpts: (Partial<Entry> & { method?: 'manual' | 'assisted' | 'automatic' }) = {}): Promise<Entry> {
      const entry = await write(() => need().rotate(id, newPassword, extraOrOpts))
      refresh()
      return entry
    },
    async restoreHistory(id: string, index: number): Promise<Entry> {
      const entry = await write(() => need().restoreHistory(id, index))
      refresh()
      return entry
    },
    async toggleFavorite(id: string): Promise<Entry> {
      const entry = await write(() => need().toggleFavorite(id))
      refresh()
      return entry
    },
    async markAccessed(id: string): Promise<void> {
      try {
        await need().markAccessed(id)
        refresh()
      } catch { /* ignore */ }
    },
    /** Deletes the entry and returns it so the caller can offer an undo. */
    async remove(id: string): Promise<Entry> {
      const removed = await write(() => need().remove(id))
      refresh()
      return removed
    },
    /** Puts a just-deleted entry back (short-lived undo). */
    async restore(entry: Entry): Promise<Entry> {
      const restored = await write(() => need().restore(entry))
      refresh()
      return restored
    },
    async duplicate(id: string): Promise<Entry> {
      const entry = await write(() => need().duplicate(id))
      refresh()
      return entry
    },
  }
}

export type VaultApi = ReturnType<typeof useVault>
