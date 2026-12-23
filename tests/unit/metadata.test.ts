import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'
import { absoluteLinkPreview, linkPreviewSites } from '../../link-preview'

const meta = (attribute: 'name' | 'property', key: string, content: string) =>
  `<meta ${attribute}="${key}" content="${content}" />`

const TITLE = 'VaultKey: your vault, on this device'
const DESCRIPTION = 'Passwords encrypted on your own device. Works offline, with no account and no server.'
const ALT = 'VaultKey, a green shield, and the words: Your vault, on this device.'

describe('document metadata', () => {
  it('describes the local-first app', () => {
    expect(html).toContain(`<title>${TITLE}</title>`)
    expect(html).toContain(
      meta('name', 'description', 'VaultKey keeps your passwords encrypted on your own device. It works offline, with no account and no server.'),
    )
    expect(html).toContain(meta('name', 'theme-color', '#0b100e'))
  })

  it('includes same-origin Open Graph metadata', () => {
    expect(html).toContain(meta('property', 'og:site_name', 'VaultKey'))
    expect(html).toContain(meta('property', 'og:type', 'website'))
    expect(html).toContain(meta('property', 'og:title', TITLE))
    expect(html).toContain(meta('property', 'og:description', DESCRIPTION))
    expect(html).toContain(meta('property', 'og:image', '/preview.png'))
    expect(html).toContain(meta('property', 'og:image:type', 'image/png'))
    expect(html).toContain(meta('property', 'og:image:width', '1200'))
    expect(html).toContain(meta('property', 'og:image:height', '630'))
    expect(html).toContain(meta('property', 'og:image:alt', ALT))
  })

  it('includes same-origin Twitter metadata', () => {
    expect(html).toContain(meta('name', 'twitter:card', 'summary_large_image'))
    expect(html).toContain(meta('name', 'twitter:title', TITLE))
    expect(html).toContain(meta('name', 'twitter:description', DESCRIPTION))
    expect(html).toContain(meta('name', 'twitter:image', '/preview.png'))
    expect(html).toContain(meta('name', 'twitter:image:alt', ALT))
  })
})

describe('link preview addresses', () => {
  const build = (env: Record<string, string>) => absoluteLinkPreview(html, linkPreviewSites(env))

  it('stay relative when the address is not known', () => expect(build({})).toBe(html))

  it('use SITE_URL for the image, the page address and the canonical link', () => {
    const out = build({ SITE_URL: 'https://vault.example.com/', CF_PAGES_URL: 'https://abc123.vaultkey.pages.dev' })
    expect(out).toContain(meta('property', 'og:image', 'https://vault.example.com/preview.png'))
    expect(out).toContain(meta('name', 'twitter:image', 'https://vault.example.com/preview.png'))
    expect(out).toContain(meta('property', 'og:url', 'https://vault.example.com/'))
    expect(out).toContain('<link rel="canonical" href="https://vault.example.com/" />')
    expect(out).not.toContain('pages.dev')
  })

  it('give each public page its own address', () => {
    const out = absoluteLinkPreview('<head></head>', { canonical: 'https://vault.example.com' }, '/about/index.html')
    expect(out).toContain('<link rel="canonical" href="https://vault.example.com/about/" />')
  })

  it('use a Cloudflare deployment address for the image only, never as the site’s own address', () => {
    const out = build({ CF_PAGES_URL: 'https://abc123.vaultkey.pages.dev' })
    expect(out).toContain(meta('property', 'og:image', 'https://abc123.vaultkey.pages.dev/preview.png'))
    expect(out).not.toContain('og:url')
    expect(out).not.toContain('canonical')
  })

  it.each(['vault.example.com', 'javascript:alert(1)', 'https://example.com/app', 'https://user:pw@example.com', 'https://example.com/?a="><script>'])(
    'refuse %s with a clear message',
    (SITE_URL) => expect(() => build({ SITE_URL })).toThrow(/SITE_URL must be/),
  )
})
