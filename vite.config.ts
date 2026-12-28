import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { absoluteLinkPreview, linkPreviewSites } from './link-preview'
import { LEGAL_DATE, legalHtml, privacy, terms } from './src/legal'
import { SECURITY_HEADERS, toHeadersFile } from './security-headers'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// Emits dist/_headers so the host applies the same CSP we test against.
const headersFile = (): Plugin => ({
  name: 'vaultkey-headers-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: toHeadersFile() })
  },
})

// Link previews need full addresses, which are only known when the site is built. See docs/DEPLOYMENT.md.
const linkPreview = (): Plugin => ({
  name: 'vaultkey-link-preview',
  transformIndexHtml: (html, { path }) => absoluteLinkPreview(html.replaceAll('%VERSION%', version).replace('%LEGAL_DATE%', LEGAL_DATE).replace('%TERMS%', () => legalHtml(terms('site'))).replace('%PRIVACY%', () => legalHtml(privacy('site'))), linkPreviewSites(process.env), path),
})

// Everything that ends up in the program, with its licence as its authors wrote it.
function licences(): string {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').trim()
  const { packages } = JSON.parse(read('./package-lock.json')) as { packages: Record<string, { version: string; dev?: boolean; license?: string }> }
  const parts = Object.entries(packages).filter(([path, p]) => path !== '' && !p.dev).map(([path, p]) => {
    const file = readdirSync(new URL(`./${path}/`, import.meta.url)).find((f) => /^licen[cs]e/i.test(f))
    return `${path.replace(/^.*node_modules\//, '')} ${p.version} (${p.license})\n\n${file ? read(`./${path}/${file}`) : 'The package names its licence, but has no licence file.'}`
  })
  return [`VaultKey ${version}\n\n${read('./LICENSE')}`, ...parts, `JetBrains Mono\n\n${read('./src/assets/fonts/OFL.txt')}`,
    'Electron and Chromium\n\nTheir licences are in the files LICENSE.electron.txt and LICENSES.chromium.html, next to the program.'].join(`\n\n${'-'.repeat(60)}\n\n`) + '\n'
}

// The Windows app has no server that could send headers or licence texts, so both are files beside the page.
const desktopFiles = (): Plugin => ({
  name: 'vaultkey-desktop-files',
  transformIndexHtml: (html) => html.replace(/^\s*<(meta (property="og:|name="twitter:)|link rel="(icon|apple-touch-icon)").*\n/gm, '').replace(/<title>.*<\/title>/, '<title>VaultKey</title>'),
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'headers.json', source: JSON.stringify(SECURITY_HEADERS) })
    this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: licences() })
    this.emitFile({ type: 'asset', fileName: 'icon-192.png', source: readFileSync(new URL('./public/icon-192.png', import.meta.url)) })
  },
})

export default defineConfig(({ mode }) => {
  const desktop = mode === 'desktop'
  return {
  publicDir: desktop ? false : 'public',
  define: { __VAULTKEY_DESKTOP__: JSON.stringify(desktop), __VAULTKEY_VERSION__: JSON.stringify(version), __VAULTKEY_E2E__: JSON.stringify(mode === 'e2e') },
  plugins: [
    react(),
    VitePWA({
      disable: desktop, // the files are already on the computer
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // 'prompt': a new version never swaps in while a vault may be unlocked.
      registerType: 'prompt',
      injectRegister: false, // we register from main.tsx; no inline script needed
      manifest: {
        id: '/',
        name: 'VaultKey',
        short_name: 'VaultKey',
        description: 'A private password manager and generator that works offline.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#08100c',
        theme_color: '#08100c',
        categories: ['security', 'utilities'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest,woff2}', 'assets/{valley,valley-open,light-1,light-2,shield,stand}-*.webp'],
        // The link preview image and the public pages are not part of the app, so they are not kept for offline use.
        globIgnores: ['preview.png', '{about,privacy,terms}/**', 'assets/site-*'],
        // the typed-password dictionaries are one big chunk; cache it so the meter works offline
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
    ...(desktop ? [desktopFiles()] : [headersFile(), linkPreview()]),
  ],
  preview: { headers: SECURITY_HEADERS },
  worker: { format: 'es' }, // the Argon2 worker is a module worker
  build: {
    ...(desktop ? { outDir: 'desktop/app', emptyOutDir: true } : {}),
    target: 'es2022',
    // The CSP has no data: in font-src, so a small font must stay a file.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    sourcemap: false,
    // The one large chunk is the typed-password dictionary. It loads only when a password is first checked, and is cached for offline use.
    chunkSizeWarningLimit: 1300,
    // Only `vite build --mode e2e` includes the crypto check page used by Playwright.
    // The normal production build never ships it.
    rollupOptions: {
      input: {
        main: 'index.html',
        ...(desktop ? {} : { about: 'about/index.html', privacy: 'privacy/index.html', terms: 'terms/index.html' }),
        ...(mode === 'e2e' ? { cryptoCheck: 'e2e-fixtures/crypto-check.html' } : {}),
      },
    },
  },
  }
})
