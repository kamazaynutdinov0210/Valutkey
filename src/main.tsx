import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { initInstall } from './pwa/install'
import { initServiceWorker } from './pwa/updates'
import { initTrustedTypes } from './security/trustedTypes'
import { secretClipboard } from './ui/clipboard'
import { lockVault } from './ui/lock'
import { App } from './ui/App'
import { applyMotion, forgetOldTheme, getReduceMotion } from './ui/prefs'
import { session } from './vault/instance'
import { setRemoteLockCleanup } from './vault/lockHooks'
import './index.css'

forgetOldTheme()
applyMotion(getReduceMotion())
setRemoteLockCleanup(() => void secretClipboard().clearNow())

window.vaultkeyDesktop?.onLock(() => { if (session.getState().status === 'unlocked') lockVault(); else void secretClipboard().clearNow() })

initTrustedTypes() // before Workbox registers /sw.js from a string
initInstall() // must run early: the browser fires its install event only once
initServiceWorker()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing #root element')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
