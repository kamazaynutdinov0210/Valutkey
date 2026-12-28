// Starts the program without any test tool attached and prints what its first screen says. Used by app.spec.ts.
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow } from 'electron'

setInterval(() => {
  const window = BrowserWindow.getAllWindows()[0]
  void window?.webContents.executeJavaScript('document.querySelector("form button[type=submit]") ? document.body.innerText : ""').then((text) => {
    if (!text || !window.isVisible()) return
    process.stdout.write(JSON.stringify({ text }), () => app.exit(0))
  })
}, 200)
await import(pathToFileURL(process.env.VAULTKEY_MAIN).href)
