import { expect, test } from '@playwright/test'
import { createVault } from './helpers'

const NAMES = ['Vault', 'Overview', 'Reminders', 'Generator', 'Apps']

for (const width of [320, 360, 1280]) {
  test(`navigation is readable without horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await createVault(page)

    const nav = page.getByRole('navigation', { name: 'Main' })
    const buttons = nav.getByRole('button')
    // On phones Settings, Help and Lock live in the top bar, so the bottom bar carries only the five destinations.
    const mobile = width < 768
    await expect(buttons).toHaveCount(mobile ? 5 : 10)
    expect(await buttons.evaluateAll((els) => els.map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim()))).toEqual(mobile ? NAMES : ['Quick findCtrl K', ...NAMES, 'Settings', 'Lock', 'Help', 'Icons only'])
    if (mobile) {
      const top = page.getByRole('navigation', { name: 'More' })
      for (const name of ['Quick find', 'Help', 'Settings', 'Lock']) {
        const box = await top.getByRole('button', { name }).boundingBox()
        expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(44)
        expect(box?.width ?? 0, name).toBeGreaterThanOrEqual(44)
      }
    }

    const boxes = await buttons.evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect()
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, height: box.height }
    }))
    for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(44)
    for (let i = 1; i < boxes.length; i++) {
      if (width < 768) {
        expect(boxes[i]!.left).toBeGreaterThanOrEqual(boxes[i - 1]!.right - 1)
      } else {
        expect(boxes[i]!.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1)
      }
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(nav.getByRole('button', { name: 'Vault' })).toHaveAttribute('aria-current', 'page')
  })
}

test('reminder badge is announced and does not cover the mobile icon', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await createVault(page)
  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill('Due soon')
  await page.getByLabel('Password', { exact: true }).fill('a-typed-password-1')
  await page.getByLabel('Remind me to change this password').check()
  await page.getByLabel('Every').fill('1')
  await page.getByLabel('Unit').selectOption('days')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Due soon' })).toBeVisible()

  const reminder = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: /^Reminders, 1 due soon$/ })
  await expect(reminder).toBeVisible()
  // The nav padding animates when the badge appears; measure only after the transition settles.
  await page.waitForTimeout(250)
  const geometry = await page.evaluate(() => {
    const button = document.querySelector<HTMLElement>('nav[aria-label="Main"] button[aria-label^="Reminders,"]')
    const icon = button?.querySelector('svg')?.getBoundingClientRect()
    const badge = button?.querySelector('span[aria-hidden="true"]')?.getBoundingClientRect()
    return {
      icon: icon && { left: icon.left, right: icon.right, top: icon.top, bottom: icon.bottom },
      badge: badge && { left: badge.left, right: badge.right, top: badge.top, bottom: badge.bottom },
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      classes: button?.className,
      paddingTop: button && getComputedStyle(button).paddingTop,
      buttonTop: button?.getBoundingClientRect().top,
    }
  })
  expect(geometry.icon).toBeTruthy()
  expect(geometry.badge).toBeTruthy()
  const icon = geometry.icon!
  const badge = geometry.badge!
  const overlapX = Math.max(0, Math.min(icon.right, badge.right) - Math.max(icon.left, badge.left))
  const overlapY = Math.max(0, Math.min(icon.bottom, badge.bottom) - Math.max(icon.top, badge.top))
  expect(overlapX * overlapY, JSON.stringify(geometry)).toBe(0)
  expect(geometry.overflow).toBeLessThanOrEqual(1)
})

test('a new screen opens at its top, even after a little scrolling', async ({ page }) => {
  await createVault(page)
  const go = (name: string) => page.getByRole('navigation', { name: /^(Main|More)$/ }).getByRole('button', { name }).click()
  await go('Settings')
  await page.evaluate(() => window.scrollTo(0, 40))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(40)
  await go('Generator')
  await expect(page.getByRole('heading', { name: 'Generator', exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
