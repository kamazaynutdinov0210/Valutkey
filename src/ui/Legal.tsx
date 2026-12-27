import { useEffect, useState } from 'react'
import { isDesktop } from '../config'
import { LEGAL_DATE, privacy, terms, type LegalSection } from '../legal'
import { Button } from './components'
import { Dialog } from './Dialog'

export type LegalText = 'terms' | 'privacy' | 'licences'
const TITLES: Record<LegalText, string> = { terms: 'Terms of use', privacy: 'Privacy notice', licences: 'Open-source licences' }
const place = isDesktop ? 'app' : 'site'

function Sections({ all }: { all: LegalSection[] }) {
  return (
    <>
      <p className="text-sm text-muted-foreground">Version of {LEGAL_DATE}.</p>
      {all.map(({ title, text, list }) => (
        <section key={title} className="flex flex-col gap-1.5">
          <h3 className="font-semibold">{title}</h3>
          {text?.map((t) => <p key={t} className="text-sm text-muted-foreground">{t}</p>)}
          {list && <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{list.map((t) => <li key={t}>{t}</li>)}</ul>}
        </section>
      ))}
    </>
  )
}

/** The licences of everything built into VaultKey. A file beside the page, so it does not weigh on every start. */
function Licences() {
  const [text, setText] = useState('Loading…')
  useEffect(() => {
    void fetch('/licenses.txt').then((r) => (r.ok ? r.text() : Promise.reject(new Error('missing')))).then(setText).catch(() => setText('The list could not be opened. It is also in the file licenses.txt, next to the program.'))
  }, [])
  return <pre className="whitespace-pre-wrap font-sans text-sm text-muted-foreground [overflow-wrap:anywhere]">{text}</pre>
}

function LegalDialog({ show, onClose }: { show: LegalText | null; onClose: () => void }) {
  return (
    <Dialog open={show !== null} onClose={onClose} label={show ? TITLES[show] : undefined}>
      {show && (
        <div className="flex max-h-[80svh] w-[42rem] max-w-full flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight">{TITLES[show]}</h2>
            <Button data-autofocus variant="secondary" onClick={onClose}>Close</Button>
          </div>
          {/* Can be scrolled with the keyboard, because there is nothing inside to move the focus to. */}
          <div role="region" aria-label={`${TITLES[show]}, text`} tabIndex={0} className="-mx-2 flex min-h-0 flex-col gap-4 overflow-y-auto px-2 py-1">
            {show === 'licences' ? <Licences /> : <Sections all={show === 'terms' ? terms(place) : privacy(place)} />}
          </div>
        </div>
      )}
    </Dialog>
  )
}

/** Buttons that open the legal texts inside VaultKey, so reading them never needs the internet. */
export function LegalLinks({ licences = isDesktop }: { licences?: boolean }) {
  const [show, setShow] = useState<LegalText | null>(null)
  return (
    <div className="flex flex-wrap gap-2">
      {(['terms', 'privacy', ...(licences ? ['licences'] : [])] as LegalText[]).map((t) => <Button key={t} variant="secondary" onClick={() => setShow(t)}>{TITLES[t]}</Button>)}
      <LegalDialog show={show} onClose={() => setShow(null)} />
    </div>
  )
}
