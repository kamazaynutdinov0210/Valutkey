import { useEffect, useRef, type ReactNode } from 'react'
import { ShieldArt } from './Shield'
import { ShieldMark } from './ShieldMark'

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

const Brand = ({ name = 'VaultKey' }: { name?: string }) => (
  <p className="flex items-center gap-3 text-lg font-bold tracking-tight text-brand-foreground">
    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-card text-brand-accent"><ShieldMark size={22} /></span>
    {name}
  </p>
)

// On page load the browser itself announces the page, so the first screen leaves focus alone.
let firstScreen = true

export function AuthLayout({ brand, title, subtitle, children, aside }: { brand?: string; title: string; subtitle?: string; children: ReactNode; aside?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // Auth screens replace each other in place; focus the heading so screen readers announce the new screen.
  useEffect(() => {
    if (firstScreen) firstScreen = false
    else heading.current?.focus({ preventScroll: true })
  }, [title])
  return (
    <div className="auth min-h-svh bg-background text-foreground">
      <div className="grid min-h-svh lg:grid-cols-2">
        <aside className="brand-panel relative hidden text-brand-foreground lg:block">
          {/* Stays in view while a long form scrolls beside it. */}
          <div className="sticky top-0 flex min-h-svh flex-col justify-between gap-8 p-10 xl:p-14">
            <Brand name={brand} />
            <ShieldArt className="mx-auto w-[min(27rem,44svh,80%)]" />
            <div>
              <h2 className="text-balance text-[44px] font-bold leading-[1.05] tracking-tight xl:text-[52px]">Your vault, on this device.</h2>
              <p className="mt-3 max-w-md text-lg text-brand-muted">Encrypted locally. No account, no server. Recovery is yours alone.</p>
              <div className="enter-welcome mt-8 grid max-w-xl gap-6 text-sm xl:grid-cols-2">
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
        <main className="ambient flex min-w-0 items-center justify-center px-4 pb-24 pt-6 sm:px-8 lg:py-12">
          <div className="enter-welcome w-full min-w-0 max-w-md">
            <div className="mb-6 flex flex-col items-center gap-4 lg:hidden">
              <ShieldArt className="w-[min(11rem,24svh)]" />
              <Brand name={brand} />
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
