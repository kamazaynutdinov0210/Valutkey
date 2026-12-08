import { useEffect, useRef } from 'react'
import { retryErase } from '../../erase/controller'
import { eraseStore, eraseStageLabel, type EraseUiState } from '../../erase/eraseStore'
import { useStore } from '../hooks'
import { Button } from '../components'

export function EraseScreen({ state }: { state: Extract<EraseUiState, { status: 'running' | 'failed' }> }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const isRunning = state.status === 'running'
  const failedChecks = state.status === 'failed' ? state.verification?.checks.filter((check) => !check.ok) ?? [] : []
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [state.status])

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-5 px-5 py-10">
      <div role={isRunning ? 'status' : 'alert'} aria-live={isRunning ? 'polite' : 'assertive'} aria-busy={isRunning} className="flex flex-col gap-3">
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight focus:outline-none">
          {isRunning ? 'Erasing this device…' : 'The erase did not finish'}
        </h1>
        {isRunning ? (
          <>
            <p>Keep this tab open. VaultKey is removing its saved data and checking that nothing is left.</p>
            <p className="text-sm font-medium text-[rgb(var(--vk-text-muted))]" data-testid="erase-stage">
              {eraseStageLabel(state.stage)}
            </p>
          </>
        ) : (
          <>
            <p>{state.message}</p>
            {failedChecks.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[rgb(var(--vk-text-muted))]">
                {failedChecks.map((check) => (
                  <li key={check.name}>
                    {check.name}
                    {check.detail ? `: ${check.detail}` : ''}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void retryErase()}>Try again</Button>
            </div>
            <details className="rounded-xl border border-[rgb(var(--vk-border))] bg-[rgb(var(--vk-surface-2))] p-3 text-sm">
              <summary className="min-h-11 cursor-pointer py-1 font-semibold">Clear this site’s data manually</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[rgb(var(--vk-text-muted))]">
                <li>Open your browser’s settings for this site (usually the icon next to the address).</li>
                <li>Choose “Clear data”, “Delete site data” or “Forget this site”. Pick every category offered.</li>
                <li>Close every VaultKey tab, then open VaultKey again.</li>
              </ol>
              <p className="mt-2">This removes all VaultKey data saved by this browser. It cannot remove backup files, cloud copies or passkeys stored by your device.</p>
            </details>
          </>
        )}
      </div>
    </main>
  )
}

/** Kept in one place so every erase screen reads the same store. */
export function useEraseState() {
  return useStore(eraseStore)
}
