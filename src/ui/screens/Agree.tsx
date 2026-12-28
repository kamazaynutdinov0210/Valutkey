import { useState, type FormEvent } from 'react'
import { AGE_STATEMENT, TERMS_STATEMENT } from '../../legal'
import { Alert, Button, Toggle } from '../components'
import { EraseBanner } from '../erase/EraseBanner'
import { LegalLinks } from '../Legal'
import { AuthLayout } from '../shell/AuthLayout'

/** The first screen on a device without a vault. Both boxes start empty: agreeing is something a person does. */
export function Agree({ onAgree }: { onAgree: () => void }) {
  const [adult, setAdult] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (adult && agreed) onAgree()
  }
  return (
    <AuthLayout title="Before you start" subtitle="Two things to confirm. VaultKey asks this once.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <EraseBanner />
        <Alert role="note">
          <p className="font-bold">Beta, not independently audited</p>
          <p>Nobody can reset a lost master password for you, and we hold no copy of your vault. Keep your recovery key and a backup.</p>
        </Alert>
        <LegalLinks licences={false} />
        <Toggle label={AGE_STATEMENT} checked={adult} onChange={(e) => setAdult(e.target.checked)} />
        <Toggle label={TERMS_STATEMENT} checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <Button type="submit" disabled={!adult || !agreed} className="w-full">Continue</Button>
        <p className="text-sm text-muted-foreground">Your answer stays on this device. VaultKey does not ask for your name or date of birth. If you don’t agree, close VaultKey. Nothing has been saved.</p>
      </form>
    </AuthLayout>
  )
}
