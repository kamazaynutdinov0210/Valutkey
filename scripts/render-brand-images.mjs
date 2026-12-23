// Draws the favicon, the app icons and the link preview image into public/. Run it after changing the
// shield or the brand colours: node scripts/render-brand-images.mjs
// It uses Playwright's own browser, or the one CHROMIUM_PATH points to.
// The shield comes from ShieldMark.tsx, the colours and the glow from index.css, so nothing is drawn twice.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const css = read('src/index.css')
const token = (name) => {
  const value = css.match(new RegExp(`--vk-${name}: (\\d+ \\d+ \\d+);`))?.[1]
  if (!value) throw new Error(`--vk-${name} not found in src/index.css`)
  return `rgb(${value.replaceAll(' ', ',')})`
}
const paths = [...read('src/ui/shell/ShieldMark.tsx').matchAll(/<path d="[^"]+" \/>/g)].map((m) => m[0]).join('')
const glow = css.match(/\.brand-panel \{[^}]*\}/)?.[0]
const root = css.match(/:root \{[^}]*\}/)?.[0]
if (!paths || !glow || !root) throw new Error('The shield or the brand panel styles moved; update this script.')

/** The green shield on a dark forest tile, as in the app. `scale` is how much of the tile the 24-unit drawing covers. */
const tile = ({ radius, scale }) => {
  const size = 64 * scale
  const at = (64 - size) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${token('brand-surface')}"/><g transform="translate(${at} ${at}) scale(${size / 24})" fill="none" stroke="${token('brand-accent')}" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`
}
const rounded = tile({ radius: 15, scale: 0.75 })
writeFileSync(new URL('../public/favicon.svg', import.meta.url), `${rounded}\n`)

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage()
const save = async (file, width, height, body, style = '') => {
  await page.setViewportSize({ width, height })
  await page.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}svg{display:block}${style}</style>${body}`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname, omitBackground: true })
}
const icon = (file, size, svg) => save(file, size, size, svg, `svg{width:${size}px;height:${size}px}`)
await icon('icon-192.png', 192, rounded)
await icon('icon-512.png', 512, rounded)
// Phones cut these two to their own shape, so the tile is square and the shield keeps clear of the edge.
await icon('icon-maskable-512.png', 512, tile({ radius: 0, scale: 0.56 }))
await icon('apple-touch-icon.png', 180, tile({ radius: 0, scale: 0.68 }))

const shield = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
await save(
  'preview.png',
  1200,
  630,
  `<main class="brand-panel"><p class="name"><span class="tile">${shield}</span>VaultKey</p><h1>Your vault,<br>on this device.</h1><p class="line">Encrypted locally. No account, no server.</p><div class="big">${shield}</div></main>`,
  `${root}${glow}
  main{position:relative;overflow:hidden;width:1200px;height:630px;padding:72px 80px;display:flex;flex-direction:column;color:${token('brand-text')};font-family:Inter,system-ui,sans-serif}
  .name{display:flex;align-items:center;gap:20px;font-size:36px;font-weight:700;letter-spacing:-.02em}
  .tile{display:grid;place-items:center;width:72px;height:72px;border-radius:22px;background:${token('brand-surface')};color:${token('brand-accent')}}
  .tile svg{width:44px;stroke-width:2}
  h1{margin-top:auto;font-size:100px;line-height:1.02;font-weight:700;letter-spacing:-.035em}
  .line{margin-top:28px;font-size:34px;font-weight:500;color:${token('brand-muted')}}
  .big{position:absolute;right:-272px;top:-50px;width:860px;color:${token('brand-accent')}}
  .big svg{stroke-width:.9}`,
)
await browser.close()
