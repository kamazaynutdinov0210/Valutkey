import { expect, test, type Locator, type Page } from '@playwright/test'
import { createVault, lockNow, tab } from './helpers'

/** The lowest contrast between each text and the brightest spot behind it, while the picture stands at `moment` seconds.
 *  The words are made see-through for the picture, so only what lies behind them is measured. */
async function lowest(page: Page, texts: Locator, moment: number, wholeBox = false): Promise<{ text: string; ratio: number }[]> {
  await page.evaluate((s) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = s * 1000 }), moment)
  const found = await texts.evaluateAll((els, wholeBox) => els.filter((e) => e.checkVisibility()).map((e) => {
    const range = document.createRange()
    range.selectNodeContents(e)
    const { x, y, width, height } = (wholeBox ? e : range).getBoundingClientRect()
    return { text: (e.textContent ?? '').trim().slice(0, 40), x, y, width, height, colour: getComputedStyle(e).color.match(/[\d.]+/g)!.slice(0, 3).map(Number) }
  }), wholeBox)
  await texts.evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).style.opacity = '0')))
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  await texts.evaluateAll((els) => els.forEach((e) => ((e as HTMLElement).style.opacity = '')))
  return page.evaluate(async ({ picture, found, wholeBox }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))]))
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    // For a whole window, spots of 4 by 4 pixels are compared: a star of one pixel hides no letter.
    if (wholeBox) { pen.imageSmoothingQuality = 'high'; pen.drawImage(image, 0, 0, image.width / 4, image.height / 4) }
    else pen.drawImage(image, 0, 0)
    const light = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return found.map(({ text, x, y, width, height, colour }) => {
      const { data } = pen.getImageData(Math.floor(x), Math.floor(y), Math.ceil(width) / (wholeBox ? 4 : 1), Math.ceil(height) / (wholeBox ? 4 : 1))
      let most = 0
      for (let i = 0; i < data.length; i += 4) most = Math.max(most, light([data[i]!, data[i + 1]!, data[i + 2]!]))
      return { text, ratio: (light(colour) + 0.05) / (most + 0.05) }
    })
  }, { picture, found, wholeBox })
}
const tooLow = (all: { text: string; ratio: number }[]) => all.filter((t) => t.ratio < 4.5).map((t) => `${t.text}: ${t.ratio.toFixed(2)}`)
const MOMENTS = [0.6, 5, 11, 17, 24, 33, 46]

test('text is readable anywhere on the picture behind the open vault', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'a phone has a plain background')
  await createVault(page)
  // Only the picture is left, and one box as large as the window stands in for a text in either colour used on it.
  // The sparks are left out: a dot of 3px that passes by hides no letter.
  await page.evaluate(() => {
    document.querySelectorAll('.spark').forEach((s) => s.remove())
    const over = document.querySelector<HTMLElement>('.over-scene')!
    for (const child of over.children) if (!child.querySelector('.scene')) (child as HTMLElement).style.visibility = 'hidden'
    for (const colour of ['text-foreground', 'text-muted-foreground']) {
      const box = over.appendChild(document.createElement('p'))
      box.className = `everywhere ${colour}`
      box.textContent = colour
      Object.assign(box.style, { position: 'fixed', inset: '0', zIndex: '-5' })
    }
  })
  const low: string[] = []
  for (const [width, height] of [[1280, 800], [1920, 1080], [900, 620]] as const) {
    await page.setViewportSize({ width, height })
    for (const moment of MOMENTS) low.push(...tooLow(await lowest(page, page.locator('.everywhere'), moment, true)).map((t) => `${width}px, ${moment} s: ${t}`))
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  low.push(...tooLow(await lowest(page, page.locator('.everywhere'), 0, true)).map((t) => `standing still: ${t}`))
  expect(low).toEqual([])
})

test('the sidebar has no panel, so the picture shows through it', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'a phone has no sidebar')
  await createVault(page)
  const nav = page.getByRole('navigation', { name: 'Main' })
  expect(await nav.evaluate((e) => { const { backgroundColor, backgroundImage, boxShadow } = getComputedStyle(e); return [backgroundColor, backgroundImage, /^none$|rgba\(0, 0, 0, 0\)/.test(boxShadow)] })).toEqual(['rgba(0, 0, 0, 0)', 'none', true])
  const [box, picture] = [await nav.boundingBox(), await page.locator('.scene').boundingBox()]
  expect(picture!.x).toBeLessThanOrEqual(box!.x)
  expect(picture!.width).toBeGreaterThan(box!.width * 2)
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
    await expect(page.locator('.over-scene .scene')).toHaveAttribute('aria-hidden', 'true')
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

test('Help shows the picture too, with one scroll bar, and gives the page back as it was', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'a phone has a plain background')
  await createVault(page)
  await tab(page, 'Settings').click()
  await page.evaluate(() => scrollTo(0, 400))
  await tab(page, 'Help').click()
  await expect(page.locator('.help .scene')).toBeVisible()
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).toBe('hidden')
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.help .scene')).toHaveCount(0)
  expect(await page.evaluate(() => scrollY)).toBe(400)
})
