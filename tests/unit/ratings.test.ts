import { describe, expect, it, vi } from 'vitest'
import { defaultSettings } from '../../src/generator'
import type { Entry } from '../../src/vault/entry'
import { rateEntries, ratingOf, unrated } from '../../src/vault/ratings'

const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  id, title: id, username: '', url: '', password: `made-up-${id}`, notes: '', tags: [], createdAt: 1, updatedAt: 1, generator: defaultSettings('password'), history: [], ...over,
})
const idle = { pause: async () => undefined, onProgress: () => undefined, stopped: () => false }

describe('rating passwords in the background', () => {
  it('rates only live items with a password, once each', async () => {
    const list = [entry('a'), entry('b'), entry('c', { password: '' }), entry('d', { deletedAt: 5 }), entry('e', { archivedAt: 5 }), entry('f', { type: 'note' })]
    expect(unrated(list).map((e) => e.id)).toEqual(['a', 'b'])
    await rateEntries(list, idle)
    expect(unrated(list)).toEqual([])
    const first = ratingOf(list[0]!)
    expect(first?.label).toBeTruthy()
    await rateEntries(list, idle)
    expect(ratingOf(list[0]!)).toBe(first) // remembered, not worked out again
    expect(unrated([{ ...list[0]! }])).toHaveLength(1) // an edited item is a new object
  })
  it('lets the browser draw between slices of work, and reports at the end', async () => {
    let clock = 0
    const pause = vi.fn(async () => undefined)
    const onProgress = vi.fn()
    // Each look at the clock is 5 ms later, so a slice of 8 ms is used up after two items at most.
    await rateEntries(Array.from({ length: 20 }, (_, i) => entry(`p${i}`)), { ...idle, pause, onProgress, now: () => (clock += 5) })
    expect(pause.mock.calls.length).toBeGreaterThanOrEqual(9)
    expect(onProgress).toHaveBeenCalled()
  })
  it('stops when the screen closes or the vault locks', async () => {
    const list = [entry('x'), entry('y'), entry('z')]
    const onProgress = vi.fn()
    await rateEntries(list, { ...idle, onProgress, stopped: () => ratingOf(list[0]!) !== undefined })
    expect(unrated(list).map((e) => e.id)).toEqual(['y', 'z'])
    expect(onProgress).not.toHaveBeenCalled()
  })
})
