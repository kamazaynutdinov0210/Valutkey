import { useEffect, useState } from 'react'
import { readActivity } from '../../security/activityStore'
import type { SecurityEvent } from '../../security/activity'
import { Card } from '../components'

export const ACTIVITY_LABELS: Record<string, string> = {
  'vault-created':'Vault created','unlock-success':'Unlocked','unlock-failed':'Unlock failed','vault-locked':'Locked',
  'password-changed':'Master password changed','recovery-rotated':'Recovery key rotated','backup-created':'Backup exported',
  'backup-restored':'Backup restored','device-unlock-enabled':'Device unlock enabled','device-unlock-disabled':'Device unlock disabled',
  'vault-key-rotated':'Vault key rotated','entry-created':'Entry created','entry-updated':'Entry updated','entry-deleted':'Entry deleted',
  'rotation-confirmed':'Password rotation confirmed','import-completed':'Import completed','plaintext-exported':'Unencrypted CSV exported',
}

export function ActivitySection({ vaultKey, vaultId }: { vaultKey?: CryptoKey; vaultId?: string }) {
  const [events, setEvents] = useState<SecurityEvent[]>([])
  useEffect(() => { void readActivity(vaultKey, vaultId).then(setEvents) }, [vaultKey, vaultId])
  return (
    <Card title="Security activity" className="gap-2">
      <p className="text-sm text-muted-foreground">Local, metadata-only history (no passwords or secrets). Events are kept on this device.</p>
      {events.length === 0 ? <p className="text-sm text-muted-foreground">No activity recorded yet.</p> : (
        <ul className="max-h-64 space-y-3 overflow-y-auto rounded-2xl bg-surface-2 p-4 text-sm" aria-label="Recent security activity">
          {events.slice(0, 60).map((e) => (
            <li key={e.id} className="flex flex-wrap justify-between gap-x-3">
              <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{ACTIVITY_LABELS[e.type] ?? e.type}{e.detail ? <span className="font-medium text-muted-foreground"> ({e.detail})</span> : ''}</span>
              <span className="shrink-0 text-muted-foreground">{new Date(e.at).toLocaleString()}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

