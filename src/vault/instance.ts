import { argon2Worker } from '../crypto/argon2Client'
import { erasedElsewhereStore } from '../erase/remoteStore'
import { createSession } from './session'
import { runRemoteLockCleanup } from './lockHooks'
import { createTabSync } from './tabSync'
import { handleTabMessage } from './tabSyncHandler'
import { guardedSaveHeader, idbHeaderStorage, idbRecordStorage, idbVaultReplacer, writeMeta } from './storage'

async function scrubDeviceBindings(): Promise<void> {
  await Promise.allSettled([
    writeMeta('deviceUnlock', null),
    writeMeta('syncState', null),
    writeMeta('syncHandle', null),
    writeMeta('reminderHint', null),
    writeMeta('lastBackgroundDay', null),
  ])
}

const tabSync = createTabSync((msg) =>
  handleTabMessage(sessionRef, msg, {
    onRemoteLock: runRemoteLockCleanup,
    onRemoteErase: () => erasedElsewhereStore.set(true),
  }),
)

const sessionRef = createSession({
  argon2: argon2Worker,
  storage: idbHeaderStorage,
  guardedSaveHeader,
  records: idbRecordStorage,
  replacer: idbVaultReplacer,
  scrubDeviceBindings,
  tabSync,
})

export const session = sessionRef
export { tabSync }

/** Tells other tabs for this origin that the device vault was erased. */
export function notifyDeviceErased(): void {
  tabSync.publish({ type: 'erased' })
}
