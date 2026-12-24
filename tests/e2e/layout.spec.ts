import { expect, test, type Page } from '@playwright/test'
import { createVault, lockNow, openFilters, tab } from './helpers'

// Design rules that only show on a real screen: nothing scrolls sideways, a button label stays on one
// line and in full, and every control reached with Tab shows a focus ring. See docs/DESIGN_SYSTEM.md.

const LONG_TITLE = 'Averyveryverylongunbrokentitlethatcannotwrapanywhereatallonaphone'
const LONG_USER = 'someone.with.a.very.long.address@a-very-long-company-name.example.com'
test.use({ actionTimeout: 15_000 })

const WIDTHS: Record<string, number[]> = { desktop: [320, 768, 1280], 'phone-360': [360] }

/** The user's own words may be shortened with an ellipsis; the app's labels may not. */
const labelProblems = (page: Page, own: string[]) =>
  page.evaluate((own) => {
    const out = new Set<string>()
    const over = document.documentElement.scrollWidth - document.documentElement.clientWidth
    if (over > 0) out.add(`page scrolls sideways by ${over}px`)
    for (const button of document.querySelectorAll<HTMLElement>('button, summary, [role=button], label.cursor-pointer')) {
      if (!button.checkVisibility()) continue
      const box = button.getBoundingClientRect()
      const walk = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const text = node.textContent?.trim() ?? ''
        const parent = node.parentElement!
        if (!text || own.includes(text) || parent.closest('.sr-only')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const lines = [...range.getClientRects()].filter((r) => r.width > 0)
        if (new Set(lines.map((r) => Math.round(r.top))).size > 1) out.add(`wraps: ${text}`)
        if (lines.some((r) => r.left < box.left - 1 || r.right > box.right + 1)) out.add(`spills out: ${text}`)
        if (lines.some((r) => r.left < -1 || r.right > innerWidth + 1)) out.add(`off the screen: ${text}`)
        if (parent.scrollWidth > parent.clientWidth + 1 && getComputedStyle(parent).overflowX !== 'visible') out.add(`cut off: ${text}`)
      }
    }
    return [...out]
  }, own)

/**
 * The app's text uses the device's own font, and some are much wider than others. This spaces letters
 * out until labels are about as wide as in DejaVu Sans, a very wide one, so the result does not depend on
 * this machine's fonts. Where the text is already that wide, it adds nothing.
 */
const WIDE_FONT_EM_PER_LETTER = 0.6115
const widerFont = (page: Page, on: boolean) =>
  page.evaluate(({ on, target }) => {
    const sheet = new CSSStyleSheet()
    if (on) {
      const sample = 'Replace vault from a backup Save new master password Overview Reminders Generator Settings'
      const text = document.createElement('canvas').getContext('2d')!
      text.font = `600 100px ${getComputedStyle(document.body).fontFamily}`
      const extra = Math.max(0, target - text.measureText(sample).width / 100 / sample.length)
      // The phone tabs are set 0.025em tighter than other text, so they keep that difference.
      sheet.replaceSync(`* { letter-spacing: ${extra}em !important } nav .tracking-tight { letter-spacing: ${extra - 0.025}em !important }`)
    }
    document.adoptedStyleSheets = [sheet]
  }, { on, target: WIDE_FONT_EM_PER_LETTER })

/** Tabs through the whole screen, from the top of the page, and reports every stop without a visible ring. */
async function ringProblems(page: Page): Promise<{ stops: number; problems: string[] }> {
  await page.evaluate(() => { document.querySelectorAll('[data-seen]').forEach((e) => e.removeAttribute('data-seen'))
    const top = document.createElement('span')
    top.tabIndex = -1
    document.body.prepend(top)
    top.focus({ preventScroll: true })
    top.remove() // Tab goes on from where it was
  })
  const problems: string[] = []
  let stops = 0
  for (let i = 0; i < 200; i++) {
    await page.keyboard.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (!el || el === document.body) return 'outside' // focus left the page for the browser's own controls
      if (el.hasAttribute('data-seen')) return 'again'
      el.setAttribute('data-seen', '')
      const s = getComputedStyle(el)
      const visible = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 && !/, 0\)$|\/ 0\)$|transparent/.test(s.outlineColor)
      return visible ? 'ok' : `no focus ring: <${el.tagName.toLowerCase()}> ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 60)}`
    })
    if (stop === 'again') break
    if (stop === 'outside') { if (stops) break; continue }
    stops++
    if (stop !== 'ok') problems.push(stop)
  }
  return { stops, problems }
}

test('every screen: no sideways scroll, whole button labels, visible focus ring', async ({ page }, info) => {
  test.setTimeout(180_000)
  const widths = WIDTHS[info.project.name] ?? [360]
  const base = page.viewportSize()!
  const found: string[] = []
  const check = async (screen: string, { rings = true } = {}) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: base.height })
      for (const problem of await labelProblems(page, [LONG_TITLE, LONG_USER])) found.push(`${screen} at ${width}px: ${problem}`)
      if (width > 360) continue
      await widerFont(page, true)
      for (const problem of await labelProblems(page, [LONG_TITLE, LONG_USER])) found.push(`${screen} at ${width}px, wide font: ${problem}`)
      await widerFont(page, false)
    }
    if (rings) {
      const { stops, problems } = await ringProblems(page)
      expect(stops, `${screen}: Tab reaches the controls`).toBeGreaterThan(1)
      found.push(...problems.map((p) => `${screen}: ${p}`))
    }
    await page.setViewportSize(base)
  }

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome to VaultKey' })).toBeVisible()
  await check('first screen')
  await page.getByRole('button', { name: 'Restore from a backup' }).click()
  await check('restore')
  await createVault(page, async () => check('recovery key'))
  await check('empty vault')

  await page.getByRole('button', { name: 'Add item', exact: true }).click()
  for (const type of ['Secure note', 'Card', 'Identity', 'Wi-Fi']) {
    await page.getByText(type, { exact: true }).click()
    if (type === 'Card') await page.getByRole('button', { name: 'Add a field' }).click()
    await check(`${type} form`, { rings: type === 'Card' })
  }
  await page.getByText('Login', { exact: true }).click()
  await page.getByLabel('Title', { exact: true }).fill(LONG_TITLE)
  await page.getByLabel('Username or email').fill(LONG_USER)
  await page.getByLabel('Website').fill('bank.example.com')
  await page.getByLabel('Password', { exact: true }).fill('a-typed-password-0O0')
  await page.getByLabel('One-time code secret', { exact: true }).fill('JBSWY3DPEHPK3PXP')
  await page.getByLabel('Tags').fill('money, home')
  await page.getByLabel('Remind me to change this password').check()
  await page.getByLabel('Every', { exact: true }).fill('1')
  await page.getByLabel('Unit').selectOption('day')
  await page.getByText('Password style').click()
  await page.getByText('Account details').click()
  await check('entry form')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: LONG_TITLE })).toBeVisible()
  await page.getByRole('button', { name: 'Show password' }).click()
  await check('entry')
  await page.getByRole('button', { name: 'Delete' }).click()
  await check('delete question', { rings: false })
  await page.getByRole('button', { name: 'Keep it' }).click()
  await page.getByRole('button', { name: 'Change password' }).click()
  await check('change password')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await tab(page, 'Overview').click()
  await check('overview')
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Search items and actions' }).fill('a')
  await check('quick find', { rings: false })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Password health' }).click()
  await check('password health')
  await page.getByRole('button', { name: 'Back to vault' }).click()
  await openFilters(page)
  await check('vault')
  await tab(page, 'Reminders').click()
  await check('reminders')
  await tab(page, 'Generator').click()
  await page.getByText('Check a password').click()
  await page.getByText('Hash some text (advanced)').click()
  await check('generator')
  await tab(page, 'Apps').click()
  await check('apps')
  await page.getByRole('button', { name: 'Change password' }).click()
  await check('apps, change password', { rings: false })
  await page.keyboard.press('Escape')
  await tab(page, 'Settings').click()
  await check('settings')
  for (const panel of ['Change master password', 'Make a new recovery key', 'Unlock with this device', 'Make a new vault key', 'Replace from backup']) {
    const toggle = page.getByRole('button', { name: panel, exact: true })
    await toggle.click()
    await check(`settings, ${panel}`, { rings: false })
    await toggle.click()
  }
  await page.getByRole('button', { name: 'Export as CSV' }).click()
  await check('export question', { rings: false })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Erase all data' }).click()
  await check('erase question', { rings: false })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Help', exact: true }).click()
  await check('help', { rings: false })
  await page.keyboard.press('Escape')
  await lockNow(page)
  await check('locked')
  await page.getByRole('button', { name: 'I forgot my password' }).click()
  await check('recovery')

  expect(found).toEqual([])
})
