import { describe, expect, it } from 'vitest'
import { autoBackupDue, createAutoBackupRunner } from '../../src/sync/autoBackup'
import type { AutoBackupRun } from '../../src/sync/status'

function harness() {
  let now = 0
  let last: number | null = null
  let enabled = true
  let interval = 1000
  let runs = 0
  let tick: (() => void) | null = null
  let cleared = false

  const runner = createAutoBackupRunner({
    enabled: () => enabled,
    intervalMs: () => interval,
    lastBackupAt: () => last,
    now: () => now,
    run: async () => {
      runs++
      last = now
    },
    checkMs: 1000,
    setTimer: (fn) => { tick = fn; return 1 },
    clearTimer: () => { cleared = true; tick = null },
  })

  return {
    runner,
    get runs() { return runs },
    setNow: (value: number) => { now = value },
    setEnabled: (value: boolean) => { enabled = value },
    setInterval: (value: number) => { interval = value },
    setLast: (value: number | null) => { last = value },
    tick: () => tick?.(),
    get cleared() { return cleared },
  }
}

describe('automatic backup scheduling', () => {
  it('computes due time from the last successful backup', () => {
    expect(autoBackupDue(1000, null, 1000)).toBe(true)
    expect(autoBackupDue(999, 0, 1000)).toBe(false)
    expect(autoBackupDue(1000, 0, 1000)).toBe(true)
    expect(autoBackupDue(1000, 0, 0)).toBe(false)
  })

  it('runs immediately on start, then only when the interval has elapsed', async () => {
    const h = harness()
    h.runner.start()
    await Promise.resolve(); await Promise.resolve()
    expect(h.runs).toBe(1)

    h.setNow(999)
    h.tick()
    await Promise.resolve(); await Promise.resolve()
    expect(h.runs).toBe(1)

    h.setNow(1000)
    h.tick()
    await Promise.resolve(); await Promise.resolve()
    expect(h.runs).toBe(2)

    h.runner.stop()
    expect(h.cleared).toBe(true)
  })

  it('does nothing while disabled, and rechecks on the next tick after opting in', async () => {
    const h = harness()
    h.setEnabled(false)
    h.runner.start()
    await Promise.resolve(); await Promise.resolve()
    expect(h.runs).toBe(0)

    h.setEnabled(true)
    h.tick()
    await Promise.resolve(); await Promise.resolve()
    expect(h.runs).toBe(1)
  })

  it('never starts a second run while one is still in progress', async () => {
    let now = 0
    let last: number | null = null
    let runs = 0
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const runner = createAutoBackupRunner({
      enabled: () => true,
      intervalMs: () => 1000,
      lastBackupAt: () => last,
      now: () => now,
      run: async () => { runs++; last = now; await gate },
      setTimer: () => 1,
      clearTimer: () => undefined,
    })

    runner.start()
    await Promise.resolve(); await Promise.resolve()
    expect(runs).toBe(1)

    now = 5000
    await runner.check()
    expect(runs).toBe(1)

    release()
  })

  it('reports success and plain-language failures to the local status panel', async () => {
    const results: AutoBackupRun[] = []
    let fail = false
    const runner = createAutoBackupRunner({
      enabled: () => true,
      intervalMs: () => 1000,
      lastBackupAt: () => null,
      now: () => 10,
      run: async () => {
        if (fail) throw new Error('/private/vault/path')
      },
      setTimer: () => 1,
      clearTimer: () => undefined,
      onResult: (run) => results.push(run),
      describeError: () => 'The chosen sync file is not available.',
    })

    runner.start()
    await Promise.resolve(); await Promise.resolve()
    expect(results[0]).toEqual({ result: 'success', at: 10 })

    fail = true
    await runner.check()
    expect(results[1]).toEqual({ result: 'error', at: 10, message: 'The chosen sync file is not available.' })
  })
})
