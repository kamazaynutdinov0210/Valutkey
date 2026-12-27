/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Replaced by Vite with the version in package.json at build time. */
declare const __VAULTKEY_VERSION__: string

/** True only in `vite build --mode e2e`. The production build substitutes `false`. */
declare const __VAULTKEY_E2E__: boolean

/** True only in `vite build --mode desktop`, the page inside the Windows app. */
declare const __VAULTKEY_DESKTOP__: boolean

/** What the Windows app offers to the page. See desktop/preload.cjs. */
interface Window {
  readonly vaultkeyDesktop?: { clearClipboard(): Promise<void>; onLock(lock: () => void): void }
}
