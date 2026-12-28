import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { agree, fillNewVault, lockNow, MASTER, tab, unlock } from '../e2e/helpers'

const desktop = join(import.meta.dirname, '../../desktop')
const executablePath = createRequire(join(desktop, 'package.json'))('electron') as string
/** The packed program instead of the source folder, to test exactly what is inside the .exe. */
const target = process.env.DESKTOP_APP ?? desktop

// Playwright's own helper, which holds the program back until the test is connected. Playwright only adds it by itself
// when Electron is installed next to it; without it a window that opens quickly can leave the launch waiting forever.
const hold = join(dirname(createRequire(import.meta.url).resolve('playwright-core/package.json')), 'lib/server/electron/loader.js')
const launch = (home: string) =>
  _electron.launch({ executablePath, args: ['-r', hold, target, `--user-data-dir=${home}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])] })

const newHome = () => mkdtempSync(join(tmpdir(), 'vaultkey-test-'))
async function start(home = newHome()): Promise<{ app: ElectronApplication; page: Page; home: string }> {
  mkdirSync(join(home, 'dl'), { recursive: true })
  // While it attaches, Playwright now and then freezes the very first page, so a frozen start is done again.
  // That the program itself opens every time is what the first test checks, without Playwright in the way.
  for (let attempt = 1; ; attempt++) {
    const app = await launch(home)
    await app.evaluate(({ app }, path) => app.setPath('downloads', path), join(home, 'dl'))
    const page = await app.firstWindow()
    const loaded = await page.locator('form').first().waitFor({ timeout: 5000 }).then(() => true, () => false)
    if (loaded || attempt === 4) return { app, page, home }
    const ended = app.waitForEvent('close')
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
    await ended
  }
}

test('it opens every time, with nothing attached to it', () => {
  for (let i = 0; i < 5; i++) {
    const out = execFileSync(executablePath, [join(import.meta.dirname, 'plain-start.mjs'), `--user-data-dir=${newHome()}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
      { env: { ...process.env, VAULTKEY_MAIN: resolve(target, 'main.mjs') }, timeout: 20_000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    expect(out).toContain('Before you start')
  }
})

test('the first start asks for age and terms, then makes a vault that is still there next time', async () => {
  const { app, page, home } = await start()
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(e.message))
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.getByRole('button', { name: 'Privacy notice' }).click()
  await expect(page.getByRole('dialog')).toContainText('makes no internet connections')
  await page.keyboard.press('Escape')
  await agree(page)
  await fillNewVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example bank')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()
  await app.close()
  expect(errors).toEqual([])

  const again = await start(home)
  await expect(again.page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
  await unlock(again.page, MASTER)
  await expect(again.page.getByRole('button', { name: /^Example bank/ })).toBeVisible()
  await again.app.close()
  // What is on the disk does not give the item away.
  const files = readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name)))
  for (const secret of ['Example bank', MASTER]) expect(files.some((f) => f.includes(secret) || f.includes(Buffer.from(secret, 'utf16le')))).toBe(false)
})

test('it reads like a program, not like a website', async () => {
  const { app, page } = await start()
  await agree(page)
  await fillNewVault(page)
  const words = async () => (await page.locator('body').innerText()).match(/[^.\n]*\b(this browser|your browser settings|this tab|another tab|home screen|site data|this address|address bar|reload|install vaultkey|app cache|offline worker)\b[^.\n]*/gi) ?? []
  const found: string[] = []
  for (const name of ['Vault', 'Overview', 'Reminders', 'Generator', 'Apps', 'Settings']) {
    await tab(page, name).click()
    found.push(...(await words()))
  }
  await page.getByRole('button', { name: 'Erase all data' }).click()
  found.push(...(await words()))
  await page.keyboard.press('Escape')
  await tab(page, 'Help').click()
  found.push(...(await words()))
  await page.getByRole('button', { name: 'Open-source licences' }).last().click()
  await expect(page.getByRole('dialog', { name: 'Open-source licences' })).toContainText('react-dom')
  expect(found).toEqual([])
  await app.close()
})

test('it cannot reach the internet or this computer, and links open outside', async () => {
  const { app, page } = await start()
  let asked = 0
  const server = createServer((request, response) => { asked++; response.end('hello') }).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  const near = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  const reach = (url: string) => app.evaluate(async ({ BrowserWindow }, url) => {
    // Past the page's own security policy, so this tests the program around it.
    const window = new BrowserWindow({ show: false })
    const result = await window.loadURL(url).then(() => window.webContents.executeJavaScript('document.body.innerText') as Promise<string>, () => 'refused')
    window.destroy()
    return result
  }, url)
  for (const url of [near, 'https://example.com/', 'https://vaultkey.localhost/../main.mjs', 'https://vaultkey.localhost/%2e%2e/main.mjs']) expect(await reach(url), url).not.toMatch(/hello|Example Domain|import/)
  expect(asked).toBe(0)
  server.close()

  await app.evaluate(({ shell }) => { const g = globalThis as { opened?: string[] }; g.opened = []; shell.openExternal = (url: string) => { g.opened!.push(url); return Promise.resolve() } })
  await page.evaluate(() => { for (const url of ['https://example.com/', 'file:///C:/Windows/notepad.exe', 'ms-settings:privacy', 'javascript:alert(1)']) window.open(url) })
  await page.evaluate(() => { location.href = 'https://example.com/' })
  await page.waitForTimeout(300)
  expect(await app.evaluate(() => (globalThis as { opened?: string[] }).opened)).toEqual(['https://example.com/'])
  expect(page.url()).toBe('https://vaultkey.localhost/')
  expect(app.windows()).toHaveLength(1)
  // The page gets the two things it needs and nothing of Node.
  expect(await page.evaluate(() => [Object.keys((window as { vaultkeyDesktop?: object }).vaultkeyDesktop ?? {}).sort(), 'require' in window, 'process' in window])).toEqual([['clearClipboard', 'onLock'], false, false])
  await app.close()
})

test('it locks with the computer, empties the clipboard, and never overwrites a backup', async () => {
  const { app, page, home } = await start()
  await agree(page)
  await fillNewVault(page)
  await tab(page, 'Settings').click()
  for (const count of [1, 2]) {
    await page.getByRole('button', { name: 'Save a backup file' }).click()
    await expect.poll(() => readdirSync(join(home, 'dl')).filter((f) => f.endsWith('.vaultkey')).length).toBe(count)
  }
  await tab(page, 'Generator').click()
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect.poll(() => app.evaluate(({ clipboard }) => Promise.resolve(clipboard.readText()).then((t) => t.length))).toBeGreaterThan(10)
  await app.evaluate(({ powerMonitor }) => { powerMonitor.emit('lock-screen') })
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('')
  await unlock(page)
  await lockNow(page)
  // Closing the window ends the program.
  const ended = new Promise((done) => app.process().once('exit', done))
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())
  await ended
})

test('a second start brings back the first window instead of opening the vault twice', async () => {
  const { app, home } = await start()
  const second = await launch(home).then((a) => a.waitForEvent('close', { timeout: 10_000 }).then(() => 'closed'), () => 'closed')
  expect(second).toBe('closed')
  expect(app.windows()).toHaveLength(1)
  await app.close()
  writeFileSync(join(home, 'done'), '')
})
