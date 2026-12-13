import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, proveSavedRecoveryKey, tab } from './helpers'

/**
 * Recovery-key reuse warning (SEC-002 behaviour, now with a real e2e):
 * the app keeps a `recovery-key-used` flag; any recovery use shows the warning
 * in the Security section; creating a new recovery key clears it.
 * The Appendix D template assumed per-key reuse tracking; the real trigger is
 * the flag, so the tests below assert the real behaviour.
 */

const NEW = 'granite lantern pepper walnut orbit kettle meadow'
const WARNING_TEXT = 'A recovery key was used to unlock this vault'

const openSecurityPanel = async (page: Page, name: string) => {
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name, exact: true }).click()
}

const expectRecoveryWarning = async (page: Page) => {
  const warning = page.getByText(WARNING_TEXT)
  await expect(warning).toBeVisible({ timeout: 30_000 })
  return warning
}

const expectNoRecoveryWarning = async (page: Page) => {
  const warning = page.getByText(WARNING_TEXT)
  await expect(warning).toHaveCount(0)
}

const recoverWithKey = async (page: Page, key: string, newPassword: string) => {
  await page.getByRole('button', { name: 'I forgot my password' }).click()
  await page.getByLabel('Recovery key').fill(key)
  await page.getByLabel('New master password').fill(newPassword)
  await page.getByLabel('Type it again').fill(newPassword)
  const submit = page.getByRole('button', { name: 'Set new password and unlock' })
  await expect(submit).toBeEnabled({ timeout: 20_000 })
  await submit.click()
}

test('recovery use shows the warning, and a new recovery key clears it', async ({ page }) => {
  const recoveryKey = await createVault(page)

  // First recovery use -> the warning must appear.
  await lockNow(page)
  await recoverWithKey(page, recoveryKey, NEW)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 60_000 })
  await openSecurityPanel(page, 'Make a new recovery key')
  await expectRecoveryWarning(page)

  // A new recovery key replaces the old one and clears the warning.
  await page.getByLabel('Current master password').fill(NEW)
  await page.getByRole('button', { name: 'Create new recovery key' }).click()
  await expect(page.getByTestId('recovery-key')).toBeVisible({ timeout: 60_000 })
  const newKey = ((await page.getByTestId('recovery-key').textContent()) ?? '').trim()
  await proveSavedRecoveryKey(page, newKey)
  await page.getByRole('button', { name: 'Use this recovery key' }).click()
  await expect(page.getByText('New recovery key saved.')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(WARNING_TEXT)).toHaveCount(0)

  // Using the new recovery key puts the warning back.
  await lockNow(page)
  await recoverWithKey(page, newKey, NEW)
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 60_000 })
  await openSecurityPanel(page, 'Make a new recovery key')
  await expectRecoveryWarning(page)
})

test('no warning is shown before any recovery use', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  await expectNoRecoveryWarning(page)
})
