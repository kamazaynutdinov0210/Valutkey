import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getTheme, setTheme, THEME_OPTIONS, type ThemePref } from '../prefs'
import { ShieldMark } from './ShieldMark'

/** Light/dark mode picker, reachable before unlocking (the same control also lives in Settings). */
function ThemeSelect({ value, onChange }: { value: ThemePref; onChange: (t: ThemePref) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-brand-muted">Appearance</span>
      <select
        aria-label="Appearance"
        value={value}
        onChange={(e) => onChange(e.target.value as ThemePref)}
        className="min-h-11 w-full rounded-xl border border-brand-line bg-brand-card px-3 text-base font-semibold text-brand-foreground"
      >
        {THEME_OPTIONS.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  )
}

function Assurance({ title, children, icon }: { title: string; children: ReactNode; icon: ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="mt-px shrink-0 text-brand-accent">{icon}</svg>
      <p>
        <strong className="block text-base font-semibold">{title}</strong>
        <span className="mt-0.5 block text-brand-muted">{children}</span>
      </p>
    </div>
  )
}

const TICKS = Array.from({ length: 40 }, (_, i) => i * 9)

/** The front of a safe, drawn from the same parts as the Vault icon. It turns while a password is being checked (see `.dial`).
    A quarter turn looks the same, so it can stop there without a jump. */
function Dial({ className }: { className: string }) {
  return (
    <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true" focusable={false} className={`dial pointer-events-none absolute text-brand-line ${className}`}>
      <circle r="96" strokeWidth="2" />
      {TICKS.map((a) => <path key={a} d={a % 45 === 0 ? 'M0-88V-74' : 'M0-88V-81'} strokeWidth="2.5" transform={`rotate(${a})`} />)}
      <circle r="58" strokeWidth="2" />
      {[0, 90, 180, 270].map((a) => <path key={a} d="M0-20V-46" strokeWidth="9" transform={`rotate(${a})`} />)}
      <circle r="17" strokeWidth="9" />
    </svg>
  )
}

// On page load the browser itself announces the page, so the first screen leaves focus alone.
let firstScreen = true

export function AuthLayout({ brand, title, subtitle, children, aside }: { brand?: string; title: string; subtitle?: string; children: ReactNode; aside?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [theme, setThemeState] = useState<ThemePref>(getTheme)
  const onTheme = (t: ThemePref) => {
    setTheme(t)
    setThemeState(t)
  }
  // Auth screens replace each other in place; focus the heading so screen readers announce the new screen.
  useEffect(() => {
    if (firstScreen) firstScreen = false
    else heading.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <div className="auth min-h-svh bg-background text-foreground">
      <div className="grid min-h-svh lg:grid-cols-2">
        {/* Brand panel: always deep forest, in both themes, so the identity is unmistakable. */}
        <aside className="brand-panel on-brand relative hidden text-brand-foreground lg:block">
          {/* Stays in view while a long form scrolls beside it. */}
          <div className="sticky top-0 min-h-svh overflow-hidden">
            <Dial className="bottom-[-7vw] right-[-15vw] w-[34vw] xl:right-[-13vw] max-w-[40rem]" />
            <div className="relative flex min-h-svh max-w-xl flex-col justify-between gap-12 p-10 xl:p-14">
              <div>
                <p className="flex items-center gap-3 text-lg font-bold tracking-tight">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-card text-brand-accent">
                    <ShieldMark size={22} />
                  </span>
                  {brand ?? 'VaultKey'}
                </p>
                <h2 className="mt-14 text-balance text-[52px] font-bold leading-[1.02] tracking-tight">Your vault, on this device.</h2>
                <p className="mt-5 max-w-md text-lg leading-relaxed text-brand-muted">Encrypted locally. No account, no server. Recovery is yours alone.</p>
                <div className="mt-8 max-w-xs">
                  <ThemeSelect value={theme} onChange={onTheme} />
                </div>
              </div>
              <div className="enter-welcome flex max-w-[17rem] flex-col gap-6 text-sm">
                {aside ?? (
                  <>
                    <Assurance title="Encrypted on this device" icon={<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>}>
                      Decryption happens only here. VaultKey has no server to send your data to.
                    </Assurance>
                    <Assurance title="Works offline, with backups" icon={<><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></>}>
                      No connection needed. Encrypted backups and a recovery key get you back in.
                    </Assurance>
                  </>
                )}
              </div>
            </div>
          </div>
        </aside>
        <main className="flex min-w-0 items-center justify-center px-4 pb-24 pt-8 sm:px-8 lg:py-12">
          <div className="enter-welcome w-full min-w-0 max-w-md">
            {/* Mobile/tablet brand band: same always-dark forest panel, so phones get the identity too. */}
            <div className="brand-panel on-brand relative mb-5 flex flex-col gap-4 overflow-hidden rounded-3xl p-5 text-brand-foreground shadow-card lg:hidden">
              <Dial className="-right-8 -top-12 w-40" />
              <p className="relative flex items-center gap-3 text-lg font-bold tracking-tight">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-card text-brand-accent">
                  <ShieldMark />
                </span>
                {brand ?? 'VaultKey'}
              </p>
              <div className="relative"><ThemeSelect value={theme} onChange={onTheme} /></div>
            </div>
            <div className="rounded-3xl bg-surface p-6 shadow-card sm:p-8">
              <div className="mb-6">
                <h1 ref={heading} tabIndex={-1} className="w-fit text-2xl font-bold tracking-tight">{title}</h1>
                {subtitle && <p className="mt-2 text-base text-muted-foreground">{subtitle}</p>}
              </div>
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
