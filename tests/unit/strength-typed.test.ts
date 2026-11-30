import { describe, expect, it } from 'vitest'
import { generate, ratePassword } from '../../src/generator'
import { DEFAULT_PASSWORD_SETTINGS } from '../../src/generator/password'
import { MAX_ZXCVBN_INPUT } from '../../src/generator/strength'

// These use the real zxcvbn-ts dictionaries, so they are slower on first run.
describe('ratePassword (typed passwords)', () => {
  it('treats an empty password as very weak without loading anything', async () => {
    expect((await ratePassword('')).level).toBe(0)
  })

  it('sees through common words and keyboard patterns', async () => {
    expect((await ratePassword('password')).level).toBe(0)
    expect((await ratePassword('Password1!')).level <= 1).toBe(true)
    expect((await ratePassword('qwertyuiop')).level <= 1).toBe(true)
  })

  it('rates a long random password as strong', async () => {
    const { value } = generate({ ...DEFAULT_PASSWORD_SETTINGS, length: 24 })
    expect((await ratePassword(value)).level >= 3).toBe(true)
  })

  it('lowers the score when the password contains the person’s own details', async () => {
    const plain = await ratePassword('Zanzibar-Quokka-1990')
    const personal = await ratePassword('Zanzibar-Quokka-1990', ['zanzibar', 'quokka'])
    expect(personal.bits <= plain.bits).toBe(true)
  })

  it('gives a plain-language hint for weak passwords', async () => {
    const result = await ratePassword('password')
    expect(typeof result.hint === 'string' && result.hint.length > 0).toBe(true)
  })

  it('rates long passwords as a lower bound instead of silently ignoring the suffix', async () => {
    const prefix = 'x'.repeat(MAX_ZXCVBN_INPUT)
    const capped = await ratePassword(prefix)
    const longer = await ratePassword(`${prefix}Z9!q`.repeat(9))

    expect(longer.bits).toBe(capped.bits)
    expect(longer.hint).toMatch(/first 100 characters/)
    expect(capped.hint ?? '').not.toMatch(/first 100 characters/)
  })

  it('scores passwords at and beyond the cap without a long blocking estimate', async () => {
    for (const length of [MAX_ZXCVBN_INPUT - 1, MAX_ZXCVBN_INPUT, MAX_ZXCVBN_INPUT + 1, 1024]) {
      const result = await ratePassword('x'.repeat(length))
      expect(Number.isFinite(result.bits)).toBe(true)
      expect(Boolean(result.hint?.includes('first 100 characters'))).toBe(length > MAX_ZXCVBN_INPUT)
    }
  })
})
