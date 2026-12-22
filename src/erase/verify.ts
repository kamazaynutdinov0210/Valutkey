import { ERASE_MARKER_KEY } from './marker'

export interface EraseCheck {
  name: string
  ok: boolean
  detail?: string
}

export interface EraseVerification {
  ok: boolean
  checks: EraseCheck[]
}

/**
 * Everything the app can read back after erasing. `databaseExists` is true/false when the
 * browser can list databases, or null when it cannot and the stores have to be inspected.
 */
export interface EraseEvidence {
  databaseExists: boolean | null
  headerPresent: boolean
  recordCount: number
  metaKeys: string[]
  localStorageKeys: string[]
  sessionStorageKeys: string[]
  cacheKeys: string[]
  serviceWorkerCount: number
}

const list = (items: string[]): string | undefined => (items.length === 0 ? undefined : items.join(', '))

/**
 * Pure verification step, so it can be unit-tested without a browser. The marker is expected
 * to still exist here: it is removed only after every other check passes.
 */
export function verifyEraseEvidence(evidence: EraseEvidence, markerKey: string = ERASE_MARKER_KEY): EraseVerification {
  const checks: EraseCheck[] = []

  const empty = !evidence.headerPresent && evidence.recordCount === 0 && evidence.metaKeys.length === 0
  if (evidence.databaseExists === true) {
    // Another open tab can re-create an empty database just by reading from it after the
    // delete. An empty database holds no vault data, so it does not count as a leftover.
    checks.push(
      empty
        ? { name: 'Vault database', ok: true, detail: 'An empty database was re-created by another open tab. It holds no data.' }
        : { name: 'Vault database', ok: false, detail: 'The vault database still exists.' },
    )
  } else if (evidence.databaseExists === false) {
    checks.push({ name: 'Vault database', ok: true })
  } else {
    const ok = empty
    checks.push({
      name: 'Vault database',
      ok,
      detail: ok ? undefined : 'Saved vault data can still be read.',
    })
  }

  if (evidence.databaseExists !== false) {
    checks.push({ name: 'Vault header', ok: !evidence.headerPresent })
    checks.push({
      name: 'Encrypted entries',
      ok: evidence.recordCount === 0,
      detail: evidence.recordCount === 0 ? undefined : `${evidence.recordCount} record(s) remain.`,
    })
    checks.push({
      name: 'Device settings in the vault database',
      ok: evidence.metaKeys.length === 0,
      detail: list(evidence.metaKeys),
    })
  }

  const local = evidence.localStorageKeys.filter((key) => key !== markerKey)
  checks.push({ name: 'Local settings', ok: local.length === 0, detail: list(local) })
  checks.push({ name: 'Temporary tab data', ok: evidence.sessionStorageKeys.length === 0, detail: list(evidence.sessionStorageKeys) })
  checks.push({ name: 'App cache', ok: evidence.cacheKeys.length === 0, detail: list(evidence.cacheKeys) })
  checks.push({
    name: 'Service worker',
    ok: evidence.serviceWorkerCount === 0,
    detail: evidence.serviceWorkerCount === 0 ? undefined : `${evidence.serviceWorkerCount} registration(s) remain.`,
  })

  return { ok: checks.every((check) => check.ok), checks }
}
