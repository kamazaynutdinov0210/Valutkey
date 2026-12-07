#!/usr/bin/env node
// Verifies that the security headers VaultKey ships are actually applied.
//
// Two modes:
//   node scripts/check-live-headers.mjs --file dist/_headers
//       Local preflight: validates the generated header file's shape.
//   node scripts/check-live-headers.mjs --url https://vaultkey.example
//       Post-deploy: fetches the live site and compares every header in
//       dist/_headers, then checks HTTPS redirect and cache rules.
//
// Read-only: it sends a few normal GET requests and stores nothing.
import { readFileSync } from 'node:fs'

const HEADERS_FILE = 'dist/_headers'
const failures = []
const notes = []

function fail(message) {
  failures.push(message)
}

function note(message) {
  notes.push(message)
}

function parseHeadersFile(text) {
  const blocks = new Map()
  let selector = null
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    if (!/^\s/.test(line)) {
      selector = line.trim()
      blocks.set(selector, [])
      continue
    }
    if (selector === null) continue
    const colon = line.indexOf(':')
    if (colon === -1) continue
    blocks.get(selector).push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()])
  }
  return blocks
}

function toHeaderMap(entries) {
  const map = new Map()
  for (const [name, value] of entries) map.set(name.toLowerCase(), value)
  return map
}

function normalise(value) {
  return value.replace(/\s+/g, ' ').trim()
}

// Independent of the header file, so a hand-edited _headers file cannot pass.
function assertSecurityHeaders(map, label) {
  const get = (name) => map.get(name.toLowerCase()) ?? null

  const csp = get('Content-Security-Policy')
  if (!csp) {
    fail(`${label}: missing Content-Security-Policy`)
  } else {
    const required = [
      "default-src 'none'",
      "script-src 'self' 'wasm-unsafe-eval'",
      "connect-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "require-trusted-types-for 'script'",
    ]
    for (const directive of required) {
      if (!csp.includes(directive)) fail(`${label}: CSP is missing "${directive}"`)
    }
    if (csp.includes("'unsafe-inline'")) fail(`${label}: CSP allows 'unsafe-inline'`)
    if (csp.includes("'unsafe-eval'")) fail(`${label}: CSP allows 'unsafe-eval'`)
    if (csp.includes('http:')) fail(`${label}: CSP allows a plain-http source`)
  }

  if ((get('X-Content-Type-Options') ?? '').toLowerCase() !== 'nosniff') {
    fail(`${label}: X-Content-Type-Options must be nosniff`)
  }
  if ((get('Referrer-Policy') ?? '').toLowerCase() !== 'no-referrer') {
    fail(`${label}: Referrer-Policy must be no-referrer`)
  }
  if ((get('Cross-Origin-Opener-Policy') ?? '').toLowerCase() !== 'same-origin') {
    fail(`${label}: Cross-Origin-Opener-Policy must be same-origin`)
  }
  if ((get('Cross-Origin-Resource-Policy') ?? '').toLowerCase() !== 'same-origin') {
    fail(`${label}: Cross-Origin-Resource-Policy must be same-origin`)
  }

  const hsts = get('Strict-Transport-Security') ?? ''
  const maxAge = Number((/max-age=(\d+)/i.exec(hsts) ?? [])[1])
  if (!hsts) fail(`${label}: missing Strict-Transport-Security`)
  else if (!Number.isFinite(maxAge) || maxAge <= 0) fail(`${label}: HSTS must set a positive max-age`)

  const permissions = get('Permissions-Policy') ?? ''
  for (const feature of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()', 'usb=()']) {
    if (!permissions.includes(feature)) fail(`${label}: Permissions-Policy is missing ${feature}`)
  }
}

function assertNoCache(map, label) {
  const cacheControl = (map.get('cache-control') ?? '').toLowerCase()
  if (!/no-cache|no-store/.test(cacheControl)) {
    fail(`${label}: expected Cache-Control no-cache (got "${cacheControl || 'nothing'}")`)
  }
}

function loadExpectedHeaders() {
  let text
  try {
    text = readFileSync(HEADERS_FILE, 'utf8')
  } catch {
    fail(`cannot read ${HEADERS_FILE}; run "npm run build" first`)
    return null
  }
  const root = parseHeadersFile(text).get('/*')
  if (!root) {
    fail(`${HEADERS_FILE} has no "/*" block`)
    return null
  }
  return toHeaderMap(root)
}

async function checkFile() {
  const expected = loadExpectedHeaders()
  if (!expected) return
  assertSecurityHeaders(expected, HEADERS_FILE)

  const blocks = parseHeadersFile(readFileSync(HEADERS_FILE, 'utf8'))
  for (const selector of ['/', '/index.html', '/sw.js']) {
    const block = blocks.get(selector)
    if (!block) fail(`${HEADERS_FILE}: missing the "${selector}" block`)
    else assertNoCache(toHeaderMap(block), `${HEADERS_FILE} ${selector}`)
  }

  const assets = toHeaderMap(blocks.get('/assets/*') ?? [])
  if (!/immutable/.test((assets.get('cache-control') ?? '').toLowerCase())) {
    fail(`${HEADERS_FILE}: /assets/* should be immutable`)
  }
  note(`validated ${HEADERS_FILE} (${expected.size} headers)`)
}

async function checkLive(url) {
  if (!/^https:\/\//i.test(url)) {
    fail('the live check requires an https:// URL')
    return
  }
  const expected = loadExpectedHeaders()
  if (!expected) return

  let response
  try {
    response = await fetch(url, { redirect: 'follow' })
  } catch (error) {
    fail(`could not fetch ${url}: ${error.message}`)
    return
  }
  if (!response.ok) {
    fail(`${url} returned HTTP ${response.status}`)
    return
  }

  for (const [name, value] of expected) {
    const actual = response.headers.get(name)
    if (actual === null) {
      fail(`live: missing header ${name}`)
    } else if (normalise(actual) !== normalise(value)) {
      fail(`live: ${name} differs\n      expected: ${normalise(value)}\n      actual:   ${normalise(actual)}`)
    }
  }
  assertSecurityHeaders(toHeaderMap(response.headers), 'live')

  // The HTML entry point and the service worker must never be cached, or
  // people stay on an old build (and an old service worker).
  for (const path of ['/index.html', '/sw.js']) {
    try {
      const res = await fetch(new URL(path, url), { redirect: 'follow' })
      if (!res.ok) fail(`live: ${path} returned HTTP ${res.status}`)
      else assertNoCache(toHeaderMap(res.headers), `live ${path}`)
    } catch (error) {
      fail(`live: could not fetch ${path}: ${error.message}`)
    }
  }

  // HTTPS only: plain HTTP must redirect, not serve the app.
  const plain = new URL(url)
  plain.protocol = 'http:'
  try {
    const res = await fetch(plain, { redirect: 'manual' })
    if (res.status >= 200 && res.status < 300) {
      fail(`live: ${plain.origin} served over plain HTTP instead of redirecting`)
    } else if (![301, 302, 307, 308].includes(res.status)) {
      note(`live: plain HTTP returned ${res.status}; confirm the host enforces HTTPS`)
    } else {
      const location = res.headers.get('location') ?? ''
      if (location.startsWith('http://')) fail(`live: HTTP redirects to http://, not https://`)
    }
  } catch (error) {
    note(`live: plain-HTTP probe skipped (${error.message})`)
  }

  note(`checked ${url}`)
}

const args = process.argv.slice(2)
function argValue(name) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

const fileMode = args.includes('--file')
const url = argValue('--url') ?? process.env.VAULTKEY_URL
const file = argValue('--file')

if (fileMode) {
  await checkFile()
} else if (url) {
  await checkLive(url)
} else {
  console.error('usage: node scripts/check-live-headers.mjs --file dist/_headers')
  console.error('   or: node scripts/check-live-headers.mjs --url https://example.com')
  process.exit(2)
}

for (const message of notes) console.log(`note: ${message}`)
if (failures.length > 0) {
  console.error(`\n${failures.length} security-header check(s) failed:`)
  for (const message of failures) console.error(`  - ${message}`)
  process.exit(1)
}
console.log('All security-header checks passed.')
