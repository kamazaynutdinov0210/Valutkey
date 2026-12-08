import { useState } from 'react'
import { isTemporaryAddress } from '../../config'
import type { VaultApi } from '../useVault'
import { Button, Screen } from '../components'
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

      <SecuritySection />
      <BackupSection sync={sync} onChanged={onSynced} vaultKey={vaultKey} vaultId={vaultId} autoBackupEnabled={autoBackupEnabled} autoBackupHours={autoBackupHours} onAutoBackupChange={onAutoBackupChange} onAutoBackupHoursChange={onAutoBackupHoursChange} lastBackupAt={lastBackupAt} autoBackupRun={autoBackupRun} onBackupRecorded={onBackupRecorded} />
      <ImportSection vault={vault} vaultKey={vaultKey} vaultId={vaultId} />
      <ActivitySection vaultKey={vaultKey} vaultId={vaultId} />
<PrivacySection />
      <ReminderSection background={background} onBackgroundChange={onBackgroundChange} />
      <InstallSection />
      <DataSection lastBackupAt={lastBackupAt} />
      <EraseSection sync={sync} vaultKey={vaultKey} vaultId={vaultId} lastBackupAt={lastBackupAt} onBackupRecorded={onBackupRecorded} />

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
