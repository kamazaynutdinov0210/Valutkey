import { describe, expect, it } from 'vitest'
import { parseTotp, totpCode } from '../../src/vault/totp'

// RFC 6238, appendix B. The secret is "12345678901234567890", repeated to the length of each hash, in base32.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function base32(length: number): string {
  const bits = [...'1234567890'.repeat(7).slice(0, length)].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join('')
  return (bits.match(/.{1,5}/g) ?? []).map((b) => ALPHABET[parseInt(b.padEnd(5, '0'), 2)]).join('')
}
const RFC_SECRET = { SHA1: base32(20), SHA256: base32(32), SHA512: base32(64) }

async function codeAt(text: string, seconds: number): Promise<string> {
  const config = parseTotp(text)
  if (!config) throw new Error('not readable')
  return (await totpCode(config, seconds * 1000)).code
}

describe('one-time codes', () => {
  it.each([
    [59, '94287082', '46119246', '90693936'],
    [1111111109, '07081804', '68084774', '25091201'],
    [1111111111, '14050471', '67062674', '99943326'],
    [1234567890, '89005924', '91819424', '93441116'],
    [2000000000, '69279037', '90698825', '38618901'],
    [20000000000, '65353130', '77737706', '47863826'],
  ])('match the values published in RFC 6238 at %i seconds', async (seconds, sha1, sha256, sha512) => {
    const link = (algorithm: keyof typeof RFC_SECRET) => `otpauth://totp/Example?secret=${RFC_SECRET[algorithm]}&algorithm=${algorithm}&digits=8`
    expect(await codeAt(link('SHA1'), seconds)).toBe(sha1)
    expect(await codeAt(link('SHA256'), seconds)).toBe(sha256)
    expect(await codeAt(link('SHA512'), seconds)).toBe(sha512)
  })

  it('reads a key the way sites print it', async () => {
    expect(RFC_SECRET.SHA1).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
    for (const text of ['GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', ' gezd gnbv gy3t qojq gezd gnbv gy3t qojq ', 'GEZD-GNBV-GY3T-QOJQ-GEZD-GNBV-GY3T-QOJQ===='])
      expect(await codeAt(text, 59)).toBe('287082')
  })

  it('reads the settings in a link, and uses the usual ones when they are missing', () => {
    expect(parseTotp('otpauth://totp/Shop:sam?secret=JBSWY3DPEHPK3PXP&issuer=Shop')).toMatchObject({ hash: 'SHA-1', digits: 6, period: 30 })
    expect(parseTotp('OTPAUTH://TOTP/Shop?secret=jbswy3dpehpk3pxp&algorithm=sha256&digits=7&period=60')).toMatchObject({ hash: 'SHA-256', digits: 7, period: 60 })
  })

  it.each([
    '', '   ', '123456', 'not a secret!', 'JBSWY3DPEHPK3PX1', 'JBSW=Y3DPEHPK3PXP', 'steam://JBSWY3DPEHPK3PXP', 'https://example.com/?secret=JBSWY3DPEHPK3PXP',
    'otpauth://hotp/Shop?secret=JBSWY3DPEHPK3PXP&counter=1', 'otpauth://totp/Shop', 'otpauth://totp/Shop?secret=',
    'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&algorithm=MD5', 'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&digits=5',
    'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&digits=six', 'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&period=0',
    'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&period=1e9', 'otpauth://totp/Shop?secret=JBSWY3DPEHPK3PXP&period=30.5',
  ])('makes no code from %j rather than a wrong one', (text) => expect(parseTotp(text)).toBeNull())

  it('changes exactly when the time is up', async () => {
    const config = parseTotp(RFC_SECRET.SHA1)!
    const first = await totpCode(config, 30_000)
    expect(first.endsAt).toBe(60_000)
    expect(await totpCode(config, 59_999)).toEqual(first)
    const next = await totpCode(config, 60_000)
    expect(next.endsAt).toBe(90_000)
    expect(next.code).not.toBe(first.code)
  })
})
