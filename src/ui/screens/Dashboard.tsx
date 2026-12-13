import type { ReactNode } from 'react'
import { getLastBackupAt } from '../prefs'
import { useHealthReport } from '../useHealthReport'
import { buildDashboard } from '../../vault/dashboard'
import { describeDue } from '../../reminders/schedule'
import { Alert, Button, Card, Screen } from '../components'
import type { VaultApi } from '../useVault'

const date = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--vk-radius)] border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-4 shadow-sm">
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[rgb(var(--vk-accent-soft))] text-[rgb(var(--vk-accent))]">{icon}</span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold leading-none">{value}</span>
        <span className="mt-1 block truncate text-sm text-[rgb(var(--vk-text-muted))]">{label}</span>
      </span>
    </div>
  )
}

export function Dashboard({ vault, dueCount, onOpenVault, onHealth, onOpenEntry, onReview, onBackup }: { vault: VaultApi; dueCount: number; onOpenVault: () => void; onHealth: () => void; onOpenEntry: (id: string) => void; onReview: () => void; onBackup: () => void }) {
  const { report: health, pending } = useHealthReport(vault.entries)
  const data = buildDashboard(vault.entries, Date.now(), getLastBackupAt(), health)

  if (vault.error) {
    return (
      <Screen title="Overview">
        <p role="alert">{vault.error}</p>
      </Screen>
    )
  }
  if (!vault.ready) {
    return (
      <Screen title="Overview">
        <p aria-busy="true">Opening your dashboard…</p>
      </Screen>
    )
  }

  return (
    <Screen title="Overview">
      <div className="flex flex-wrap gap-2">
        <Button onClick={onOpenVault} className="flex-1">Open vault</Button>
        <Button variant="secondary" onClick={onHealth}>Password health</Button>
      </div>
      {pending > 0 && <p role="status" aria-live="polite" className="text-sm text-[rgb(var(--vk-text-muted))]">Calculating health… {pending} remaining</p>}

      <Card title="Security score" className="gap-2 bg-[rgb(var(--vk-surface-2))]">
        <div className="flex items-end gap-3">
          <span className="text-5xl font-bold leading-none text-[rgb(var(--vk-accent))]">{data.score}</span>
          <span className="pb-1 text-[rgb(var(--vk-text-muted))]">out of 100</span>
        </div>
        <p className="text-sm text-[rgb(var(--vk-text-muted))]">A local heuristic from this vault’s data. It does not guarantee security.</p>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Saved items" value={data.total} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></svg>} />
        <Stat label="Secure notes" value={data.notes} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><path d="M6 2h8l4 4v16H6z" /><path d="M14 2v4h4" /><path d="M9 12h6M9 16h6" /></svg>} />
        <Stat label="Favorites" value={data.favorites} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable={false}><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" /></svg>} />
        <Stat label="Weak passwords" value={data.weak} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><path d="M12 3 2.5 20h19L12 3z" /><path d="M12 10v4" /><path d="M12 17.2h.01" /></svg>} />
        <Stat label="Reused passwords" value={data.reused} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>} />
        <Stat label="Need attention" value={data.needsAttention} icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15L6 16z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></svg>} />
      </div>

      {dueCount > 0 && (
        <Alert>
          <p className="font-medium">{dueCount === 1 ? '1 password is due for a change.' : `${dueCount} passwords are due for a change.`}</p>
          <Button variant="secondary" onClick={onReview} className="self-start">Review reminders</Button>
        </Alert>
      )}

      <Card title="Recommendations">
        {data.recommendations.length === 0 ? (
          <p>Nothing needs attention right now.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5">
            {data.recommendations.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-2">
      <Card title="Upcoming rotations">
        {data.upcoming.length === 0 ? (
          <p className="text-[rgb(var(--vk-text-muted))]">No rotations are due soon.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.upcoming.map(({ entry, status }) => (
              <li key={entry.id}>
                <button type="button" onClick={() => onOpenEntry(entry.id)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-4 py-3 text-left hover:bg-[rgb(var(--vk-surface-2))]">
                  <span className="truncate font-semibold">{entry.title}</span>
                  <span className={`shrink-0 text-sm ${status.state === 'overdue' ? 'text-red-800 dark:text-red-300' : 'text-[rgb(var(--vk-text-muted))]'}`}>{describeDue(status)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recently updated">
        {data.recentlyUpdated.length === 0 ? (
          <p className="text-[rgb(var(--vk-text-muted))]">No items yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.recentlyUpdated.map((entry) => (
              <li key={entry.id}>
                <button type="button" onClick={() => onOpenEntry(entry.id)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-4 py-3 text-left hover:bg-[rgb(var(--vk-surface-2))]">
                  <span className="flex min-w-0 items-center gap-1.5 font-semibold">{entry.favorite && <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable={false} className="shrink-0 text-[rgb(var(--vk-accent))]"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" /></svg>}<span className="truncate">{entry.title}</span></span>
                  <span className="shrink-0 text-sm text-[rgb(var(--vk-text-muted))]">{date(entry.updatedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </div>

      {data.backupStale && (
        <Alert>
          <p className="font-medium">Your last backup was over 30 days ago.</p>
          <p className="text-sm">A fresh encrypted backup is the only way back if this browser clears its data or the device is lost.</p>
          <Button variant="secondary" onClick={onBackup} className="self-start">Save a backup</Button>
        </Alert>
      )}

      <Card title="Last backup">
        <p className="text-[rgb(var(--vk-text-muted))]">
          {data.lastBackupAt === null ? 'No backup saved from this device yet.' : `Last saved ${date(data.lastBackupAt)}.`}
        </p>
      </Card>
    </Screen>
  )
}