import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { absoluteLinkPreview, linkPreviewSites } from './link-preview'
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
  transformIndexHtml: (html, { path }) => absoluteLinkPreview(html.replaceAll('%VERSION%', version), linkPreviewSites(process.env), path),
})

export default defineConfig(({ mode }) => ({
  define: { __VAULTKEY_VERSION__: JSON.stringify(version), __VAULTKEY_E2E__: JSON.stringify(mode === 'e2e') },
  plugins: [
    react(),
    VitePWA({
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
        globPatterns: ['**/*.{js,css,html,svg,png,wasm,webmanifest,woff2}', 'assets/{valley,valley-side,light-1,light-2,shield,stand}-*.webp'],
        // The link preview image and the public pages are not part of the app, so they are not kept for offline use.
        globIgnores: ['preview.png', '{about,privacy,terms}/**', 'assets/site-*'],
        // the typed-password dictionaries are one big chunk; cache it so the meter works offline
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
    headersFile(),
    linkPreview(),
  ],
  preview: { headers: SECURITY_HEADERS },
  worker: { format: 'es' }, // the Argon2 worker is a module worker
  build: {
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
        about: 'about/index.html',
        privacy: 'privacy/index.html',
        terms: 'terms/index.html',
        ...(mode === 'e2e' ? { cryptoCheck: 'e2e-fixtures/crypto-check.html' } : {}),
      },
    },
  },
}))
