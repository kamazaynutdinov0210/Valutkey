import { useEffect, useMemo, useRef, useState } from 'react'
import { safeHttpUrl } from '../../vault/entry'
import type { Entry, EntryInput } from '../../vault/entry'
import { buildApplicationGroups, isDueSoon, isOverdue, nextReminderEnabled } from '../../vault/applications'
import { effectiveRotationStatus, formatYMD } from '../../reminders/schedule'
import { Button, Card, Screen, Skeleton, Toast, Toggle } from '../components'
import { Dialog } from '../Dialog'
import type { VaultApi } from '../useVault'
import { useSessionState } from '../hooks'
import { recordActivity } from '../../security/activityStore'

interface Props { vault: VaultApi }

type Filter = 'all' | 'active' | 'archived' | 'due' | 'overdue' | 'favorites'
type Sort = 'name' | 'lastChange' | 'nextChange' | 'status'

// helpers imported from ../../vault/applications

export function Applications({ vault }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('name')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Entry | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [changeTarget, setChangeTarget] = useState<Entry | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState(false)
  const state = useSessionState()

  const toastTimer = useRef<number | null>(null)
  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
  }, [])
  const showToast = (msg: string) => {
    setToast(msg)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      setToast(null)
      toastTimer.current = null
    }, 3000)
  }

  // grouping handled by buildApplicationGroups

  const filteredGroups = useMemo(
    () => buildApplicationGroups(vault.entries, filter, query, sort),
    [vault.entries, filter, query, sort],
  )

  const stats = useMemo(() => {
    const accounts = vault.entries.filter((e) => e.deletedAt === undefined && e.archivedAt === undefined)
    return {
      totalApps: new Set(accounts.map((e) => (e.application || e.title || 'Unnamed').trim() || 'Unnamed')).size,
      totalAccounts: accounts.length,
      due: accounts.filter((e) => isDueSoon(e)).length,
      overdue: accounts.filter((e) => isOverdue(e)).length,
      favorites: accounts.filter((e) => e.favorite).length,
      archived: vault.entries.filter((e) => e.archivedAt !== undefined && e.deletedAt === undefined).length,
    }
  }, [vault.entries])

  const updateEntry = async (entry: Entry, patch: Partial<EntryInput>) => {
    setBusyId(entry.id)
    try {
      await vault.patch(entry.id, patch)
      showToast('Saved.')
    } catch {
      showToast('Could not save. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  const archive = async (entry: Entry) => {
    await updateEntry(entry, { archivedAt: Date.now() } as Partial<Entry>)
  }
  const restoreArchived = async (entry: Entry) => {
    await updateEntry(entry, { archivedAt: undefined } as Partial<Entry>)
  }
  const permanentDelete = async (entry: Entry) => {
    setBusyId(entry.id)
    try {
      await vault.remove(entry.id)
      showToast('Deleted.')
    } catch {
      showToast('Could not delete. Try again.')
    } finally {
      setBusyId(null)
      setConfirmDelete(null)
    }
  }

  const toggleFavorite = async (entry: Entry) => { await updateEntry(entry, { favorite: !entry.favorite }) }
  const toggleReminder = async (entry: Entry) => { await updateEntry(entry, { reminderEnabled: nextReminderEnabled(entry.reminderEnabled) }) }
  const snooze = async (entry: Entry, days: number) => { await updateEntry(entry, { snoozedUntil: Date.now() + days * 86400000 }) }

  const submitChange = async () => {
    if (!changeTarget || !newPassword) return
    setBusyId(changeTarget.id)
    try {
      // APP-004: single atomic write (password + history + lastChange* + snooze clear)
      await vault.rotate(changeTarget.id, newPassword, { lastChangeMethod: 'manual', lastChangeStatus: 'success', lastChangeError: undefined })
      if (state.status === 'unlocked') void recordActivity('rotation-confirmed', undefined, state.vaultKey, state.header.vaultId)
      showToast('Password updated and recorded.')
      setChangeTarget(null)
      setNewPassword('')
      setConfirm(false)
    } catch {
      showToast('Could not update password. Try again.')
    } finally {
      setBusyId(null)
    }
  }

  if (vault.error) return <Screen title="Applications & Accounts"><p role="alert">{vault.error}</p></Screen>
  if (!vault.ready) {
    return (
      <Screen title="Applications & Accounts">
        <div className="flex flex-col gap-3" aria-busy="true">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </Screen>
    )
  }

  return (
    <Screen title="Applications & Accounts">
      {toast && <Toast>{toast}</Toast>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Card><div className="text-2xl font-bold">{stats.totalApps}</div><div className="text-sm">Applications</div></Card>
        <Card><div className="text-2xl font-bold">{stats.totalAccounts}</div><div className="text-sm">Accounts</div></Card>
        <Card><div className="text-2xl font-bold">{stats.due + stats.overdue}</div><div className="text-sm">Due/Overdue</div></Card>
        <Card><div className="text-2xl font-bold">{stats.archived}</div><div className="text-sm">Archived</div></Card>
      </div>
      <p className="text-xs text-[rgb(var(--vk-text-muted))]">VaultKey never changes a password at a provider. Change passwords only after you confirm the new one on the website.</p>

      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search applications or accounts"
          className="min-h-11 flex-1 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 text-base text-[rgb(var(--vk-text))]"
          aria-label="Search"
        />
        <select aria-label="Filter applications" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 text-base text-[rgb(var(--vk-text))]">
          <option value="all">All active</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="due">Due soon</option>
          <option value="overdue">Overdue</option>
          <option value="favorites">Favorites</option>
        </select>
        <select aria-label="Sort applications" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 text-base text-[rgb(var(--vk-text))]">
          <option value="name">Sort: Name</option>
          <option value="lastChange">Sort: Last change</option>
          <option value="nextChange">Sort: Next change</option>
          <option value="status">Sort: Status</option>
        </select>
      </div>

      {filteredGroups.length === 0 && (
        <Card>
          <p className="text-sm text-[rgb(var(--vk-text-muted))]">
            {filter === 'archived' ? 'No archived accounts.' : 'No applications match. Save passwords in the Vault with an application name to see them here.'}
          </p>
        </Card>
      )}

      {filteredGroups.map(([name, accounts]) => (
        <Card key={name} title={`${name} (${accounts.length} account${accounts.length === 1 ? '' : 's'})`}>
          <ul className="flex flex-col gap-3">
            {accounts.map((e) => (
              <li key={e.id} className="flex flex-col gap-2 rounded-xl border border-[rgb(var(--vk-border))] p-3">
                <div className="flex items-center justify-between gap-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[rgb(var(--vk-accent-soft))] text-sm font-bold text-[rgb(var(--vk-accent))]">{(e.title || e.username || e.email || '?').trim().charAt(0).toUpperCase() || '?'}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {e.favorite && <><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable={false} className="shrink-0 text-[rgb(var(--vk-accent))]"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" /></svg><span className="sr-only">Favorite:</span></>}
                      <span className="font-semibold truncate">{e.username || e.email || e.title}</span>
                    </div>
                    {e.email && <div className="text-sm text-[rgb(var(--vk-text-muted))] truncate">{e.email}</div>}
                    {e.url && <div className="text-xs text-[rgb(var(--vk-text-muted))] truncate">{e.url}</div>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${e.accountStatus === 'inactive' ? 'bg-[rgb(var(--vk-surface-2))] text-[rgb(var(--vk-text-muted))]' : 'bg-[rgb(var(--vk-accent-soft))] text-[rgb(var(--vk-accent))]'}`}>
                    {e.accountStatus === 'inactive' ? 'Inactive' : 'Active'}
                  </span>
                </div>
                <div className="text-sm text-[rgb(var(--vk-text-muted))]">
                  {(() => {
                    const status = effectiveRotationStatus(e, Date.now())
                    if (!status) return 'No scheduled change'
                    return `Next change: ${formatYMD(status.due)}`
                  })()}
                  {e.lastPasswordChangeAt ? ` · Last: ${new Date(e.lastPasswordChangeAt).toLocaleDateString()}` : ''}
                  {e.snoozedUntil && e.snoozedUntil > Date.now() ? ` · Snoozed until ${new Date(e.snoozedUntil).toLocaleDateString()}` : ''}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled={busyId === e.id} onClick={() => void toggleFavorite(e)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium text-[rgb(var(--vk-text))]">
                    {e.favorite ? 'Unfavorite' : 'Favorite'}
                  </button>
                  <Toggle label={`Reminders for ${e.username || e.email || e.title}`} checked={e.reminderEnabled !== false} disabled={busyId === e.id} onChange={() => void toggleReminder(e)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busyId === e.id} onClick={() => { setChangeTarget(e); setNewPassword(''); setConfirm(false) }} className="min-h-11 rounded-xl bg-[rgb(var(--vk-accent-strong))] px-3 text-sm font-semibold text-white">
                    Change password
                  </button>
                  <button type="button" disabled={busyId === e.id} onClick={() => void snooze(e, 7)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium text-[rgb(var(--vk-text))]">
                    Snooze 7d
                  </button>
                  {e.archivedAt ? (
                    <button type="button" disabled={busyId === e.id} onClick={() => void restoreArchived(e)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium text-[rgb(var(--vk-text))]">Restore</button>
                  ) : (
                    <button type="button" disabled={busyId === e.id} onClick={() => void archive(e)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium text-[rgb(var(--vk-text))]">Archive</button>
                  )}
                  <Button variant="danger" disabled={busyId === e.id} onClick={() => setConfirmDelete(e)}>
                    Delete
                  </Button>
                </div>
                {e.lastChangeError && <p className="text-xs text-red-800 dark:text-red-300">Last change failed: {e.lastChangeError}</p>}
              </li>
            ))}
          </ul>
        </Card>
      ))}

      <Dialog open={changeTarget !== null} onClose={() => { setChangeTarget(null); setNewPassword(''); setConfirm(false) }} label="Change password">
        {changeTarget && (
          <div className="flex w-full max-w-md flex-col">
            <h2 className="text-lg font-semibold">Change password for {changeTarget.username || changeTarget.title}</h2>
            <p className="mt-1 text-sm text-[rgb(var(--vk-text-muted))]">
              This only updates VaultKey after you confirm the new password was accepted by the provider. Opening the provider page does not mean it changed.
            </p>
            {(() => {
              const link = safeHttpUrl(changeTarget.url)
              return link ? (
                <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-[rgb(var(--vk-accent))] underline">
                  Open provider page
                </a>
              ) : null
            })()}
            <label className="mt-3 flex flex-col gap-1 text-sm font-medium">
              Confirmed new password
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 text-base text-[rgb(var(--vk-text))]"
                autoComplete="new-password"
                data-autofocus
              />
            </label>
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
              I confirmed this password works on the provider
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={!newPassword || !confirm || busyId === changeTarget.id} onClick={() => void submitChange()} className="min-h-11 flex-1 rounded-xl bg-[rgb(var(--vk-accent-strong))] px-3 text-sm font-semibold text-white disabled:opacity-50">
                {busyId === changeTarget.id ? 'Saving…' : 'Save new password'}
              </button>
              <button type="button" onClick={() => { setChangeTarget(null); setNewPassword(''); setConfirm(false) }} className="min-h-11 flex-1 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium text-[rgb(var(--vk-text))]">
                Cancel
              </button>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={confirmDelete !== null} onClose={() => setConfirmDelete(null)} label="Confirm delete">
        {confirmDelete && (
          <div className="flex flex-col gap-3">
            <p>Permanently delete “{confirmDelete.title}”? This cannot be undone.</p>
            <div className="flex gap-2">
              <Button variant="danger" disabled={busyId === confirmDelete.id} onClick={() => void permanentDelete(confirmDelete)}>Delete</Button>
              <button onClick={() => setConfirmDelete(null)} className="min-h-11 rounded-xl border border-[rgb(var(--vk-border))] px-3 text-sm font-medium">Cancel</button>
            </div>
          </div>
        )}
      </Dialog>
    </Screen>
  )
}
