import { useState, type ReactNode } from 'react'
import { isDesktop, isTemporaryAddress, sourceRepoUrl } from '../../config'
import type { VaultApi } from '../useVault'
import { Button, Card, Choice, Screen, StrengthMeter, Toggle } from '../components'
import { EraseSection } from '../erase/EraseSection'
import { useMediaQuery } from '../hooks'
import { lockVault } from '../lock'
import {
  AUTO_LOCK_CHOICES, CLIPBOARD_CHOICES, SESSION_LIMIT_CHOICES, getClipboardSeconds, getReduceMotion,
  setAutoLockMinutes, setClipboardSeconds, setReduceMotion, setSessionLimitHours,
} from '../prefs'
import { rateGenerated, type GeneratorSettings } from '../../generator'
import { GeneratorOptions, ModeSwitch } from '../GeneratorOptions'
import type { SyncService } from '../../sync/service'
import type { AutoBackupRun } from '../../sync/status'
import { BackupSection } from './BackupSection'
import { SecuritySection } from './SecuritySection'
import { ActivitySection } from './ActivitySection'
import { ExportSection } from './ExportSection'
import { ImportSection } from './ImportSection'
import { PrivacySection } from './PrivacySection'
import { DataSection, InstallSection, ReminderSection } from './SettingsSections'

const GROUPS: { title: string; sections: [id: string, label: string][] }[] = [
  { title: 'Security', sections: [['settings-session', 'Auto-lock'], ['settings-clipboard', 'Clipboard'], ['settings-security', 'Passwords and keys']] },
  { title: 'Backup and recovery', sections: [['settings-backup', 'Backup and sync']] },
  { title: 'Vault', sections: [['settings-generator', 'New passwords'], ['settings-reminders', 'Reminders'], ['settings-import', 'Import'], ['settings-export', 'Export']] },
  { title: 'Privacy', sections: [['settings-privacy', 'Privacy'], ['settings-activity', 'Activity']] },
  { title: 'This app', sections: [['settings-motion', 'Motion'], ...(isDesktop ? [] : [['settings-install', 'Install app'] as [string, string]]), ['settings-data', 'Storage'], ['settings-about', 'About']] },
  { title: 'Erase', sections: [['settings-erase', 'Erase vault']] },
]

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-5 pt-4 first:pt-0">
      <h2 className="px-5 text-xl font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  )
}

/** One section. A link to it stops a little above it, clear of the phone's top bar. */
const At = ({ id, children }: { id: string; children: ReactNode }) => <div id={id} className="scroll-mt-24">{children}</div>

interface Props {
  vault: VaultApi
  vaultKey?: CryptoKey
  vaultId?: string
  minutes: number
  onMinutesChange: (m: number) => void
  sessionHours: number
  onSessionHoursChange: (h: number) => void
  generator: GeneratorSettings
  onGeneratorChange: (next: GeneratorSettings) => void
  background: boolean
  onBackgroundChange: (on: boolean) => void
  sync: SyncService | null
  onSynced: () => Promise<void>
  autoBackupEnabled: boolean
  autoBackupHours: number
  onAutoBackupChange: (on: boolean) => void
  onAutoBackupHoursChange: (hours: number) => void
  lastBackupAt: number | null
  autoBackupRun: AutoBackupRun | null
  onBackupRecorded: () => void
}

export function Settings({ vault, vaultKey, vaultId, minutes, onMinutesChange, sessionHours, onSessionHoursChange, generator, onGeneratorChange, background, onBackgroundChange, sync, onSynced, autoBackupEnabled, autoBackupHours, onAutoBackupChange, onAutoBackupHoursChange, lastBackupAt, autoBackupRun, onBackupRecorded }: Props) {
  const [calm, setCalm] = useState(getReduceMotion)
  const [clipboardSeconds, setClipboardState] = useState(getClipboardSeconds)
  const roomy = useMediaQuery('(min-width: 1280px)')
  const link = 'min-h-11 items-center whitespace-nowrap text-sm font-semibold hover:bg-accent-soft hover:text-foreground'

  return (
    <Screen title="Settings" wide actions={<Button variant="secondary" onClick={lockVault}>Lock now</Button>}>
      <div className="grid items-start gap-x-10 gap-y-5 xl:grid-cols-[minmax(0,56rem)_14rem]">
        {roomy ? (
          <nav aria-label="Settings sections" className="sticky top-9 order-last hidden xl:flex max-h-[calc(100svh-4.5rem)] flex-col gap-5 overflow-y-auto p-1 [scrollbar-width:none]">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <p className="px-3 pb-1 text-sm font-semibold text-faint">{g.title}</p>
                {g.sections.map(([id, label]) => <a key={id} href={`#${id}`} className={`${link} flex rounded-xl px-3 text-muted-foreground`}>{label}</a>)}
              </div>
            ))}
          </nav>
        ) : (
          // This many links would fill the first screen of a phone, so there they start closed.
          <details open={window.matchMedia('(min-width: 768px)').matches} className="enter-panel min-w-0 xl:hidden rounded-[var(--vk-radius)] bg-surface shadow-card">
            <summary className="min-h-11 cursor-pointer px-5 py-4 text-lg font-bold tracking-tight">Jump to a section</summary>
            <nav aria-label="Settings sections" className="flex flex-wrap gap-2 px-5 pb-5">
              {GROUPS.flatMap((g) => g.sections).map(([id, label]) => <a key={id} href={`#${id}`} className={`${link} inline-flex rounded-full bg-surface-2 px-4`}>{label}</a>)}
            </nav>
          </details>
        )}
        <div className="flex min-w-0 flex-col gap-5">
          <Group title="Security">
            <At id="settings-session">
              <Card title="Auto-lock" className="gap-4">
          <Choice
            label="Lock automatically after"
            value={minutes}
            options={AUTO_LOCK_CHOICES.map((m) => [m, `${m} ${m === 1 ? 'minute' : 'minutes'} of no use`])}
            onChange={(m) => { setAutoLockMinutes(m); onMinutesChange(m) }}
          />
          <Choice
            label="Stay unlocked for at most"
            hint="Locks after this long even while you are using it."
            value={sessionHours}
            options={SESSION_LIMIT_CHOICES.map((h) => [h, h === 0 ? 'No limit' : `${h} ${h === 1 ? 'hour' : 'hours'}`])}
            onChange={(h) => { setSessionLimitHours(h); onSessionHoursChange(h) }}
          />
              </Card>
            </At>
            <At id="settings-clipboard">
              <Card title="Clipboard" className="gap-4">
          <Choice
            label="Clear a copied value after"
            hint="Works only while VaultKey is open. It cannot clear copies your device keeps itself, such as clipboard history."
            value={clipboardSeconds}
            options={CLIPBOARD_CHOICES.map((s) => [s, `${s} seconds`])}
            onChange={(s) => { setClipboardSeconds(s); setClipboardState(s) }}
          />
              </Card>
            </At>
            <At id="settings-security"><SecuritySection /></At>
          </Group>
          <Group title="Backup and recovery">
            <At id="settings-backup"><BackupSection sync={sync} onChanged={onSynced} vaultKey={vaultKey} vaultId={vaultId} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={onAutoBackupChange} onAutoBackupHoursChange={onAutoBackupHoursChange} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={onBackupRecorded} /></At>
          </Group>
          <Group title="Vault">
            <At id="settings-generator">
        <Card title="Passwords for new items">
          <p className="text-sm text-muted-foreground">New items and the Generator start with these choices. Items you already have keep their own.</p>
          <ModeSwitch settings={generator} onChange={onGeneratorChange} />
          <GeneratorOptions settings={generator} onChange={onGeneratorChange} />
          <StrengthMeter strength={rateGenerated(generator)} />
        </Card>
            </At>
            <At id="settings-reminders"><ReminderSection background={background} onBackgroundChange={onBackgroundChange} /></At>
            <At id="settings-import"><ImportSection vault={vault} vaultKey={vaultKey} vaultId={vaultId} /></At>
            <At id="settings-export"><ExportSection vault={vault} /></At>
          </Group>
          <Group title="Privacy">
            <At id="settings-privacy"><PrivacySection /></At>
            <At id="settings-activity"><ActivitySection vaultKey={vaultKey} vaultId={vaultId} /></At>
          </Group>
          <Group title="This app">
            <At id="settings-motion">
              <Card title="Motion">
                <Toggle label="Reduce motion" checked={calm} onChange={(e) => { setReduceMotion(e.target.checked); setCalm(e.target.checked) }} />
                <p className="text-sm text-muted-foreground">If your device already asks for less motion, VaultKey follows it.</p>
              </Card>
            </At>
            {!isDesktop && <At id="settings-install"><InstallSection /></At>}
            <At id="settings-data"><DataSection lastBackupAt={lastBackupAt} /></At>
            <At id="settings-about">
              <Card title="About">
                <p className="text-sm text-muted-foreground">
                  VaultKey {__VAULTKEY_VERSION__}. Beta, not independently audited. Everything stays on this device and is locked with your master password. VaultKey also locks when you close it{isDesktop ? ', and when Windows locks or sleeps' : ''}. If you lose both your master password and your recovery key, the vault cannot be recovered.
                </p>
                {isDesktop && <p className="text-sm text-muted-foreground">VaultKey does not look for updates by itself, because it never goes online. New versions are on <a className="underline underline-offset-2" href={`${sourceRepoUrl}/releases`} target="_blank" rel="noopener noreferrer">GitHub</a>.</p>}
                {isTemporaryAddress && (
                  <p className="text-sm font-medium text-warningtext">
                    This is a temporary beta address. It may change; use fake data only, and keep an up-to-date backup of anything you would miss. Help explains how to move safely.
                  </p>
                )}
              </Card>
            </At>
          </Group>
          <Group title="Erase">
            <At id="settings-erase"><EraseSection sync={sync} vaultKey={vaultKey} vaultId={vaultId} lastBackupAt={lastBackupAt} onBackupRecorded={onBackupRecorded} /></At>
          </Group>
        </div>
      </div>
    </Screen>
  )
}
