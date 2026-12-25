import { expect, test } from '@playwright/test'
import { createVault, tab, unlock } from './helpers'

test('a reminder becomes overdue, and confirming a new password resets it', async ({ page }) => {
  await page.clock.install()
  await createVault(page)

  // a password with a reminder every 2 weeks
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example bank')
  await page.getByLabel('Password', { exact: true }).fill('old-password-123')
  await page.getByLabel('Remind me to change this password').check()
  await page.getByLabel('Every', { exact: true }).fill('2')
  await page.getByLabel('Unit').selectOption('week')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/every 2 weeks/)).toBeVisible()
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await expect(page.getByText(/due for a change/)).toHaveCount(0)

  // 16 days later it is overdue: the banner and the badge both say so
  await page.clock.setSystemTime(new Date(Date.now() + 16 * 24 * 60 * 60 * 1000))
  await page.keyboard.press('Shift')
  await unlock(page) // nobody used it for 16 days, so it is locked
  await expect(page.getByText('1 password is due for a change.')).toBeVisible()
  await expect(tab(page, 'Reminders')).toContainText('1')
  await expect(tab(page, 'Reminders')).toHaveAccessibleName(/1 due$/)
  await page.getByRole('button', { name: 'Review' }).click()
  await expect(page.getByRole('heading', { name: 'Overdue' })).toBeVisible()
  await expect(page.getByText(/Overdue by 2 days/)).toBeVisible()

  // the suggestion is not saved until it is confirmed
  await page.getByRole('button', { name: 'Change password for Example bank' }).click()
  const suggested = (await page.getByTestId('suggested-password').textContent()) ?? ''
  expect(suggested).toHaveLength(20)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText(/Overdue by 2 days/)).toBeVisible()

  await page.getByRole('button', { name: 'Change password for Example bank' }).click()
  await page.getByRole('button', { name: 'Save new password' }).click()
  await expect(page.getByText('Nothing is due.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible()

  // the old password is kept in history
  await tab(page, 'Vault').click()
  await page.getByRole('button', { name: /^Example bank/ }).click()
  await expect(page.getByText('1 earlier password is kept.')).toBeVisible()
})

test('turning the reminder off removes it', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Gym')
  await page.getByLabel('Remind me to change this password').check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/every 3 months/)).toBeVisible()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Remind me to change this password').uncheck()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/every 3 months/)).toHaveCount(0)
  await tab(page, 'Reminders').click()
  await expect(page.getByText(/No reminders yet/)).toBeVisible()
})

test('a reminder can be added, changed, put off and removed from the Reminders screen', async ({ page }) => {
  await createVault(page)
  for (const title of ['Example bank', 'Example shop']) {
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.getByRole('button', { name: 'Back to vault' }).click()
  }
  await tab(page, 'Reminders').click()
  await expect(page.getByText('No reminders yet', { exact: false })).toBeVisible()

  await page.getByRole('button', { name: 'Add a reminder' }).click()
  const add = page.getByRole('dialog', { name: 'Add a reminder' })
  await add.getByLabel('Password').selectOption({ label: 'Example shop' })
  await add.getByLabel('Remind me every').fill('1')
  await add.getByLabel('Unit').selectOption('day')
  await add.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByRole('heading', { name: 'Due soon' })).toBeVisible()
  await expect(page.getByText('Changes every day', { exact: false })).toBeVisible()
  await expect(tab(page, 'Reminders')).toHaveAccessibleName(/1 due soon$/) // not yet late, so it never says just “due”

  await page.getByRole('button', { name: 'Snooze Example shop for 7 days' }).click()
  await expect(page.getByText('“Example shop” will come back in 7 days.')).toBeVisible()

  await page.getByRole('button', { name: 'Edit reminder for Example shop' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit reminder' })
  await edit.getByLabel('Remind me every').fill('6')
  await edit.getByLabel('Unit').selectOption('month')
  await edit.getByRole('button', { name: 'Save reminder' }).click()
  await expect(page.getByText('Changes every 6 months', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible()

  await page.getByRole('button', { name: 'Edit reminder for Example shop' }).click()
  await edit.getByRole('button', { name: 'Remove reminder' }).click()
  await expect(page.getByText('No reminders yet', { exact: false })).toBeVisible()
})
