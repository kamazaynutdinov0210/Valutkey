import { expect, test, type Page } from '@playwright/test'
import { createVault, tab } from './helpers'

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const DARK = 'rgb(11, 16, 14)'
const LIGHT = 'rgb(245, 247, 244)'

test('starts dark, whatever the device prefers, and remembers another choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await createVault(page)
  expect(await background(page)).toBe(DARK)
  await tab(page, 'Settings').click()
  await page.getByLabel('Theme').selectOption('light')
  expect(await background(page)).toBe(LIGHT)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'VaultKey is locked' })).toBeVisible()
  expect(await background(page)).toBe(LIGHT)
})

test('"Match my device" follows the device while the app is open', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vk.theme', 'system'))
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  expect(await background(page)).toBe(LIGHT)
  await page.emulateMedia({ colorScheme: 'dark' })
  expect(await background(page)).toBe(DARK)
})

test('"Reduce motion" stops every movement at once', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.getByLabel('Reduce motion').check()
  await tab(page, 'Generator').click()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  expect(await page.locator('section').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})
