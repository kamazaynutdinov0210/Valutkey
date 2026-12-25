import { useState } from 'react'
import { argon2Worker } from '../../crypto/argon2Client'
import { HASH_ALGORITHMS, HASH_TOOL_NOTICE, hashText, HashToolError, type HashAlgorithm } from '../../tools/hashTool'
import { secretClipboard } from '../clipboard'
import { Alert, Button, Field } from '../components'

export function HashTool() {
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>('sha256')
  const [text, setText] = useState('')
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const note = HASH_ALGORITHMS.find((a) => a.id === algorithm)?.note

  const run = async () => {
    setBusy(true); setMessage(''); setResult('')
    try { setResult(await hashText(text, algorithm, argon2Worker)) }
    catch (e) { setMessage(e instanceof HashToolError ? e.message : 'That didn’t work. Please try again.') }
    finally { setBusy(false) }
  }
  const copy = async () => {
    try { await secretClipboard().copy(result); setMessage('Copied.') }
    catch { setMessage('Couldn’t copy. Select the text and copy it yourself.') }
  }

  return (
    <details className="rounded-[var(--vk-radius)] bg-surface shadow-card">
      <summary className="min-h-11 cursor-pointer px-5 py-4 text-lg font-bold tracking-tight">Hash some text <span className="text-sm text-muted-foreground">(advanced)</span></summary>
      <div className="flex flex-col gap-3 px-5 pb-5">
        <Alert role="note"><p>{HASH_TOOL_NOTICE}</p></Alert>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Method</span>
          <select className="select" value={algorithm}
            onChange={(e) => { setAlgorithm(e.target.value as HashAlgorithm); setResult(''); setMessage('') }}>
            {HASH_ALGORITHMS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">{note}</p>
        <Field label="Text to hash" type="password" value={text} onChange={(e) => { setText(e.target.value); setResult('') }} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <Button onClick={() => void run()} disabled={busy} className="self-start">{busy ? 'Working…' : 'Hash it'}</Button>
        {result && (
          <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-4">
            <p data-testid="hash-result" className="break-all font-mono text-sm">{result}</p>
            <Button variant="secondary" onClick={() => void copy()} className="self-start">Copy result</Button>
          </div>
        )}
        <p role="status" aria-live="polite" className="min-h-5 text-sm">{message}</p>
      </div>
    </details>
  )
}
