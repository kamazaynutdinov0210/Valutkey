import { useState, type FormEvent } from 'react'
import { generate, type GeneratorSettings } from '../../generator'
import { EntryError, hasPassword, ITEM_TYPES, ITEM_TYPE_LABELS, itemType, parseTagText, ROTATION_MAX, type CustomField, type Entry, type ItemType, type RotationUnit } from '../../vault/entry'
import { fieldsForForm, TOTP_FIELD } from '../../vault/itemFields'
import { parseTotp } from '../../vault/totp'
import { Button, Card, Field, Icon, Screen, StrengthMeter, TextArea, Toggle } from '../components'
import { GeneratorOptions, ModeSwitch } from '../GeneratorOptions'
import { useStrength } from '../hooks'
import type { VaultApi } from '../useVault'
import { ExtraFields, PresetFields, type FieldRow } from './FieldEditor'
import { TYPE_SHAPES } from './ItemIcon'

interface Props {
  vault: VaultApi
  entry?: Entry
  /** The password style a new item starts with. */
  newGenerator: GeneratorSettings
  onCancel: () => void
  onSaved: (entry: Entry) => void
}

const PRIVATE = { autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } as const

const toRows = (type: ItemType, fields: CustomField[]): FieldRow[] => fieldsForForm(type, fields).map((f, i) => ({ ...f, id: i }))
const TITLE_HINTS: Record<ItemType, string> = {
  login: 'For example: Bank, or Work email.', note: 'For example: Door code.', card: 'For example: Everyday debit card.', identity: 'For example: Passport.', wifi: 'For example: Home.',
}
const FORM_TITLES: Record<ItemType, string> = { login: 'login', note: 'secure note', card: 'card', identity: 'identity', wifi: 'Wi-Fi network' }

export function EntryForm({ vault, entry, newGenerator, onCancel, onSaved }: Props) {
  const [type, setType] = useState<ItemType>(entry ? itemType(entry) : 'login')
  const [rows, setRows] = useState(() => toRows(type, entry?.fields ?? []))
  const [title, setTitle] = useState(entry?.title ?? '')
  const [username, setUsername] = useState(entry?.username ?? '')
  const [url, setUrl] = useState(entry?.url ?? '')
  const [password, setPassword] = useState(entry?.password ?? '')
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [category, setCategory] = useState(entry?.category ?? '')
  const [tagText, setTagText] = useState(entry?.tags.join(', ') ?? '')
  const [generator, setGenerator] = useState<GeneratorSettings>(entry?.generator ?? newGenerator)
  const [remind, setRemind] = useState(Boolean(entry?.rotation))
  const [every, setEvery] = useState(String(entry?.rotation?.every ?? 3))
  const [unit, setUnit] = useState<RotationUnit>(entry?.rotation?.unit ?? 'month')
  const [showPassword, setShowPassword] = useState(false)
  const [showAccount, setShowAccount] = useState(Boolean(entry?.application || entry?.email || entry?.accountStatus))
  const [email, setEmail] = useState(entry?.email ?? '')
  const [application, setApplication] = useState(entry?.application ?? '')
  const [accountStatus, setAccountStatus] = useState<'active' | 'inactive'>(entry?.accountStatus ?? 'active')
  // No icon picker any more: Applications shows a tokenised initial avatar. A legacy
  // stored icon value is passed through untouched so existing entries keep their data.
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const strength = useStrength(password, [title, username].filter(Boolean).join('|'))

  // A type hides the parts it does not use. An existing item still shows them when they hold something.
  const login = type === 'login'
  const withUsername = login || Boolean(entry?.username)
  const withUrl = login || Boolean(entry?.url)
  const withPassword = hasPassword(type) || Boolean(entry?.password)
  const withEmail = type === 'identity' || Boolean(entry?.email && !login)
  const chooseType = (next: ItemType) => {
    setType(next)
    setRows(toRows(next, rows.filter((r) => r.value !== '').map(({ label, value, secret }) => ({ label, value, ...(secret ? { secret } : {}) }))))
  }

  const fill = () => { setPassword(generate(generator).value); setShowPassword(true) }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    // One that came from another app may be of a kind VaultKey can't use. It must not get in the way of other changes.
    const totp = rows.find((r) => r.label === TOTP_FIELD)?.value ?? ''
    if (totp.trim() && !parseTotp(totp) && !entry?.fields?.some((f) => f.label === TOTP_FIELD && f.value === totp)) {
      setError('The one-time code secret can’t be read. Paste the setup key or link from the site, not the 6-digit code.')
      return
    }
    setBusy(true); setError('')
    try {
      const rotation = withPassword && remind ? { every: Number(every), unit } : undefined
      const input = {
        type: entry?.type && type === itemType(entry) ? entry.type : type, // keeps a type only a newer version knows
        fields: rows.map(({ label, value, secret }) => ({ label, value, ...(secret ? { secret } : {}) })),
        title,
        // Nothing typed under one type may stay hidden in an item saved as another.
        username: withUsername ? username : '',
        url: withUrl ? url : '',
        password: withPassword ? password : '',
        email: (login || withEmail) && email.trim() ? email : undefined,
        notes, tags: parseTagText(tagText), generator, rotation, category: category.trim() || undefined, favorite: entry?.favorite,
        application: (login ? application : entry?.application)?.trim() || undefined,
        accountStatus: login ? accountStatus : entry?.accountStatus,
        icon: entry?.icon,
      }
      onSaved(entry ? await vault.update(entry.id, input) : await vault.create(input))
    } catch (e) {
      setError(e instanceof EntryError ? e.message : 'Couldn’t save. Please try again.')
      setBusy(false)
    }
  }

  return (
    <Screen title={`${entry ? 'Edit' : 'Add a'}${!entry && type === 'identity' ? 'n' : ''} ${FORM_TITLES[type]}`}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        {!entry && (
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 text-sm font-semibold">What are you adding?</legend>
            {ITEM_TYPES.map((t) => (
              <label key={t} className="flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface-2 px-4 text-sm font-semibold hover:border-accent has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
                <input type="radio" name="item-type" value={t} checked={type === t} onChange={() => chooseType(t)} className="sr-only" />
                <Icon size={16}>{TYPE_SHAPES[t]}</Icon>{ITEM_TYPE_LABELS[t].one}
              </label>
            ))}
          </fieldset>
        )}

        <Card className="gap-4">
          <Field label="Title" hint={TITLE_HINTS[type]} value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" required autoFocus />
          {withUsername && <Field label="Username or email" value={username} onChange={(e) => setUsername(e.target.value)} {...PRIVATE} />}
          {withUrl && <Field label="Website" hint="Optional." value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" {...PRIVATE} />}
          {withEmail && <Field label="Email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" {...PRIVATE} />}
          {!login && <PresetFields type={type} rows={rows} onChange={setRows} />}
          {type === 'note' && <TextArea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} {...PRIVATE} />}
        </Card>

        {withPassword && <Card title="Password" className="gap-3">
          <Field label="Password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} {...PRIVATE} />
          <div className="flex flex-wrap gap-2">
            <Button className="flex-1" onClick={fill}>Generate</Button>
            <Button variant="secondary" className="flex-1" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</Button>
          </div>
          <StrengthMeter strength={strength} />
          <details className="enter-panel rounded-2xl bg-surface-2 px-4 py-1">
            <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Password style</summary>
            <div className="flex flex-col gap-3 pb-3 pt-1">
              <p className="text-sm text-muted-foreground">These choices are saved with this entry and used the next time a new password is made for it.</p>
              <ModeSwitch settings={generator} onChange={setGenerator} />
              <GeneratorOptions settings={generator} onChange={setGenerator} />
            </div>
          </details>
        </Card>}

        {login && <Card title="One-time codes" className="gap-3">
          <p className="text-sm text-muted-foreground">Optional. If the site also asks for a 6-digit code, VaultKey can show it here. Anyone who opens this vault then has both the password and the code, so use a separate authenticator app for your most important accounts.</p>
          <PresetFields type={type} rows={rows} onChange={setRows} />
        </Card>}

        {withPassword && <Card>
          <fieldset className="flex flex-col gap-3">
            <legend className="text-lg font-semibold">Reminder</legend>
            <Toggle label="Remind me to change this password" checked={remind} onChange={(e) => setRemind(e.target.checked)} />
            {remind && (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-28 flex-1"><Field label="Every" type="number" inputMode="numeric" min={1} max={ROTATION_MAX[unit]} value={every} onChange={(e) => setEvery(e.target.value)} /></div>
                <label className="min-w-32 flex-1 flex flex-col gap-1"><span className="text-sm font-semibold">Unit</span>
                  <select className="select" value={unit} onChange={(e) => setUnit(e.target.value as RotationUnit)}>
                    <option value="day">days</option><option value="week">weeks</option><option value="month">months</option>
                  </select>
                </label>
              </div>
            )}
          </fieldset>
        </Card>}

        <Card title="More fields" className="gap-3">
          <p className="text-sm text-muted-foreground">For anything else, like a security question or a member number.</p>
          <ExtraFields type={type} rows={rows} onChange={setRows} />
        </Card>

        <Card className="gap-4">
          {type !== 'note' && <TextArea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} {...PRIVATE} />}
          <Field label="Category" hint="Optional, like Banking or Work." value={category} onChange={(e) => setCategory(e.target.value)} autoComplete="off" />
          <Field label="Tags" hint="Separate with commas, like: work, banking." value={tagText} onChange={(e) => setTagText(e.target.value)} autoComplete="off" />
        </Card>

        {login && <details open={showAccount} onToggle={(e) => setShowAccount((e.target as HTMLDetailsElement).open)} className="enter-panel rounded-[var(--vk-radius)] bg-surface px-5 py-1 shadow-card">
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Account details</summary>
          <div className="flex flex-col gap-3 pb-3 pt-1">
            <Field label="Application" hint="Optional grouping name." value={application} onChange={(e) => setApplication(e.target.value)} autoComplete="off" list="app-list" />
            <datalist id="app-list">{[...new Set(vault.entries.map((e) => e.application).filter(Boolean))].map((a) => <option key={a} value={a!} />)}</datalist>
            <Field label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            <label className="flex flex-col gap-1"><span className="font-medium">Account status</span>
              <select className="select" value={accountStatus} onChange={(e) => setAccountStatus(e.target.value as 'active' | 'inactive')}>
                <option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
            </label>
          </div>
        </details>}

        {error && <p role="alert" className="font-medium text-dangertext">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy} className="flex-1">{busy ? 'Saving…' : 'Save'}</Button>
          <Button variant="secondary" disabled={busy} onClick={onCancel} className="flex-1">Cancel</Button>
        </div>
      </form>
    </Screen>
  )
}
