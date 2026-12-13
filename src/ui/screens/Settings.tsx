import { useState } from 'react'
import { isTemporaryAddress } from '../../config'
import type { VaultApi } from '../useVault'
import { Button, Card, Screen } from '../components'
import { EraseSection } from '../erase/EraseSection'
import { lockVault } from '../lock'
import { AUTO_LOCK_CHOICES, getTheme, setAutoLockMinutes, setTheme, type ThemePref } from '../prefs'
import type { SyncService } from '../../sync/service'
import type { AutoBackupRun } from '../../sync/status'
import { BackupSection } from './BackupSection'
import { SecuritySection } from './SecuritySection'
import { ActivitySection } from './ActivitySection'
import { ImportSection } from './ImportSection'
import { PrivacySection } from './PrivacySection'
import { DataSection, InstallSection, ReminderSection } from './SettingsSections'

const SECTIONS = [
  { id: 'settings-security', label: 'Security' },
  { id: 'settings-backup', label: 'Backup & sync' },
  { id: 'settings-import', label: 'Import' },
  { id: 'settings-activity', label: 'Activity' },
  { id: 'settings-privacy', label: 'Privacy' },
  { id: 'settings-reminders', label: 'Reminders' },
  { id: 'settings-install', label: 'Install app' },
  { id: 'settings-data', label: 'Data' },
  { id: 'settings-erase', label: 'Erase vault' },
] as const

const SELECT_STYLE =
  'min-h-11 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 text-base text-[rgb(var(--vk-text))]'

interface Props {
  vault: VaultApi
  vaultKey?: CryptoKey
  vaultId?: string
  minutes: number
  onMinutesChange: (m: number) => void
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

export function Settings({ vault, vaultKey, vaultId, minutes, onMinutesChange, background, onBackgroundChange, sync, onSynced, autoBackupEnabled, autoBackupHours, onAutoBackupChange, onAutoBackupHoursChange, lastBackupAt, autoBackupRun, onBackupRecorded }: Props) {
  const [theme, setThemeState] = useState<ThemePref>(getTheme)

  return (
    <Screen title="Settings">
      <Button onClick={lockVault}>Lock now</Button>

      <Card title="Jump to a section" className="gap-2">
        <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="inline-flex min-h-11 items-center rounded-full border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] px-4 text-sm font-semibold text-[rgb(var(--vk-text))] transition-colors hover:border-[rgb(var(--vk-accent))]">
              {s.label}
            </a>
          ))}
        </nav>
      </Card>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Lock automatically after</span>
        <select
          className={SELECT_STYLE}
          value={minutes}
          onChange={(e) => {
            const m = Number(e.target.value)
            setAutoLockMinutes(m)
            onMinutesChange(m)
          }}
        >
          {AUTO_LOCK_CHOICES.map((m) => (
            <option key={m} value={m}>
              {m} {m === 1 ? 'minute' : 'minutes'} of no use
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-medium">Appearance</span>
        <select
          className={SELECT_STYLE}
          value={theme}
          onChange={(e) => {
            const t = e.target.value as ThemePref
            setTheme(t)
            setThemeState(t)
          }}
        >
          <option value="system">Match my device</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>

      <div id="settings-security" className="scroll-mt-24"><SecuritySection /></div>
      <div id="settings-backup" className="scroll-mt-24"><BackupSection sync={sync} onChanged={onSynced} vaultKey={vaultKey} vaultId={vaultId} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={onAutoBackupChange} onAutoBackupHoursChange={onAutoBackupHoursChange} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={onBackupRecorded} /></div>
      <div id="settings-import" className="scroll-mt-24"><ImportSection vault={vault} vaultKey={vaultKey} vaultId={vaultId} /></div>
      <div id="settings-activity" className="scroll-mt-24"><ActivitySection vaultKey={vaultKey} vaultId={vaultId} /></div>
      <div id="settings-privacy" className="scroll-mt-24"><PrivacySection /></div>
      <div id="settings-reminders" className="scroll-mt-24"><ReminderSection background={background} onBackgroundChange={onBackgroundChange} /></div>
      <div id="settings-install" className="scroll-mt-24"><InstallSection /></div>
      <div id="settings-data" className="scroll-mt-24"><DataSection lastBackupAt={lastBackupAt} /></div>
      <div id="settings-erase" className="scroll-mt-24"><EraseSection sync={sync} vaultKey={vaultKey} vaultId={vaultId} lastBackupAt={lastBackupAt} onBackupRecorded={onBackupRecorded} /></div>

      <p className="text-sm text-[rgb(var(--vk-text-muted))]">
        VaultKey {__VAULTKEY_VERSION__} — Beta, not independently audited. Everything stays on this device and is locked with your master password. VaultKey also locks when you close it. If you lose both your master password and your recovery key, the vault cannot be recovered.
      </p>
      {isTemporaryAddress && (
        <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
          This is a temporary beta address. It may change; use fake data only, and keep an up-to-date backup of anything you would miss. Help explains how to move safely.
        </p>
      )}
    </Screen>
  )
}
