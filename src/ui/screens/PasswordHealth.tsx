import { describeIssues, type EntryHealth } from '../../vault/health'
import type { Entry } from '../../vault/entry'
import { BACK, BULB, Button, Card, CHECK_SHIELD, Icon, NEXT, Screen, Stats, WARN } from '../components'
import { ScoreRing } from '../shell/Shield'
import { useHealthReport } from '../useHealthReport'

interface Props {
  entries: Entry[]
  onOpen: (id: string) => void
  /** Suggests a new password for the item. Nothing is saved until the person confirms it. */
  onFix: (id: string) => void
  onEdit: (id: string) => void
  onBack: () => void
}

function Items({ items, kind, onOpen, onFix, onEdit }: { items: EntryHealth[]; kind: 'finding' | 'advice' } & Pick<Props, 'onOpen' | 'onFix' | 'onEdit'>) {
  return (
    <ul className="flex flex-col">{items.map((e) => {
      const has = (id: string) => kind === 'finding' && e.issues.some((i) => i.id === id)
      const [label, run] = has('weak') || has('reused') ? ['Fix password', onFix] as const
        : has('missing-password') ? ['Add password', onEdit] as const
          : has('insecure-url') ? ['Edit address', onEdit] as const : [null, null] as const
      return (
        // The whole row is pressable, but only the title is the button, so its label stays on one line.
        <li key={e.entryId} className="row-link relative flex-wrap !gap-y-1">
          <div className="min-w-0 max-w-full flex-1 basis-48">
            <button type="button" onClick={() => onOpen(e.entryId)} className="min-h-7 max-w-full truncate font-semibold after:absolute after:inset-0 after:rounded-xl">{e.title}</button>
            <p className="text-sm text-muted-foreground">{describeIssues(e.issues.filter((i) => i.kind === kind))}</p>
          </div>
          {label && <Button variant="secondary" aria-label={`${label} for ${e.title}`} onClick={() => run(e.entryId)} className="relative">{label}<Icon size={18} className="arrow">{NEXT}</Icon></Button>}
        </li>
      )
    })}</ul>
  )
}

export function PasswordHealth({ entries, onOpen, onFix, onEdit, onBack }: Props) {
  const { report, pending } = useHealthReport(entries)
  const actions = { onOpen, onFix, onEdit }
  // An item can have both a problem and a suggestion; the suggestion is listed too, but in its own place.
  const advice = [...report.findings.filter((e) => e.issues.some((i) => i.kind === 'advice')), ...report.advice]
  return (
    <Screen title="Password health" wide note="Worked out here, on this device." actions={<Button variant="secondary" onClick={onBack}><Icon size={18}>{BACK}</Icon>Back to vault</Button>}>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card className="lit">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <span aria-hidden="true" className={`tile bob h-16 w-16 rounded-2xl ${report.withFindings > 0 ? 'tile-danger' : ''}`}><Icon size={34}>{report.withFindings > 0 ? WARN : CHECK_SHIELD}</Icon></span>
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="text-lg font-bold tracking-tight">Problems found</h2>
                {pending > 0 ? (
                  <p role="status" className="mt-1 text-muted-foreground">Checking… {pending} left.</p>
                ) : report.checked === 0 ? (
                  <p className="mt-1">There are no passwords to check yet.</p>
                ) : report.withFindings === 0 ? (
                  <p className="mt-1">No weak, reused or missing passwords among the {report.checked} checked.</p>
                ) : (
                  <p className="mt-1">{report.withFindings} of {report.checked} checked items {report.withFindings === 1 ? 'has' : 'have'} something to fix.</p>
                )}
                {pending === 0 && report.checked > 0 && <p className="mt-1 text-sm text-muted-foreground">The percentage is the share of these items with nothing to fix.</p>}
              </div>
              <ScoreRing report={report} pending={pending} className="mx-auto w-28 sm:mx-0" />
            </div>
            {pending === 0 && report.checked > 0 && <Stats warn label="Problems found" items={[['Weak', report.weak], ['Reused', report.reused], ['No password', report.missingPassword], ['Address without encryption', report.insecureUrls]]} />}
          </Card>
          {report.findings.length > 0 && (
            <Card title="Fix these first">
              <p className="text-sm text-muted-foreground">An item leaves this list by itself once its problem is gone.</p>
              <Items items={report.findings} kind="finding" {...actions} />
            </Card>
          )}
          {report.reusedGroups.length > 0 && (
            <Card title="Same password on several accounts">
              <p className="text-sm text-muted-foreground">If one of these sites is breached, the others can be opened with the same password.</p>
              <div className="flex flex-col gap-3">{report.reusedGroups.map((g, n) => (
                <div key={g.entryIds.join(',')} role="group" aria-label={`Shared password ${n + 1}`} className="flex flex-wrap gap-2 rounded-2xl bg-warning-surface p-4">
                  {g.entryIds.map((id, i) => <Button key={id} variant="secondary" className="max-w-full" onClick={() => onOpen(id)}><span className="truncate">{g.titles[i]}</span></Button>)}
                </div>
              ))}</div>
            </Card>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {advice.length > 0 && (
            <Card title="Suggestions">
              <p className="text-sm text-muted-foreground">Worth a look, but not security problems by themselves.</p>
              <Items items={advice} kind="advice" {...actions} />
            </Card>
          )}
          <Card title="What the words mean" quiet>
            <dl className="flex flex-col gap-3 text-sm text-muted-foreground">
              {[
                ['Weak', 'A computer could guess it in a realistic time. Let VaultKey make a random one.'],
                ['Reused', 'More than one account has the same password, so one leak opens them all. Give each its own.'],
                ['No password', 'The item is a login, but there is no password in it.'],
                ['Address without encryption', 'The saved address starts with http, so others on the network can read what you send.'],
              ].map(([word, meaning]) => <div key={word}><dt className="font-semibold text-foreground">{word}</dt><dd>{meaning}</dd></div>)}
            </dl>
          </Card>
          <section className="glow-green flex gap-4 rounded-[var(--vk-radius)] p-5">
            <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-warning-surface text-warningtext"><Icon size={26}>{BULB}</Icon></span>
            <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight">What this can’t tell you</h2>
            <p className="mt-1 text-sm">
              VaultKey looks only at what is saved here, on this device. It does not check whether a password has leaked, whether a website is safe, or whether an account uses two-step verification. Strength is an estimate. An empty list does not prove that your accounts are secure.
            </p>
            </div>
          </section>
        </div>
      </div>
    </Screen>
  )
}
