import { argon2Worker } from '../crypto/argon2Client'
import { createSession } from './session'
import { createTabSync } from './tabSync'
import type { TabSyncMessage } from './tabSync'
import { idbHeaderStorage, idbRecordStorage, idbVaultReplacer, writeMeta } from './storage'

async function scrubDeviceBindings(): Promise<void> {
  await Promise.allSettled([
    writeMeta('deviceUnlock', null),
    writeMeta('syncState', null),
    writeMeta('syncHandle', null),
    writeMeta('reminderHint', null),
    writeMeta('lastBackgroundDay', null),
  ])
}

let sessionRef: ReturnType<typeof createSession>
const tabSync = createTabSync((msg: TabSyncMessage) => {
  const s = sessionRef.getState()
  if (s.status === 'unlocked' && msg.vaultId !== s.header.vaultId) return
  if (s.status === 'unlocked') sessionRef.lock()
})
sessionRef = createSession({
  argon2: argon2Worker,
  storage: idbHeaderStorage,
  records: idbRecordStorage,
  replacer: idbVaultReplacer,
  scrubDeviceBindings,
  tabSync,
})
export const session = sessionRef
