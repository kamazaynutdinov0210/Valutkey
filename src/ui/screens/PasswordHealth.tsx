import { describeIssues, type EntryHealth } from '../../vault/health'
import type { Entry } from '../../vault/entry'
import { Button, Card, Screen, Stats } from '../components'
import { useHealthReport } from '../useHealthReport'

function Items({ items, kind, onOpen }: { items: EntryHealth[]; kind: 'finding' | 'advice'; onOpen: (id: string) => void }) {
  return (
    <ul className="flex flex-col">{items.map((e) => (
      // The whole row is pressable, but only the title is the button, so its label stays on one line.
      <li key={e.entryId} className="row-link relative flex-col !items-start !gap-0">
        <button type="button" onClick={() => onOpen(e.entryId)} className="min-h-11 max-w-full truncate font-semibold after:absolute after:inset-0 after:rounded-xl">{e.title}</button>
        <p className="text-sm text-muted-foreground">{describeIssues(e.issues.filter((i) => i.kind === kind))}</p>
      </li>
    ))}</ul>
  )
}

export function PasswordHealth({ entries, onOpen, onBack }: { entries: Entry[]; onOpen: (id: string) => void; onBack: () => void }) {
  const { report, pending } = useHealthReport(entries)
  // An item can have both a problem and a suggestion; the suggestion is listed too, but in its own place.
  const advice = [...report.findings.filter((e) => e.issues.some((i) => i.kind === 'advice')), ...report.advice]
  return (
    <Screen title="Password health">
      <Button variant="secondary" onClick={onBack} className="self-start">Back to vault</Button>
      <Card title="Problems found">
        {pending > 0 ? (
          <p role="status" className="text-sm text-muted-foreground">Checking… {pending} left.</p>
        ) : report.checked === 0 ? (
          <p>There are no passwords to check yet.</p>
        ) : report.withFindings === 0 ? (
          <p>No weak, reused or missing passwords among the {report.checked} checked.</p>
        ) : (
          <p>{report.withFindings} of {report.checked} items with a password {report.withFindings === 1 ? 'has' : 'have'} something to fix.</p>
        )}
        {pending === 0 && report.checked > 0 && <Stats label="Problems found" items={[['Weak', report.weak], ['Reused', report.reused], ['No password', report.missingPassword], ['Address without encryption', report.insecureUrls]]} />}
        <Items items={report.findings} kind="finding" onOpen={onOpen} />
      </Card>
      {report.reusedGroups.length > 0 && (
        <Card title="Same password on several accounts">
          <p className="text-sm text-muted-foreground">If one of these sites is breached, the others can be opened with the same password.</p>
          <div className="flex flex-col gap-3">{report.reusedGroups.map((g, n) => (
            <div key={g.entryIds.join(',')} role="group" aria-label={`Shared password ${n + 1}`} className="flex flex-wrap gap-2 rounded-2xl bg-warning-surface p-4">
              {g.entryIds.map((id, i) => <Button key={id} variant="secondary" className="max-w-full truncate" onClick={() => onOpen(id)}>{g.titles[i]}</Button>)}
            </div>
          ))}</div>
        </Card>
      )}
      {advice.length > 0 && (
        <Card title="Suggestions">
          <p className="text-sm text-muted-foreground">Worth a look, but not security problems by themselves.</p>
          <Items items={advice} kind="advice" onOpen={onOpen} />
        </Card>
      )}
      <Card title="What this can’t tell you" quiet>
        <p className="text-sm text-muted-foreground">
          VaultKey looks only at what is saved here, on this device. It does not check whether a password has leaked, whether a website is safe, or whether an account uses two-step verification. Strength is an estimate. An empty list does not prove that your accounts are secure.
        </p>
      </Card>
    </Screen>
  )
}
