import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, settle, tab, unlock } from './helpers'

// WCAG 2.2 levels A and AA: the standard the project targets (2.0/2.1 A/AA are subsets).
// Best-practice rules are not part of it.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']

/** Runs the scan and adds each distinct problem to `found` (rule + element), so one run reports everything. */
async function scan(page: Page, where: string, found: Map<string, string>) {
  // Let CSS transitions/animations (e.g. segmented control restyling) settle before scanning,
  // and move the pointer off any control so hover styles don't affect contrast measurements.
  await page.mouse.move(0, 0)
  await settle(page)
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  for (const v of violations) {
    for (const node of v.nodes) {
      const target = node.target.join(' ')
      const key = `${v.id} ${target}`
      if (found.has(key)) continue
      const detail = (node.failureSummary ?? '').split('\n').slice(1, 3).join(' ').replace(/\s+/g, ' ').trim().slice(0, 260)
      found.set(key, `[${where}] ${v.id} (${v.impact}) ${target}\n      ${v.help}. ${detail}`)
    }
  }
}

async function addEntry(page: Page) {
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Example bank')
  await page.getByLabel('Username or email').fill('sam@example.com')
  await page.getByLabel('Website').fill('bank.example.com')
  await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
  await page.getByLabel('Remind me to change this password').check()
  await page.getByLabel('Tags').fill('money')
}

for (const scheme of ['light', 'dark'] as const) {
  test(`no WCAG A/AA problems on any screen (${scheme} mode)`, async ({ page }) => {
    test.setTimeout(180_000)
    const found = new Map<string, string>()
    await page.emulateMedia({ colorScheme: scheme })
    await page.addInitScript(() => localStorage.setItem('vk.theme', 'system'))

    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
    await scan(page, 'first screen', found)
    await page.getByRole('button', { name: 'Restore from a backup' }).click()
    await scan(page, 'restore screen', found)
    await page.getByRole('button', { name: 'Back', exact: true }).click()

    await createVault(page, async () => scan(page, 'recovery key confirmation', found))
    await scan(page, 'empty vault', found)

    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.getByText('Card', { exact: true }).click()
    await page.getByRole('button', { name: 'Add a field' }).click()
    await scan(page, 'card form with an extra field', found)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await addEntry(page)
    await page.getByLabel('One-time code secret', { exact: true }).fill('JBSWY3DPEHPK3PXP')
    await scan(page, 'add-password form', found)
    await page.getByText('Password style').click()
    await scan(page, 'add-password form with password style open', found)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Example bank' })).toBeVisible()
    await expect(page.getByTestId('totp-code')).toHaveText(/\d/)
    await page.getByRole('button', { name: 'Show password' }).click()
    await scan(page, 'password details', found)
    await page.getByRole('button', { name: 'Back to vault' }).click()
    await scan(page, 'vault list', found)

    await page.getByRole('button', { name: 'Password Health' }).click()
    await scan(page, 'password health', found)
    await page.getByRole('button', { name: 'Back to vault' }).click()

    await lockNow(page)
    await scan(page, 'locked/unlock screen', found)
    await page.getByRole('button', { name: 'Erase this device' }).click()
    await scan(page, 'locked: erase dialog', found)
    await page.keyboard.press('Escape')
    await unlock(page)
    await tab(page, 'Vault').click()

    await tab(page, 'Overview').click()
    await scan(page, 'overview', found)
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('combobox', { name: 'Search items and actions' })).toBeFocused()
    await scan(page, 'quick find', found)
    await page.keyboard.press('Escape')
    await tab(page, 'Apps').click()
    await scan(page, 'applications', found)
    await page.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('dialog', { name: 'Confirm delete' })).toBeVisible()
    await scan(page, 'applications: confirm delete dialog', found)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Change password' }).click()
    await expect(page.getByRole('dialog', { name: 'Change password' })).toBeVisible()
    await scan(page, 'applications: change password dialog', found)
    await page.getByRole('button', { name: 'Cancel' }).click()

    await tab(page, 'Generator').click()
    await scan(page, 'generator (password)', found)
    await page.getByRole('button', { name: 'Passphrase' }).click()
    await scan(page, 'generator (passphrase)', found)
    await page.getByText('Check a password').click()
    await page.getByText('Hash some text (advanced)').click()
    await scan(page, 'generator with tools open', found)

    await tab(page, 'Reminders').click()
    await scan(page, 'reminders', found)

    await tab(page, 'Settings').click()
    await scan(page, 'settings', found)
    for (const panel of [
      'Change master password',
      'Make a new recovery key',
      'Unlock with this device',
      'Make a new vault key',
      'Replace from backup',
    ]) {
      await page.getByRole('button', { name: panel, exact: true }).click()
      await scan(page, `settings: ${panel}`, found)
      await page.getByRole('button', { name: panel, exact: true }).click()
    }
    await page.getByRole('button', { name: 'Export as CSV' }).click()
    await scan(page, 'settings: export dialog', found)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Erase all data' }).click()
    await scan(page, 'settings: erase dialog', found)
    await page.keyboard.press('Escape')

    expect([...found.values()], `${found.size} accessibility problem(s) in ${scheme} mode`).toEqual([])
  })
}

test('moving to another screen moves keyboard focus to its heading', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Generator').click()
  await expect(page.getByRole('heading', { name: 'Generator' })).toBeFocused()
  await tab(page, 'Settings').click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeFocused()
})

test('main navigation is reachable by Tab and activates with Enter and Space', async ({ page }) => {
  await createVault(page)

  const firstNav = tab(page, 'Vault')
  await firstNav.focus()
  await expect(firstNav).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(tab(page, 'Overview')).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeFocused()
  await expect(tab(page, 'Overview')).toHaveAttribute('aria-current', 'page')
  await expect(tab(page, 'Vault')).not.toHaveAttribute('aria-current', 'page')

  await tab(page, 'Generator').focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'Generator' })).toBeFocused()
  await expect(tab(page, 'Generator')).toHaveAttribute('aria-current', 'page')
})

test('dialog opens by keyboard, Escape closes it, and focus returns to the trigger', async ({ page }) => {
  await createVault(page)
  await addEntry(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await tab(page, 'Apps').click()

  const trigger = page.getByRole('button', { name: 'Delete', exact: true })
  await trigger.focus()
  await page.keyboard.press('Enter')

  const dialog = page.getByRole('dialog', { name: 'Confirm delete' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused() // Enter must not delete by accident

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('everything you tap or type into is at least 44 px tall', async ({ page }) => {
  test.setTimeout(120_000)
  const tooSmall = async () => {
    await settle(page)
    return page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, select, summary, textarea, input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not(.sr-only)')]
        .filter((el) => {
          const box = el.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden' && box.height < 43.5
        })
        .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40)}" is ${Math.round(el.getBoundingClientRect().height)}px`),
    )
  }

  await page.goto('/')
  expect(await tooSmall(), 'first screen').toEqual([])
  await createVault(page)
  expect(await tooSmall(), 'vault').toEqual([])
  await addEntry(page)
  expect(await tooSmall(), 'add-password form').toEqual([])
  await page.getByRole('button', { name: 'Cancel' }).click()
  for (const name of ['Generator', 'Reminders', 'Settings']) {
    await tab(page, name).click()
    expect(await tooSmall(), name).toEqual([])
  }
  await page.getByRole('button', { name: 'Erase all data' }).click()
  expect(await tooSmall(), 'erase dialog').toEqual([])
})
