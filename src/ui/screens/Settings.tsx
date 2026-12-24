import { useState } from 'react'
import { isTemporaryAddress } from '../../config'
import type { VaultApi } from '../useVault'
import { Button, Card, Choice, Screen, StrengthMeter, Toggle } from '../components'
import { EraseSection } from '../erase/EraseSection'
import { lockVault } from '../lock'
import {
  AUTO_LOCK_CHOICES, CLIPBOARD_CHOICES, SESSION_LIMIT_CHOICES, THEME_OPTIONS, getClipboardSeconds, getReduceMotion, getTheme,
  setAutoLockMinutes, setClipboardSeconds, setReduceMotion, setSessionLimitHours, setTheme, type ThemePref,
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

const SECTIONS = [
  { id: 'settings-session', label: 'Locking and copying' },
  { id: 'settings-appearance', label: 'Appearance' },
  { id: 'settings-generator', label: 'New passwords' },
  { id: 'settings-security', label: 'Security' },
  { id: 'settings-backup', label: 'Backup and sync' },
  { id: 'settings-import', label: 'Import' },
  { id: 'settings-export', label: 'Export' },
  { id: 'settings-activity', label: 'Activity' },
  { id: 'settings-privacy', label: 'Privacy' },
  { id: 'settings-reminders', label: 'Reminders' },
  { id: 'settings-install', label: 'Install app' },
  { id: 'settings-data', label: 'Data' },
  { id: 'settings-erase', label: 'Erase vault' },
] as const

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
  const [theme, setThemeState] = useState<ThemePref>(getTheme)
  const [calm, setCalm] = useState(getReduceMotion)
  const [clipboardSeconds, setClipboardState] = useState(getClipboardSeconds)

  return (
    <Screen title="Settings" inSequence actions={<Button variant="secondary" onClick={lockVault}>Lock now</Button>}>
      {/* Thirteen links would fill the first screen of a phone, so there they start closed. */}
      <details open={window.matchMedia('(min-width: 768px)').matches} className="enter-panel rounded-[var(--vk-radius)] bg-surface shadow-card">
        <summary className="min-h-11 cursor-pointer px-5 py-4 text-lg font-bold tracking-tight">Jump to a section</summary>
        <nav aria-label="Settings sections" className="flex flex-wrap gap-2 px-5 pb-5">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full bg-surface-2 px-4 text-sm font-semibold text-foreground hover:bg-accent-soft">
              {s.label}
            </a>
          ))}
        </nav>
      </details>

      <div id="settings-session" className="scroll-mt-24">
        <Card title="Locking and copying" className="gap-4">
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
          <Choice
            label="Clear a copied value after"
            hint="Works only while VaultKey is open. It cannot clear copies your device keeps itself, such as clipboard history."
            value={clipboardSeconds}
            options={CLIPBOARD_CHOICES.map((s) => [s, `${s} seconds`])}
            onChange={(s) => { setClipboardSeconds(s); setClipboardState(s) }}
          />
        </Card>
      </div>

      <div id="settings-appearance" className="scroll-mt-24">
        <Card title="Appearance" className="gap-4">
          <Choice
            label="Theme"
            value={theme}
            options={THEME_OPTIONS}
            onChange={(t) => { setTheme(t); setThemeState(t) }}
          />
          <Toggle label="Reduce motion" checked={calm} onChange={(e) => { setReduceMotion(e.target.checked); setCalm(e.target.checked) }} />
          <p className="text-sm text-muted-foreground">If your device already asks for less motion, VaultKey follows it.</p>
        </Card>
      </div>

      <div id="settings-generator" className="scroll-mt-24">
        <Card title="Passwords for new items">
          <p className="text-sm text-muted-foreground">New items and the Generator start with these choices. Items you already have keep their own.</p>
          <ModeSwitch settings={generator} onChange={onGeneratorChange} />
          <GeneratorOptions settings={generator} onChange={onGeneratorChange} />
          <StrengthMeter strength={rateGenerated(generator)} />
        </Card>
      </div>

      <div id="settings-security" className="scroll-mt-24"><SecuritySection /></div>
      <div id="settings-backup" className="scroll-mt-24"><BackupSection sync={sync} onChanged={onSynced} vaultKey={vaultKey} vaultId={vaultId} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={onAutoBackupChange} onAutoBackupHoursChange={onAutoBackupHoursChange} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={onBackupRecorded} /></div>
      <div id="settings-import" className="scroll-mt-24"><ImportSection vault={vault} vaultKey={vaultKey} vaultId={vaultId} /></div>
      <div id="settings-export" className="scroll-mt-24"><ExportSection vault={vault} /></div>
      <div id="settings-activity" className="scroll-mt-24"><ActivitySection vaultKey={vaultKey} vaultId={vaultId} /></div>
      <div id="settings-privacy" className="scroll-mt-24"><PrivacySection /></div>
      <div id="settings-reminders" className="scroll-mt-24"><ReminderSection background={background} onBackgroundChange={onBackgroundChange} /></div>
      <div id="settings-install" className="scroll-mt-24"><InstallSection /></div>
      <div id="settings-data" className="scroll-mt-24"><DataSection lastBackupAt={lastBackupAt} /></div>
      <div id="settings-erase" className="scroll-mt-24"><EraseSection sync={sync} vaultKey={vaultKey} vaultId={vaultId} lastBackupAt={lastBackupAt} onBackupRecorded={onBackupRecorded} /></div>

      <p className="text-sm text-muted-foreground">
        VaultKey {__VAULTKEY_VERSION__}. Beta, not independently audited. Everything stays on this device and is locked with your master password. VaultKey also locks when you close it. If you lose both your master password and your recovery key, the vault cannot be recovered.
      </p>
      {isTemporaryAddress && (
        <p className="text-sm font-medium text-warningtext">
          This is a temporary beta address. It may change; use fake data only, and keep an up-to-date backup of anything you would miss. Help explains how to move safely.
        </p>
      )}
    </Screen>
  )
}
