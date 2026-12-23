import { describe, expect, it } from 'vitest'
import { CLIPBOARD_CLEAR_MS, createClipboardCleaner } from '../../src/ui/clipboard'

function setup(failWrites = false) {
  let refuseClear = failWrites
  const returns: Array<() => void> = []
  let listening = 0
  const writes: string[] = []
  const timers = new Map<number, { ms: number; fn: () => void }>()
  let id = 0
  let clock = 1_000
  const cleaner = createClipboardCleaner({
    clipboard: {
      writeText: async (t) => {
        if (refuseClear && t === '') throw new Error('not focused')
        writes.push(t)
      },
    },
    now: () => clock,
    setTimer: (fn, ms) => {
      timers.set(++id, { ms, fn })
      return id
    },
    clearTimer: (i) => void timers.delete(i as number),
    onReturn: (retry) => {
      listening++
      returns.push(retry)
      return () => {
        listening--
      }
    },
  })
  const fire = async () => {
    for (const [key, t] of [...timers]) {
      timers.delete(key)
      t.fn()
    }
    await Promise.resolve()
    await Promise.resolve()
  }
  const advance = (ms: number) => { clock += ms }
  const focus = async (refuse = false) => {
    refuseClear = refuse
    for (const retry of returns.splice(0)) retry()
    await Promise.resolve()
    await Promise.resolve()
  }
  return { cleaner, writes, timers, fire, advance, focus, listening: () => listening }
}

describe('clipboard auto-clear', () => {
  it('waits 30 seconds by default', () => {
    expect(CLIPBOARD_CLEAR_MS).toBe(30_000)
  })

  it('uses the time chosen when the copy is made', async () => {
    const waits: number[] = []
    let ms = 10_000
    const cleaner = createClipboardCleaner({ clipboard: { writeText: async () => undefined }, delayMs: () => ms, setTimer: (_fn, wait) => waits.push(wait), clearTimer: () => undefined, onReturn: () => () => undefined })
    await cleaner.copy('a')
    ms = 60_000
    await cleaner.copy('b')
    expect(waits).toEqual([10_000, 60_000])
  })

  it('copies, then overwrites with an empty string when the timer fires', async () => {
    const { cleaner, writes, timers, fire } = setup()
    await cleaner.copy('s3cret')
    expect(writes).toEqual(['s3cret'])
    expect([...timers.values()][0]?.ms).toBe(30_000)
    expect(cleaner.isPending()).toBe(true)
    await fire()
    expect(writes).toEqual(['s3cret', ''])
    expect(cleaner.isPending()).toBe(false)
  })

  it('a second copy restarts the timer instead of stacking timers', async () => {
    const { cleaner, writes, timers, fire } = setup()
    await cleaner.copy('one')
    await cleaner.copy('two')
    expect(timers.size).toBe(1)
    await fire()
    expect(writes).toEqual(['one', 'two', ''])
  })

  it('clearNow wipes immediately (used when the vault locks) and does nothing if nothing is pending', async () => {
    const { cleaner, writes, timers } = setup()
    await cleaner.clearNow()
    expect(writes).toEqual([])
    await cleaner.copy('x')
    await cleaner.clearNow()
    expect(writes).toEqual(['x', ''])
    expect(timers.size).toBe(0)
  })

  it('does not crash if the browser refuses the clear', async () => {
    const { cleaner, fire } = setup(true)
    await cleaner.copy('x')
    await fire()
    expect(cleaner.isPending()).toBe(false)
  })

  it('reports when the clipboard will be cleared so the UI can count down', async () => {
    const { cleaner, advance, fire } = setup()
    const seen: Array<number | null> = []
    const unsubscribe = cleaner.subscribe((state) => seen.push(state.expiresAt))
    expect(cleaner.expiresAt()).toBeNull()
    await cleaner.copy('x')
    expect(cleaner.expiresAt()).toBe(1_000 + CLIPBOARD_CLEAR_MS)
    advance(1_000)
    expect(seen).toEqual([1_000 + CLIPBOARD_CLEAR_MS])
    await fire()
    expect(cleaner.expiresAt()).toBeNull()
    expect(seen).toEqual([1_000 + CLIPBOARD_CLEAR_MS, null])
    unsubscribe()
    await cleaner.copy('y')
    expect(seen).toHaveLength(2)
  })

  it('retries a refused clear when the person comes back to the app', async () => {
    const { cleaner, writes, fire, focus, listening } = setup(true)
    await cleaner.copy('s3cret')
    await fire()
    expect(writes).toEqual(['s3cret']) // the browser refused: the secret is still there
    expect(cleaner.isRetryPending()).toBe(true)
    expect(listening()).toBe(1)
    await focus()
    expect(writes).toEqual(['s3cret', ''])
    expect(cleaner.isRetryPending()).toBe(false)
    expect(listening()).toBe(0)
  })

  it('keeps waiting if the clear is refused again, without stacking listeners', async () => {
    const { cleaner, writes, fire, focus, listening } = setup(true)
    await cleaner.copy('s3cret')
    await fire()
    await focus(true)
    expect(writes).toEqual(['s3cret'])
    expect(listening()).toBe(1)
    await focus()
    expect(writes).toEqual(['s3cret', ''])
    expect(listening()).toBe(0)
  })

  it('a successful clear does not listen for the page coming back', async () => {
    const { cleaner, fire, listening } = setup()
    await cleaner.copy('x')
    await fire()
    expect(listening()).toBe(0)
    expect(cleaner.isRetryPending()).toBe(false)
  })

  it('a new copy replaces a pending retry, and clearNow on lock still wipes it', async () => {
    const { cleaner, writes, fire, listening } = setup(true)
    await cleaner.copy('one')
    await fire()
    expect(listening()).toBe(1)
    await cleaner.copy('two')
    expect(listening()).toBe(0)
    await fire()
    expect(listening()).toBe(1)
    await cleaner.clearNow() // still refused, so it keeps waiting
    expect(listening()).toBe(1)
    expect(writes).toEqual(['one', 'two'])
  })
})
