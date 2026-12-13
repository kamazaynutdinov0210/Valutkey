import { useCallback, useEffect, useRef, useState } from 'react'
import { syncHint } from '../../pwa/background'
import { recordActivity } from '../../security/activityStore'
import { createAutoBackupRunner } from '../../sync/autoBackup'
import { openSyncTarget } from '../../sync/target'
import { createIdleLock } from '../../vault/idleLock'
import { notificationPermission, shouldNotify, showDueNotification, todayKey } from '../../reminders/notify'
import { dueEntries } from '../../reminders/schedule'
import { lockVault } from '../lock'
import { describeError } from '../messages'
import { SaveStatus } from '../components'
import { getAutoBackupEnabled, getAutoBackupIntervalHours, getAutoBackupRun, getAutoLockMinutes, getBackgroundEnabled, getLastBackupAt, getLastNotifiedDay, getNotifyEnabled, setAutoBackupEnabled, setAutoBackupIntervalHours, setAutoBackupRun, setLastBackupAt, setLastNotifiedDay } from '../prefs'
import { useSessionState } from '../hooks'
import { Generator } from '../screens/Generator'
import { Reminders } from '../screens/Reminders'
import { Settings } from '../screens/Settings'
import { Vault } from '../screens/Vault'
import { Dashboard } from '../screens/Dashboard'
import { Applications } from '../screens/Applications'
import { useSync } from '../useSync'
import { useVault } from '../useVault'

type Tab = 'dashboard' | 'vault' | 'applications' | 'generator' | 'reminders' | 'settings'
const TABS: { id: Tab; label: string }[] = [
  { id: 'vault', label: 'Vault' },
  { id: 'dashboard', label: 'Overview' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'generator', label: 'Generator' },
  { id: 'applications', label: 'Apps' },
  { id: 'settings', label: 'Settings' },
]
const NAV_GROUPS: { title: string; ids: Tab[] }[] = [
  { title: 'WORKSPACE', ids: ['vault', 'dashboard', 'reminders', 'generator', 'applications'] },
  { title: 'SYSTEM', ids: ['settings'] },
]

function LockIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

function TabIcon({ id }: { id: Tab }) {
  const stroke = 'currentColor'
  const common = { fill: 'none', stroke, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false }
  switch (id) {
    case 'vault':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>)
    case 'dashboard':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></svg>)
    case 'reminders':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><path d="M12 8a2 2 0 0 0-2 2v5l-2 2h16l-2-2v-5a2 2 0 0 0-2-2z" /><path d="M18 21a2.5 2.5 0 0 1-5 0" /></svg>)
    case 'generator':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><circle cx="7" cy="15" r="5" /><path d="M11.5 11.5 17 6" /><path d="M14 4l4 4" /></svg>)
    case 'applications':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="13" width="8" height="8" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></svg>)
    case 'settings':
      return (<svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" {...common}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M13 13l2.1 2.1M19.1 4.9 17 7M10 10l2.1 2.1" /></svg>)
  }
}

export function Shell() {
  const [tab, setTab] = useState<Tab>('vault')
  const [focusEntryId, setFocusEntryId] = useState<string | undefined>(undefined)
  const [healthSignal, setHealthSignal] = useState(0)
  const [minutes, setMinutes] = useState(getAutoLockMinutes)
  const vault = useVault() // lives here so entries stay loaded while switching tabs
  const sessionState = useSessionState()
  const vaultKey = sessionState.status === 'unlocked' ? sessionState.vaultKey : undefined
  const vaultId = sessionState.status === 'unlocked' ? sessionState.header.vaultId : undefined
  const [background, setBackground] = useState(getBackgroundEnabled)
  const [autoBackupEnabled, setAutoBackupOn] = useState(getAutoBackupEnabled)
  const [autoBackupHours, setAutoBackupHoursTo] = useState(getAutoBackupIntervalHours)
  const [lastBackupAt, setLastBackupAtState] = useState(getLastBackupAt)
  const [autoBackupRun, setAutoBackupRunState] = useState(getAutoBackupRun)
  const sync = useSync()
  const reload = useRef(vault.reload)
  reload.current = vault.reload

  const markBackup = useCallback((): void => {
    const ts = Date.now()
    setLastBackupAt(ts)
    setLastBackupAtState(ts)
  }, [])

  // If a sync file is set up and the browser still allows access, sync quietly after unlocking.
  // It never prompts, and it stops (without writing) if anything looks wrong; Settings explains why.
  useEffect(() => {
    if (!vault.ready || !sync) return
    let cancelled = false
    void (async () => {
      const target = await openSyncTarget(false).catch(() => null)
      if (!target || cancelled) return
      const outcome = await sync.syncWith(target).catch(() => null)
      if (!cancelled && outcome?.status === 'merged') markBackup()
      if (outcome?.status === 'merged' && outcome.changedHere && !cancelled) await reload.current()
    })()
    return () => {
      cancelled = true
    }
  }, [vault.ready, sync, markBackup])

  // Opt-in scheduled backups go to the same local/cloud-folder file chosen in Settings.
  // They only run while this tab is unlocked, never prompt, and make no network request.
  useEffect(() => {
    if (!vault.ready || !sync || !autoBackupEnabled) return
    let cancelled = false
    const runner = createAutoBackupRunner({
      enabled: getAutoBackupEnabled,
      intervalMs: () => getAutoBackupIntervalHours() * 3_600_000,
      lastBackupAt: getLastBackupAt,
      now: Date.now,
      run: async () => {
        const target = await openSyncTarget(false).catch(() => null)
        if (!target) throw new Error('sync-file-unavailable')
        if (cancelled) return
        const outcome = await sync.syncWith(target)
        if (outcome.status === 'older') throw new Error('older-sync-file')
        if (cancelled) return
        markBackup()
        void recordActivity('backup-created', 'Scheduled backup', vaultKey, vaultId)
        if (outcome.changedHere) await reload.current()
      },
      onResult: (run) => {
        if (cancelled) return
        setAutoBackupRun(run)
        setAutoBackupRunState(run)
      },
      describeError: (error) => {
        if (error instanceof Error && error.message === 'sync-file-unavailable') return 'The chosen sync file is not available. Choose it again in Settings.'
        if (error instanceof Error && error.message === 'older-sync-file') return 'The file is older than a copy this device has seen, so no backup was written.'
        return describeError(error)
      },
    })
    runner.start()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runner.check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      runner.stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [vault.ready, sync, autoBackupEnabled, autoBackupHours, vaultKey, vaultId, markBackup])
  const { overdue, soon } = dueEntries(vault.entries, Date.now())
  const dueCount = overdue.length + soon.length

  // If closed-app reminders are on, keep the device-local "next reminder date" up to date. It holds a date and nothing else.
  useEffect(() => {
    if (vault.ready && background) void syncHint(vault.entries)
  }, [vault.ready, vault.entries, background])

  // Optional notification, at most once a day, and it never names a password.
  useEffect(() => {
    if (!vault.ready) return
    const today = todayKey()
    const lastDay = getLastNotifiedDay()
    if (shouldNotify({ enabled: getNotifyEnabled(), permission: notificationPermission(), count: dueCount, lastDay, today })) {
      let cancelled = false
      void showDueNotification(dueCount).then((shown) => {
        if (!cancelled && shown) setLastNotifiedDay(today)
      })
      return () => { cancelled = true }
    }
  }, [vault.ready, dueCount])

  // Auto-lock: after inactivity, when coming back to a long-hidden app, and when the page is closed.
  useEffect(() => {
    const idle = createIdleLock({ timeoutMs: minutes * 60_000, onLock: lockVault })
    const poke = () => idle.poke()
    const onVisible = () => {
      if (document.visibilityState === 'visible') idle.check()
    }
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const
    for (const name of events) window.addEventListener(name, poke, { passive: true })
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pagehide', lockVault)
    return () => {
      idle.stop()
      for (const name of events) window.removeEventListener(name, poke)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', lockVault)
    }
  }, [minutes])

  return (
    <div className="min-h-dvh bg-[rgb(var(--vk-bg))] md:flex">
      {/* One nav element: a bottom tab bar on phones, a sidebar from tablet width up. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-[rgb(var(--vk-surface-2))]/80 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-1 md:border-r md:border-t-0 md:p-3"
      >
        <div className="mb-2 hidden border-b border-[rgb(var(--vk-border))] px-2 pb-4 pt-1 md:block">
          <p className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[rgb(var(--vk-accent-strong))] text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>
            </span>
            <span>
              <span className="block text-sm font-bold tracking-[0.18em] text-[rgb(var(--vk-text))]">VAULTKEY</span>
              <span className="block text-[10px] font-semibold tracking-[0.18em] text-[rgb(var(--vk-text-muted))]">PRIVATE SECURITY VAULT</span>
            </span>
          </p>
        </div>
        <div className="hidden flex-1 flex-col gap-4 overflow-y-auto md:flex">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              <p className="px-2 text-[10px] font-bold tracking-[0.18em] text-[rgb(var(--vk-text-muted))]">{group.title}</p>
              {group.ids.map((id) => {
                const t = TABS.find((x) => x.id === id)!
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-current={tab === t.id ? 'page' : undefined}
                    onClick={() => setTab(t.id)}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-base font-semibold transition-all duration-150 ${
                      tab === t.id
                        ? 'bg-[rgb(var(--vk-accent-soft))] text-[rgb(var(--vk-accent))]'
                        : 'text-[rgb(var(--vk-text-muted))] hover:bg-[rgb(var(--vk-surface))] hover:text-[rgb(var(--vk-text))]'
                    }`}
                  >
                    <TabIcon id={t.id} />
                    <span className="flex-1">{t.label}</span>
                    {t.id === 'reminders' && dueCount > 0 && (
                      <>
                        <span aria-hidden="true" className="min-w-6 rounded-full bg-red-800 px-2 py-0.5 text-center text-xs font-bold text-white">
                          {dueCount}
                        </span>
                        <span className="sr-only">, {dueCount} due</span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
          <button
            type="button"
            onClick={lockVault}
            className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-base font-semibold text-[rgb(var(--vk-text-muted))] hover:bg-[rgb(var(--vk-surface))]"
          >
            <LockIcon />
            <span>Lock</span>
          </button>
        </div>
        <div className="flex w-full gap-0 md:hidden">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              aria-label={t.id === 'reminders' && dueCount > 0 ? `${t.label}, ${dueCount} due` : t.label}
              className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-none px-1 pb-2 pt-6 text-[11px] font-semibold transition-all duration-150 ${
                tab === t.id
                  ? 'bg-[rgb(var(--vk-accent-soft))] text-[rgb(var(--vk-accent))]'
                  : 'text-[rgb(var(--vk-text-muted))] hover:bg-[rgb(var(--vk-surface))]'
              }`}
            >
              <TabIcon id={t.id} />
              <span className="max-w-full truncate text-[11px] font-semibold leading-tight">{t.label}</span>
              {t.id === 'reminders' && dueCount > 0 && (
                <span aria-hidden="true" className="absolute left-1/2 top-1 min-w-4 -translate-x-1/2 rounded-full bg-red-800 px-1 text-center text-[10px] font-bold leading-4 text-white">
                  {dueCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>
      {/* Mobile top bar: brand + Lock live here so the bottom bar only carries destinations. */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-brand-line bg-brand px-4 py-2 shadow-[var(--vk-shadow)] md:hidden">
        <p className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[rgb(var(--vk-accent-strong))] text-white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-[0.18em] text-brand-foreground">VAULTKEY</span>
            <span className="block text-[9px] font-semibold tracking-[0.18em] text-brand-muted">PRIVATE SECURITY VAULT</span>
          </span>
        </p>
        <button
          type="button"
          onClick={lockVault}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-[rgb(var(--vk-accent-strong))] px-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[rgb(var(--vk-accent-stronger))]"
        >
          <LockIcon />
          <span>Lock</span>
        </button>
      </header>
      <main id="main-content" className="min-w-0 flex-1 px-4 pb-28 pt-6 sm:px-6 md:px-10 md:pb-10">
        <SaveStatus state={vault.saveState} />
        {tab === 'dashboard' && (
          <Dashboard
            vault={vault}
            dueCount={dueCount}
            onOpenVault={() => setTab('vault')}
            onHealth={() => { setHealthSignal((n) => n + 1); setTab('vault') }}
            onOpenEntry={(id) => { setFocusEntryId(id); setTab('vault') }}
            onReview={() => setTab('reminders')}
            onBackup={() => setTab('settings')}
          />
        )}
        {tab === 'vault' && <Vault vault={vault} dueCount={dueCount} onReview={() => setTab('reminders')} focusEntryId={focusEntryId} healthSignal={healthSignal} />}
        {tab === 'applications' && <Applications vault={vault} />}
        {tab === 'generator' && <Generator />}
        {tab === 'reminders' && <Reminders vault={vault} />}
        {tab === 'settings' && <Settings vault={vault} vaultKey={vaultKey} vaultId={vaultId} minutes={minutes} onMinutesChange={setMinutes} background={background} onBackgroundChange={setBackground} sync={sync} onSynced={vault.reload} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={(on) => { setAutoBackupEnabled(on); setAutoBackupOn(on) }} onAutoBackupHoursChange={(hours) => { setAutoBackupIntervalHours(hours); setAutoBackupHoursTo(hours) }} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={markBackup} />}
      </main>
    </div>
  )
}
