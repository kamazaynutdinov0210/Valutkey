import { describe, expect, it } from 'vitest'
import { eraseAllData, EraseFailure, type EraseDeps, type EraseStage } from '../../src/erase/engine'
import type { EraseMarker } from '../../src/erase/marker'
import type { EraseVerification } from '../../src/erase/verify'

const OK: EraseVerification = { ok: true, checks: [] }

function harness(overrides: Partial<EraseDeps> = {}) {
  const log: string[] = []
  let marker: EraseMarker | null = null
  let markerAtVerify: EraseMarker | null = null
  let completed = 0
  const deps: EraseDeps = {
    now: () => 123,
    version: '1.2.3',
    marker: {
      read: () => marker,
      write: (value) => {
        marker = value
        log.push('marker-write')
      },
      clear: () => {
        marker = null
        log.push('marker-clear')
      },
    },
    lock: () => log.push('lock'),
    clearClipboard: async () => {
      log.push('clipboard')
    },
    clearLocalStorage: () => {
      marker = null // localStorage.clear() removes the marker too
      log.push('local-storage')
    },
    clearSessionStorage: () => log.push('session-storage'),
    eraseVaultStorage: async () => {
      log.push('vault-storage')
    },
    clearCaches: async () => {
      log.push('caches')
    },
    unregisterServiceWorkers: async () => {
      log.push('service-worker')
    },
    resetSession: async () => {
      log.push('reset-session')
    },
    verify: async () => {
      markerAtVerify = marker
      log.push('verify')
      return OK
    },
    markCompleted: () => {
      completed += 1
      log.push('completed')
    },
    onProgress: (stage: EraseStage) => log.push(`stage:${stage}`),
    ...overrides,
  }
  return {
    deps,
    log,
    marker: () => marker,
    markerAtVerify: () => markerAtVerify,
    completed: () => completed,
  }
}

describe('erase engine', () => {
  it('marks first, locks, erases, verifies, then clears the marker', async () => {
    const h = harness()
    await eraseAllData(h.deps, { reason: 'settings' })
    expect(h.log.slice(0, 6)).toEqual(['stage:marker', 'marker-write', 'stage:lock', 'lock', 'stage:clipboard', 'clipboard'])
    expect(h.log).toContain('reset-session')
    expect(h.log.indexOf('verify')).toBeLessThan(h.log.indexOf('completed'))
    expect(h.log.at(-1)).toBe('stage:finish')
    expect(h.marker()).toBeNull()
    expect(h.completed()).toBe(1)
  })

  it('writes the marker before touching anything, and restores it after clearing localStorage', async () => {
    const h = harness()
    await eraseAllData(h.deps, { reason: 'lock-screen' })
    // The marker is present during verification, i.e. localStorage.clear() did not leave it erased.
    expect(h.markerAtVerify()).toEqual({ startedAt: 123, version: '1.2.3', reason: 'lock-screen' })
  })

  it('reuses an existing marker so a resumed erase keeps its origin and time', async () => {
    const h = harness()
    const existing: EraseMarker = { startedAt: 1, version: '0.9.0', reason: 'settings' }
    h.deps.marker.read = () => existing
    await eraseAllData(h.deps)
    expect(h.markerAtVerify()).toEqual(existing)
  })

  it('stops at the failing step and leaves the marker for the next load', async () => {
    const h = harness({
      eraseVaultStorage: async () => {
        throw new Error('disk full')
      },
    })
    await expect(eraseAllData(h.deps, { reason: 'settings' })).rejects.toMatchObject({
      name: 'EraseFailure',
      stage: 'vault-storage',
    })
    expect(h.marker()).toMatchObject({ reason: 'settings' })
    expect(h.log).not.toContain('verify')
    expect(h.completed()).toBe(0)
  })

  it('does not report success when verification fails', async () => {
    const failed: EraseVerification = { ok: false, checks: [{ name: 'App cache', ok: false }] }
    const h = harness({ verify: async () => failed })
    await expect(eraseAllData(h.deps, { reason: 'settings' })).rejects.toBeInstanceOf(EraseFailure)
    await expect(eraseAllData(h.deps, { reason: 'settings' })).rejects.toMatchObject({ stage: 'verify', verification: failed })
    expect(h.marker()).not.toBeNull()
    expect(h.completed()).toBe(0)
  })

  it('runs the E2E fault hook before the step it targets', async () => {
    const seen: EraseStage[] = []
    const h = harness({
      fault: (stage) => {
        seen.push(stage)
        if (stage === 'local-storage') throw new Error('injected')
      },
    })
    await expect(eraseAllData(h.deps, { reason: 'settings' })).rejects.toMatchObject({ stage: 'local-storage' })
    expect(seen).toContain('marker')
    expect(seen).toContain('local-storage')
    expect(h.log).not.toContain('local-storage')
    expect(h.marker()).not.toBeNull()
  })

  it('clears the marker even if the optional banner write fails', async () => {
    const h = harness({
      markCompleted: () => {
        throw new Error('quota')
      },
    })
    await expect(eraseAllData(h.deps, { reason: 'settings' })).resolves.toBeUndefined()
    expect(h.marker()).toBeNull()
  })
})
