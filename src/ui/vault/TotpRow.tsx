import { useEffect, useState } from 'react'
import { totpCode, type TotpConfig } from '../../vault/totp'
import { CopyButton } from '../components'

/** Wakes at each whole second, which is when codes change, and at once when the person comes back to the page. */
function useSecondClock(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 1000 - (Date.now() % 1000) + 5)
    const update = () => setNow(Date.now())
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [now])
  return now
}

const split = (code: string): string => `${code.slice(0, code.length >> 1)} ${code.slice(code.length >> 1)}`

/** The current one-time code with the time it has left. An old code is never shown: until the new one is ready there is none. */
export function TotpRow({ config, onCopy }: { config: TotpConfig; onCopy: (value: string, label: string) => Promise<boolean> }) {
  const now = useSecondClock()
  const [made, setMade] = useState<{ code: string; endsAt: number } | null>(null)
  const endsAt = (Math.floor(now / 1000 / config.period) + 1) * config.period * 1000
  useEffect(() => {
    let cancelled = false
    void totpCode(config, endsAt - 1).then((next) => { if (!cancelled) setMade(next) })
    return () => { cancelled = true }
  }, [config, endsAt])

  const code = made?.endsAt === endsAt ? made.code : null
  const left = Math.ceil((endsAt - now) / 1000)
  // Made again at the moment of the click, in case the page was asleep a moment ago.
  const copy = async () => onCopy((await totpCode(config, Date.now())).code, 'One-time code')
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-36 flex-col">
        <span className="text-sm font-medium text-muted-foreground">One-time code</span>
        <span data-testid="totp-code" className="min-h-8 whitespace-nowrap font-mono text-2xl">{code && split(code)}</span>
        <span className={`text-sm ${left <= 5 ? 'font-semibold text-warningtext' : 'text-muted-foreground'}`}>
          {left <= 5 ? 'This code is about to change.' : `New code in ${left} seconds.`}
        </span>
      </div>
      <CopyButton aria-label="Copy one-time code" disabled={!code} onCopy={copy} />
    </div>
  )
}
