import { useEffect, useMemo, useState } from 'react'
import type { Strength } from '../generator/strength'
import type { Entry } from '../vault/entry'
import { analyzeVaultHealth, type HealthReport } from '../vault/health'
import { rateEntries, ratingOf, unrated } from '../vault/ratings'

const START_AFTER_MS = 350 // the screen finishes opening first

/** Rates passwords in the background and derives the report from the ratings there are so far. `pending` is how many are left. */
export function useHealthReport(entries: Entry[]): { report: HealthReport; pending: number } {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (unrated(entries).length === 0) return
    let stopped = false
    const timer = window.setTimeout(() => {
      void rateEntries(entries, { onProgress: () => setProgress((n) => n + 1), stopped: () => stopped })
    }, START_AFTER_MS)
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [entries])

  return useMemo(() => {
    void progress // new ratings have arrived
    const known = new Map<string, Strength>()
    for (const entry of entries) {
      const rating = ratingOf(entry)
      if (rating) known.set(entry.id, rating)
    }
    return { report: analyzeVaultHealth(entries, Date.now(), known), pending: unrated(entries).length }
  }, [entries, progress])
}
