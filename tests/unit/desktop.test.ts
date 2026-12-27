import { describe, expect, it } from 'vitest'
import desktop from '../../desktop/package.json'
import main from '../../desktop/main.mjs?raw'
import root from '../../package.json'
import { AGE_STATEMENT, legalHtml, privacy, terms } from '../../src/legal'

describe('the Windows program', () => {
  it('has the version that VaultKey shows', () => expect(desktop.version).toBe(root.version))
  it('keeps the vault when it is uninstalled, and is never published by a build', () => {
    expect(desktop.build.nsis.deleteAppDataOnUninstall).toBe(false)
    expect(desktop.build.publish).toBeNull()
    expect(desktop.scripts.dist).toContain('--publish never')
  })
  it('keeps the names the vault is stored under', () => {
    // Changing one of these would make VaultKey look empty to everyone who has a vault.
    expect(main).toContain("const ORIGIN = 'https://vaultkey.localhost'")
    expect(desktop.productName).toBe('VaultKey')
    expect(main).not.toMatch(/setPath\(|partition/)
  })
  it('runs no other code through Node.js and refuses changed files', () => {
    expect(desktop.build.electronFuses).toMatchObject({ runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true })
  })
})

describe('terms and privacy notice', () => {
  const words = (sections: ReturnType<typeof terms>) => JSON.stringify(sections)
  it('ask for the age that the first screen asks for', () => {
    for (const place of ['app', 'site'] as const) expect(words(terms(place))).toContain('18 or older')
    expect(AGE_STATEMENT).toContain('18 or older')
  })
  it('speak about the computer in the program and the browser on the web', () => {
    expect(words(privacy('app'))).toContain('makes no internet connections')
    expect(words(privacy('app'))).not.toContain('this browser')
    expect(words(terms('app'))).not.toMatch(/website/)
    expect(words(privacy('site'))).toContain('this browser')
  })
  it('can be put into a page as they are', () => {
    for (const place of ['app', 'site'] as const) for (const text of [terms(place), privacy(place)]) expect(words(text)).not.toMatch(/[<>&]/)
    expect(legalHtml([{ title: 'A', text: ['b'], list: ['c'] }])).toBe('<h2>A</h2><p>b</p><ul><li>c</li></ul>')
  })
})
