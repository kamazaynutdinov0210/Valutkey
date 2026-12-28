import { expect, test } from '@playwright/test'
import { createVault, MASTER, proveSavedRecoveryKey, tab, unlock } from './helpers'

// Two tabs can both be on the first-run screen. Tabs normally tell each other about a new vault, but that
// message can be missing or late, so storage itself must refuse to replace a vault it did not expect.
test('finishing setup in a second tab never replaces a vault made in the first', async ({ page, context }) => {
  test.setTimeout(90_000)
  const late = await context.newPage()
  await late.addInitScript(() => { delete (window as { BroadcastChannel?: unknown }).BroadcastChannel })
  await late.goto('/')
  await late.getByLabel('Master password').fill(MASTER)
  await late.getByLabel('Type it again').fill(MASTER)
  await late.getByRole('button', { name: 'Create my vault' }).click()
  const lateKey = ((await late.getByTestId('recovery-key').textContent({ timeout: 30_000 })) ?? '').trim()

  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Must survive')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Must survive' })).toBeVisible()

  await proveSavedRecoveryKey(late, lateKey)
  await late.getByRole('button', { name: 'Continue' }).click()
  await expect(late.getByText('another window')).toBeVisible()

  await page.reload()
  await unlock(page)
  await tab(page, 'Vault').click()
  await expect(page.getByRole('button', { name: /^Must survive/ })).toBeVisible()
})

test('the Vault tab opens the list again after a visit to Password health', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Overview').click()
  await page.getByRole('button', { name: 'Password health' }).click()
  await expect(page.getByRole('heading', { name: 'Password health' })).toBeVisible()
  await tab(page, 'Generator').click()
  await tab(page, 'Vault').click()
  await page.waitForTimeout(300) // the old fault showed the list for one frame, then jumped
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vault')
})
