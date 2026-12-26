import { expect, test, type Locator, type Page } from '@playwright/test'
import { createVault, lockNow } from './helpers'

/** The lowest contrast between each text and the brightest spot behind it, while the picture stands at `moment` seconds.
 *  The words are made see-through for the picture, so only what lies behind them is measured. */
async function lowest(page: Page, texts: Locator, moment: number): Promise<{ text: string; ratio: number }[]> {
  await page.evaluate((s) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = s * 1000 }), moment)
  const found = await texts.evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => {
    const range = document.createRange()
    range.selectNodeContents(e)
    const { x, y, width, height } = range.getBoundingClientRect()
    return { text: (e.textContent ?? '').trim().slice(0, 40), x, y, width, height, colour: getComputedStyle(e).color.match(/[\d.]+/g)!.slice(0, 3).map(Number) }
  }))
  await texts.evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).style.opacity = '0')))
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  await texts.evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).style.opacity = '')))
  return page.evaluate(async ({ picture, found }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))]))
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    pen.drawImage(image, 0, 0)
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return found.map(({ text, x, y, width, height, colour }) => {
      const { data } = pen.getImageData(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height))
      let most = 0
      for (let i = 0; i < data.length; i += 4) most = Math.max(most, light([data[i]!, data[i + 1]!, data[i + 2]!]))
      return { text, ratio: (light(colour) + 0.05) / (most + 0.05) }
    })
  }, { picture, found })
}
const tooLow = (all: { text: string; ratio: number }[]) => all.filter((t) => t.ratio < 4.5).map((t) => `${t.text}: ${t.ratio.toFixed(2)}`)
const MOMENTS = [0.6, 5, 11, 17, 24, 33, 46]

test('the names in the sidebar stay readable while the picture behind them moves', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'a phone has no sidebar')
  await createVault(page)
  const names = page.getByRole('navigation', { name: 'Main' }).locator('button > span:not([aria-hidden]):not(.sr-only)')
  for (const height of [900, 620]) {
    await page.setViewportSize({ width: 1280, height })
    for (const moment of MOMENTS) expect(tooLow(await lowest(page, names, moment)), `${height}px, ${moment} s`).toEqual([])
  }
})

test('the words of the first screen stay readable over the valley', async ({ page }) => {
  await createVault(page)
  await lockNow(page)
  const words = page.locator('.auth aside p, .auth aside h2, main .enter-welcome > :first-child p')
  for (const moment of MOMENTS) expect(tooLow(await lowest(page, words, moment)), `${moment} s`).toEqual([])
})

test('the introduction stays readable over the valley', async ({ page }) => {
  await page.goto('/about/')
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))))
  const words = page.locator('.brand-panel h1, .brand-panel p, .brand-panel a.site-link')
  for (const moment of MOMENTS) expect(tooLow(await lowest(page, words, moment)), `${moment} s`).toEqual([])
})

test('the pictures move, are only pictures, and stand still with less motion', async ({ page }) => {
  await createVault(page)
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).length)
  if ((page.viewportSize()?.width ?? 0) >= 768) {
    await expect(page.locator('nav .scene')).toHaveAttribute('aria-hidden', 'true')
    expect(await running()).toBeGreaterThan(3)
  }
  await lockNow(page)
  await expect(page.locator('.auth .scene')).toHaveAttribute('aria-hidden', 'true')
  expect(await running()).toBeGreaterThan(5)
  expect(await page.locator('.scene img, .shield-float img').evaluateAll((all) => all.every((i) => (i as HTMLImageElement).alt === '' && (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
