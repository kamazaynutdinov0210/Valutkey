import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import type { Strength } from '../generator'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' }

const BUTTON_STYLES = {
  primary: 'bg-[rgb(var(--vk-accent-strong))] text-white shadow-sm hover:bg-[rgb(var(--vk-accent-stronger))] active:scale-[0.98]',
  secondary:
    'border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] text-[rgb(var(--vk-text))] shadow-sm hover:bg-[rgb(var(--vk-surface-2))]',
  danger: 'bg-[rgb(var(--vk-danger))] text-white shadow-sm hover:bg-[rgb(var(--vk-danger-hover))] active:scale-[0.98]',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-xl px-5 py-2 text-base font-semibold transition-all duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, hint, error, ...input }: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const describedBy = [hint ? `${id}-hint` : undefined, error ? `${id}-error` : undefined].filter(Boolean).join(' ') || undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-[rgb(var(--vk-text))]">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-[rgb(var(--vk-text-muted))]">
          {hint}
        </p>
      )}
      <input
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className="min-h-11 w-full min-w-0 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] px-3.5 text-base text-[rgb(var(--vk-text))] shadow-sm transition-colors focus:border-[rgb(var(--vk-accent))] focus:outline-none"
        {...input}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-[rgb(var(--vk-danger-text))]">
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
        className="w-full min-w-0 rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] px-3 py-2 text-base text-[rgb(var(--vk-text))] shadow-sm transition-colors focus:border-[rgb(var(--vk-accent))] dark:focus:border-[rgb(var(--vk-accent))]"
        {...input}
      />
    </div>
  )
}

export function Card({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-3 rounded-[var(--vk-radius)] border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface))] p-5 shadow-[var(--vk-shadow)] ${className}`}>
      {title && <h2 className="text-lg font-bold tracking-tight text-[rgb(var(--vk-text))]">{title}</h2>}
      {children}
    </section>
  )
}

/** Tokenised callout for warnings that need the visitor's attention. Colour is never the only signal: callers always include text. */
export function Alert({ tone = 'warning', children, className = '' }: { tone?: 'warning' | 'danger'; children: ReactNode; className?: string }) {
  const tones = {
    warning: 'border-[rgb(var(--vk-warning-border))] bg-[rgb(var(--vk-warning-surface))] text-[rgb(var(--vk-warning-text))]',
    danger: 'border-[rgb(var(--vk-danger))] bg-[rgb(var(--vk-surface-2))] text-[rgb(var(--vk-danger-text))]',
  }
  return (
    <div role="status" className={`flex flex-col gap-2 rounded-[var(--vk-radius)] border p-4 shadow-sm ${tones[tone]} ${className}`}>
      {children}
    </div>
  )
}

export function Toggle({ label, ...input }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-[rgb(var(--vk-text))]">
      <input type="checkbox" className="h-6 w-6 shrink-0 accent-[rgb(var(--vk-accent))]" {...input} />
      <span>{label}</span>
    </label>
  )
}

const SEGMENT_COLORS = ['bg-red-700', 'bg-orange-700', 'bg-yellow-700', 'bg-green-700', 'bg-emerald-700']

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
        {SEGMENT_COLORS.map((color, i) => (
          <span key={color} className={`h-2 flex-1 rounded-full ${i <= level ? color : 'bg-[rgb(var(--vk-border))]'}`} />
        ))}
      </div>
      <p className="text-sm">
        {strength ? (
          <>
            <strong>{strength.label}.</strong> A fast attacker with a stolen copy could guess it {strength.crackTime}.
            {strength.hint ? ` ${strength.hint}` : ''}
          </>
        ) : (
          'Type a password to see how strong it is.'
        )}
      </p>
    </div>
  )
}

export function EmptyState({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[var(--vk-radius)] border border-dashed border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-6 text-center text-[rgb(var(--vk-text-muted))] ${className}`}>
      {children}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-[rgb(var(--vk-surface-2))] ${className}`} />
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
  const text = state === 'saving' ? 'Saving…' : state === 'error' ? 'Not saved — try again.' : 'All changes saved.'
  return (
    <p role="status" aria-live="polite" className={`text-sm font-medium ${state === 'error' ? 'text-[rgb(var(--vk-danger-text))]' : 'text-[rgb(var(--vk-text-muted))]'}`}>
      {text}
    </p>
  )
}

/** Polite status message. The caller controls how long it stays visible. */
export function Toast({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[rgb(var(--vk-text))] px-4 py-2 text-sm text-[rgb(var(--vk-bg))] shadow-lg">
      {children}
    </div>
  )
}

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // A new screen replaces the one that had focus. Moving focus to its heading tells screen readers where they are
  // and keeps keyboard users from being dropped back at the top of the page.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <h1 ref={heading} tabIndex={-1} className="text-[32px] font-bold leading-tight tracking-tight text-[rgb(var(--vk-text))] focus:outline-none">
        {title}
      </h1>
      {children}
    </section>
  )
}
