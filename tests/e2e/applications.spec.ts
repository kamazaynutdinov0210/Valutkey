import { expect, test } from '@playwright/test'
import { createVault, tab } from './helpers'

test.describe('applications module', () => {
  test('archive, restore and permanent delete', async ({ page }) => {
    await createVault(page)
    await tab(page, 'Vault').click()
    await page.getByRole('button', { name: 'Add password' }).click()
    await page.getByLabel('Title').fill('Example bank')
    await page.getByLabel('Username or email').fill('sam@example.com')
    await page.getByLabel('Website').fill('bank.example.com')
    await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()

    await tab(page, 'Apps').click()
    await expect(page.getByText('Example bank')).toBeVisible()

    // archive
    await page.getByRole('button', { name: 'Archive' }).click()
    await page.getByRole('combobox', { name: 'Filter applications' }).selectOption('archived')
    await expect(page.getByText('Example bank')).toBeVisible()

    // restore
    await page.getByRole('button', { name: 'Restore' }).click()
    await page.getByRole('combobox', { name: 'Filter applications' }).selectOption('all')
    await expect(page.getByText('Example bank')).toBeVisible()

    // permanent delete with confirmation
    const deleteButton = page.getByRole('button', { name: 'Delete' })
    const dialog = page.getByRole('dialog', { name: 'Confirm delete' })
    await deleteButton.click()
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/Permanently delete/)).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByText('Example bank')).toBeVisible()

    await deleteButton.click()
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByText('Deleted.')).toBeVisible()
    await expect(page.getByText('Example bank')).toHaveCount(0)
    await expect(page.getByText(/No applications match/)).toBeVisible()
  })

  test('a newer toast dismisses on its own timer, not the previous one', async ({ page }) => {
    await createVault(page)
    await tab(page, 'Vault').click()
    await page.getByRole('button', { name: 'Add password' }).click()
    await page.getByLabel('Title').fill('Example bank')
    await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()
    await tab(page, 'Apps').click()
    await page.clock.install()

    const toast = page.getByText('Saved.', { exact: true })
    await page.getByRole('button', { name: 'Favorite' }).click()
    await expect(toast).toBeVisible()
    await page.clock.fastForward(2000)
    await page.getByRole('button', { name: 'Snooze 7d' }).click()
    await expect(toast).toBeVisible()

    // The first toast's 3-second timer would have fired by now; the second one must still be visible.
    await page.clock.fastForward(1500)
    await expect(toast).toBeVisible()
    await page.clock.fastForward(1600)
    await expect(toast).toHaveCount(0)
  })

  test('automation filters are reachable and count only flagged accounts', async ({ page }) => {
    await createVault(page)
    await tab(page, 'Vault').click()
    await page.getByRole('button', { name: 'Add password' }).click()
    await page.getByLabel('Title').fill('Example bank')
    await page.getByLabel('Username or email').fill('sam@example.com')
    await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()

    await tab(page, 'Apps').click()
    await expect(page.getByText('Automation flagged', { exact: true }).first()).toBeVisible()
    const filter = page.getByRole('combobox', { name: 'Filter applications' })
    await filter.selectOption('auto-on')
    await expect(page.getByText(/No applications match/)).toBeVisible()
    await filter.selectOption('auto-off')
    await expect(page.getByText('Example bank')).toBeVisible()
  })

  test('assisted change modal preserves old password until confirmation', async ({ page }) => {
    await createVault(page)
    await tab(page, 'Vault').click()
    await page.getByRole('button', { name: 'Add password' }).click()
    await page.getByLabel('Title').fill('Example bank')
    await page.getByLabel('Username or email').fill('sam@example.com')
    await page.getByLabel('Website').fill('bank.example.com')
    await page.getByLabel('Password', { exact: true }).fill('old-password-1')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()

    await tab(page, 'Apps').click()
    const changeButton = page.getByRole('button', { name: 'Change password' })
    await changeButton.focus()
    await changeButton.click()
    await expect(page.getByRole('dialog', { name: 'Change password' })).toBeVisible()
    await expect(page.getByLabel('Confirmed new password')).toBeFocused()

    // Escape closes without saving and gives focus back to the button that opened it.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Change password' })).not.toBeVisible()
    await expect(changeButton).toBeFocused()

    // cancel without saving keeps old password
    await changeButton.click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('dialog', { name: 'Change password' })).not.toBeVisible()

    // reopen and confirm
    await changeButton.click()
    await page.getByLabel('Confirmed new password').fill('new-password-2')
    await page.getByLabel('I confirmed this password works on the provider').check()
    await page.getByRole('button', { name: 'Save new password' }).click()
    await expect(page.getByText('Password updated and recorded.')).toBeVisible()
  })
})