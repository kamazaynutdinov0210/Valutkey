import { useHealthReport } from '../useHealthReport'
import { Button, Card, Screen, Stats } from '../components'
import type { Entry } from '../../vault/entry'

export function PasswordHealth({ entries, onOpen, onBack }: { entries: Entry[]; onOpen: (id: string) => void; onBack: () => void }) {
  const { report, pending } = useHealthReport(entries)
  return (
    <Screen title="Password health">
      {pending > 0 && <p className="text-sm text-muted-foreground">Calculating… {pending} remaining</p>}
      <Button variant="secondary" onClick={onBack} className="self-start">Back to vault</Button>
      <Card>
        <p className="font-semibold">Overall score</p>
        <p className="text-5xl font-bold leading-none tracking-tight text-accent">{report.score}<span className="text-xl tracking-normal text-muted-foreground"> out of 100</span></p>
        <p className="text-sm text-muted-foreground">{report.formula}</p>
        <Stats label="Health summary" items={[['Total', report.total], ['Strong', report.strong], ['Weak', report.weak], ['Reused', report.reused], ['Old', report.old], ['Need attention', report.needsAttention], ['Missing username', report.missingUsername], ['Insecure address (HTTP)', report.insecureUrls]]} />
      </Card>
      {report.reusedGroups.length > 0 && (
        <Card title="Reused passwords">
          <div className="flex flex-col gap-3">{report.reusedGroups.map((g) => (
            <div key={g.entryIds.join(',')} className="rounded-2xl bg-warning-surface p-4 text-sm text-warningtext">
              <p className="[overflow-wrap:anywhere]">Used by: {g.titles.join(', ')}</p>
              <div className="flex flex-wrap gap-2 pt-2">{g.entryIds.map((id, i) => <Button key={id} variant="secondary" className="max-w-full truncate" onClick={() => onOpen(id)}>{g.titles[i]}</Button>)}</div>
            </div>
          ))}</div>
        </Card>
      )}
      {report.weakEntries.length > 0 && (
        <Card title="Items needing attention">
          <ul className="flex flex-col">{report.weakEntries.map((e) => (
            // The whole row is pressable, but only the title is the button, so its label stays on one line.
            <li key={e.entryId} className="row-link relative flex-col !items-start !gap-0">
              <button type="button" onClick={() => onOpen(e.entryId)} className="min-h-11 max-w-full truncate font-semibold after:absolute after:inset-0 after:rounded-xl">{e.title}</button>
              <p className="text-sm text-muted-foreground">{e.issues.map((i) => i.label).join(', ')}</p>
            </li>
          ))}</ul>
        </Card>
      )}
      {report.suggestions.length > 0 && (
        <Card title="Suggested actions"><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{report.suggestions.map((s, i) => <li key={i}><strong>{s.title}:</strong> {s.text}</li>)}</ul></Card>
      )}
    </Screen>
  )
}
