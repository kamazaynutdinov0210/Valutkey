import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, openFilters, unlock } from './helpers'

async function addEntry(page: Page, title: string, username: string, tags: string) {
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Username or email').fill(username)
  await page.getByLabel('Website').fill(`${title.split(' ')[0]?.toLowerCase()}.example.com`)
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await page.getByLabel('Tags').fill(tags)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
}

test('save, find, reveal, copy, edit and delete a password', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createVault(page)
  await expect(page.getByText('Your vault is ready')).toBeVisible()

  await addEntry(page, 'Example bank', 'sam@example.com', 'money, personal')

  // hidden by default, then shown, then copied
  const value = page.getByTestId('password-value')
  await expect(value).toHaveText(/^•+$/)
  await page.getByRole('button', { name: 'Show password' }).click()
  const password = (await value.textContent()) ?? ''
  expect(password).toHaveLength(20)
  await page.getByRole('button', { name: 'Copy password', exact: true }).click()
  await expect(page.getByText(/Copied\. VaultKey will clear the clipboard in \d+s\./)).toBeVisible()
  // The countdown starts at the real 30 seconds, never above it.
  const seconds = Number((await page.getByText(/Copied\. VaultKey will clear the clipboard in \d+s\./).textContent())?.match(/(\d+)s/)?.[1])
  expect(seconds).toBeGreaterThanOrEqual(28)
  expect(seconds).toBeLessThanOrEqual(30)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(password)
  await page.getByRole('button', { name: 'Hide password' }).click()
  await expect(value).toHaveText(/^•+$/)

  // search and tag filter
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await addEntry(page, 'Work email', 'sam@work.example', 'work')
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await page.getByLabel('Search').fill('nothing like this')
  await expect(page.getByText('Nothing matches your search.')).toBeVisible()
  await page.getByLabel('Search').fill('bank')
  await expect(page.getByRole('button', { name: /^Example bank/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Work email/ })).toHaveCount(0)
  await page.getByLabel('Search').fill('')
  await openFilters(page)
  await page.getByRole('button', { name: 'work', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Example bank/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'work', exact: true }).click()

  // survives lock + reload, and the password is the same
  await lockNow(page)
  await page.reload()
  await unlock(page)
  await page.getByRole('button', { name: /^Example bank/ }).click()
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByTestId('password-value')).toHaveText(password)

  // edit
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example bank (joint)')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Example bank (joint)' })).toBeVisible()

  // changing the password keeps the old one in history
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('button', { name: 'Generate', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('1 earlier password is kept.')).toBeVisible()

  // delete needs a second tap, and the modal can be dismissed without deleting
  const deleteButton = page.getByRole('button', { name: 'Delete', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Delete item' })
  await deleteButton.click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('You can undo this for a few seconds afterwards.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(deleteButton).toBeFocused()

  await deleteButton.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(dialog).not.toBeVisible()
  await expect(page.getByRole('button', { name: /^Example bank/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Work email/ })).toBeVisible()

  // a delete can be undone for a few seconds
  await expect(page.getByText('Deleted “Example bank (joint)”.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /^Example bank/ })).toBeVisible()

  // deleting again and leaving the undo alone removes it for good
  await page.getByRole('button', { name: /^Example bank/ }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog', { name: 'Delete item' }).getByRole('button', { name: 'Yes, delete' }).click()
  await expect(page.getByRole('button', { name: /^Example bank/ })).toHaveCount(0)
})

test('a password can be copied from the list, without opening the item', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createVault(page)
  await addEntry(page, 'Example bank', 'sam@example.com', 'money')
  await page.getByRole('button', { name: 'Show password' }).click()
  const password = (await page.getByTestId('password-value').textContent()) ?? ''
  await page.getByRole('button', { name: 'Back to vault' }).click()

  const copy = page.getByRole('button', { name: 'Copy password for Example bank' })
  await copy.click()
  await expect(page.getByText(/Copied\. VaultKey will clear the clipboard in \d+s\./)).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(password)
  expect(await page.content()).not.toContain(password)
  await expect(page.getByRole('heading', { name: 'Example bank' })).toHaveCount(0) // the list is still there

  // When the browser refuses, the list says so and what to do.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')) })
  await copy.click()
  await expect(page.getByText('Couldn’t copy. Open the item', { exact: false })).toBeVisible()
})

test('filters show how many are on, and one button shows everything again', async ({ page }) => {
  await createVault(page)
  await addEntry(page, 'Example bank', 'sam@example.com', 'money')
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await openFilters(page)
  await page.getByRole('button', { name: 'money', exact: true }).click()
  await page.getByRole('button', { name: 'Favorites only' }).click()
  await expect(page.getByText('Nothing matches your search.')).toBeVisible()
  if (page.viewportSize()!.width < 768) await expect(page.getByRole('button', { name: 'Filters (2)' })).toBeVisible()
  await page.getByRole('button', { name: 'Show all items' }).click()
  await expect(page.getByRole('button', { name: /^Example bank/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Favorites only' })).toHaveAttribute('aria-pressed', 'false')
})

test('a title is required', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('   ')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Give this item a title.')
})

test('only web addresses become links', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Sneaky')
  await page.getByLabel('Website').fill('javascript:alert(1)')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sneaky' })).toBeVisible()
  await expect(page.getByRole('link')).toHaveCount(0)
})

test('CSV preview lets the person review rows beyond the first page', async ({ page }) => {
  await createVault(page)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Settings' }).click()

  const rows = Array.from({ length: 81 }, (_, i) => `Row ${i + 1},user${i + 1},pw${i + 1},,`).join('\n')
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'bulk.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`title,username,password,url,notes\n${rows}\n`),
  })

  const preview = page.getByRole('list', { name: 'Import preview' })
  await expect(preview.getByRole('checkbox')).toHaveCount(80)
  await expect(page.getByText(/Showing first 80 of 81 rows/)).toBeVisible()
  await expect(page.getByText(/1 selected row\(s\) are not shown/)).toBeVisible()

  await page.getByRole('button', { name: 'Show next 80 rows' }).click()
  await expect(preview.getByRole('checkbox')).toHaveCount(81)
  await expect(preview.getByText('Row 81')).toBeVisible()
})

test('a large vault reveals the rest of the list on demand', async ({ page }) => {
  await createVault(page)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Settings' }).click()

  const rows = Array.from({ length: 201 }, (_, i) => `Bulk ${i + 1},user${i + 1},pw${i + 1},,`).join('\n')
  await page.getByLabel('Choose CSV file').setInputFiles({
    name: 'bulk.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`title,username,password,url,notes\n${rows}\n`),
  })
  await page.getByRole('button', { name: 'Import selected (201)' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Vault' }).click()

  await expect(page.getByText('Showing first 200 of 201 items.')).toBeVisible()
  await expect(page.getByText('Bulk 1', { exact: true })).toBeVisible()
  // Titles sort alphabetically, so "Bulk 99" is the last row in this fixture.
  await expect(page.getByText('Bulk 99', { exact: true })).not.toBeVisible()
  await page.getByRole('button', { name: 'Show next 200 items' }).click()
  await expect(page.getByText('Bulk 99', { exact: true })).toBeVisible()
  await expect(page.getByText(/Showing first 200 of 201/)).not.toBeVisible()

  // Opening an item far down the list shows it from its top, on a phone and beside the list on a computer.
  await page.getByText('Bulk 99', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bulk 99' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Copy password', exact: true })).toBeInViewport()
})

test('hash tool: SHA-256 of "abc" and the plain-language notice', async ({ page }) => {
  await createVault(page)
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Generator' }).click()
  await page.getByText('Hash some text (advanced)').click()
  await expect(page.getByText('not how VaultKey protects your vault')).toBeVisible()
  await page.getByLabel('Text to hash').fill('abc')
  await page.getByRole('button', { name: 'Hash it' }).click()
  await expect(page.getByTestId('hash-result')).toHaveText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})
