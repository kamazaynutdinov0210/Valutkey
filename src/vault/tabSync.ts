export type TabSyncMessage =
  | { type: 'vault-changed'; vaultId: string }
  | { type: 'header-changed'; vaultId: string }
  | { type: 'locked'; vaultId: string }
  | { type: 'update-applying'; vaultId: string }
  | { type: 'erased' }

const CHANNEL = 'vaultkey-session'

export function createTabSync(onMessage: (msg: TabSyncMessage) => void): { publish: (msg: TabSyncMessage) => void; close: () => void } {
  let channel: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(CHANNEL)
  } catch {
    channel = null
  }
  if (channel) {
    channel.onmessage = (ev) => {
      const msg = ev.data as TabSyncMessage
      if (msg && typeof msg.type === 'string') onMessage(msg)
    }
  }
  return {
    publish: (msg) => {
      try { channel?.postMessage(msg) } catch { /* ignore */ }
    },
    close: () => { try { channel?.close() } catch { /* ignore */ } },
  }
}