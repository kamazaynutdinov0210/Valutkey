/**
 * VaultKey has no client-side URL routes: the app always starts at the document root.
 * Keep the offline navigation handler narrower than the whole service-worker scope.
 */
export const APP_NAVIGATION_ALLOWLIST: readonly RegExp[] = [
  /^\/(?:\?.*)?$/,
  /^\/index\.html(?:\?.*)?$/,
]

export function isAppNavigation(url: URL): boolean {
  const pathnameAndSearch = url.pathname + url.search
  return APP_NAVIGATION_ALLOWLIST.some((pattern) => pattern.test(pathnameAndSearch))
}
