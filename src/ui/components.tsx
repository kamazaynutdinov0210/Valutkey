import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import type { Strength } from '../generator'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'danger-quiet' }

const BUTTON_STYLES = {
  primary: 'bg-primary text-on-primary shadow-accent hover:bg-primary-hover',
  secondary: 'border border-line bg-surface text-foreground hover:bg-surface-2',
  danger: 'bg-danger text-on-danger shadow-danger hover:bg-danger-hover',
  // Opens a question; the solid red button is the answer to it.
  'danger-quiet': 'border border-line bg-surface text-dangertext hover:bg-danger-surface',
}

/** The label never wraps: put buttons in a `flex flex-wrap` row, so a whole button moves to the next line instead. */
export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 whitespace-nowrap rounded-xl px-5 py-2 text-base font-semibold press disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  )
}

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
export function CopyIconButton({ onCopy, label, className = '' }: { onCopy: () => Promise<boolean>; label: string; className?: string }) {
  const [times, copy] = useCopied(onCopy)
  return (
    <button type="button" aria-label={label} title={label} onClick={copy} className={`press grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-accent-soft hover:text-accent ${times ? 'text-accent' : 'text-muted-foreground'} ${className}`}>
      {times ? <Tick key={times} size={20} className="pop" /> : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable={false}><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></svg>
      )}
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
        className="min-h-11 w-full min-w-0 rounded-xl border border-edge bg-surface pl-11 pr-3 text-base text-foreground placeholder:text-muted-foreground focus:border-accent"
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
          className="min-h-11 w-full min-w-0 rounded-xl border border-edge bg-surface px-3.5 text-base text-foreground focus:border-accent"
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
        className="w-full min-w-0 rounded-xl border border-edge bg-surface px-3 py-2 text-base text-foreground focus:border-accent"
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

/** Plain figures side by side. They share the card they sit in, and every label shows in full. */
export function Stats({ label, items }: { label: string; items: [string, number][] }) {
  return (
    <ul aria-label={label} className={`grid grid-cols-2 gap-x-6 gap-y-5 pt-3 ${items.length % 4 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
      {items.map(([name, value]) => (
        <li key={name}>
          <span className="block text-2xl font-bold leading-tight">{value}</span>
          <span className="block text-sm text-muted-foreground">{name}</span>
        </li>
      ))}
    </ul>
  )
}

export function EmptyState({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[var(--vk-radius)] bg-background-2 p-6 text-muted-foreground ${className}`}>
      {children}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-surface-2 ${className}`} />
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
    <div role="status" aria-live="polite" className="enter-small fixed inset-x-4 bottom-24 z-50 mx-auto w-fit max-w-md rounded-xl bg-foreground px-4 py-2 text-sm text-background shadow-lg">
      {children}
    </div>
  )
}

/** `inSequence` lets the parts of a screen appear one after another instead of all at once. `actions` sit beside the title. */
export function Screen({ title, inSequence, actions, children }: { title: string; inSequence?: boolean; actions?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // A new screen replaces the one that had focus. Moving focus to its heading tells screen readers where they are
  // and keeps keyboard users from being dropped back at the top of the page.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    // The page may still be scrolled from the last screen. Start this one at its top.
    if ((heading.current?.getBoundingClientRect().top ?? 0) < 0) window.scrollTo(0, 0)
  }, [])
  const h1 = (
    <h1 ref={heading} tabIndex={-1} className="w-fit max-w-full text-[32px] font-bold leading-tight tracking-tight text-foreground [overflow-wrap:anywhere]">
      {title}
    </h1>
  )
  return (
    <section className={`${inSequence ? 'enter-sequence' : 'enter-page'} flex w-full max-w-4xl flex-col gap-5`}>
      {actions ? <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">{h1}<div className="flex flex-wrap gap-2">{actions}</div></header> : h1}
      {children}
    </section>
  )
}
