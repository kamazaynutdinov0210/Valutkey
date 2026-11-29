import type { Session, SessionState } from './session'
import type { TabSyncMessage } from './tabSync'

/** A tab needs state inspection, locking, and header reload to react to another tab. */
export type TabSyncSession = Pick<Session, 'getState' | 'lock' | 'init'>

/**
 * A whole-vault replacement must lock every tab, including tabs still open on the
 * old vault id. Other messages are scoped to the vault they describe.
 */
export function handleTabMessage(session: TabSyncSession, msg: TabSyncMessage): void {
  if (msg.type === 'vault-changed') {
    if (session.getState().status === 'unlocked') session.lock()
    void session.init().catch(() => undefined) // pick up the new header before the next unlock
    return
  }
  const state: SessionState = session.getState()
  if (state.status === 'unlocked' && msg.vaultId === state.header.vaultId) session.lock()
}
