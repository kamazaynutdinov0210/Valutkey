import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { createVault, lockNow, MASTER, tab } from './helpers'

const SECOND_ORIGIN = 'http://127.0.0.1:4173'
const NEW_MASTER = 'granite lantern pepper walnut orbit kettle meadow'

async function addEntry(page: Page, title: string, password: string) {
  await page.getByRole('button', { name: 'Add password' }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.getByRole('button', { name: 'Back to vault' }).click()
}

async function saveBackup(page: Page, testInfo: TestInfo): Promise<string> {
  await tab(page, 'Settings').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a backup file' }).click(),
  ])
  const path = testInfo.outputPath('cross-origin.vaultkey')
  await download.saveAs(path)
  return path
}

/**
 * The beta address may change. This runs the app at two different origins (localhost and
 * 127.0.0.1 are different origins even though they reach the same server) and checks that
 * the migration path works: a backup carries items and password, the recovery key still
 * works, and the passkey/device-unlock secret does NOT carry over.
 */
test('a vault moves between origins by backup, but the passkey stays behind', async ({ page, context, browserName }, testInfo) => {
  test.skip(browserName !== 'chromium', 'uses Chromium’s virtual authenticator')

  const cdp = await context.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  try {
    await cdp.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        ctap2Version: 'ctap2_1',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
        hasPrf: true,
      },
    })
  } catch {
    test.skip(true, 'this Chromium cannot simulate the passkey PRF extension')
  }

  const external: string[] = []
  page.on('request', (request) => {
    const host = new URL(request.url()).hostname
    if (host !== 'localhost' && host !== '127.0.0.1') external.push(request.url())
  })

  // Origin A: create the vault, add data, and turn on device unlock.
  const recoveryKey = await createVault(page)
  await addEntry(page, 'Cross-origin entry', 'cross-origin-pass-1')
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name: 'Unlock with fingerprint, face or device PIN' }).click()
  await page.getByLabel('Current master password').fill(MASTER)
  await page.getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByText('Unlocking with this device is on.')).toBeVisible({ timeout: 30_000 })

  const backup = await saveBackup(page, testInfo)

  // Origin B: a different origin starts with nothing, and no vault data is readable.
  await page.goto(SECOND_ORIGIN)
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
  await expect(page.getByText('Cross-origin entry')).toHaveCount(0)

  // Restore the encrypted backup at the new origin.
  await page.getByRole('button', { name: 'I already have a backup file' }).click()
  await page.getByLabel('Backup file').setInputFiles(backup)
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByRole('button', { name: 'Restore my vault' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 30_000 })

  await page.getByRole('button', { name: /Cross-origin entry/ }).click()
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByTestId('password-value')).toHaveText('cross-origin-pass-1')

  // The recovery key still belongs to the vault, not the origin.
  await lockNow(page)
  await page.getByRole('button', { name: 'I forgot my password' }).click()
  await page.getByLabel('Recovery key').fill(recoveryKey)
  await page.getByLabel('New master password').fill(NEW_MASTER)
  await page.getByLabel('Type it again').fill(NEW_MASTER)
  await page.getByRole('button', { name: 'Set new password and unlock' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 60_000 })
  await tab(page, 'Settings').click()
  await expect(page.getByText('A recovery key was used to unlock this vault.')).toBeVisible()

  // Device unlock is origin-bound: the new origin has no stored passkey secret.
  await page.getByRole('button', { name: 'Unlock with fingerprint, face or device PIN' }).click()
  await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible()
  await expect(page.getByText('Unlocking with this device is on.')).toHaveCount(0)

  expect(external).toEqual([])
})
