/**
 * Trusted Types trial, enabled only when the browser provides the capability.
 * The policy is deliberately tiny: it only permits the app's own service worker
 * and the local Argon2 worker. It cannot create HTML or script bodies, and it
 * rejects every other script URL, including cross-origin and inline URLs.
 *
 * `createScriptURL` returns a TrustedScriptURL at runtime. The local type keeps
 * that opaque object assignable to Worker/service-worker APIs whose DOM types
 * do not yet know about Trusted Types.
 */

export interface TrustedScriptPolicy {
  createScriptURL(value: string): string
}

export interface TrustedTypesFactory {
  createPolicy(name: string, options: { createScriptURL(value: string): string }): TrustedScriptPolicy
}

const POLICY_NAME = 'default'
const MAX_URL_LENGTH = 2048

function isDev(): boolean {
  try {
    return typeof import.meta.env !== 'undefined' && import.meta.env.DEV === true
  } catch {
    return false
  }
}

function locationHref(): string {
  return typeof location === 'undefined' ? 'http://localhost/' : location.href
}

function locationOrigin(): string {
  return typeof location === 'undefined' ? 'http://localhost' : location.origin
}

/** Allow only same-origin script URLs VaultKey itself loads. `allowDevWorker`
 * permits the un-hashed Vite dev worker URL; it must be false in production
 * builds (see SEC-004). */
export function isAllowedScriptUrl(value: string, base: string = locationHref(), origin: string = locationOrigin(), allowDevWorker: boolean = isDev()): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return false

  let url: URL
  try {
    url = new URL(value, base)
  } catch {
    return false
  }
  if (url.origin !== origin) return false
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  if (url.username || url.password) return false

  const path = url.pathname
  if (path === '/sw.js') return url.search === '' && url.hash === ''
  if (/^\/assets\/argon2\.worker-[A-Za-z0-9_-]+\.js$/.test(path)) return url.search === '' && url.hash === ''
  // The raw Vite dev worker URL is only allowed in development (SEC-004);
  // production uses the hashed /assets/argon2.worker-*.js path above.
  if (allowDevWorker && (path === '/src/argon2.worker.ts' || path.endsWith('/src/argon2.worker.ts'))) return url.search === '' && url.hash === ''
  return false
}

function browserFactory(): TrustedTypesFactory | null {
  const candidate = (globalThis as { trustedTypes?: unknown }).trustedTypes
  if (!candidate || (typeof candidate !== 'object' && typeof candidate !== 'function')) return null
  const createPolicy = (candidate as { createPolicy?: unknown }).createPolicy
  return typeof createPolicy === 'function' ? (candidate as TrustedTypesFactory) : null
}

/** Returns null when the browser has no Trusted Types capability. */
export function createTrustedScriptPolicy(
  factory: TrustedTypesFactory | null,
  base: string = locationHref(),
  origin: string = locationOrigin(),
): TrustedScriptPolicy | null {
  if (!factory || typeof factory.createPolicy !== 'function') return null
  try {
    return factory.createPolicy(POLICY_NAME, {
      createScriptURL: (value: string) => {
        if (!isAllowedScriptUrl(value, base, origin)) throw new TypeError('VaultKey blocked an unapproved script URL')
        return value
      },
    })
  } catch {
    // A duplicate policy or a CSP restriction means we must not pretend enforcement is active.
    return null
  }
}

let cached: TrustedScriptPolicy | null | undefined

function currentPolicy(): TrustedScriptPolicy | null {
  if (cached === undefined) cached = createTrustedScriptPolicy(browserFactory())
  return cached
}

/** Call before any script URL sink so Workbox's string registration uses the policy too. */
export function initTrustedTypes(): boolean {
  return currentPolicy() !== null
}

/** Returns a TrustedScriptURL where supported, otherwise the original string. */
export function trustedScriptUrl(value: string): string {
  const policy = currentPolicy()
  return policy ? policy.createScriptURL(value) : value
}
