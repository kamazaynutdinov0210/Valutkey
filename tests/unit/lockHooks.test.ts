import { afterEach, describe, expect, it } from 'vitest'
import { runRemoteLockCleanup, setRemoteLockCleanup } from '../../src/vault/lockHooks'

afterEach(() => setRemoteLockCleanup(undefined))

describe('remote lock cleanup hook', () => {
  it('runs the registered cleanup', async () => {
    let calls = 0
    setRemoteLockCleanup(async () => { calls++ })
    runRemoteLockCleanup()
    await Promise.resolve()
    expect(calls).toBe(1)
  })

  it('never lets cleanup errors block a lock', async () => {
    let calls = 0
    setRemoteLockCleanup(() => { calls++; throw new Error('clipboard refused') })
    expect(() => runRemoteLockCleanup()).not.toThrow()
    expect(calls).toBe(1)
  })

  it('is safe when no cleanup is registered', () => {
    expect(() => runRemoteLockCleanup()).not.toThrow()
  })
})
