import { beforeEach, describe, expect, it, vi } from 'vitest'
import { importAesKey, randomBytes } from '../../src/crypto/aead'
import { sealRecord } from '../../src/crypto/records'
import { defaultSettings, type GeneratorSettings } from '../../src/generator'

const meta = vi.hoisted(() => new Map<string, unknown>())
vi.mock('../../src/vault/storage', () => ({
  readMeta: async (key: string) => meta.get(key),
  writeMeta: async (key: string, value: unknown) => void meta.set(key, value),
}))
const { readGeneratorDefault, saveGeneratorDefault } = await import('../../src/vault/generatorDefault')

const makeKey = () => importAesKey(randomBytes(32), ['encrypt', 'decrypt'])
const long = (length: number) => ({ ...defaultSettings('password'), length }) as GeneratorSettings

beforeEach(() => meta.clear())

describe('the password style for new items', () => {
  it('comes back after saving, and is not readable in storage', async () => {
    const key = await makeKey()
    await saveGeneratorDefault(long(47), key, 'v1')
    expect(await readGeneratorDefault(key, 'v1')).toEqual(long(47))
    expect(JSON.stringify([...meta])).not.toMatch(/length|symbols|47,/)
  })
  it('keeps the last of many quick changes', async () => {
    const key = await makeKey()
    await Promise.all([20, 30, 40, 50].map((n) => saveGeneratorDefault(long(n), key, 'v1')))
    expect(await readGeneratorDefault(key, 'v1')).toEqual(long(50))
  })
  it('is the normal style when nothing is saved, another vault saved it, or it is damaged', async () => {
    const key = await makeKey()
    const normal = defaultSettings('password')
    expect(await readGeneratorDefault(key, 'v1')).toEqual(normal)
    await saveGeneratorDefault(long(47), await makeKey(), 'v0')
    expect(await readGeneratorDefault(key, 'v1')).toEqual(normal)
    meta.set('generatorDefault', await sealRecord(key, 'v1', 'generator-default', { mode: 'password', length: 1 }))
    expect(await readGeneratorDefault(key, 'v1')).toEqual(normal)
  })
})
