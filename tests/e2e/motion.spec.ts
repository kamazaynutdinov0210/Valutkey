import { expect, test } from '@playwright/test'
import { createVault, lockNow, tab } from './helpers'

const animationsOf = (selector: string) => `[...document.querySelectorAll(${JSON.stringify(selector)})].map((e) => getComputedStyle(e).animationName + ' ' + getComputedStyle(e).animationDelay)`

test('copy says so on the button, keeps its size and name, and shows no value', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await createVault(page)
  await tab(page, 'Generator').click()
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  const before = await copy.boundingBox()
  await copy.click()
  await expect(copy.getByText('Copied')).toBeVisible()
  await expect(copy.locator('svg')).toBeVisible()
  const secret = (await page.getByTestId('generated').textContent()) ?? ''
  expect(await copy.innerHTML()).not.toContain(secret)
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(secret)
  expect(await copy.evaluate((e) => (e as HTMLElement).offsetWidth)).toBe(Math.round(before!.width))
  await expect(copy.getByText('Copied')).toBeHidden({ timeout: 5_000 }) // and back again
})

test('copy does not claim success when the browser refuses', async ({ page }) => {
  await page.addInitScript(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')) })
  await createVault(page)
  await tab(page, 'Generator').click()
  const copy = page.getByRole('button', { name: 'Copy', exact: true })
  await copy.click()
  await expect(page.getByText('Couldn’t copy.', { exact: false })).toBeVisible()
  await expect(copy.getByText('Copied')).toBeHidden()
})

test('screens and rows appear in sequence on opening, never while searching', async ({ page }) => {
  await createVault(page)
  for (const title of ['Alpha', 'Beta']) {
    await page.getByRole('button', { name: 'Add item', exact: true }).click()
    await page.getByLabel('Title', { exact: true }).fill(title)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.getByRole('button', { name: 'Back to vault' }).click()
  }
  await tab(page, 'Overview').click()
  await expect(page.getByRole('heading', { name: 'Password check' })).toBeVisible()
  const parts = (await page.evaluate(animationsOf('main section.enter-sequence > *'))) as string[]
  expect(parts).toEqual(['none 0s', 'vk-rise 0.02s', 'vk-rise 0.04s'])

  await tab(page, 'Vault').click()
  const rows = page.getByRole('main').getByRole('listitem')
  await expect(rows).toHaveCount(2)
  await expect(page.locator('.enter-rows')).toHaveCount(0) // over soon after opening
  await page.getByLabel('Search', { exact: true }).fill('alp')
  await expect(rows).toHaveCount(1)
  await page.getByLabel('Search', { exact: true }).fill('')
  await expect(rows).toHaveCount(2)
  await expect(page.locator('.enter-rows')).toHaveCount(0)
})

test('the dial on the locked screen turns only while the password is being checked', async ({ page }) => {
  await createVault(page)
  await lockNow(page)
  const running = () => page.evaluate(() => [...document.querySelectorAll('.dial')].filter((d) => d.getAnimations().length > 0 && d.checkVisibility()).length)
  expect(await running()).toBe(0)
  await page.evaluate(() => document.querySelector('form')!.setAttribute('aria-busy', 'true'))
  expect(await running()).toBe(1)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await running()).toBe(0)
})

test('the picture behind the sidebar moves, is only a picture, and stops with less motion', async ({ page }) => {
  await createVault(page)
  const art = page.locator('.safe-art')
  const running = () => art.evaluate((a) => a.getAnimations({ subtree: true }).length)
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await expect(art).toBeHidden() // a phone has no sidebar
    expect(await running()).toBe(0)
    return
  }
  await expect(art).toBeVisible()
  await expect(art).toHaveAttribute('aria-hidden', 'true')
  expect(await running()).toBe(5)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(art).toBeVisible()
  expect(await running()).toBe(0)
  await lockNow(page) // the menu above it still works
})

test('a dialog grows from the button that opened it, and is a bottom sheet on a phone', async ({ page }) => {
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Alpha')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const button = page.getByRole('button', { name: 'Delete', exact: true })
  await button.scrollIntoViewIfNeeded()
  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Delete item' })
  await expect(dialog).toBeVisible()
  await dialog.evaluate((d) => Promise.allSettled(d.getAnimations().map((a) => a.finished)))
  if (page.viewportSize()!.width < 640) {
    const box = (await dialog.boundingBox())!
    expect(Math.round(box.width)).toBe(page.viewportSize()!.width)
    expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height)
    expect(await dialog.evaluate((d) => getComputedStyle(d).animationName)).toBe('vk-sheet')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    return
  }
  const off = await dialog.evaluate((d) => {
    const from = [...document.querySelectorAll('main button')].find((b) => b.textContent === 'Delete')!.getBoundingClientRect()
    const box = d.getBoundingClientRect()
    const [x = 0, y = 0] = getComputedStyle(d).transformOrigin.split(' ').map(parseFloat)
    return Math.hypot(box.x + x - (from.x + from.width / 2), box.y + y - (from.y + from.height / 2))
  })
  expect(off).toBeLessThan(12) // it is measured while the box is still 3% small
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
