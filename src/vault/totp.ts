import { asBuffer } from '../crypto/encoding'

/**
 * One-time codes as most sites use them: TOTP (RFC 6238) on top of HOTP (RFC 4226). The hashing is the
 * browser's own HMAC; this file only reads the secret and cuts the result down to a few digits.
 */
export interface TotpConfig {
  secret: Uint8Array
  hash: 'SHA-1' | 'SHA-256' | 'SHA-512'
  digits: number
  period: number // seconds
}

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const HASHES: Record<string, TotpConfig['hash']> = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }
/** Sites use at least 80 bits. Shorter text is more likely a code or a typing mistake than a secret. */
const MIN_SECRET_BYTES = 10

function fromBase32(text: string): Uint8Array | null {
  const clean = text.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  const out: number[] = []
  let value = 0
  let bits = 0
  for (const ch of clean) {
    const index = BASE32.indexOf(ch)
    if (index < 0) return null
    value = ((value << 5) | index) & 0xfff
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >>> bits) & 0xff)
    }
  }
  return out.length >= MIN_SECRET_BYTES ? Uint8Array.from(out) : null
}

/** A whole number from a link, or null if it is something else or outside the limits. */
function wholeNumber(text: string | null, fallback: number, min: number, max: number): number | null {
  if (text === null) return fallback
  const n = /^\d{1,3}$/.test(text) ? Number(text) : NaN
  return n >= min && n <= max ? n : null
}

/** Reads a setup key or an otpauth:// link. Null if it is anything else: no code is better than a wrong one. */
export function parseTotp(text: string): TotpConfig | null {
  const link = /^\s*otpauth:\/\/totp\/[^?]*\?(.*)$/is.exec(text)
  const params = new URLSearchParams(link?.[1]?.trim() ?? '')
  const secret = fromBase32(link ? (params.get('secret') ?? '') : text)
  const hash = HASHES[(params.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '')]
  const digits = wholeNumber(params.get('digits'), 6, 6, 8)
  const period = wholeNumber(params.get('period'), 30, 10, 300)
  return secret && hash && digits !== null && period !== null ? { secret, hash, digits, period } : null
}

/** The code for a moment, and when it stops being the current one (both in ms). */
export async function totpCode({ secret, hash, digits, period }: TotpConfig, now: number): Promise<{ code: string; endsAt: number }> {
  const step = Math.floor(now / 1000 / period)
  const counter = new DataView(new ArrayBuffer(8))
  counter.setBigUint64(0, BigInt(step))
  const key = await crypto.subtle.importKey('raw', asBuffer(secret), { name: 'HMAC', hash }, false, ['sign'])
  const mac = new DataView(await crypto.subtle.sign('HMAC', key, counter))
  const offset = mac.getUint8(mac.byteLength - 1) & 0x0f
  const number = (mac.getUint32(offset) & 0x7fffffff) % 10 ** digits
  return { code: String(number).padStart(digits, '0'), endsAt: (step + 1) * period * 1000 }
}
