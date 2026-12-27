// Takes the screenshots in marketing/ (and two for the pages of the web version), from the real app with made-up data.
// Build the page of the Windows program (npm run desktop:page) and serve desktop/app on localhost, for example with
// npx vite preview --outDir desktop/app --port 4173, then: node scripts/render-screenshots.mjs
// It uses Playwright's own browser, or the one CHROMIUM_PATH points to.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const URL_BASE = process.env.APP_URL ?? 'http://localhost:4173'
const at = (path) => new URL(`../${path}`, import.meta.url).pathname
mkdirSync(at('marketing/screenshots'), { recursive: true })
mkdirSync(at('src/site/img'), { recursive: true })

// Nobody's real data: made-up services on example.com addresses.
const MASTER = 'plume sunset harbor violet onion fabric ladder'
const CSV = `title,username,password,url,notes,tags,type,favorite,fields
Harbour Bank,sam@example.com,Vq7}mTz2;Lr9wXe:4KdP,https://harbour-bank.example.com,,money,login,1,
Northwind Mail,sam@example.com,t%4RbNy8?Gc1!uHs6WaE,https://mail.example.com,,personal,login,1,
City Library,sam.reads,Kp3~xUq9(Zf5@jMv7TbC,https://library.example.com,,personal,login,,
Train tickets,sam@example.com,sunny-day-7,https://trains.example.com,,travel,login,,
Garden shop,sam@example.com,sunny-day-7,https://garden.example.com,,home,login,,
Photo prints,sam.prints,H2&dWk6=Ys8]nQg4LeXr,https://prints.example.com,,personal,login,,
Home Wi-Fi,,meadow-lantern-copper-violin,,,home,wifi,,Network name: Attic
Everyday card,,,,,money,card,,"Name on card: Sam Example
Card number: 4000 1234 5678 9010
Expiry date: 04/31"
Boiler service,,,,Booked for the second week of March. Ask about the pressure valve.,home,note,,
`

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })

/** WebP keeps the public page small. Chromium itself does the conversion, so no image library is needed. */
async function webp(png) {
  const page = await browser.newPage()
  const data = await page.evaluate(async (src) => {
    const image = await createImageBitmap(await (await fetch(src)).blob())
    const canvas = new OffscreenCanvas(image.width, image.height)
    canvas.getContext('2d').drawImage(image, 0, 0)
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer())
    let text = ''
    for (const b of bytes) text += String.fromCharCode(b)
    return btoa(text)
  }, `data:image/png;base64,${png.toString('base64')}`)
  await page.close()
  return Buffer.from(data, 'base64')
}

for (const [size, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 750 }],
]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: size === 'phone' ? 2 : 1.5, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const tab = (name) => page.getByRole('navigation', { name: /^(Main|More)$/ }).getByRole('button', { name })
  const shot = async (name) => {
    // Notices that come and go would only confuse a still picture.
    await page.getByText('All changes saved.').waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined)
    await page.mouse.move(0, 0)
    const png = await page.screenshot({ path: size === 'desktop' ? at(`marketing/screenshots/${name}-${size}.png`) : undefined })
    if ([`vault-desktop`, `overview-phone`].includes(`${name}-${size}`)) writeFileSync(at(`src/site/img/${name}-${size}.webp`), await webp(png))
  }

  await page.goto(URL_BASE)
  await page.getByRole('heading', { name: 'Before you start' }).waitFor()
  for (const box of await page.getByRole('checkbox').all()) await box.check() // age and terms
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByLabel('Type it again').fill(MASTER)
  await page.getByRole('button', { name: 'Create my vault' }).click()
  const key = (await page.getByTestId('recovery-key').textContent({ timeout: 30_000 })).trim()
  await page.getByLabel('Type the last four characters to confirm you saved it').fill(key.slice(-4))
  await page.getByRole('button', { name: 'Continue' }).click()

  await tab('Settings').click()
  await page.getByLabel('Choose CSV file').setInputFiles({ name: 'example.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) })
  await page.getByRole('button', { name: /^Import selected/ }).click()
  await tab('Vault').click()
  await page.getByRole('button', { name: /^Favorite: Harbour Bank/ }).click()
  if (size === 'phone') await shot('item')
  else await shot('vault')
  await page.getByRole('button', { name: 'Back to vault' }).click()
  if (size === 'phone') await shot('vault')
  await page.getByRole('button', { name: 'Password health' }).click()
  await page.getByRole('heading', { name: 'Problems found' }).waitFor()
  await page.waitForFunction(() => !document.body.textContent.includes('Checking'))
  await shot('health')
  await tab('Overview').click()
  await page.getByRole('heading', { name: 'Password check' }).waitFor()
  await page.waitForFunction(() => !document.body.textContent.includes('Checking'))
  await shot('overview')
  await tab('Generator').click()
  await shot('generator')
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Search items and actions' }).fill('ha')
  await shot('quick-find')
  await context.close()
}
await browser.close()
