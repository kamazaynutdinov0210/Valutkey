import { describe, expect, it } from 'vitest'
import { isAppNavigation } from '../../src/pwa/navigationRoutes'

describe('service worker navigation allowlist', () => {
  it('serves the app document at the root and index.html', () => {
    expect(isAppNavigation(new URL('https://app.example/'))).toBe(true)
    expect(isAppNavigation(new URL('https://app.example/?v=2'))).toBe(true)
    expect(isAppNavigation(new URL('https://app.example/index.html'))).toBe(true)
  })

  it('does not serve arbitrary paths from the app shell', () => {
    for (const path of ['/api/config', '/assets/secret.txt', '/docs/readme', '/index.html/extra']) {
      expect(isAppNavigation(new URL(`https://app.example${path}`)), path).toBe(false)
    }
  })
})
