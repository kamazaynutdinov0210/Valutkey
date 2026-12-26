import { useState } from 'react'
import { generate, rateGenerated, type GeneratorSettings } from '../../generator'
import { Button, Card, CopyButton, Field, Icon, REFRESH, Screen, Secret, StrengthMeter, Toggle } from '../components'
import { secretClipboard } from '../clipboard'
import { GeneratorOptions, ModeSwitch } from '../GeneratorOptions'
import { useStrength } from '../hooks'
import { ShieldOnStand } from '../shell/Shield'
import { HashTool } from './HashTool'

export function Generator({ initial }: { initial: GeneratorSettings }) {
  const [state, setState] = useState(() => ({ settings: initial, secret: generate(initial).value }))
  const [note, setNote] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [showHistory, setShowHistory] = useState<Record<number, boolean>>({})
  const { settings, secret } = state

  const apply = (next: GeneratorSettings) => {
    setHistory((prev) => [state.secret, ...prev].slice(0, 5))
    setState({ settings: next, secret: generate(next).value })
    setNote('')
  }
  const copy = async (value: string) => {
    try { await secretClipboard().copy(value); return true }
    catch { setNote('Couldn’t copy. Select the text and copy it yourself.'); return false }
  }

  return (
    <Screen title="Generator" wide note="Made on this device, from the browser’s own source of randomness.">
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="lit !gap-5 sm:!p-6">
          <ModeSwitch settings={settings} onChange={apply} />
          {/* Tall enough for the usual lengths, so the buttons stay put while the length changes. */}
          <div className="flex min-h-40 items-center rounded-2xl bg-field p-5 sm:p-6">
            <p data-testid="generated" className="w-full break-all text-center font-mono text-[26px] leading-relaxed sm:text-[32px]"><Secret value={secret} /></p>
          </div>
          <StrengthMeter strength={rateGenerated(settings)} />
          <div className="flex flex-wrap gap-2">
            <Button className="refresh min-h-12 flex-1" onClick={() => apply(settings)}><Icon size={18}>{REFRESH}</Icon>Generate new</Button>
            <CopyButton variant="secondary" className="min-h-12 flex-1" onCopy={() => copy(secret)} />
          </div>
          <p role="status" aria-live="polite" className="text-sm empty:-mt-5">{note}</p>
          <details open>
            <summary className="min-h-11 cursor-pointer py-2.5 font-bold tracking-tight">Options</summary>
            <GeneratorOptions settings={settings} onChange={apply} />
          </details>
        </Card>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col items-center gap-4 py-2 text-center">
            <ShieldOnStand className="w-[min(100%,21rem)]" />
            <p className="text-balance text-2xl font-bold leading-tight tracking-tight">One account,<br />one password.</p>
            <p className="max-w-[19rem] text-pretty text-muted-foreground">With a different one everywhere, a leak at one site does not open the others.</p>
          </div>
      {history.length > 0 && (
        <Card title="Recently generated (this session)">
          <p className="text-sm text-muted-foreground">Kept in memory only. It is cleared when you lock or close VaultKey.</p>
          <ul className="flex flex-col gap-2">
            {history.map((value, i) => (
              <li key={`${value}-${i}`} className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface-2 p-4">
                <span className="min-w-0 flex-1 break-all font-mono">{showHistory[i] ? <Secret value={value} /> : '••••••••••'}</span>
                <Button variant="secondary" onClick={() => setShowHistory((s) => ({ ...s, [i]: !s[i] }))}>{showHistory[i] ? 'Hide' : 'Reveal'}</Button>
                <CopyButton variant="secondary" aria-label="Copy saved password" onCopy={() => copy(value)} />
              </li>
            ))}
          </ul>
        </Card>
      )}
          <CheckOwn />
          <HashTool />
        </div>
      </div>
    </Screen>
  )
}

function CheckOwn() {
  const [typed, setTyped] = useState('')
  const [show, setShow] = useState(false)
  const strength = useStrength(typed)
  return (
    <details className="rounded-[var(--vk-radius)] bg-surface shadow-card">
      <summary className="min-h-11 cursor-pointer px-5 py-4 text-lg font-bold tracking-tight">Check a password</summary>
      <div className="flex flex-col gap-3 px-5 pb-5">
        <Field label="Your password" hint="It is checked on this device only and never saved." type={show ? 'text' : 'password'} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <Toggle label="Show what I type" checked={show} onChange={(e) => setShow(e.target.checked)} />
        <StrengthMeter strength={strength} />
      </div>
    </details>
  )
}
