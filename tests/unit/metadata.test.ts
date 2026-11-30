import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'

const meta = (attribute: 'name' | 'property', key: string, content: string) =>
  `<meta ${attribute}="${key}" content="${content}" />`

describe('document metadata', () => {
  it('describes the local-first app', () => {
    expect(html).toContain(
      meta('name', 'description', 'VaultKey is a local-first, offline password vault that keeps encrypted secrets in your browser.'),
    )
  })

  it('includes same-origin Open Graph metadata', () => {
    expect(html).toContain(meta('property', 'og:site_name', 'VaultKey'))
    expect(html).toContain(meta('property', 'og:type', 'website'))
    expect(html).toContain(meta('property', 'og:title', 'VaultKey — offline password vault'))
    expect(html).toContain(meta('property', 'og:description', 'A private password manager and generator that works offline.'))
    expect(html).toContain(meta('property', 'og:image', '/icon-512.png'))
    expect(html).toContain(meta('property', 'og:image:type', 'image/png'))
    expect(html).toContain(meta('property', 'og:image:width', '512'))
    expect(html).toContain(meta('property', 'og:image:height', '512'))
    expect(html).toContain(meta('property', 'og:image:alt', 'VaultKey app icon'))
  })

  it('includes same-origin Twitter metadata', () => {
    expect(html).toContain(meta('name', 'twitter:card', 'summary'))
    expect(html).toContain(meta('name', 'twitter:title', 'VaultKey — offline password vault'))
    expect(html).toContain(meta('name', 'twitter:description', 'A private password manager and generator that works offline.'))
    expect(html).toContain(meta('name', 'twitter:image', '/icon-512.png'))
  })
})
