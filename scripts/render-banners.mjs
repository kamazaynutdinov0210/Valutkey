// Draws the banners and logo files in marketing/ from the real screenshots, the brand tokens and the shield.
// Run node scripts/render-screenshots.mjs first. It uses Playwright's own browser, or the one CHROMIUM_PATH points to.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const file = (path) => new URL(`../${path}`, import.meta.url)
for (const dir of ['banners', 'logo']) mkdirSync(file(`marketing/${dir}`), { recursive: true })
const css = readFileSync(file('src/index.css'), 'utf8')
const root = css.match(/:root \{[^}]*\}/)[0]
const glow = css.match(/\.brand-panel \{[^}]*\}/)[0]
const paths = [...readFileSync(file('src/ui/shell/ShieldMark.tsx'), 'utf8').matchAll(/<path d="[^"]+" \/>/g)].map((m) => m[0]).join('')
const green = `#${css.match(/--vk-brand-accent: (\d+) (\d+) (\d+);/).slice(1).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`
const shield = (colour) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
writeFileSync(file('marketing/logo/shield-green.svg'), `${shield(green)}\n`)
writeFileSync(file('marketing/logo/shield-black.svg'), `${shield('#000000')}\n`)
writeFileSync(file('marketing/logo/shield-white.svg'), `${shield('#ffffff')}\n`)

const picture = (name) => `data:image/png;base64,${readFileSync(file(`marketing/screenshots/${name}.png`)).toString('base64')}`
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage()
const save = async (name, width, height, size, title, line, shots) => {
  await page.setViewportSize({ width, height })
  await page.setContent(`<!doctype html><style>*{margin:0;box-sizing:border-box}${root}${glow}
    main{position:relative;overflow:hidden;width:${width}px;height:${height}px;padding:${size * 0.8}px ${size * 0.9}px;color:rgb(var(--vk-brand-text));font-family:Inter,system-ui,sans-serif}
    .name{display:flex;align-items:center;gap:${size * 0.18}px;font-size:${size * 0.36}px;font-weight:700;letter-spacing:-.02em}
    .name svg{width:${size * 0.5}px}
    h1{margin-top:${size * 0.55}px;max-width:9.5em;font-size:${size}px;line-height:1.04;font-weight:700;letter-spacing:-.035em;text-wrap:balance}
    .line{margin-top:${size * 0.3}px;max-width:27em;font-size:${size * 0.36}px;line-height:1.4;font-weight:500;color:rgb(var(--vk-brand-muted))}
    img{position:absolute;border-radius:${size * 0.25}px;box-shadow:var(--vk-shadow-lg)}</style>
    <main class="brand-panel"><p class="name">${shield(green)}VaultKey by KAMAZAY</p><h1>${title}</h1><p class="line">${line}</p>${shots.map(([shot, style]) => `<img src="${picture(shot)}" style="${style}">`).join('')}</main>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: file(`marketing/banners/${name}.png`).pathname })
}
await save('social-wide', 1600, 900, 88, 'Your passwords, kept on your own device.', 'Free, open source, in beta. Not independently audited.', [['item-phone-dark', 'right:90px;top:90px;width:430px']])
await save('header', 1500, 500, 62, 'Your vault, on this device.', 'A password manager with no account and no server.', [['vault-desktop-dark', 'left:900px;top:80px;width:900px']])
await save('feature-health', 1080, 1080, 78, 'See which passwords to fix.', 'Weak, reused and missing ones, worked out on your device.', [['health-desktop-dark', 'left:70px;top:560px;width:1200px']])
await save('feature-quick-find', 1080, 1080, 78, 'Find it in a few letters.', 'Ctrl K on any screen. Passwords are never searched.', [['quick-find-desktop-dark', 'left:-130px;top:520px;width:1340px']])
await save('feature-generator', 1080, 1080, 78, 'Never invent a password again.', 'Every character has the same chance.', [['generator-phone-dark', 'left:290px;top:520px;width:500px']])
await browser.close()
