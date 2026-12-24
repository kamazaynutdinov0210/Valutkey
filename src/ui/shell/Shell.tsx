import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { syncHint } from '../../pwa/background'
import { recordActivity } from '../../security/activityStore'
import { createAutoBackupRunner } from '../../sync/autoBackup'
import { openSyncTarget } from '../../sync/target'
import { createIdleLock } from '../../vault/idleLock'
import { notificationPermission, shouldNotify, showDueNotification, todayKey } from '../../reminders/notify'
import { describeDueCount, dueEntries } from '../../reminders/schedule'
import { lockVault } from '../lock'
import { describeError } from '../messages'
import { secretClipboard } from '../clipboard'
import { CommandPalette, type Command } from '../CommandPalette'
import { SaveStatus } from '../components'
import { ShieldMark } from './ShieldMark'
import { getAutoBackupEnabled, getAutoBackupIntervalHours, getAutoBackupRun, getAutoLockMinutes, getBackgroundEnabled, getLastBackupAt, getLastNotifiedDay, getNotifyEnabled, getSessionLimitHours, setAutoBackupEnabled, setAutoBackupIntervalHours, setAutoBackupRun, setLastBackupAt, setLastNotifiedDay } from '../prefs'
import { useSessionState } from '../hooks'
import { Generator } from '../screens/Generator'
import { Reminders } from '../screens/Reminders'
import { Settings } from '../screens/Settings'
import { Vault, type VaultRequest } from '../screens/Vault'
import { Dashboard } from '../screens/Dashboard'
import { Applications } from '../screens/Applications'
import { useGeneratorDefault } from '../useGeneratorDefault'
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

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'

const HELP_ICON = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0"><circle cx="12" cy="12" r="9.5" /><path d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4M12 17.4h.01" /></svg>
)

function LockIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

// One 24px grid, one 2px stroke, one distinct shape per destination.
const TAB_ICONS: Record<Tab, ReactNode> = {
  vault: <><rect x="3" y="4" width="18" height="15" rx="2.5" /><circle cx="12" cy="11.5" r="3" /><path d="M12 8.5V7M12 16v-1.5M15 11.5h1.5M7.5 11.5H9M7 19v2M17 19v2" /></>,
  dashboard: <><rect x="3" y="3" width="7.5" height="10" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="6" rx="1.5" /><rect x="13.5" y="12" width="7.5" height="9" rx="1.5" /><rect x="3" y="16" width="7.5" height="5" rx="1.5" /></>,
  reminders: <><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2.5h-15L6 16z" /><path d="M10 21.5a2.2 2.2 0 0 0 4 0" /></>,
  generator: <><circle cx="7.5" cy="16.5" r="4.5" /><path d="M10.7 13.3 20 4M16 8l3 3M13 11l2 2" /></>,
  applications: <><path d="m12 3 9 5-9 5-9-5 9-5z" /><path d="m3 12.5 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
  settings: <><path d="M4 7h8M18 7h2M4 17h2M12 17h8" /><circle cx="15" cy="7" r="3" /><circle cx="9" cy="17" r="3" /></>,
}

function TabIcon({ id }: { id: Tab }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0">
      {TAB_ICONS[id]}
    </svg>
  )
}

export function Shell({ onHelp }: { onHelp: () => void }) {
  const [tab, setTab] = useState<Tab>('vault')
  const [request, setRequest] = useState<VaultRequest | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [minutes, setMinutes] = useState(getAutoLockMinutes)
  const [sessionHours, setSessionHours] = useState(getSessionLimitHours)
  const [unlockedAt] = useState(Date.now) // the Shell exists only while the vault is open
  const vault = useVault() // lives here so entries stay loaded while switching tabs
  const sessionState = useSessionState()
  const vaultKey = sessionState.status === 'unlocked' ? sessionState.vaultKey : undefined
  const vaultId = sessionState.status === 'unlocked' ? sessionState.header.vaultId : undefined
  const [generator, setGenerator] = useGeneratorDefault(vaultKey, vaultId)
  const [background, setBackground] = useState(getBackgroundEnabled)
  const [autoBackupEnabled, setAutoBackupOn] = useState(getAutoBackupEnabled)
  const [autoBackupHours, setAutoBackupHoursTo] = useState(getAutoBackupIntervalHours)
  const [lastBackupAt, setLastBackupAtState] = useState(getLastBackupAt)
  const [autoBackupRun, setAutoBackupRunState] = useState(getAutoBackupRun)
  const sync = useSync()
  const reload = useRef(vault.reload)
  reload.current = vault.reload
  const markAccessed = useRef(vault.markAccessed)
  markAccessed.current = vault.markAccessed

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
  const onArrived = useCallback(() => setRequest(null), [])
  const show = useCallback((next: VaultRequest) => { setRequest(next); setTab('vault') }, [])
  const openEntry = useCallback((id: string) => { void markAccessed.current(id); show({ kind: 'detail', id }) }, [show])
  /** Settings is one long page, so a section is brought into view after it is drawn. */
  const openSettings = useCallback((section: string) => {
    setTab('settings')
    requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView())
  }, [])
  const commands = useMemo<Command[]>(() => [
    { id: 'add', label: 'Add item', run: () => show({ kind: 'form' }) },
    { id: 'health', label: 'Password health', run: () => show({ kind: 'health' }) },
    ...TABS.map((t) => ({ id: `tab-${t.id}`, label: `Go to ${t.label}`, run: () => setTab(t.id) })),
    { id: 'backup', label: 'Save a backup', run: () => openSettings('settings-backup') },
    { id: 'import', label: 'Import a file', run: () => openSettings('settings-import') },
    { id: 'lock', label: 'Lock now', run: lockVault },
  ], [show, openSettings])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      e.preventDefault() // some browsers use it for their own search box
      // Never on top of another dialog: it may be waiting for an answer.
      setPaletteOpen((on) => !on && !document.querySelector('dialog[open]'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const { overdue, soon } = dueEntries(vault.entries, Date.now())
  const dueCount = overdue.length + soon.length
  // Red is kept for what is late.
  const badge = overdue.length > 0 ? 'bg-danger text-on-danger' : 'bg-warning-surface text-warningtext'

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

  // A vault in constant use still locks after the longest time allowed. Same clock, but nothing pokes it.
  useEffect(() => {
    if (sessionHours === 0) return
    const limit = createIdleLock({ timeoutMs: Math.max(1, unlockedAt + sessionHours * 3_600_000 - Date.now()), onLock: lockVault })
    const onVisible = () => limit.check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', limit.check)
    return () => {
      limit.stop()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', limit.check)
    }
  }, [sessionHours, unlockedAt])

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
    window.addEventListener('focus', idle.check)
    window.addEventListener('pagehide', lockVault)
    return () => {
      idle.stop()
      for (const name of events) window.removeEventListener(name, poke)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', idle.check)
      window.removeEventListener('pagehide', lockVault)
    }
  }, [minutes])

  return (
    <div className="min-h-svh bg-background md:flex">
      {/* One nav element: a bottom tab bar on phones, a sidebar from tablet width up. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex bg-background-2 pb-[env(safe-area-inset-bottom)] shadow-lg md:sticky md:top-0 md:h-svh md:w-64 md:shrink-0 md:flex-col md:p-6 md:pr-5 md:shadow-none"
      >
        <p className="mb-7 hidden items-center gap-3 text-lg font-bold tracking-tight md:flex">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-card text-brand-accent">
            <ShieldMark size={18} />
          </span>
          VaultKey
        </p>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="mb-4 hidden min-h-11 items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-muted-foreground hover:border-accent hover:text-foreground md:flex"
        >
          <span>Quick find</span>
          <kbd className="font-sans text-xs">{SHORTCUT}</kbd>
        </button>
        {/* The highlight on a row reaches 12px past its icon and label, which stay in line with the logo.
            The list is wider than that again, so scrolling never clips the highlight or the focus ring. */}
        <div className="-mx-4 hidden flex-1 flex-col gap-1 overflow-y-auto px-4 py-1 md:flex">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              className={`-mx-3 flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-base font-semibold ${t.id === 'settings' ? 'mt-6' : ''} ${
                tab === t.id
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted-foreground hover:bg-surface hover:text-foreground'
              }`}
            >
              <TabIcon id={t.id} />
              <span className="flex-1">{t.label}</span>
              {t.id === 'reminders' && dueCount > 0 && (
                <>
                  <span aria-hidden="true" className={`rounded-full px-2 py-0.5 text-xs font-bold ${badge}`}>
                    {dueCount} due
                  </span>
                  <span className="sr-only">, {dueCount} due</span>
                </>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={lockVault}
            className="-mx-3 flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-base font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <LockIcon />
            <span>Lock</span>
          </button>
          <button
            type="button"
            onClick={onHelp}
            className="-mx-3 mt-auto flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3 text-left text-base font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            {HELP_ICON}
            <span>Help</span>
          </button>
        </div>
        {/* Tabs are as wide as their labels need, so all six names fit in full on a 320px phone. */}
        <div className="flex w-full px-0.5 md:hidden">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              aria-label={t.id === 'reminders' && dueCount > 0 ? `${t.label}, ${dueCount} due` : t.label}
              className={`relative flex min-h-14 min-w-10 flex-auto flex-col items-center justify-center gap-1 rounded-xl font-semibold ${dueCount > 0 ? 'pb-2 pt-6' : 'py-2'} ${
                tab === t.id ? 'bg-accent-soft text-accent' : 'text-muted-foreground hover:bg-surface'
              }`}
            >
              <TabIcon id={t.id} />
              <span className="text-[11px] leading-tight tracking-tight min-[360px]:text-xs min-[360px]:tracking-normal">{t.label}</span>
              {t.id === 'reminders' && dueCount > 0 && (
                <span aria-hidden="true" className={`absolute top-1 rounded-full px-1.5 text-[11px] font-bold leading-4 ${badge}`}>
                  {dueCount} due
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>
      {/* Mobile top bar: brand + Lock live here so the bottom bar only carries destinations. */}
      <header className="on-brand sticky top-0 z-10 flex items-center justify-between gap-3 bg-brand px-4 py-2 shadow-card md:hidden">
        <p className="flex min-w-0 items-center gap-2.5 text-base font-bold tracking-tight text-brand-foreground">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-card text-brand-accent">
            <ShieldMark size={16} />
          </span>
          <span className="max-[359px]:sr-only">VaultKey</span>
        </p>
        <div className="flex shrink-0 gap-1">
          <button type="button" aria-label="Help" onClick={onHelp} className="grid h-11 w-11 place-items-center rounded-xl text-brand-foreground hover:bg-brand-card">
            {HELP_ICON}
          </button>
          <button type="button" aria-label="Quick find" onClick={() => setPaletteOpen(true)} className="grid h-11 w-11 place-items-center rounded-xl text-brand-foreground hover:bg-brand-card">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" focusable={false}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
          </button>
          <button
            type="button"
            onClick={lockVault}
            className="ml-1 flex min-h-11 items-center gap-2 rounded-xl bg-brand-accent px-3.5 text-sm font-semibold text-brand shadow-brand hover:bg-brand-accent-2"
          >
            <LockIcon />
            <span>Lock</span>
          </button>
        </div>
      </header>
      <main id="main-content" className="relative min-w-0 flex-1 px-4 pb-32 pt-6 sm:px-6 md:px-10 md:pb-16 md:pt-9">
        {/* In the margin above the title, so "All changes saved." never pushes the page down. */}
        <div className="absolute inset-x-4 top-0.5 sm:inset-x-6 md:inset-x-10 md:top-2.5">
          <SaveStatus state={vault.saveState} />
        </div>
        {tab === 'dashboard' && (
          <Dashboard
            vault={vault}
            vaultKey={vaultKey}
            vaultId={vaultId}
            lockMinutes={minutes}
            onAdd={() => show({ kind: 'form' })}
            onHealth={() => show({ kind: 'health' })}
            onOpenEntry={openEntry}
            onReview={() => setTab('reminders')}
            onBackup={() => openSettings('settings-backup')}
          />
        )}
        {tab === 'vault' && <Vault vault={vault} due={dueCount > 0 ? describeDueCount(overdue, soon) : ''} onReview={() => setTab('reminders')} request={request} onArrived={onArrived} onImport={() => openSettings('settings-import')} newGenerator={generator} />}
        {tab === 'applications' && <Applications vault={vault} />}
        {tab === 'generator' && <Generator initial={generator} />}
        {tab === 'reminders' && <Reminders vault={vault} />}
        {tab === 'settings' && <Settings vault={vault} vaultKey={vaultKey} vaultId={vaultId} minutes={minutes} onMinutesChange={setMinutes} sessionHours={sessionHours} onSessionHoursChange={setSessionHours} generator={generator} onGeneratorChange={setGenerator} background={background} onBackgroundChange={setBackground} sync={sync} onSynced={vault.reload} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={(on) => { setAutoBackupEnabled(on); setAutoBackupOn(on) }} onAutoBackupHoursChange={(hours) => { setAutoBackupIntervalHours(hours); setAutoBackupHoursTo(hours) }} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={markBackup} />}
      </main>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        entries={vault.entries}
        commands={commands}
        onOpenEntry={openEntry}
        onCopyPassword={(entry) => void secretClipboard().copy(entry.password).catch(() => openEntry(entry.id))}
      />
    </div>
  )
}
