import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getTheme, setTheme, type ThemePref } from '../prefs'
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
        <option value="system">Match my device</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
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
    <div className="min-h-svh bg-background text-foreground">
      <div className="grid min-h-svh lg:grid-cols-2">
        {/* Brand panel: always deep forest, in both themes, so the identity is unmistakable. */}
        <aside className="brand-panel on-brand hidden text-brand-foreground lg:block">
          {/* Stays in view while a long form scrolls beside it. */}
          <div className="sticky top-0 ml-auto flex min-h-svh max-w-xl flex-col justify-between gap-12 p-10 xl:p-14">
            <div>
              <p className="flex items-center gap-3 text-lg font-bold tracking-tight">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-white shadow-brand">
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
            <div className="flex max-w-md flex-col gap-6 text-sm">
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
        </aside>
        <main className="flex min-w-0 items-center justify-center px-4 pb-24 pt-8 sm:px-8 lg:py-12">
          <div className="w-full min-w-0 max-w-md">
            {/* Mobile/tablet brand band: same always-dark forest panel, so phones get the identity too. */}
            <div className="brand-panel on-brand mb-5 flex flex-col gap-4 rounded-3xl p-5 text-brand-foreground shadow-card lg:hidden">
              <p className="flex items-center gap-3 text-lg font-bold tracking-tight">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-white shadow-brand">
                  <ShieldMark />
                </span>
                {brand ?? 'VaultKey'}
              </p>
              <ThemeSelect value={theme} onChange={onTheme} />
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
