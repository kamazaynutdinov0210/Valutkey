import { getLastBackupAt } from '../prefs'
import { useHealthReport } from '../useHealthReport'
import { buildDashboard } from '../../vault/dashboard'
import { describeDue } from '../../reminders/schedule'
import { Alert, Button, Card, Screen, Stats } from '../components'
import type { VaultApi } from '../useVault'

const date = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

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
        <Button onClick={onOpenVault} className="flex-auto sm:flex-none">Open vault</Button>
        <Button variant="secondary" onClick={onHealth} className="flex-auto sm:flex-none">Password health</Button>
      </div>
      {pending > 0 && <p role="status" aria-live="polite" className="text-sm text-muted-foreground">Calculating health… {pending} remaining</p>}

      {dueCount > 0 && (
        <Alert>
          <p className="font-medium">{dueCount === 1 ? '1 password is due for a change.' : `${dueCount} passwords are due for a change.`}</p>
          <Button variant="secondary" onClick={onReview} className="self-start">Review reminders</Button>
        </Alert>
      )}

      <Card title="Security score">
        <p className="text-5xl font-bold leading-none tracking-tight text-accent">{data.score}<span className="text-xl tracking-normal text-muted-foreground"> out of 100</span></p>
        <p className="text-sm text-muted-foreground">A local heuristic from this vault’s data. It does not guarantee security.</p>
        <Stats label="Vault summary" items={[['Saved items', data.total], ['Secure notes', data.notes], ['Favorites', data.favorites], ['Weak passwords', data.weak], ['Reused passwords', data.reused], ['Need attention', data.needsAttention]]} />
      </Card>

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
          <p className="text-muted-foreground">No rotations are due soon.</p>
        ) : (
          <ul className="flex flex-col">
            {data.upcoming.map(({ entry, status }) => (
              <li key={entry.id}>
                <button type="button" onClick={() => onOpenEntry(entry.id)} className="row-link flex-wrap !gap-y-0">
                  <span className="max-w-full truncate font-semibold">{entry.title}</span>
                  <span className={`shrink-0 text-sm ${status.state === 'overdue' ? 'font-bold text-dangertext' : 'text-muted-foreground'}`}>{describeDue(status)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recently updated">
        {data.recentlyUpdated.length === 0 ? (
          <p className="text-muted-foreground">No items yet.</p>
        ) : (
          <ul className="flex flex-col">
            {data.recentlyUpdated.map((entry) => (
              <li key={entry.id}>
                <button type="button" onClick={() => onOpenEntry(entry.id)} className="row-link flex-wrap !gap-y-0">
                  <span className="flex min-w-0 max-w-full items-center gap-1.5 font-semibold">{entry.favorite && <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable={false} className="shrink-0 text-accent"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8L12 3z" /></svg>}<span className="truncate">{entry.title}</span></span>
                  <span className="shrink-0 text-sm text-muted-foreground">{date(entry.updatedAt)}</span>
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
        <p className="text-muted-foreground">
          {data.lastBackupAt === null ? 'No backup saved from this device yet.' : `Last saved ${date(data.lastBackupAt)}.`}
        </p>
      </Card>
    </Screen>
  )
}
