import { expect, test } from '@playwright/test'
import { createVault, unlock } from './helpers'

/**
 * PWA-001 (acceptance for the beta): the service worker must keep the vault
 * intact across the reload that an update/restart produces, and the app must
 * stay usable (locked -> unlocked) afterwards. The live "new version -> banner
 * -> restart" e2e needs a staging build with a genuinely newer service worker;
 * that manual step lives in docs/QA_CHECKLIST.md.
 */

test('service worker: reload keeps the vault intact and the app stays usable', async ({ page }) => {
  await createVault(page)
  await expect
    .poll(async () => (await page.evaluate(() => !!navigator.serviceWorker.controller)))
    .toBe(true)

  // An update or restart reloads the app; the vault must be found and lockable.
  await page.reload()
  await expect(page.getByLabel('Master password')).toBeVisible({ timeout: 30_000 })
  await unlock(page)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 })
})
