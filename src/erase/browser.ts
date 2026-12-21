import { clearAppCaches, unregisterServiceWorkers } from '../pwa/erase'
import { secretClipboard } from '../ui/clipboard'
import { session } from '../vault/instance'
import {
  eraseVaultStorage,
  idbHeaderStorage,
  idbRecordStorage,
  readMetaKeys,
  vaultDatabaseExists,
} from '../vault/storage'
import { markEraseCompleted } from './completion'
import type { EraseDeps, EraseStage } from './engine'
import { clearEraseMarker, readEraseMarker, writeEraseMarker } from './marker'
import { verifyEraseEvidence, type EraseEvidence } from './verify'

/** Present only in the Playwright build. The production build removes this branch. */
const e2eFault = __VAULTKEY_E2E__
  ? async (stage: EraseStage): Promise<void> => {
      const hook = (globalThis as { __vaultkeyEraseFault?: (stage: EraseStage) => void | Promise<void> }).__vaultkeyEraseFault
      if (hook) await hook(stage)
    }
  : undefined

async function evidence(): Promise<EraseEvidence> {
  const databaseExists = await vaultDatabaseExists()
  const canReadDatabase = databaseExists !== false
  const header = canReadDatabase ? await idbHeaderStorage.load() : null
  const records = canReadDatabase ? await idbRecordStorage.all() : []
  const metaKeys = canReadDatabase ? (await readMetaKeys()).map(String) : []
  const cacheKeys = typeof caches === 'undefined' ? [] : await caches.keys()
  const serviceWorkerCount =
    typeof navigator === 'undefined' || !('serviceWorker' in navigator)
      ? 0
      : (await navigator.serviceWorker.getRegistrations()).length
  return {
    databaseExists,
    headerPresent: header !== null,
    recordCount: records.length,
    metaKeys,
    localStorageKeys: Object.keys(localStorage),
    sessionStorageKeys: Object.keys(sessionStorage),
    cacheKeys,
    serviceWorkerCount,
  }
}

function cleanUrl(): void {
  try {
    history.replaceState(null, '', '/')
  } catch {
    /* the app does not use the URL for state */
  }
}

export function browserEraseDeps(): EraseDeps {
  return {
    now: Date.now,
    version: __VAULTKEY_VERSION__,
    marker: {
      read: () => readEraseMarker(),
      write: (marker) => writeEraseMarker(marker),
      clear: () => clearEraseMarker(),
    },
    lock: () => session.lock(),
    clearClipboard: () => secretClipboard().clearNow(),
    clearLocalStorage: () => localStorage.clear(),
    clearSessionStorage: () => sessionStorage.clear(),
    eraseVaultStorage,
    clearCaches: clearAppCaches,
    unregisterServiceWorkers,
    resetSession: () => session.init(),
    verify: async () => {
      let found = await evidence()
      // Another tab may have re-created an empty database after the cleanup step. Delete it once more.
      if (found.databaseExists === true && !found.headerPresent && found.recordCount === 0 && found.metaKeys.length === 0) {
        await eraseVaultStorage().catch(() => undefined)
        found = await evidence()
      }
      return verifyEraseEvidence(found)
    },
    markCompleted: () => markEraseCompleted(),
    cleanUrl,
    fault: e2eFault,
  }
}
