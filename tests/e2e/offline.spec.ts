import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createVault, lockNow, MASTER, tab, unlock } from './helpers'

// The footer shows the real version; read it so a version bump doesn't break this test.
const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function waitForServiceWorkerControl(page: Page): Promise<void> {
  await page.goto('/')
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 })
}

test('works with no internet: reload, unlock, save and read a password', async ({ page, context }) => {
  await createVault(page)

  // wait until the service worker controls the page (everything is cached by then)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30_000 })

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
  await unlock(page, MASTER) // needs the Argon2 worker and WebAssembly, served from the cache

  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Offline entry')
  await page.getByLabel('Password', { exact: true }).fill('typed-while-offline-1')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Offline entry' })).toBeVisible()

  // the lazily loaded strength dictionaries also come from the cache
  await tab(page, 'Generator').click()
  await page.getByText('Check a password').click()
  await page.getByLabel('Your password').fill('password')
  await expect(page.getByText('Very weak')).toBeVisible({ timeout: 15_000 })
  // and so does the code font that tells 0 from O
  await expect.poll(() => page.evaluate(() => [...document.fonts].map((f) => `${f.family.replaceAll('"', '')} ${f.status}`))).toEqual(['VaultKey Mono loaded'])

  await lockNow(page)
  await context.setOffline(false)
})

test('Settings explains how to install and how to keep data safe', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  await expect(page.getByRole('heading', { name: 'Install on this device' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Keep my data safe' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Reminders' })).toBeVisible()
  await expect(page.getByText(new RegExp(`VaultKey ${escapeRegExp(version)}\\. Beta, not independently audited\\. Everything stays`))).toBeVisible()
  // the closed-app option is off and cannot be switched on without notification permission
  await expect(page.getByLabel('Also remind me when VaultKey is closed')).toBeDisabled()
})

test('precache contains the app shell and only same-origin static files', async ({ page }) => {
  await waitForServiceWorkerControl(page)

  const cache = await page.evaluate(async () => {
    const paths: string[] = []
    const external: string[] = []
    for (const name of await caches.keys()) {
      const storage = await caches.open(name)
      for (const request of await storage.keys()) {
        const url = new URL(request.url)
        // Workbox appends a revision query to precache keys; the path is the stable value.
        paths.push(url.pathname)
        if (url.origin !== location.origin) external.push(request.url)
      }
    }
    return { paths, external }
  })

  expect(cache.paths).toContain('/index.html')
  expect(cache.external).toEqual([])
  expect(cache.paths.every((path) => path.startsWith('/'))).toBe(true)
})

test('offline navigation serves the app document but not arbitrary paths', async ({ page, context }) => {
  await waitForServiceWorkerControl(page)
  await context.setOffline(true)

  // An unknown path is not an app route, so it must not be served from the app shell.
  await page.goto('/not-a-vaultkey-route', { waitUntil: 'commit' }).catch(() => undefined)
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)

  await page.goto('/index.html')
  await expect(page.locator('link[rel="manifest"]')).toBeAttached()

  await context.setOffline(false)
})
