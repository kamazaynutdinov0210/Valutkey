import { useState } from 'react'
import { runErase } from '../../erase/controller'
import { todayKey } from '../../reminders/notify'
import { recordActivity } from '../../security/activityStore'
import type { SyncService } from '../../sync/service'
import { Button, Card } from '../components'
import { saveTextFile } from '../download'
import { useSessionState } from '../hooks'
import { EraseDialog } from './EraseDialog'

interface Props {
  sync: SyncService | null
  vaultKey?: CryptoKey
  vaultId?: string
  lastBackupAt: number | null
  onBackupRecorded: () => void
}

/** Settings → Erase all data on this device. */
export function EraseSection({ sync, vaultKey, vaultId, lastBackupAt, onBackupRecorded }: Props) {
  const [open, setOpen] = useState(false)
  const state = useSessionState()
  const header = state.status === 'unlocked' ? state.header : undefined

  const exportBackup = async (): Promise<void> => {
    if (!sync) throw new Error('backup-unavailable')
    saveTextFile(`vaultkey-backup-${todayKey()}.vaultkey`, await sync.exportFile())
    onBackupRecorded()
    void recordActivity('backup-created', undefined, vaultKey, vaultId)
  }

  return (
    <Card title="Erase all data on this device" className="gap-2">
      <p className="text-sm text-[rgb(var(--vk-text-muted))]">
        Removes the vault, settings, app cache and offline worker from this browser. This cannot be undone. Backup files and passkeys stored by your device are not
        removed.
      </p>
      <Button variant="danger" className="self-start" onClick={() => setOpen(true)}>
        Erase all data on this device
      </Button>
      <EraseDialog
        open={open}
        onClose={() => setOpen(false)}
        source="settings"
        onConfirm={() => void runErase('settings')}
        onExport={sync ? exportBackup : undefined}
        lastBackupAt={lastBackupAt}
        header={header}
      />
    </Card>
  )
}
