import { describe, expect, it } from 'vitest'
import { argon2idRaw } from '../../src/crypto/argon2'
import { openBackup } from '../../src/sync/restore'
import { createVaultService } from '../../src/vault/entries'
import fixture from '../fixtures/vault-beta2.json'
import { memoryRecords } from './memory'

// The fixture was written by VaultKey 1.0.0-beta.2 and is never regenerated. If one of these tests
// fails, people who already have a vault can no longer open it. Fix the code, not the fixture.
const load = async (secret: Parameters<typeof openBackup>[1]) => {
  const opened = await openBackup(fixture.file, secret, argon2idRaw)
  const records = memoryRecords()
  await records.putMany(opened.file.records)
  const service = createVaultService({ vaultKey: opened.vaultKey, vaultId: opened.file.header.vaultId, storage: records })
  return { ...opened, service, records, result: await service.load() }
}

describe('a vault made by 1.0.0-beta.2', () => {
  it('opens with the master password, and every field is intact', async () => {
    const { service, result, manifest } = await load({ password: fixture.password })
    expect(result.damaged).toBe(0)
    expect(manifest).toMatchObject({ revision: 7, recordCount: 4, deviceId: 'fixture-device' })
    const items = service.list()
    expect(items.map((e) => e.title).sort()).toEqual(['Archived', 'Door code', 'Example Bank'])
    expect(service.get('fixture-1')).toMatchObject({
      username: 'sample-user', url: 'https://bank.example', password: 'Fixture-new-2', notes: 'Line one\nLine two é 漢字 🔑',
      tags: ['money', 'home'], category: 'Banking', favorite: true, email: 'sample@example.com', application: 'Example', accountStatus: 'active',
      rotation: { every: 3, unit: 'month' }, history: [{ password: 'Fixture-old-1', reason: 'rotation' }],
    })
    expect(service.get('fixture-2')?.generator.mode).toBe('passphrase')
    expect(service.get('fixture-3')).toMatchObject({ password: '', title: '' })
    expect(service.get('fixture-4')?.archivedAt).toBeTypeOf('number')
  })

  it('opens with the recovery key', async () => {
    expect((await load({ recoveryKey: fixture.recoveryKey })).service.list()).toHaveLength(3)
  })

  it('refuses a wrong password, and a file with one changed character', async () => {
    await expect(openBackup(fixture.file, { password: 'not the password' }, argon2idRaw)).rejects.toMatchObject({ code: 'wrong-password' })
    const file = JSON.parse(fixture.file) as { records: { iv: string }[] }
    const iv = file.records[0]!.iv
    file.records[0]!.iv = (iv[0] === 'A' ? 'B' : 'A') + iv.slice(1)
    await expect(openBackup(JSON.stringify(file), { password: fixture.password }, argon2idRaw)).rejects.toMatchObject({ code: 'altered' })
  })
})
