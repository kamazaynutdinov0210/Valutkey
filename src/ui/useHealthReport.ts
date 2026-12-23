import { useEffect, useMemo, useRef, useState } from 'react'
import { ratePassword, type Strength } from '../generator/strength'
import { analyzeVaultHealth } from '../vault/health'
import { hasPassword, itemType, type Entry } from '../vault/entry'
import type { HealthReport } from '../vault/health'

const RATING_BATCH_SIZE = 8

/** Stable, non-secret cache key: an identifier plus a timestamp, never the plaintext password. */
const cacheKey = (entry: Entry): string => `${entry.id}:${entry.lastPasswordChangeAt ?? entry.updatedAt}`

/**
 * Rates only entries whose password-change timestamp changed, in small batches, and derives the
 * health report from those cached ratings. Archived/deleted entries are excluded from both.
 */
export function useHealthReport(entries: Entry[]): { report: HealthReport; pending: number } {
  const cacheRef = useRef(new Map<string, Strength>())
  const [cache, setCache] = useState(() => cacheRef.current)
  const [pending, setPending] = useState(0)

  useEffect(() => {
    let cancelled = false
    const live = entries.filter((e) => e.deletedAt === undefined && e.archivedAt === undefined && e.password !== '' && hasPassword(itemType(e)))
    const wanted = new Set(live.map(cacheKey))

    // Drop stale ratings when an entry is deleted, archived, or its password timestamp changes.
    for (const key of cacheRef.current.keys()) {
      if (!wanted.has(key)) cacheRef.current.delete(key)
    }

    const missing = live.filter((e) => !cacheRef.current.has(cacheKey(e)))
    setPending(missing.length)
    if (missing.length === 0) return () => { cancelled = true }

    void (async () => {
      for (let i = 0; i < missing.length; i += RATING_BATCH_SIZE) {
        const batch = missing.slice(i, i + RATING_BATCH_SIZE)
        const rated = await Promise.all(
          batch.map(async (entry) => {
            const key = cacheKey(entry)
            const rating = await ratePassword(entry.password, [entry.title, entry.username])
            return [key, rating] as const
          }),
        )
        if (cancelled) return
        for (const [key, rating] of rated) cacheRef.current.set(key, rating)
        setCache(new Map(cacheRef.current))
        setPending((n) => Math.max(0, n - batch.length))
      }
    })()

    return () => { cancelled = true }
  }, [entries])

  const report = useMemo(() => {
    const ratings = new Map<string, Strength>()
    for (const entry of entries) {
      if (entry.deletedAt !== undefined || entry.archivedAt !== undefined) continue
      const rating = cache.get(cacheKey(entry))
      if (rating) ratings.set(entry.id, rating)
    }
    return analyzeVaultHealth(entries, Date.now(), ratings)
  }, [entries, cache])

  return { report, pending }
}
