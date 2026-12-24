import { createHmac } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, tab, unlock } from './helpers'

const SECRET = 'GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ' // the made-up secret from RFC 6238
const AT = 2_000_000_000 // seconds; the RFC gives 69279037 for this moment, which has 10 seconds left

/** The same code from Node's own HMAC, so that the app is not checked against itself. */
function expected(seconds: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(seconds / 30)))
  const mac = createHmac('sha1', '12345678901234567890').update(counter).digest()
  const code = String((mac.readUInt32BE(mac[19]! & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0')
  return `${code.slice(0, 3)} ${code.slice(3)}`
}

async function addLogin(page: Page, secret: string) {
  await tab(page, 'Vault').click()
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example shop')
  await page.getByLabel('One-time code secret', { exact: true }).fill(secret)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
}

test('shows the right code, changes it on time, copies it, and works offline after a lock', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.clock.install({ time: (AT - 120) * 1000 })
  await createVault(page)
  await addLogin(page, SECRET)
  const code = page.getByTestId('totp-code')
  await expect(code).toBeVisible()
  await expect(page.locator('main')).not.toContainText('GEZD') // the secret stays in Edit

  await page.clock.pauseAt(AT * 1000)
  expect(expected(AT)).toBe('279 037')
  await expect(code).toHaveText('279 037')
  await expect(page.getByText('New code in 10 seconds.')).toBeVisible()
  await page.getByRole('button', { name: 'Copy one-time code' }).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('279037')
  await page.clock.runFor(6_000)
  await expect(page.getByText('This code is about to change.')).toBeVisible()
  await expect(code).toHaveText('279 037')
  await page.clock.runFor(4_100)
  await expect(code).toHaveText(expected(AT + 10))

  await page.clock.resume()
  await lockNow(page)
  await expect(code).toHaveCount(0)
  await context.setOffline(true)
  await unlock(page)
  await page.getByRole('button', { name: /^Example shop/ }).first().click()
  await expect(code).toHaveText(/^\d{3} \d{3}$/)
})

test('a device that slept never shows the old code', async ({ page }) => {
  await page.clock.install({ time: (AT - 120) * 1000 })
  await createVault(page)
  await addLogin(page, SECRET)
  await expect(page.getByTestId('totp-code')).toBeVisible() // a clock stopped before this would never refresh it
  await page.clock.pauseAt(AT * 1000)
  await expect(page.getByTestId('totp-code')).toHaveText('279 037')
  await page.clock.setSystemTime((AT + 60) * 1000) // the clock moves on, but no timer has run
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByTestId('totp-code')).toHaveText(expected(AT + 60))
})

test('refuses a code or a typing mistake in place of the secret, and keeps what was typed', async ({ page }) => {
  await createVault(page)
  await addLogin(page, '123456')
  await expect(page.getByRole('alert')).toContainText('not the 6-digit code')
  await expect(page.getByLabel('One-time code secret', { exact: true })).toHaveValue('123456')
  await page.getByLabel('One-time code secret', { exact: true }).fill('otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&digits=8')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByTestId('totp-code')).toHaveText(/^\d{4} \d{4}$/)
})

test('imported secrets show codes; one of another kind is kept and never blocks an edit', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  const csv = 'name,login_username,login_password,login_totp\nPlain shop,sam,made-up-1,JBSWY3DPEHPK3PXP\nGame shop,sam,made-up-2,steam://JBSWY3DPEHPK3PXP\n'
  await page.getByLabel('Choose CSV file').setInputFiles({ name: 'made-up.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await expect(page.getByText('VaultKey can show the codes once they are imported.')).toBeVisible()
  await page.getByRole('button', { name: 'Import selected' }).click()
  await tab(page, 'Vault').click()
  await page.getByRole('button', { name: /^Plain shop/ }).first().click()
  await expect(page.getByTestId('totp-code')).toHaveText(/^\d{3} \d{3}$/)

  await tab(page, 'Vault').click()
  const back = page.getByRole('button', { name: 'Back to vault' })
  if (await back.isVisible()) await back.click()
  await page.getByRole('button', { name: /^Game shop/ }).first().click()
  await expect(page.getByText('VaultKey can’t make codes from this kind of secret')).toBeVisible()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Notes').fill('Changed')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Show one-time code secret' }).click()
  await expect(page.getByText('steam://JBSWY3DPEHPK3PXP')).toBeVisible()
})
