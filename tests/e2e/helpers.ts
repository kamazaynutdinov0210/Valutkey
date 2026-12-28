import { expect, type Page } from '@playwright/test'
import { AGE_STATEMENT, TERMS_STATEMENT } from '../../src/legal'

// Fake data only: traces and screenshots from failed runs may be saved.
export const MASTER = 'plume sunset harbor violet onion fabric ladder'
export const RECOVERY_PATTERN = /^([0-9A-Z]{4}-){13}[0-9A-Z]{4}$/

export async function createVault(page: Page, onRecoveryKey?: (page: Page) => Promise<void>): Promise<string> {
  await page.goto('/')
  return fillNewVault(page, onRecoveryKey)
}

/** The first screen on a device without a vault. Most tests start after it: playwright.config.ts has agreed already. */
export async function agree(page: Page) {
  await page.getByRole('checkbox', { name: AGE_STATEMENT }).check()
  await page.getByRole('checkbox', { name: TERMS_STATEMENT }).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
}

export async function fillNewVault(page: Page, onRecoveryKey?: (page: Page) => Promise<void>): Promise<string> {
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByLabel('Type it again').fill(MASTER)
  const create = page.getByRole('button', { name: 'Create my vault' })
  await expect(create).toBeEnabled({ timeout: 20_000 }) // waits for the strength check
  await create.click()
  await expect(page.getByTestId('recovery-key')).toBeVisible({ timeout: 30_000 })
  const key = ((await page.getByTestId('recovery-key').textContent()) ?? '').trim()
  if (onRecoveryKey) await onRecoveryKey(page)
  await proveSavedRecoveryKey(page, key)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  return key
}

/** Proves the recovery key was saved by re-typing its last group (not just ticking a box). */
export async function proveSavedRecoveryKey(page: Page, key: string): Promise<void> {
  await page.getByLabel('Type the last four characters to confirm you saved it').fill(key.slice(-4))
}

/** Goes by what is on screen: on a phone Settings is in the top bar, everything else is in the bottom one. */
export const tab = (page: Page, name: string) => page.getByRole('navigation', { name: /^(Main|More)$/ }).getByRole('button', { name })

/** Opens the filters of the vault list, which are behind a button on a phone and always there on a wide page. */
export async function openFilters(page: Page) {
  const filters = page.getByRole('button', { name: /^Filters/ })
  if (await filters.isVisible()) await filters.click()
}

export async function lockNow(page: Page) {
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name: 'Lock now' }).click()
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
}

export async function unlock(page: Page, password = MASTER) {
  await page.getByLabel('Master password').fill(password)
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 })
}

/** Waits until movements have finished: until then text has less contrast and boxes are a little smaller than they
 *  end up. A movement that never ends (a loading placeholder) is not waited for. */
export async function settle(page: Page) {
  await page.evaluate(() =>
    Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)),
  )
}
