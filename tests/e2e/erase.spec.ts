import { expect, test, type Page } from '@playwright/test'
import { MASTER, createVault, lockNow, tab } from './helpers'

const ERASE_BUTTON = 'Erase everything on this device'

async function addEntry(page: Page, title = 'Erase test entry'): Promise<void> {
  await page.getByRole('button', { name: 'Add password' }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await page.getByRole('button', { name: 'Back to vault' }).click()
}

async function openSettingsErase(page: Page) {
  await tab(page, 'Settings').click()
  await page.getByRole('button', { name: 'Erase all data on this device' }).click()
  const dialog = page.getByRole('dialog', { name: 'Erase all data on this device' })
  await expect(dialog).toBeVisible()
  return dialog
}

async function openLockScreenErase(page: Page) {
  await page.getByRole('button', { name: 'Forgot everything? Erase this device and start over' }).click()
  const dialog = page.getByRole('dialog', { name: 'Erase all data on this device' })
  await expect(dialog).toBeVisible()
  return dialog
}

async function storageLeftovers(page: Page) {
  return page.evaluate(async () => ({
    databases: (await indexedDB.databases()).map((database) => database.name).sort(),
    localStorage: Object.keys(localStorage).sort(),
    sessionStorage: Object.keys(sessionStorage).sort(),
    caches: (await caches.keys()).sort(),
    serviceWorkers: 'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0,
  }))
}

test('unlocked: save a backup first, erase everything, and leave no app data behind', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  await createVault(page)
  await addEntry(page, 'Before erase')

  const dialog = await openSettingsErase(page)
  await expect(dialog.getByText('This is permanent.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeDisabled()

  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Save a backup first' }).click()
  const download = await downloadPromise
  const backupPath = testInfo.outputPath('before-erase.vaultkey')
  await download.saveAs(backupPath)
  await expect(dialog.getByText('Backup saved.', { exact: false })).toBeVisible()

  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeEnabled()
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()

  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('VaultKey was erased on this device.')).toBeVisible()

  const leftovers = await storageLeftovers(page)
  expect(leftovers.databases).toEqual([])
  expect(leftovers.localStorage).toEqual(['vk.eraseCompletedAt'])
  expect(leftovers.sessionStorage).toEqual([])
  expect(leftovers.caches).toEqual([])
  expect(leftovers.serviceWorkers).toBe(0)

  // The old export was outside the origin, so it must still restore the vault.
  await page.getByRole('button', { name: 'I already have a backup file' }).click()
  await page.getByLabel('Backup file').setInputFiles(backupPath)
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByRole('button', { name: 'Restore my vault' }).click()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('Before erase')).toBeVisible()
})

test('locked: erase from the lock screen with the stronger confirmation', async ({ page }) => {
  test.setTimeout(120_000)
  await createVault(page)
  await lockNow(page)

  const dialog = await openLockScreenErase(page)
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeDisabled()
  await dialog.getByLabel('I understand that this device’s vault cannot be recovered').check()
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeEnabled()
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()

  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
  expect((await storageLeftovers(page)).databases).toEqual([])
})

test('a wrong word or Cancel leaves the vault untouched', async ({ page }) => {
  await createVault(page)
  await addEntry(page, 'Still here')

  let dialog = await openSettingsErase(page)
  await dialog.getByLabel('Type ERASE to confirm').fill('erase')
  await expect(dialog.getByText('Type ERASE exactly, in capital letters.')).toBeVisible()
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()

  await tab(page, 'Vault').click()
  await expect(page.getByText('Still here')).toBeVisible()
  dialog = await openSettingsErase(page)
  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await tab(page, 'Vault').click()
  await expect(page.getByText('Still here')).toBeVisible()

  const stored = await page.evaluate(async () => {
    const request = indexedDB.open('vaultkey')
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const count = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction('records', 'readonly')
      const all = tx.objectStore('records').count()
      all.onsuccess = () => resolve(all.result)
      all.onerror = () => reject(all.error)
    })
    db.close()
    return count
  })
  expect(stored).toBeGreaterThan(0)
})

test('a failed erase says so, keeps the marker, and retry can finish it', async ({ page }) => {
  test.setTimeout(120_000)
  await createVault(page)
  await addEntry(page)

  const dialog = await openSettingsErase(page)
  await page.evaluate(() => {
    ;(window as unknown as { __vaultkeyEraseFault?: (stage: string) => void }).__vaultkeyEraseFault = (stage) => {
      if (stage === 'vault-storage') throw new Error('injected fault')
    }
  })
  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()

  await expect(page.getByRole('heading', { name: 'The erase did not finish' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.getByText('VaultKey was erased on this device.')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('vk.eraseInProgress'))).not.toBeNull()

  await page.evaluate(() => {
    delete (window as unknown as { __vaultkeyEraseFault?: unknown }).__vaultkeyEraseFault
  })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('VaultKey was erased on this device.')).toBeVisible()
  expect(await storageLeftovers(page).then((left) => left.databases)).toEqual([])
})

test('closing and reopening mid-erase finishes the erase before showing anything', async ({ page }) => {
  test.setTimeout(120_000)
  await createVault(page)
  await addEntry(page)

  const dialog = await openSettingsErase(page)
  await page.evaluate(() => {
    ;(window as unknown as { __vaultkeyEraseFault?: (stage: string) => void }).__vaultkeyEraseFault = (stage) => {
      if (stage === 'vault-storage') throw new Error('injected fault')
    }
  })
  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()
  await expect(page.getByRole('heading', { name: 'The erase did not finish' })).toBeVisible({ timeout: 30_000 })
  expect(await page.evaluate(() => localStorage.getItem('vk.eraseInProgress'))).not.toBeNull()

  // The hook exists only in the page, so the reloaded page resumes without it.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
  await expect(page.getByText('VaultKey was erased on this device.')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('vk.eraseInProgress'))).toBeNull()
})

test('another open tab locks and says the vault was erased elsewhere', async ({ page, context }) => {
  test.setTimeout(180_000)
  await createVault(page)

  const other = await context.newPage()
  await other.goto('/')
  await other.getByLabel('Master password').fill(MASTER)
  await other.getByRole('button', { name: 'Unlock' }).click()
  await expect(other.getByRole('navigation', { name: 'Main' })).toBeVisible({ timeout: 45_000 })

  const dialog = await openSettingsErase(page)
  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()

  await expect(other.getByRole('heading', { name: 'This device’s vault was erased in another tab' })).toBeVisible({ timeout: 30_000 })
  await expect(other.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
  await expect(other.getByText('Backup files and passkeys stored by your device are not affected.')).toBeVisible()

  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
})

test('unlocked erase asks for the master password again after the recent-unlock window', async ({ page }) => {
  test.setTimeout(180_000)
  await createVault(page)

  // Move the page's clock forward without waiting two real minutes.
  await page.evaluate(() => {
    const fastForward = 5 * 60_000
    const realNow = Date.now
    ;(window as unknown as { __restoreNow?: () => void }).__restoreNow = () => {
      Date.now = realNow
    }
    Date.now = () => realNow() + fastForward
  })

  const dialog = await openSettingsErase(page)
  await expect(dialog.getByText('Confirm it is you')).toBeVisible()
  await expect(dialog.getByRole('button', { name: ERASE_BUTTON })).toBeDisabled()

  await page.evaluate(() => (window as unknown as { __restoreNow: () => void }).__restoreNow())
  await dialog.getByLabel('Master password').fill(MASTER)
  await dialog.getByRole('button', { name: 'Confirm master password' }).click()
  await expect(dialog.getByText('Confirmed.')).toBeVisible({ timeout: 30_000 })

  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await dialog.getByRole('button', { name: ERASE_BUTTON }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible({ timeout: 45_000 })
})

test('an installed app says the icon stays and the first load needs the network', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true })
  })
  await createVault(page)
  await lockNow(page)

  const dialog = await openLockScreenErase(page)
  await expect(dialog.getByText('The installed app stays.')).toBeVisible()
  await expect(dialog.getByText('does not uninstall VaultKey')).toBeVisible()
  await expect(dialog.getByText('The VaultKey icon or app on your Home Screen or app list')).toBeVisible()
  await expect(dialog.getByText('Open VaultKey with an internet connection', { exact: false })).toBeVisible()
  await expect(dialog.getByText('may show the browser’s error page', { exact: false })).toBeVisible()
})

test('the erase dialog keeps its actions reachable on a short phone screen', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 360, height: 568 })
  await createVault(page)
  await lockNow(page)

  const dialog = await openLockScreenErase(page)
  await expect(dialog.getByRole('heading', { name: 'Erase all data on this device' })).toBeVisible()

  const cancel = dialog.getByRole('button', { name: 'Cancel' })
  const erase = dialog.getByRole('button', { name: ERASE_BUTTON })
  for (const button of [cancel, erase]) {
    const box = await button.boundingBox()
    expect(box, 'button should be rendered').not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(568)
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)

  await dialog.getByLabel('Type ERASE to confirm').fill('ERASE')
  await dialog.getByLabel('I understand that this device’s vault cannot be recovered').check()
  await expect(erase).toBeEnabled()
})
