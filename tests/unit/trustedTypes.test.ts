import { describe, expect, it } from 'vitest'
import { createTrustedScriptPolicy, isAllowedScriptUrl, trustedScriptUrl, type TrustedTypesFactory } from '../../src/security/trustedTypes'

const BASE = 'https://vault.test/app/'
const ORIGIN = 'https://vault.test'

function fakeFactory() {
  let name = ''
  let options: { createScriptURL(value: string): string } | null = null
  const factory: TrustedTypesFactory = {
    createPolicy(policyName, policyOptions) {
      name = policyName
      options = policyOptions
      return {
        createScriptURL(value: string) {
          if (!options) throw new Error('policy options missing')
          return `trusted:${options.createScriptURL(value)}`
        },
      }
    },
  }
  return {
    factory,
    get name() { return name },
    get options() { return options },
  }
}

describe('Trusted Types trial', () => {
  it('allows only VaultKey-owned same-origin script URLs', () => {
    expect(isAllowedScriptUrl('/sw.js', BASE, ORIGIN)).toBe(true)
    expect(isAllowedScriptUrl('/assets/argon2.worker-AbC_123.js', BASE, ORIGIN)).toBe(true)
    // The raw dev worker URL is allowed only in dev mode and without a query string.
    expect(isAllowedScriptUrl('/src/argon2.worker.ts', BASE, ORIGIN, true)).toBe(true)
    expect(isAllowedScriptUrl('/src/argon2.worker.ts', BASE, ORIGIN, false)).toBe(false)
    expect(isAllowedScriptUrl('/src/argon2.worker.ts?worker_file&type=module', BASE, ORIGIN, true)).toBe(false)

    expect(isAllowedScriptUrl('/assets/other.js', BASE, ORIGIN)).toBe(false)
    expect(isAllowedScriptUrl('/sw.js?cache=1', BASE, ORIGIN)).toBe(false)
    expect(isAllowedScriptUrl('https://example.test/sw.js', BASE, ORIGIN)).toBe(false)
    expect(isAllowedScriptUrl('javascript:alert(1)', BASE, ORIGIN)).toBe(false)
    expect(isAllowedScriptUrl('data:text/javascript,alert(1)', BASE, ORIGIN)).toBe(false)
    expect(isAllowedScriptUrl('', BASE, ORIGIN)).toBe(false)
  })

  it('does nothing when the browser has no Trusted Types capability', () => {
    expect(createTrustedScriptPolicy(null, BASE, ORIGIN)).toBeNull()
    expect(createTrustedScriptPolicy({} as TrustedTypesFactory, BASE, ORIGIN)).toBeNull()
    expect(trustedScriptUrl('/sw.js')).toBe('/sw.js')
  })

  it('creates only the default policy and rejects unapproved URLs', () => {
    const fake = fakeFactory()
    const policy = createTrustedScriptPolicy(fake.factory, BASE, ORIGIN)
    expect(policy).not.toBeNull()
    expect(fake.name).toBe('default')
    if (!policy) throw new Error('policy missing')

    expect(policy.createScriptURL('/sw.js')).toBe('trusted:/sw.js')
    expect(() => policy.createScriptURL('https://example.test/sw.js')).toThrow(/unapproved/)
    expect(() => policy.createScriptURL('/assets/other.js')).toThrow(/unapproved/)
  })

  it('fails closed if policy creation is blocked', () => {
    const blocked: TrustedTypesFactory = {
      createPolicy() { throw new Error('CSP blocked policy') },
    }
    expect(createTrustedScriptPolicy(blocked, BASE, ORIGIN)).toBeNull()
  })
})
