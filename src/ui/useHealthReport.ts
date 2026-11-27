import { useEffect, useMemo, useState } from 'react'
import { ratePassword } from '../generator/strength'
import { analyzeVaultHealth } from '../vault/health'
import type { Entry } from '../vault/entry'
import type { HealthReport } from '../vault/health'

export function useHealthReport(entries: Entry[]): { report: HealthReport; pending: number } {
  const [ratings, setRatings] = useState<Map<string, Awaited<ReturnType<typeof ratePassword>>>>(new Map())
  const [pending, setPending] = useState(0)

  useEffect(() => {
    let cancelled = false
    const live = entries.filter((e) => e.deletedAt === undefined)
    ;(async () => {
      const next = new Map(ratings)
      for (const e of live) {
        const key = `${e.id}:${e.lastPasswordChangeAt ?? e.updatedAt}`
        if (!next.has(key)) {
          // rate and store under id for report; keep cache keyed by id+changed
          const r = await ratePassword(e.password, [e.title, e.username])
          if (cancelled) return
          next.set(e.id, r)
        }
      }
      if (cancelled) return
      setRatings(next)
      setPending(live.filter((e) => !next.has(e.id)).length)
    })()
    return () => { cancelled = true }
  }, [entries])

  const report = useMemo(() => analyzeVaultHealth(entries, Date.now(), ratings), [entries, ratings])
  return { report, pending }
}