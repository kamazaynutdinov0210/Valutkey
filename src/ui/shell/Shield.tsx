import type { ReactNode } from 'react'
import shield from '../../assets/art/shield.webp'
import stand from '../../assets/art/stand.webp'
import { securityScore, type HealthReport } from '../../vault/health'

const TICKS = Array.from({ length: 40 }, (_, i) => i * 9)

/** The shield in a ring of light. The ring turns while a password is being checked (see `.dial`); a quarter turn looks
    the same, so it can stop there without a jump. Every part that moves is a layer of its own. */
export function ShieldArt({ className = '', plain }: { className?: string; plain?: boolean }) {
  const ring = { viewBox: '-100 -100 200 200', fill: 'none', strokeLinecap: 'round', focusable: false } as const
  return (
    <div aria-hidden="true" className={`pointer-events-none relative aspect-square shrink-0 ${className}`}>
      <div className="shield-halo absolute inset-0" />
      {!plain && (
        <>
          <svg {...ring} className="dial absolute inset-0 h-full w-full stroke-brand-line">
            {TICKS.map((a) => <path key={a} d={a % 45 === 0 ? 'M0-94V-85' : 'M0-94V-90'} strokeWidth="1.4" transform={`rotate(${a})`} className={a % 90 === 0 ? 'stroke-brand-accent' : ''} />)}
          </svg>
          <svg {...ring} className="orbit absolute inset-0 h-full w-full stroke-brand-accent">
            <path d="M0-98A98 98 0 0 1 84.9-49" strokeWidth="0.9" opacity="0.9" />
            <path d="M0 98A98 98 0 0 1-69.3 69.3" strokeWidth="0.9" opacity="0.5" />
          </svg>
        </>
      )}
      <div className="shield-float absolute -inset-[7%]">
        <img src={shield} alt="" className="h-full w-full" />
        <div className="shield-glint absolute inset-0"><span /></div>
      </div>
    </div>
  )
}

/** The shield above its stand, with rings of light that rise from it. */
export function ShieldOnStand({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none relative aspect-[10/9] ${className}`}>
      <img src={stand} alt="" className="absolute inset-x-0 bottom-0 w-full" />
      {['', 'rise-ring-2'].map((late) => (
        <svg key={late} viewBox="-100 -32 200 64" fill="none" focusable={false} className={`rise-ring ${late} absolute bottom-[19%] left-[14%] w-[72%] stroke-brand-accent`}>
          <ellipse rx="97" ry="29" strokeWidth="1" />
        </svg>
      ))}
      <ShieldArt plain className="absolute left-[17%] top-0 w-[66%]" />
    </div>
  )
}

const RADIUS = 9
/** How much of the ring is lit is the share of checked passwords with nothing to fix. It never shows a guess. */
export function ScoreRing({ report, pending, className = '' }: { report: HealthReport; pending: number; className?: string }) {
  const score = pending > 0 ? null : securityScore(report)
  const clean = report.checked - report.withFindings
  let inside: ReactNode = <path d="M8.5 12.3l2.4 2.4 4.6-4.9" strokeWidth="1.4" className="stroke-accent" />
  if (pending > 0) inside = null
  else if (score !== null) inside = <text x="12" y="13.7" textAnchor="middle" fontSize="4.8" fontWeight="700" letterSpacing="-0.15" className="fill-foreground">{score}%</text>
  return (
    <svg viewBox="2 2 20 20" fill="none" strokeLinecap="round" strokeLinejoin="round" focusable={false} className={`shrink-0 ${className}`}
      {...(score === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Password score: ${score}%. ${clean} of ${report.checked} checked have nothing to fix.` })}>
      <circle cx="12" cy="12" r={RADIUS} strokeWidth="1.3" className="stroke-line" />
      {score !== null && score > 0 && (
        <g key={score} className="enter-ring">
          <circle cx="12" cy="12" r={RADIUS} pathLength={100} strokeDasharray={`${score} 100`} strokeWidth="1.3" transform="rotate(-90 12 12)" className="stroke-vivid" />
        </g>
      )}
      {inside}
    </svg>
  )
}

/** The score as a word. It is about these passwords only, never about how safe someone is. */
export const scoreWord = (score: number) => (score === 100 ? 'Nothing to fix' : score >= 80 ? 'Good' : score >= 50 ? 'Fair' : 'Needs work')
