import { openRecord, sealRecord } from '../crypto/records'
import type { EncryptedRecord } from '../crypto/types'
import { defaultSettings, parseSettings, type GeneratorSettings } from '../generator'
import { readMeta, writeMeta } from './storage'

const KEY = 'generatorDefault'

/**
 * The password style new items start with. It is not a password, but length and character types tell someone
 * what to guess, so it is encrypted here just as it is inside each item. Missing, damaged or left by another
 * vault: the normal style.
 */
export async function readGeneratorDefault(vaultKey: CryptoKey, vaultId: string): Promise<GeneratorSettings> {
  try {
    const sealed = await readMeta<EncryptedRecord>(KEY)
    if (sealed) return parseSettings(await openRecord(vaultKey, vaultId, sealed))
  } catch { /* fall through */ }
  return defaultSettings('password')
}

// A slider sends many changes in a row. They are written one after another, so the last one wins.
let queue: Promise<unknown> = Promise.resolve()
export function saveGeneratorDefault(settings: GeneratorSettings, vaultKey: CryptoKey, vaultId: string): Promise<void> {
  const saved = queue.then(async () => writeMeta(KEY, await sealRecord(vaultKey, vaultId, 'generator-default', settings)))
  queue = saved.catch(() => undefined)
  return saved
}
