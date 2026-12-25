import { describe, expect, it } from 'vitest'
import css from '../../src/index.css?raw'
import tailwind from '../../tailwind.config.ts?raw'

// The rules in docs/DESIGN_SYSTEM.md that a machine can check. The ones that need a real screen
// (button labels on one line, no sideways scroll, a visible focus ring) are in tests/e2e/layout.spec.ts.

const components = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true })
const pages = import.meta.glob<string>(['../../index.html', '../../{about,privacy,terms}/index.html', '../../src/site/*.css'], { query: '?raw', import: 'default', eager: true })
const files = { ...components, ...pages, 'src/index.css': css }

const banned: [rule: string, pattern: RegExp][] = [
  ['never remove the focus ring', /outline-none|outline:\s*(none|0)\b/],
  ['use svh, so the page does not jump when the address bar hides', /\d(dvh|vh)\b|(min-h|max-h|h)-(screen|dvh)\b/],
  // Only these two are drawn off the main thread, so they stay smooth while the next screen is being built.
  ['animate transform and opacity only', /\btransition-(?!transform\b|opacity\b)[\w[]|\btransition:(?!\s*(none|transform|opacity)\b[^,]*;)/],
  ['no blur, which is slow on phones', /backdrop-(blur|filter)|\bblur-/],
  ['no linear gradients', /linear-gradient|bg-gradient-/],
  ['use the design tokens, not raw colours', /\b(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|-(black)\b|-\[#/],
  ['no thin fonts', /font-(thin|extralight|light)\b/],
  ['no text under 11px', /text-\[([0-9]|10)px\]/],
  ['do not hide sideways overflow, fix its cause', /overflow-x-(hidden|clip)|overflow-x:\s*(hidden|clip)/],
]

describe('design rules', () => {
  it('reads the source files', () => {
    expect(Object.keys(components).length).toBeGreaterThan(20)
    expect(Object.keys(pages)).toHaveLength(5)
    expect(css).toContain('--vk-bg')
  })

  it.each(banned)('%s', (_rule, pattern) => {
    const found = Object.entries(files).flatMap(([file, text]) =>
      text.split('\n').flatMap((line, i) => (pattern.test(line) ? [`${file}:${i + 1} ${line.trim().slice(0, 120)}`] : [])),
    )
    expect(found).toEqual([])
  })

  it('never uses a normal weight on small text', () => {
    const found = Object.entries(components).flatMap(([file, text]) =>
      (text.match(/class(Name)?=("[^"]*"|\{`[^`]*`\})/g) ?? [])
        .filter((c) => /\btext-(xs|sm|\[1[1-4]px\])/.test(c) && /\bfont-normal\b/.test(c))
        .map((c) => `${file} ${c}`),
    )
    expect(found).toEqual([])
    expect(tailwind).toMatch(/xs: \[[^\]]*fontWeight: '500'/)
    expect(tailwind).toMatch(/sm: \[[^\]]*fontWeight: '500'/)
  })
})

/** sRGB (0-255) to the a and b axes of OKLab: their angle is the hue, their length the colourfulness. */
function oklab(rgb: number[]): [a: number, b: number] {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

/** How far a colour sits from a hue. Measured across the hue, so near-greys are not judged on rounding. */
function distance(rgb: number[], hue: number): number {
  const [a, b] = oklab(rgb)
  const angle = (hue * Math.PI) / 180
  const along = a * Math.cos(angle) + b * Math.sin(angle)
  const across = Math.abs(b * Math.cos(angle) - a * Math.sin(angle))
  return along < 0 ? Math.hypot(a, b) : across
}

const GREEN = 162
const AMBER = 79
const RED = 23
const hueOf = (name: string) => (name.includes('danger') ? RED : name.includes('warning') ? AMBER : GREEN)

const tokens = (block: string) => [...block.matchAll(/--vk-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as const)
const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('}', start))
}

describe('colour tokens', () => {
  it('keep every shade on its hue', () => {
    const all = tokens(css)
    expect(all.length).toBeGreaterThan(40)
    const off = all.flatMap(([name, value]) =>
      [...value.matchAll(/\b(\d{1,3}) (\d{1,3}) (\d{1,3})(?= ?\/|$)/g)]
        .map((m) => [Number(m[1]), Number(m[2]), Number(m[3])])
        .filter((rgb) => distance(rgb, hueOf(name)) > 0.006)
        .map((rgb) => `${name}: ${rgb.join(' ')} is ${distance(rgb, hueOf(name)).toFixed(4)} off`),
    )
    expect(off).toEqual([])
  })

  it('come in one theme only, always dark', () => {
    expect(css).not.toMatch(/data-theme|prefers-color-scheme/)
    expect(css).toMatch(/:root \{[^}]*color-scheme: dark;/)
    expect(css.match(/--vk-bg:/g)).toHaveLength(1)
    const code = Object.entries(files).filter(([, text]) => /data-theme|dataset\.theme|prefers-color-scheme/.test(text))
    expect(code.map(([file]) => file)).toEqual([])
  })

  // Every pairing the app uses. 4.5:1 is WCAG AA for text, 3:1 for the edge of a control or a focus ring.
  const surfaces = ['bg', 'bg-2', 'surface', 'surface-2', 'elevated', 'field']
  const pairs: [text: string, on: string[], least: number][] = [
    ['text', [...surfaces, 'accent-soft', 'danger-surface', 'warning-surface'], 4.5],
    ['text-muted', [...surfaces, 'accent-soft', 'danger-surface', 'warning-surface'], 4.5],
    ['text-faint', surfaces, 4.5],
    ['accent', [...surfaces, 'accent-soft'], 4.5],
    ['danger-text', [...surfaces, 'danger-surface'], 4.5],
    ['warning-text', [...surfaces, 'warning-surface'], 4.5],
    ['on-accent', ['accent-strong', 'accent-stronger'], 4.5],
    ['on-danger', ['danger', 'danger-hover'], 4.5],
    ['accent-vivid', surfaces, 3],
    ['accent-deep', ['surface', 'surface-2'], 3], // a part of a chart, always with its name and number
    ['field-edge', surfaces, 3],
    ['brand-text', ['brand-bg', 'brand-surface'], 4.5],
    ['brand-muted', ['brand-bg', 'brand-surface'], 4.5],
    ['brand-accent', ['brand-bg', 'brand-surface'], 4.5],
    ['brand-bg', ['brand-accent', 'brand-accent-2'], 4.5],
  ]
  const luminance = (value: string) => {
    const [r, g, b] = value.split(' ').map((v) => (Number(v) / 255 <= 0.04045 ? Number(v) / 255 / 12.92 : ((Number(v) / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  it('are readable on every surface they are used on', () => {
    const values = new Map(tokens(block(':root')))
    const low = pairs.flatMap(([text, on, least]) =>
      on.flatMap((surface) => {
        const [dark, light] = [luminance(values.get(text)!), luminance(values.get(surface)!)].sort((a, b) => a - b) as [number, number]
        const ratio = (light + 0.05) / (dark + 0.05)
        return ratio < least ? [`${text} on ${surface}: ${ratio.toFixed(2)}, needs ${least}`] : []
      }),
    )
    expect(low).toEqual([])
  })

  it('stay readable over the picture behind the sidebar', () => {
    const values = new Map(tokens(block(':root')))
    const rgb = (name: string) => values.get(name)!.split(' ').map(Number)
    const opacity = Number(block('.safe-art').match(/opacity: ([\d.]+);/)![1])
    // Its brightest colour, dimmed as a group, over the sidebar. Nothing in the picture can be brighter than this.
    const line = rgb('brand-accent').map((v, i) => Math.round(v * opacity + rgb('bg-2')[i]! * (1 - opacity))).join(' ')
    expect((luminance(values.get('text-muted')!) + 0.05) / (luminance(line) + 0.05)).toBeGreaterThanOrEqual(4.5)
  })

  it('define everything the styles use', () => {
    const defined = new Set(tokens(css).map(([name]) => name))
    const used = [css, tailwind, ...Object.values(components)].flatMap((text) => [...text.matchAll(/var\(--vk-([\w-]+)/g)].map((m) => m[1]!))
    expect([...new Set(used)].filter((name) => !defined.has(name))).toEqual([])
  })
})
