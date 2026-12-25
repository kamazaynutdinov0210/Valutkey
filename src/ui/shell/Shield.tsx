import { useId, type ReactNode } from 'react'
import { securityScore, type HealthReport } from '../../vault/health'

const SHIELD = 'M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z' // the same outline as ShieldMark
const TICKS = Array.from({ length: 40 }, (_, i) => i * 9)

/** The shield inside the dial of a safe. The dial turns while a password is being checked (see `.dial`); a quarter
    turn looks the same, so it can stop there without a jump. */
export function ShieldArt({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="-100 -100 200 200" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className={`pointer-events-none ${className}`}>
      <defs>
        <radialGradient id={`${id}-light`}>
          {[[0, 0.5], [18, 0.4], [38, 0.24], [60, 0.1], [82, 0.03], [100, 0]].map(([at, o]) => <stop key={at} offset={`${at}%`} stopColor="rgb(var(--vk-brand-glow))" stopOpacity={o} />)}
        </radialGradient>
        <radialGradient id={`${id}-face`} cx="50%" cy="0%" r="110%">
          {[[0, 0.95], [24, 0.62], [55, 0.26], [100, 0.06]].map(([at, o]) => <stop key={at} offset={`${at}%`} stopColor="rgb(var(--vk-brand-glow))" stopOpacity={o} />)}
        </radialGradient>
      </defs>
      <circle r="100" fill={`url(#${id}-light)`} />
      <g className="dial stroke-brand-line">
        <circle r="96" strokeWidth="1.5" />
        {TICKS.map((a) => <path key={a} d={a % 45 === 0 ? 'M0-89V-77' : 'M0-89V-83'} strokeWidth="2" transform={`rotate(${a})`} className={a % 90 === 0 ? 'stroke-brand-accent' : ''} />)}
      </g>
      <circle r="68" strokeWidth="1.5" className="stroke-brand-line" />
      <g transform="translate(-60 -60) scale(5)">
        <path d={SHIELD} className="fill-brand" />
        <path d={SHIELD} fill={`url(#${id}-face)`} strokeWidth="0.7" className="stroke-brand-accent" />
        <path d={SHIELD} strokeWidth="0.35" transform="translate(12 12) scale(0.82) translate(-12 -12)" className="stroke-brand-accent-2" opacity="0.45" />
      </g>
      <circle cy="-6" r="9" className="fill-brand-accent" />
      <path d="M-3.4-1 -6.4 18H6.4L3.4-1z" strokeWidth="2" className="fill-brand-accent stroke-brand-accent" />
    </svg>
  )
}

const layer = { viewBox: '-100 -100 200 200', fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', focusable: false } as const
const NOTCHES = Array.from({ length: 12 }, (_, i) => i * 30)
const TRAIL = Array.from({ length: 14 }, (_, i) => i)

/** The moving picture behind the sidebar: the dial turns like a combination, and the shield lights up when it comes to
    rest. Every part that moves is a layer of its own, so the browser can move it without drawing it again. */
export function SafeArt({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`safe-art pointer-events-none aspect-square ${className}`}>
      <div className="safe-glow" />
      <svg {...layer} className="safe-dial stroke-brand-accent-2">
        <circle r="97" strokeWidth="1" />
        {TICKS.map((a) => <path key={a} d={a % 45 === 0 ? 'M0-91V-79' : 'M0-91V-85'} strokeWidth="1.6" transform={`rotate(${a})`} className={a % 90 === 0 ? 'stroke-brand-accent' : ''} />)}
      </svg>
      {/* A light that travels round the dial, fading out behind itself. */}
      <svg {...layer} className="safe-light stroke-brand-accent">
        {TRAIL.map((i) => <path key={i} d="M0-97A97 97 0 0 1 8.45-96.63" strokeWidth="2" transform={`rotate(${-5 * i})`} strokeLinecap={i === 0 ? 'round' : 'butt'} opacity={(1 - i / TRAIL.length) ** 2} />)}
      </svg>
      <svg {...layer} className="safe-dial-inner stroke-brand-accent-2">
        <circle r="70" strokeWidth="1" />
        {NOTCHES.map((a) => <path key={a} d="M0-70V-64" strokeWidth="1.6" transform={`rotate(${a})`} />)}
      </svg>
      <svg {...layer} className="stroke-brand-accent-2">
        <path d={SHIELD} strokeWidth="0.3" transform="translate(-54 -54) scale(4.5)" className="fill-brand" />
        <circle cy="-6" r="7.5" className="fill-brand-accent-2" />
        <path d="M-2.8-2 -5 14H5L2.8-2z" strokeWidth="2" className="fill-brand-accent-2" />
      </svg>
      <svg {...layer} className="safe-lit stroke-brand-accent">
        <path d={SHIELD} strokeWidth="0.5" transform="translate(-54 -54) scale(4.5)" />
        <circle cy="-6" r="7.5" className="fill-brand-accent" />
        <path d="M-2.8-2 -5 14H5L2.8-2z" strokeWidth="2" className="fill-brand-accent" />
      </svg>
    </div>
  )
}

/** How much of the shield's outline is lit is the share of checked passwords with nothing to fix. It never shows a guess. */
export function ScoreShield({ report, pending, className = '' }: { report: HealthReport; pending: number; className?: string }) {
  const score = pending > 0 ? null : securityScore(report)
  const clean = report.checked - report.withFindings
  let inside: ReactNode = <path d="M9 12l2 2 4-4" strokeWidth="1.2" className="stroke-accent" />
  if (pending > 0) inside = null
  else if (score !== null) inside = <text x="12" y="13.7" textAnchor="middle" fontSize="4.6" fontWeight="700" letterSpacing="-0.15" className="fill-foreground">{score}%</text>
  return (
    <svg viewBox="3 1 18 22" fill="none" strokeLinecap="round" strokeLinejoin="round" focusable={false} className={`shrink-0 ${className}`}
      {...(score === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Password score: ${score}%. ${clean} of ${report.checked} checked have nothing to fix.` })}>
      <path d={SHIELD} strokeWidth="1.1" className="fill-field stroke-line" />
      {score !== null && score > 0 && <path key={score} d={SHIELD} pathLength={100} strokeDasharray={`${score} 100`} strokeWidth="1.1" className="enter-fade stroke-vivid" />}
      {inside}
    </svg>
  )
}
