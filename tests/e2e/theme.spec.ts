import { expect, test, type Page } from '@playwright/test'
import { createVault, tab, unlock } from './helpers'

const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
const DARK = 'rgb(8, 16, 12)'

test('is always dark, whatever the device prefers or an older version saved', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('vk.theme', 'light'))
  await createVault(page)
  expect(await background(page)).toBe(DARK)
  expect(await page.evaluate(() => localStorage.getItem('vk.theme'))).toBeNull() // the old choice is gone, not just ignored
  await tab(page, 'Settings').click()
  await expect(page.getByLabel('Reduce motion')).toBeVisible()
  await expect(page.getByLabel(/theme|appearance/i)).toHaveCount(0)
  for (const path of ['/about/', '/privacy/', '/terms/']) {
    await page.goto(path)
    expect(await background(page), path).toBe(DARK)
  }
})

test('the sidebar can be narrowed to its icons, and stays that way', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await createVault(page)
  const nav = page.getByRole('navigation', { name: 'Main' })
  const width = async () => (await nav.boundingBox())!.width
  expect(await width()).toBeGreaterThan(200)
  await nav.getByRole('button', { name: 'Icons only' }).click()
  expect(await width()).toBeLessThan(100)
  await nav.getByRole('button', { name: 'Generator' }).click() // the names stay for a screen reader
  await expect(page.getByRole('heading', { name: 'Generator' })).toBeVisible()
  await page.reload()
  await unlock(page)
  expect(await width()).toBeLessThan(100)
  await nav.getByRole('button', { name: 'Show names' }).click()
  expect(await width()).toBeGreaterThan(200)
})

test('"Reduce motion" stops every movement at once', async ({ page }) => {
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.getByLabel('Reduce motion').check()
  await tab(page, 'Generator').click()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  expect(await page.locator('section').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
})
