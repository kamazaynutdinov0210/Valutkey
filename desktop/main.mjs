// VaultKey as a program for Windows. It shows the files that are packed inside it and never goes online.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, powerMonitor, session, shell } from 'electron'

/** The vault is stored under this name, so it must never change. Nothing answers to it outside this program. */
const ORIGIN = 'https://vaultkey.localhost'
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'app')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }
const ALLOWED = new Set(['clipboard-sanitized-write', 'notifications', 'fileSystem', 'persistent-storage'])
const BACKGROUND = '#08100c'

// A way for another program to look inside a running VaultKey. Development builds keep it, for the tests.
if (app.isPackaged && ['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address'].some((s) => app.commandLine.hasSwitch(s))) app.exit(1)
// No name is ever looked up, so even a mistake in this program could not reach the internet.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND')
app.setAppUserModelId('com.kamazay.vaultkey')
// Always, in the packed program. A container that runs the tests as root cannot, and says so with this switch.
if (app.isPackaged || !app.commandLine.hasSwitch('no-sandbox')) app.enableSandbox()
nativeTheme.themeSource = 'dark'

/** Every file that may be shown, by its address. Anything else does not exist, whatever the address looks like. */
const files = new Map(readdirSync(ROOT, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => {
  const path = join(f.parentPath, f.name)
  return [`/${relative(ROOT, path).split(sep).join('/')}`, path]
}))
const headers = JSON.parse(readFileSync(join(ROOT, 'headers.json'), 'utf8'))

function answer(request) {
  const { origin, pathname } = new URL(request.url)
  const path = files.get(pathname === '/' ? '/index.html' : pathname)
  if (origin !== ORIGIN || !path || request.method !== 'GET') return new Response(null, { status: 404 })
  return new Response(readFileSync(path), { headers: { ...headers, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' } })
}

/** Websites saved in items, and the links to GitHub, open in the person's own browser. */
function openOutside(url) {
  if (/^https?:\/\//i.test(url) && new URL(url).origin !== ORIGIN) void shell.openExternal(url)
}

/** Backups and exports go to the Downloads folder, under a new name if that one is taken, so nothing is ever overwritten. */
function saveDownload(event, item) {
  const name = basename(item.getFilename())
  const end = extname(name)
  let path = join(app.getPath('downloads'), name)
  for (let n = 2; existsSync(path); n++) path = join(app.getPath('downloads'), `${name.slice(0, name.length - end.length)} (${n})${end}`)
  item.setSavePath(path)
  item.once('done', (e, state) => {
    if (state !== 'completed') dialog.showErrorBox('The file was not saved', `VaultKey could not write ${path}. Check that the disk is not full, then save it again.`)
  })
}

const isOurs = (url) => URL.canParse(url) && new URL(url).origin === ORIGIN
let window = null

function open() {
  window = new BrowserWindow({
    title: 'VaultKey', width: 1280, height: 820, minWidth: 420, minHeight: 560, show: false, backgroundColor: BACKGROUND, autoHideMenuBar: true,
    webPreferences: { preload: join(fileURLToPath(new URL('.', import.meta.url)), 'preload.cjs'), contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false, devTools: !app.isPackaged },
  })
  window.once('ready-to-show', () => window?.show())
  window.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' } })
  for (const event of ['will-navigate', 'will-redirect', 'will-frame-navigate']) window.webContents.on(event, (e) => { if (!isOurs(e.url)) e.preventDefault() })
  window.webContents.on('will-attach-webview', (e) => e.preventDefault())

  // Lock first, which also empties the clipboard, and then close.
  let closing = false
  window.on('close', (e) => {
    if (closing || !window) return
    e.preventDefault()
    closing = true
    const finish = () => window?.destroy()
    ipcMain.once('locked', () => setTimeout(finish, 150)) // time to store the last line of the activity list
    setTimeout(finish, 1500) // the page did not answer
    window.webContents.send('lock')
  })
  window.on('closed', () => { window = null })
  void window.loadURL(`${ORIGIN}/`)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  // Not awaited here: Electron only becomes ready once this file has been read to its end.
  void app.whenReady().then(ready)
}

async function ready() {
  const own = session.defaultSession
  await own.setProxy({ mode: 'direct' })
  own.setSpellCheckerEnabled(false) // it would fetch a dictionary
  own.on('will-download', saveDownload)
  own.protocol.handle('https', answer)
  own.protocol.handle('http', () => new Response(null, { status: 404 }))
  own.setPermissionRequestHandler((contents, permission, done, { requestingUrl }) => done(ALLOWED.has(permission) && isOurs(requestingUrl)))
  own.setPermissionCheckHandler((contents, permission, origin) => ALLOWED.has(permission) && isOurs(origin))

  ipcMain.handle('clear-clipboard', (e) => { if (isOurs(e.senderFrame?.url ?? '')) return clipboard.clear() })
  for (const event of ['lock-screen', 'suspend']) powerMonitor.on(event, () => window?.webContents.send('lock'))

  // Hidden, and only there for the keys: copy and paste, and larger or smaller text.
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomIn', accelerator: 'CommandOrControl+=', visible: false }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }] },
  ]))
  open()
}
