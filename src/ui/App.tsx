import { useEffect, useState } from 'react'
import { runErase } from '../erase/controller'
import { eraseStore } from '../erase/eraseStore'
import { readEraseMarker } from '../erase/marker'
import { erasedElsewhereStore } from '../erase/remoteStore'
import { session } from '../vault/instance'
import { useSessionState, useStore } from './hooks'
import { ClipboardToast } from './ClipboardToast'
import { ErasedElsewhere } from './erase/ErasedElsewhere'
import { EraseScreen } from './erase/EraseScreen'
import { HelpButton, HelpPanel } from './Help'
import { LEGAL_VERSION } from '../legal'
import { isDesktop } from '../config'
import { getAgreedTerms, setAgreedTerms } from './prefs'
import { Agree } from './screens/Agree'
import { Setup } from './screens/Setup'
import { UpdateBanner } from './UpdateBanner'
import { Shell } from './shell/Shell'
import { Unlock } from './screens/Unlock'

export function App() {
  const state = useSessionState()
  const erase = useStore(eraseStore)
  const erasedElsewhere = useStore(erasedElsewhereStore)
  const [failed, setFailed] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    const start = async () => {
      try {
        // A marker means an erase was interrupted. Finish it before showing any vault state.
        if (readEraseMarker()) {
          await runErase('resume')
          return
        }
        await session.init()
      } catch {
        if (!cancelled) setFailed(true)
      }
    }
    void start()
    return () => {
      cancelled = true
    }
  }, [])

  if (failed) {
    return (
      <>
        <main className="mx-auto flex min-h-svh max-w-xl flex-col gap-4 px-5 py-10">
          <h1 className="text-3xl font-bold">VaultKey can’t save data here</h1>
          <p>
            {isDesktop
              ? 'VaultKey could not open its folder, AppData\\Roaming\\VaultKey in your user folder. Check that the disk is not full and that you may write there, then start VaultKey again.'
              : 'Your browser is blocking local storage, which is often the case in private or incognito windows. Open VaultKey in a normal window and try again.'}
          </p>
        </main>
        <HelpButton onClick={() => setHelpOpen(true)} />
        <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
      </>
    )
  }

  const eraseBusy = erase.status === 'running' || erase.status === 'failed'
  return (
    <>
      <UpdateBanner />
      {eraseBusy ? (
        <EraseScreen state={erase} />
      ) : erasedElsewhere ? (
        <ErasedElsewhere />
      ) : (
        <Screens status={state.status} onHelp={() => setHelpOpen(true)} />
      )}
      <ClipboardToast />
      {/* Once the vault is open, Help is in the navigation, where it covers nothing. */}
      {(state.status !== 'unlocked' || eraseBusy || erasedElsewhere) && <HelpButton onClick={() => setHelpOpen(true)} />}
      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  )
}

/** Age and terms come before a vault is made or restored. Someone who has a vault is never kept out of it. */
function FirstStart() {
  const [agreed, setAgreed] = useState(() => getAgreedTerms() === LEGAL_VERSION)
  return agreed ? <Setup /> : <Agree onAgree={() => { setAgreedTerms(LEGAL_VERSION); setAgreed(true) }} />
}

function Screens({ status, onHelp }: { status: ReturnType<typeof useSessionState>['status']; onHelp: () => void }) {
  switch (status) {
    case 'loading':
      return (
        <main aria-busy="true" className="grid min-h-svh place-items-center">
          <p>Loading…</p>
        </main>
      )
    case 'no-vault':
      return <FirstStart />
    case 'locked':
      return <Unlock />
    case 'unlocked':
      return <Shell onHelp={onHelp} />
  }
}
