import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// The public pages: about, privacy and terms. They are served beside the app but are not part of it.

for (const path of ['/about/', '/privacy/', '/terms/']) {
  test(`${path} is readable, stays inside the screen and asks no other site for anything`, async ({ page }) => {
    const outside: string[] = []
    page.on('request', (r) => { if (!r.url().startsWith('data:') && new URL(r.url()).origin !== new URL(page.url() === 'about:blank' ? r.url() : page.url()).origin) outside.push(r.url()) })
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    for (const theme of ['dark', 'light']) {
      for (const width of [320, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 })
        await page.goto(path)
        await page.evaluate((t) => localStorage.setItem('vk.theme', t), theme)
        await page.reload()
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${theme} ${width}`).toBeLessThanOrEqual(0)
      }
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']).analyze()
      expect(violations.map((v) => `${theme}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    }
    expect(outside).toEqual([])
    expect(errors).toEqual([])
  })
}

test('the page’s generator makes real passwords, and never reads one aloud', async ({ page }) => {
  await page.goto('/about/')
  const value = page.locator('[data-demo="value"]')
  await expect(value).toHaveText(/^\S{20}$/)
  const first = await value.textContent()
  await page.getByRole('button', { name: 'Make a password' }).click()
  await expect(value).not.toHaveText(first ?? '')
  await page.getByRole('slider').fill('32')
  await expect(value).toHaveText(/^\S{32}$/)
  await expect(page.getByRole('status')).not.toContainText((await value.textContent()) ?? '')
})

test('"Open VaultKey" opens the app, and every link on the page has somewhere to go', async ({ page, request }) => {
  await page.goto('/about/')
  const links = await page.getByRole('link').evaluateAll((all) => all.map((a) => a.getAttribute('href') ?? ''))
  for (const href of new Set(links)) {
    if (href.startsWith('#')) await expect(page.locator(href)).toHaveCount(1)
    else if (href.startsWith('/')) expect((await request.get(href)).status(), href).toBe(200)
    else expect(href).toMatch(/^https:\/\/github\.com\//)
  }
  await page.getByRole('banner').getByRole('link', { name: 'Open VaultKey' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
})
