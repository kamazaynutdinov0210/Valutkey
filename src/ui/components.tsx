import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import type { Strength } from '../generator'
import { ShieldArt } from './shell/Shield'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-quiet' }

const BUTTON_STYLES = {
  primary: 'btn-primary bg-primary text-on-primary shadow-accent hover:bg-primary-hover',
  secondary: 'border border-line bg-surface-2 text-foreground hover:bg-accent-soft',
  // For the less important ones of several actions.
  ghost: 'text-muted-foreground hover:bg-surface-2 hover:text-foreground',
  danger: 'bg-danger text-on-danger shadow-danger hover:bg-danger-hover',
  // Opens a question; the solid red button is the answer to it.
  'danger-quiet': 'text-dangertext hover:bg-danger-surface',
}

/** The label never wraps: put buttons in a `flex flex-wrap` row, so a whole button moves to the next line instead. */
export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2 text-base font-semibold press disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  )
}

/** Every icon is drawn on one 24px grid with one 2px stroke. Decorative: the words next to it, or a label, say what it is. */
export const Icon = ({ size = 20, children, className = '' }: { size?: number; children: ReactNode; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className={`shrink-0 ${className}`}>{children}</svg>
)
export const PLUS = <path d="M12 5v14M5 12h14" />
export const REFRESH = <><path d="M20 11a8 8 0 1 0-1.6 5.9" /><path d="M20.5 4.5V11H14" /></>
export const NEXT = <path d="M5 12h14M13 6l6 6-6 6" />
export const EYE = <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>
export const EYE_OFF = <><path d="M9.5 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.8 3.5M6 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.4-1.2" /><path d="M4 4l16 16" /></>
export const BULB = <><path d="M9 17.5h6M10 21h4" /><path d="M8.7 14.6a6.3 6.3 0 1 1 6.6 0c-.8.6-1 1.2-1 2.9H9.7c0-1.7-.2-2.3-1-2.9z" /></>
export const CHECK_SHIELD = <><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>
export const WARN = <><path d="M12 3.5 2.5 20h19z" /><path d="M12 10v4.5M12 17.3h.01" /></>
export const BACK = <path d="M19 12H5M11 6l-6 6 6 6" />
export const EXTERNAL = <path d="M14 4h6v6M20 4l-9 9M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
const SHEETS = <><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></>
const PERSON = <><circle cx="12" cy="8" r="4" /><path d="M4.5 21c.6-4 3.6-6 7.5-6s6.9 2 7.5 6" /></>

const Tick = ({ size = 16, className = '' }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false} className={className}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)

/** Counts copies that worked, and goes back to 0 after a moment. It counts up, so a second copy shows a fresh tick. */
function useCopied(onCopy: () => Promise<boolean>): [times: number, copy: () => void] {
  const [times, setTimes] = useState(0)
  useEffect(() => {
    if (times === 0) return
    const timer = window.setTimeout(() => setTimes(0), 1_500)
    return () => window.clearTimeout(timer)
  }, [times])
  return [times, () => void onCopy().then((ok) => { if (ok) setTimes((n) => n + 1) })]
}

/**
 * A copy button that says so itself: a tick and "Copied" for a moment. `onCopy` returns whether it worked, and the value
 * never reaches this button. Both words share one place, so nothing moves, and the name read aloud stays the same.
 */
export function CopyButton({ onCopy, label = 'Copy', ...props }: Omit<ButtonProps, 'onClick' | 'children'> & { onCopy: () => Promise<boolean>; label?: string }) {
  const [times, copy] = useCopied(onCopy)
  return (
    <Button aria-label={label} {...props} onClick={copy}>
      <span className="grid place-items-center [&>*]:col-start-1 [&>*]:row-start-1">
        <span className={times ? 'invisible' : ''}>{label}</span>
        <span aria-hidden="true" className={`flex items-center gap-1.5 ${times ? '' : 'invisible'}`}>
          <Tick key={times} className={times ? 'pop' : ''} />
          Copied
        </span>
      </span>
    </Button>
  )
}

/** The same without words, for a row of a list. `label` says what it copies. */
export function CopyIconButton({ onCopy, label, person, className = 'grid' }: { onCopy: () => Promise<boolean>; label: string; person?: boolean; className?: string }) {
  const [times, copy] = useCopied(onCopy)
  return (
    <button type="button" aria-label={label} title={label} onClick={copy} className={`press h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-accent-soft hover:text-accent ${times ? 'text-accent' : 'text-muted-foreground'} ${className}`}>
      {times ? <Tick key={times} size={20} className="pop" /> : <Icon>{person ? PERSON : SHEETS}</Icon>}
    </button>
  )
}

/** The search box of a list. */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-0 flex-1">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" focusable={false} className="pointer-events-none absolute left-3.5 top-3 text-muted-foreground"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      <input
        type="search"
        aria-label="Search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        className="min-h-11 w-full min-w-0 rounded-xl border border-edge bg-field pl-11 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-accent"
      />
    </div>
  )
}

/** `reveal` adds a button that shows and hides a secret value. It starts hidden every time. */
export function Field({ label, hint, error, reveal, ...input }: { label: string; hint?: string; error?: string; reveal?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const describedBy = [hint ? `${id}-hint` : undefined, error ? `${id}-error` : undefined].filter(Boolean).join(' ') || undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className="min-h-11 w-full min-w-0 rounded-xl border border-edge bg-field px-3.5 text-base text-foreground focus:border-accent"
          {...input}
          type={reveal && shown ? 'text' : input.type}
        />
        {reveal && <Button variant="secondary" aria-pressed={shown} aria-label={shown ? `Hide ${label}` : `Show ${label}`} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</Button>}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-dangertext">
          {error}
        </p>
      )}
    </div>
  )
}

export function TextArea({ label, ...input }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        className="w-full min-w-0 rounded-xl border border-edge bg-field px-3 py-2 text-base text-foreground focus:border-accent"
        {...input}
      />
    </div>
  )
}

/** `quiet` drops the surface, for things worth knowing that ask for nothing. The text keeps its column. */
export function Card({ title, quiet, children, className = '' }: { title?: string; quiet?: boolean; children: ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-3 break-words rounded-[var(--vk-radius)] p-5 ${quiet ? '' : 'bg-surface shadow-card'} ${className}`}>
      {title && <h2 className="text-lg font-bold tracking-tight text-foreground">{title}</h2>}
      {children}
    </section>
  )
}

/** Tokenised callout for warnings that need the visitor's attention. Colour is never the only signal: callers always include text. */
export function Alert({ tone = 'warning', role = 'status', children, className = '' }: { tone?: 'success' | 'warning' | 'danger'; role?: 'status' | 'alert' | 'note'; children: ReactNode; className?: string }) {
  const tones = {
    success: 'bg-accent-soft text-foreground',
    warning: 'bg-warning-surface text-warningtext',
    danger: 'bg-danger-surface text-dangertext',
  }
  return (
    <div role={role} className={`flex flex-col gap-2 rounded-2xl p-4 text-sm ${tones[tone]} ${className}`}>
      {children}
    </div>
  )
}

export function Toggle({ label, ...input }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-foreground">
      <input type="checkbox" className="check press-small" {...input} />
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
    </label>
  )
}

/** A labelled choice from a short list. The value keeps its type, so callers never parse text. */
export function Choice<T extends string | number>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-foreground">{label}</label>
      {hint && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
      <select
        id={id}
        className="select"
        aria-describedby={hint ? `${id}-hint` : undefined}
        value={value}
        onChange={(e) => { const found = options.find(([v]) => String(v) === e.target.value); if (found) onChange(found[0]) }}
      >
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  )
}

export function StrengthMeter({ strength }: { strength: Strength | null }) {
  const level = strength?.level ?? -1
  return (
    <div className="flex flex-col gap-1">
      <div
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={Math.max(level, 0)}
        aria-valuetext={strength ? strength.label : 'Not rated yet'}
        className="flex gap-1"
      >
        {/* One colour throughout: the filled length and the word below say how strong it is, so nobody has to tell red from green. */}
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-line">
            <span className={`meter-step block h-full rounded-full bg-vivid ${i <= level ? 'scale-x-100' : 'scale-x-0'}`} />
          </span>
        ))}
      </div>
      <p className="text-sm">
        {strength ? (
          <>
            <strong>{strength.label}.</strong> {strength.crackTime === 'not in practice' ? 'By our estimate, guessing it would take far longer than any realistic attack.' : `By our estimate, a fast attacker with a stolen copy could guess it ${strength.crackTime}.`}
            {strength.hint ? ` ${strength.hint}` : ''}
          </>
        ) : (
          'Type a password to see how strong it is.'
        )}
      </p>
    </div>
  )
}

/** Plain figures side by side, each in a box of its own, and every label shows in full. `warn` is for counts of
    problems: one above zero stands out. */
export function Stats({ label, items, warn, className = '' }: { label: string; items: [string, number][]; warn?: boolean; className?: string }) {
  return (
    <ul aria-label={label} className={`grid grid-cols-2 gap-3 pt-1 ${items.length % 4 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'} ${className}`}>
      {items.map(([name, value]) => (
        <li key={name} className="rounded-2xl bg-field p-4">
          <span className={`block text-3xl font-bold leading-tight tracking-tight ${warn && value > 0 ? 'text-warningtext' : ''}`}>{value}</span>
          <span className="block text-sm text-muted-foreground">{name}</span>
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`lit flex flex-col items-start gap-5 rounded-[var(--vk-radius)] bg-surface p-6 text-muted-foreground shadow-card sm:p-8 ${className}`}>
      <ShieldArt className="w-28" />
      {children}
    </div>
  )
}

/** A generated or revealed password. Digits and symbols are brighter and greener than letters, so look-alikes stand apart. */
export function Secret({ value }: { value: string }) {
  return value.split(/([^\p{L}\s]+)/u).map((part, i) => (i % 2 ? <span key={i} className="text-accent">{part}</span> : part))
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-surface-2 ${className}`} />
}

/** A list that is still being opened. The words are for screen readers; the shapes keep the page from jumping. */
export function Loading({ children }: { children: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <p className="sr-only">{children}</p>
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
    </div>
  )
}

/** Honest save state: saving, saved (briefly), or failed. */
export function SaveStatus({ state }: { state: 'idle' | 'saving' | 'saved' | 'error' }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (state === 'saving' || state === 'error') {
      setVisible(true)
      return
    }
    if (state === 'saved') {
      setVisible(true)
      const timer = window.setTimeout(() => setVisible(false), 2_000)
      return () => window.clearTimeout(timer)
    }
    setVisible(false)
  }, [state])
  if (!visible) return null
  const text = state === 'saving' ? 'Saving…' : state === 'error' ? 'Not saved. Try again.' : 'All changes saved.'
  return (
    <p role="status" aria-live="polite" className={`text-sm font-medium ${state === 'error' ? 'text-dangertext' : 'text-muted-foreground'}`}>
      {text}
    </p>
  )
}

/** Polite status message. The caller controls how long it stays visible. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="enter-small fixed inset-x-4 bottom-24 z-50 mx-auto w-fit max-w-md rounded-xl bg-elevated px-4 py-3 text-sm font-semibold shadow-lg">
      {children}
    </div>
  )
}

/** `inSequence` lets the parts of a screen appear one after another instead of all at once. `actions` sit beside the title.
    `icon` stands before the title and `note` under it. A `bar`, such as a search box, takes the title's place in
    a wide window, where the sidebar already says which screen this is; the title stays for screen readers. `bare`
    leaves out the whole header, because one of the children has its own. `wide` is for screens that put things side by side. */
export function Screen({ title, icon, note, bar, bare, inSequence, wide, actions, className = '', children }: { title: string; icon?: ReactNode; note?: ReactNode; bar?: ReactNode; bare?: boolean; inSequence?: boolean; wide?: boolean; actions?: ReactNode; className?: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // A new screen replaces the one that had focus. Moving focus to its heading tells screen readers where they are
  // and keeps keyboard users from being dropped back at the top of the page.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    // The page may still be scrolled from the last screen, with this title cut off or under the phone's top bar.
    if (heading.current && heading.current.getBoundingClientRect().top < (window.innerWidth < 768 ? 64 : 24)) window.scrollTo(0, 0)
  }, [])
  const h1 = (
    <h1 ref={heading} tabIndex={-1} className="w-fit max-w-full text-[28px] font-bold leading-tight tracking-tight md:text-[34px] text-foreground [overflow-wrap:anywhere]">
      {title}
    </h1>
  )
  return (
    <section className={`${inSequence ? 'enter-sequence' : 'enter-page'} flex w-full ${wide ? 'max-w-[100rem]' : 'max-w-4xl'} flex-col gap-5 ${className}`}>
      {bare ? null : actions || icon || note || bar ? (
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className={`flex min-w-0 max-w-full items-center gap-4 ${bar ? 'lg:sr-only' : ''}`}>
            {icon}
            <div className="min-w-0">{h1}{note && <p className="mt-1 text-muted-foreground">{note}</p>}</div>
          </div>
          {bar && <div className="order-last w-full min-w-0 lg:order-none lg:w-auto lg:max-w-2xl lg:flex-1">{bar}</div>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </header>
      ) : h1}
      {children}
    </section>
  )
}
