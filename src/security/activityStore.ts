import { openRecord, sealRecord } from '../crypto/records'
import type { EncryptedRecord } from '../crypto/types'
import { readMeta, writeMeta } from '../vault/storage'
import { appendEvent, loadEvents, MAX_EVENTS, type SecurityEvent, type SecurityEventType } from './activity'

const KEY = 'securityActivity'
const PENDING_KEY = 'securityActivityPending'
const MAX_PENDING = 50

// Each change reads the list, adds to it and writes it back. Two at once would lose one, so they take turns.
let queue: Promise<unknown> = Promise.resolve()
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const result = queue.then(job)
  queue = result.catch(() => undefined)
  return result
}

/** Throws if storage cannot be read, so that a failed read is never written back as an empty list. */
async function loadPending(): Promise<SecurityEvent[]> {
  const raw = await readMeta<unknown>(PENDING_KEY)
  return Array.isArray(raw) ? (raw as SecurityEvent[]) : []
}

/** The saved list plus anything recorded while locked. Throws only if storage cannot be read. */
async function loadAll(vaultKey?: CryptoKey, vaultId?: string): Promise<SecurityEvent[]> {
  const raw = await readMeta<unknown>(KEY)
  if (!vaultKey || !vaultId) return Array.isArray(raw) ? loadEvents(async () => raw as SecurityEvent[]) : []
  // A list sealed for an earlier vault cannot be opened; loadEvents then starts a new one.
  const events =
    typeof raw === 'object' && raw && 'ct' in raw
      ? await loadEvents(() => openRecord<SecurityEvent[]>(vaultKey, vaultId, raw as EncryptedRecord))
      : Array.isArray(raw)
        ? await loadEvents(async () => raw as SecurityEvent[])
        : []
  const pending = await loadPending()
  if (pending.length === 0) return events
  const merged = [...events, ...pending].sort((a, b) => b.at - a.at).slice(0, MAX_EVENTS)
  await writeMeta(KEY, await sealRecord(vaultKey, vaultId, 'security-activity', merged))
  await writeMeta(PENDING_KEY, [])
  return merged
}

export const readPending = (): Promise<SecurityEvent[]> => loadPending().catch(() => [])

export const readActivity = (vaultKey?: CryptoKey, vaultId?: string): Promise<SecurityEvent[]> =>
  inTurn(() => loadAll(vaultKey, vaultId)).catch(() => [])

export const recordActivity = (type: SecurityEventType, detail?: string, vaultKey?: CryptoKey, vaultId?: string): Promise<void> => {
  const at = Date.now()
  return inTurn(async () => {
    if (vaultKey && vaultId) {
      const events = appendEvent(await loadAll(vaultKey, vaultId), type, at, detail)
      await writeMeta(KEY, await sealRecord(vaultKey, vaultId, 'security-activity', events))
    } else {
      await writeMeta(PENDING_KEY, appendEvent(await loadPending(), type, at, detail).slice(0, MAX_PENDING))
    }
  }).catch(() => undefined) // the log must never break the app
}
