import { session } from '../vault/instance'
import { recordActivity } from '../security/activityStore'
import { secretClipboard } from './clipboard'

/** Locks the vault and wipes any copied secret from the clipboard. */
export function lockVault(): void {
  void secretClipboard().clearNow()
  const s = session.getState()
  // SEC-001: record manual lock before dropping the key; never break locking.
  if (s.status === 'unlocked') void recordActivity('vault-locked', undefined, s.vaultKey, s.header.vaultId).catch(() => undefined)
  session.lock()
}
