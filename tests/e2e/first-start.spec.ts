import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { AGE_STATEMENT, LEGAL_VERSION, TERMS_STATEMENT } from '../../src/legal'
import { agree, createVault, lockNow, settle } from './helpers'

// Every other test starts after this step; here nobody has agreed to anything yet.
test.use({ storageState: { cookies: [], origins: [] } })

test('nothing can be made or restored before age and terms are both confirmed', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible()
  const [age, terms, go] = [page.getByRole('checkbox', { name: AGE_STATEMENT }), page.getByRole('checkbox', { name: TERMS_STATEMENT }), page.getByRole('button', { name: 'Continue' })]
  await expect(age).not.toBeChecked()
  await expect(terms).not.toBeChecked()
  await expect(page.getByRole('button', { name: 'Restore from a backup' })).toHaveCount(0)
  await expect(go).toBeDisabled()
  await age.check()
  await expect(go).toBeDisabled()
  await terms.check()
  await age.uncheck()
  await expect(go).toBeDisabled()
  expect(await page.evaluate(() => localStorage.getItem('vk.terms'))).toBeNull()

  await age.check()
  await go.click()
  await expect(page.getByRole('button', { name: 'Restore from a backup' })).toBeVisible()
  // Only the version is kept: no age, no name, no time.
  expect(await page.evaluate(() => localStorage.getItem('vk.terms'))).toBe(LEGAL_VERSION)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
})

test('the terms and the privacy notice open inside VaultKey and are easy to read', async ({ page }) => {
  await page.goto('/')
  for (const [button, words] of [['Terms of use', 'parent or guardian'], ['Privacy notice', 'no accounts, no analytics']] as const) {
    await page.getByRole('button', { name: button }).click()
    const text = page.getByRole('dialog', { name: button })
    await expect(text).toContainText(words)
    await settle(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: button })).toBeFocused()
  }
})

test('a new version of the terms is asked for a new vault, and never locks someone out of theirs', async ({ page }) => {
  await page.goto('/')
  await agree(page)
  await createVault(page)
  await lockNow(page)
  await page.evaluate(() => localStorage.setItem('vk.terms', '2020-01-01'))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
  await page.evaluate(() => new Promise((done) => { const r = indexedDB.deleteDatabase('vaultkey'); r.onsuccess = r.onerror = () => done(0) }))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible()
})
