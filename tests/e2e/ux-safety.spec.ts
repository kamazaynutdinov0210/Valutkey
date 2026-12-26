import { expect, test } from '@playwright/test'
import { MASTER, createVault, proveSavedRecoveryKey } from './helpers'

test('first run is honest about the beta and the temporary address, and Help is reachable', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Beta, not independently audited', { exact: true })).toBeVisible()
  await expect(page.getByText('This address may change. Use fake data only, and keep an up-to-date backup of anything you would miss.')).toBeVisible()

  await page.getByRole('button', { name: 'Help and about VaultKey' }).click()
  const help = page.getByRole('dialog', { name: 'Help and about VaultKey' })
  await expect(help).toBeVisible()
  await expect(help.getByText('This is a temporary beta address.')).toBeVisible()
  await expect(help.getByRole('heading', { name: 'Moving to a new address' })).toBeVisible()
  await expect(help.getByText(new URL(page.url()).origin)).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(help).not.toBeVisible()
})

test('the recovery key must be proven, not just ticked', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByLabel('Type it again').fill(MASTER)
  const create = page.getByRole('button', { name: 'Create my vault' })
  await expect(create).toBeEnabled({ timeout: 20_000 })
  await create.click()

  const key = ((await page.getByTestId('recovery-key').textContent()) ?? '').trim()
  expect(key).toMatch(/^([0-9A-Z]{4}-){13}[0-9A-Z]{4}$/)
  const confirm = page.getByRole('button', { name: 'Continue' })
  await expect(confirm).toBeDisabled()

  const proof = page.getByLabel('Type the last four characters to confirm you saved it')
  await proof.fill('ZZZZ')
  await expect(page.getByText('Those characters don’t match the end of the key.')).toBeVisible()
  await expect(confirm).toBeDisabled()

  await proveSavedRecoveryKey(page, key)
  await expect(confirm).toBeEnabled()
})

test('a save is confirmed honestly, then the confirmation fades', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Save status check')
  await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  const status = page.getByText('All changes saved.')
  await expect(status).toBeVisible()
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await expect(status).toHaveCount(0, { timeout: 5_000 })
})

test('turning a tablet keeps a half-filled form', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 })
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Half done')
  for (const size of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(size)
    await page.waitForTimeout(100)
    await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Half done')
  }
})
