import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getTheme, setTheme, type ThemePref } from '../prefs'

function ShieldMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className="shrink-0">
      <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  )
}

/** Light/dark mode picker, reachable before unlocking (the same control also lives in Settings). */
function ThemeSelect({ value, onChange }: { value: ThemePref; onChange: (t: ThemePref) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-muted">Appearance</span>
      <select
        aria-label="Appearance"
        value={value}
        onChange={(e) => onChange(e.target.value as ThemePref)}
        className="min-h-11 w-full rounded-xl border border-brand-line bg-brand-card px-3 text-sm font-semibold text-brand-foreground"
      >
        <option value="system">Match my device</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  )
}

export function AuthLayout({ brand, title, subtitle, children, aside }: { brand?: string; title: string; subtitle?: string; children: ReactNode; aside?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [theme, setThemeState] = useState<ThemePref>(getTheme)
  const onTheme = (t: ThemePref) => {
    setTheme(t)
    setThemeState(t)
  }
  // Auth screens replace each other in place; focus the heading so screen readers announce the new screen.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <div className="min-h-dvh bg-[rgb(var(--vk-bg))] text-[rgb(var(--vk-text))]">
      <div className="mx-auto grid min-h-dvh w-full max-w-6xl lg:grid-cols-[1.05fr_minmax(0,480px)]">
        {/* Brand panel: always deep forest, in both themes, so the identity is unmistakable. */}
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-brand-line bg-brand p-10 text-brand-foreground lg:flex xl:p-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -left-24 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />
          <div className="relative">
            <p className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[rgb(var(--vk-accent-strong))] text-white shadow-lg">
                <ShieldMark />
              </span>
              <span>
                <span className="block text-base font-bold uppercase tracking-[0.24em]">{brand ?? 'VaultKey'}</span>
                <span className="block text-[10px] font-semibold tracking-[0.22em] text-brand-muted">PRIVATE SECURITY VAULT</span>
              </span>
            </p>
            <p className="mt-14 text-xs font-bold tracking-[0.24em] text-emerald-300">LOCAL-FIRST ENCRYPTION</p>
            <h2 className="mt-3 text-[44px] font-bold leading-[1.05] tracking-tight">Your vault, on this device.</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-brand-muted">Encrypted locally. No account, no server. Recovery is yours alone.</p>
            <div className="mt-8 max-w-xs">
              <ThemeSelect value={theme} onChange={onTheme} />
            </div>
          </div>
          <div className="relative grid gap-3 text-sm">
            {aside ?? (
              <>
                <div className="flex gap-3.5 rounded-2xl border border-brand-line bg-brand-card p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                  </span>
                  <span>
                    <span className="block font-semibold">Encrypted on this device</span>
                    <span className="mt-0.5 block text-brand-muted">Decryption happens only here — VaultKey has no server to send your data to.</span>
                  </span>
                </div>
                <div className="flex gap-3.5 rounded-2xl border border-brand-line bg-brand-card p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><rect x="3" y="4" width="18" height="5" rx="1" /><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" /><path d="M10 13h4" /></svg>
                  </span>
                  <span>
                    <span className="block font-semibold">Offline-first, with backups</span>
                    <span className="mt-0.5 block text-brand-muted">Works without a connection, with encrypted backups and recovery options.</span>
                  </span>
                </div>
              </>
            )}
          </div>
        </aside>
        <main className="flex min-w-0 items-center justify-center px-4 py-8 sm:px-8">
          <div className="w-full min-w-0 max-w-md">
            {/* Mobile/tablet brand band: same always-dark forest panel, so phones get the identity too. */}
            <div className="mb-5 rounded-3xl border border-brand-line bg-brand p-4 text-brand-foreground shadow-[var(--vk-shadow)] lg:hidden">
              <div className="flex items-center gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[rgb(var(--vk-accent-strong))] text-white shadow-lg">
                  <ShieldMark />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold uppercase tracking-[0.24em]">{brand ?? 'VaultKey'}</span>
                  <span className="block text-[10px] font-semibold tracking-[0.22em] text-brand-muted">PRIVATE SECURITY VAULT</span>
                </span>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-line px-2.5 py-1 text-[11px] font-semibold text-brand-muted">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Offline
                </span>
              </div>
              <div className="mt-3.5 border-t border-brand-line pt-3.5">
                <ThemeSelect value={theme} onChange={onTheme} />
              </div>
            </div>
            <div className="relative overflow-hidden rounded-3xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-6 shadow-[var(--vk-shadow)] sm:p-8">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,#047857,#0d9488)]" />
              <div className="mb-6">
                <h1 ref={heading} tabIndex={-1} className="mt-1 text-2xl font-semibold tracking-tight focus:outline-none">{title}</h1>
                {subtitle && <p className="mt-2 text-sm text-[rgb(var(--vk-text-muted))]">{subtitle}</p>}
              </div>
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
