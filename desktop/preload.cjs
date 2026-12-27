// The only bridge between the page and the computer. It carries no vault data in either direction.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('vaultkeyDesktop', {
  /** Empties the clipboard, also while another window is in front. The page may not do that itself. */
  clearClipboard: () => ipcRenderer.invoke('clear-clipboard'),
  /** Calls `lock` when Windows locks or sleeps, and before VaultKey closes. */
  onLock: (lock) => ipcRenderer.on('lock', () => { lock(); ipcRenderer.send('locked') }),
})
