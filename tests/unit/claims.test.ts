import { describe, expect, it } from 'vitest'

// Words VaultKey can't back up. The two guides that tell writers not to use them are the only places they may appear.
const texts = import.meta.glob<string>(
  ['../../*.{md,html}', '../../{docs,marketing,about,privacy,terms}/**/*.{md,html,txt}', '../../.github/**/*.{md,yml}', '../../src/**/*.{ts,tsx}', '../../link-preview.ts'],
  { query: '?raw', import: 'default', eager: true },
)
const CLAIM = /zero.?knowledge|unhackable|unbreakable|hack.?proof|military.?grade|bank.?(grade|level) (security|encryption)|end.to.end encrypted|100 ?% secure/i
const RULES: Record<string, RegExp> = {
  '../../docs/DESIGN_SYSTEM.md': /Never “unhackable”/,
  '../../marketing/README.md': /Do not write “unhackable”/,
}

describe('claims', () => {
  it('reads the documents, the public pages and the app', () => {
    for (const file of ['../../README.md', '../../about/index.html', '../../docs/COMPATIBILITY.md', '../../.github/ISSUE_TEMPLATE/feature_request.md', '../../src/ui/Help.tsx']) {
      expect(Object.keys(texts)).toContain(file)
    }
  })
  it('never makes one that VaultKey cannot prove', () => {
    const found = Object.entries(texts).flatMap(([file, text]) =>
      text.split('\n').flatMap((line, i) => (CLAIM.test(line) && !RULES[file]?.test(line) ? [`${file}:${i + 1} ${line.trim().slice(0, 120)}`] : [])),
    )
    expect(found).toEqual([])
  })
})
