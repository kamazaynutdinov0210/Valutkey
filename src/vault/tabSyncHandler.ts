import type { Session, SessionState } from './session'
import type { TabSyncMessage } from './tabSync'

/** A tab needs state inspection, locking, and header reload to react to another tab. */
export type TabSyncSession = Pick<Session, 'getState' | 'lock' | 'init'>

export interface TabSyncHandlerDeps {
  /** UI cleanup such as clipboard wiping; called before every remote lock. */
  onRemoteLock?: () => void
}

/**
 * A whole-vault replacement must lock every tab, including tabs still open on the
 * old vault id. Other messages are scoped to the vault they describe.
 */
export function handleTabMessage(session: TabSyncSession, msg: TabSyncMessage, deps: TabSyncHandlerDeps = {}): void {
  const lock = () => {
    deps.onRemoteLock?.()
    session.lock()
  }
  if (msg.type === 'vault-changed') {
    if (session.getState().status === 'unlocked') lock()
    void session.init().catch(() => undefined) // pick up the new header before the next unlock
    return
  }
  const state: SessionState = session.getState()
  if (state.status === 'unlocked' && msg.vaultId === state.header.vaultId) lock()
}
