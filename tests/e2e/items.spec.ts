import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, MASTER, tab, unlock } from './helpers'

const CARD = '4000 1234 5678 9010' // made up; it fails the check digit on purpose

async function addCard(page: Page) {
  await tab(page, 'Vault').click()
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByText('Card', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Add a card' })).toBeVisible()
  await expect(page.getByLabel('Username or email')).toHaveCount(0)
  await page.getByLabel('Title', { exact: true }).fill('Everyday card')
  await page.getByLabel('Card number', { exact: true }).fill(CARD)
  await page.getByLabel('Expiry date').fill('01/20')
  await page.getByRole('button', { name: 'Add a field' }).click()
  await page.getByLabel('Field name').fill('Branch')
  await page.getByLabel('Value', { exact: true }).fill('Harbour street')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Everyday card' })).toBeVisible()
}

test('a card keeps its number out of sight until asked, and survives a lock', async ({ page }) => {
  await createVault(page)
  await addCard(page)
  expect(await page.content()).not.toContain(CARD)
  await expect(page.getByText('Harbour street')).toBeVisible()
  await page.getByRole('button', { name: 'Show card number' }).click()
  await expect(page.getByText(CARD)).toBeVisible()

  await page.getByRole('button', { name: 'Back to vault' }).click()
  await page.getByLabel('Search').fill('4000')
  await expect(page.getByText('Nothing matches your search.')).toBeVisible()
  await page.getByLabel('Search').fill('harbour')
  await expect(page.getByRole('button', { name: /^Everyday card/ })).toBeVisible()

  await tab(page, 'Overview').click()
  await expect(page.getByText('1 card has expired or will within two months.')).toBeVisible()
  await expect(page.getByText('There are no passwords to check yet.')).toBeVisible()

  await lockNow(page)
  await unlock(page)
  await page.getByRole('button', { name: /^Everyday card/ }).click()
  await page.getByRole('button', { name: 'Show card number' }).click()
  await expect(page.getByText(CARD)).toBeVisible()
})

test('text typed as a login is not saved unseen in a note', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Password', { exact: true }).fill('typed-then-changed-my-mind')
  await page.getByText('Secure note', { exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Door')
  await page.getByLabel('Notes').fill('Code 7')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Code 7')).toBeVisible()
  await expect(page.getByTestId('password-value')).toHaveCount(0)
})

test('quick find opens an item, copies a password and runs an action, all from the keyboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Work email')
  await page.getByLabel('Password', { exact: true }).fill('find-me-9-lanterns')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await tab(page, 'Generator').click()

  const box = page.getByRole('combobox', { name: 'Search items and actions' })
  await page.keyboard.press('Control+k')
  await expect(box).toBeFocused()
  await box.fill('lanterns')
  await expect(page.getByText('Nothing matches.')).toBeVisible() // passwords are never searched
  await box.fill('work')
  await expect(page.getByRole('option', { name: /Work email/ })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Shift+Enter')
  await expect(box).toBeHidden()
  await expect(page.getByText(/VaultKey will clear the clipboard/)).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('find-me-9-lanterns')

  await page.keyboard.press('Control+k')
  await box.fill('work')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Work email' })).toBeFocused()

  await page.keyboard.press('Control+k')
  await box.fill('go to')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeFocused()

  await page.keyboard.press('Control+k')
  await box.fill('lock')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
})

test('an unencrypted export needs the master password and a clear yes', async ({ page }) => {
  await createVault(page)
  await addCard(page)
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name: 'Export as CSV' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export without encryption' })
  const go = dialog.getByRole('button', { name: 'Export', exact: true })
  await dialog.getByLabel('Your master password').fill('not the password')
  await expect(go).toBeDisabled()
  await dialog.getByLabel('I understand that this file is not protected').check()
  await go.click()
  await expect(dialog.getByText('That password didn’t work. Check it and try again.')).toBeVisible({ timeout: 20_000 })

  await dialog.getByLabel('Your master password').fill(MASTER)
  const download = page.waitForEvent('download')
  await go.click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^vaultkey-unencrypted-.*\.csv$/)
  expect(readFileSync(await file.path(), 'utf8')).toContain(CARD)
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Unencrypted CSV exported')).toHaveCount(0) // the list on this page is read when it opens
  await tab(page, 'Overview').click()
  await expect(page.getByText('Unencrypted CSV exported')).toBeVisible()
})

test('the vault locks at the longest time allowed, even in constant use', async ({ page }) => {
  await page.clock.install()
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.getByLabel('Stay unlocked for at most').selectOption('1')
  await page.getByLabel('Lock automatically after').selectOption('15')
  for (let minutes = 0; minutes < 50; minutes += 10) {
    await page.clock.runFor(10 * 60_000)
    await page.keyboard.press('Shift')
  }
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await page.clock.runFor(11 * 60_000)
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
})

test('a sleeping computer wakes to a locked vault, whatever is pressed first', async ({ page }) => {
  await page.clock.install()
  await createVault(page)
  await page.clock.pauseAt(Date.now() + 8 * 3_600_000)
  await page.keyboard.press('Shift')
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
})

test('the chosen clipboard time is used and really clears', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.getByLabel('Clear a copied value after').selectOption('10')
  await tab(page, 'Generator').click()
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByText(/clear the clipboard in (10|9)s/)).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toBe('')
  await expect(page.getByText(/clear the clipboard in/)).toBeHidden({ timeout: 15_000 })
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('')
})

test('the password style for new items survives a lock, and cannot be read while locked', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name: 'Passphrase', exact: true }).click()
  await lockNow(page)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/passphrase/i)
  await unlock(page)
  await tab(page, 'Generator').click()
  await expect(page.getByRole('button', { name: 'Passphrase', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
