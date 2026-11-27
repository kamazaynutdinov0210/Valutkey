import { openRecord, sealRecord } from '../crypto/records'
import { readMeta, writeMeta } from '../vault/storage'
import { appendEvent, loadEvents, MAX_EVENTS, type SecurityEvent, type SecurityEventType } from './activity'

const KEY = 'securityActivity'
const PENDING_KEY = 'securityActivityPending'

export async function readPending(): Promise<SecurityEvent[]> {
  try {
    const raw = await readMeta<unknown>(PENDING_KEY)
    if (Array.isArray(raw)) return raw as SecurityEvent[]
  } catch { /* ignore */ }
  return []
}

export async function readActivity(vaultKey?: CryptoKey, vaultId?: string): Promise<SecurityEvent[]> {
  try {
    const raw = await readMeta<unknown>(KEY)
    let events: SecurityEvent[] = []
    if (vaultKey && vaultId && typeof raw === 'object' && raw && 'ct' in (raw as object)) {
      events = await loadEvents(async () => openRecord<SecurityEvent[]>(vaultKey, vaultId, raw as never))
    } else if (Array.isArray(raw)) {
      events = await loadEvents(async () => raw as SecurityEvent[])
    }
    // flush pending (only when key available)
    if (vaultKey && vaultId) {
      const pending = await readPending()
      if (pending.length) {
        const merged = [...events, ...pending].sort((a, b) => b.at - a.at).slice(0, MAX_EVENTS)
        events = merged
        await writeMeta(KEY, await sealRecord(vaultKey, vaultId, 'security-activity', merged))
        await writeMeta(PENDING_KEY, [])
      }
    }
    return events
  } catch { /* ignore */ }
  return []
}

export async function recordActivity(type: SecurityEventType, detail?: string, vaultKey?: CryptoKey, vaultId?: string): Promise<void> {
  try {
    if (vaultKey && vaultId) {
      const events = appendEvent(await readActivity(vaultKey, vaultId), type, Date.now(), detail)
      await writeMeta(KEY, await sealRecord(vaultKey, vaultId, 'security-activity', events.slice(0, MAX_EVENTS)))
    } else {
      const pending = await readPending()
      const next = appendEvent(pending, type, Date.now(), detail).slice(0, 50)
      await writeMeta(PENDING_KEY, next)
    }
  } catch { /* never break app for activity logging */ }
}