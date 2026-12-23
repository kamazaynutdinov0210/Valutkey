/** Works out the site's address at build time, so link previews (og:, twitter:) can use full URLs. */
export interface LinkPreviewSites {
  /** The site's real address. Only this one may be announced as the page's own address. */
  canonical?: string
  /** Where the preview image can be loaded from. */
  image?: string
}

function origin(name: string, value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined
  const url = URL.canParse(value.trim()) ? new URL(value.trim()) : null
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) throw new Error(`${name} must be a full address such as https://vault.example.com`)
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error(`${name} must be the site's address only, with no path or sign-in details`)
  return url.origin
}

export function linkPreviewSites(env: Record<string, string | undefined>): LinkPreviewSites {
  const canonical = origin('SITE_URL', env.SITE_URL)
  // Cloudflare Pages sets CF_PAGES_URL to the address of one deployment, not of the site. It is good
  // enough to load an image from, but a vault belongs to one address, so it is never shown as canonical.
  return { canonical, image: canonical ?? origin('CF_PAGES_URL', env.CF_PAGES_URL) }
}

/** `path` is the page being built, such as /about/index.html. */
export function absoluteLinkPreview(html: string, { canonical, image }: LinkPreviewSites, path = '/index.html'): string {
  const page = path.replace(/index\.html$/, '')
  let out = html
  if (image) out = out.replaceAll('content="/preview.png"', `content="${image}/preview.png"`)
  if (canonical) out = out.replace('</head>', `  <link rel="canonical" href="${canonical}${page}" />\n    <meta property="og:url" content="${canonical}${page}" />\n  </head>`)
  return out
}
