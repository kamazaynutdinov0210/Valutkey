// Times the real app with large made-up vaults. Build and serve it first (npm run build, npm run preview), then:
//   node scripts/measure.mjs [items...]      for example: node scripts/measure.mjs 1000 5000
import { chromium } from '@playwright/test'

const URL_BASE = process.env.APP_URL ?? 'http://localhost:4173'
const sizes = process.argv.slice(2).map(Number)
const MASTER = 'plume sunset harbor violet onion fabric ladder'
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--enable-precise-memory-info'] })

for (const size of sizes.length ? sizes : [1000, 5000]) {
  const page = await browser.newPage()
  page.setDefaultTimeout(120_000)
  await page.goto(URL_BASE)
  await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0)
  const start = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0].startTime)
  await page.getByLabel('Master password').fill(MASTER)
  await page.getByLabel('Type it again').fill(MASTER)
  await page.getByRole('button', { name: 'Create my vault' }).click()
  const key = (await page.getByTestId('recovery-key').textContent()).trim()
  await page.getByLabel('Type the last four characters to confirm you saved it').fill(key.slice(-4))
  await page.getByRole('button', { name: 'Continue' }).click()
  const tab = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })

  await tab('Settings').click()
  const rows = Array.from({ length: size }, (_, i) => `Account ${i},user${i}@example.com,Made-up-${i}-${(i * 7919) % 100003}-pw,https://site-${i}.example.com,Note ${i},tag${i % 12}`)
  await page.getByLabel('Choose CSV file').setInputFiles({ name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.from(`title,username,password,url,notes,tags\n${rows.join('\n')}\n`) })
  const importButton = page.getByRole('button', { name: /^Import selected/ })
  await importButton.waitFor()
  let t = Date.now()
  await importButton.click()
  await page.getByText(/^Imported/).waitFor()
  const saveAll = Date.now() - t

  const unlocks = []
  for (let i = 0; i < 3; i++) {
    await tab('Lock').click()
    await page.getByLabel('Master password').fill(MASTER)
    t = Date.now()
    await page.getByRole('button', { name: 'Unlock' }).click()
    await page.getByText('Account 0', { exact: true }).waitFor()
    unlocks.push(Date.now() - t)
  }

  // From a key press to the next painted frame, inside the page.
  const search = await page.evaluate(async () => {
    const box = document.querySelector('input[type=search]') ?? [...document.querySelectorAll('input')][0]
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    const times = []
    for (const text of ['a', 'ac', 'account 9', 'account 99', 'user4', 'tag3', '', 'zzz', '']) {
      const from = performance.now()
      set.call(box, text)
      box.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      times.push(performance.now() - from)
    }
    return times
  })
  const memory = await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1048576))
  process.stdout.write(`${JSON.stringify({ items: size, firstPaintMs: Math.round(start), encryptAndSaveAllMs: saveAll, unlockMedianMs: median(unlocks), searchMedianMs: Math.round(median(search)), searchSlowestMs: Math.round(Math.max(...search)), heapMB: memory })}\n`)
  await page.close()
}
await browser.close()
