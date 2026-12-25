import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './{about,privacy,terms}/index.html', './src/**/*.{ts,tsx}'],
  theme: {
    // Semantic colours are backed by the --vk-* custom properties in src/index.css,
    // so a single token change re-skins every screen.
    // These replace Tailwind's palette, so an off-brand class such as bg-amber-50 does nothing.
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      background: 'rgb(var(--vk-bg) / <alpha-value>)',
      'background-2': 'rgb(var(--vk-bg-2) / <alpha-value>)',
      elevated: 'rgb(var(--vk-elevated) / <alpha-value>)',
      surface: 'rgb(var(--vk-surface) / <alpha-value>)',
      'surface-2': 'rgb(var(--vk-surface-2) / <alpha-value>)',
      field: 'rgb(var(--vk-field) / <alpha-value>)',
      foreground: 'rgb(var(--vk-text) / <alpha-value>)',
      muted: {
        foreground: 'rgb(var(--vk-text-muted) / <alpha-value>)',
      },
      faint: 'rgb(var(--vk-text-faint) / <alpha-value>)',
      line: 'rgb(var(--vk-border) / <alpha-value>)',
      edge: 'rgb(var(--vk-field-edge) / <alpha-value>)',
      accent: 'rgb(var(--vk-accent) / <alpha-value>)',
      vivid: 'rgb(var(--vk-accent-vivid) / <alpha-value>)',
      deep: 'rgb(var(--vk-accent-deep) / <alpha-value>)',
      'on-primary': 'rgb(var(--vk-on-accent) / <alpha-value>)',
      'on-danger': 'rgb(var(--vk-on-danger) / <alpha-value>)',
      primary: 'rgb(var(--vk-accent-strong) / <alpha-value>)',
      'primary-hover': 'rgb(var(--vk-accent-stronger) / <alpha-value>)',
      'accent-soft': 'rgb(var(--vk-accent-soft) / <alpha-value>)',
      danger: 'rgb(var(--vk-danger) / <alpha-value>)',
      'danger-hover': 'rgb(var(--vk-danger-hover) / <alpha-value>)',
      'danger-surface': 'rgb(var(--vk-danger-surface) / <alpha-value>)',
      dangertext: 'rgb(var(--vk-danger-text) / <alpha-value>)',
      'warning-surface': 'rgb(var(--vk-warning-surface) / <alpha-value>)',
      warningtext: 'rgb(var(--vk-warning-text) / <alpha-value>)',
      // Suggestions, and nothing else.
      suggest: 'rgb(var(--vk-violet) / <alpha-value>)',
      // The deeper green of the first screens and the public pages' header.
      brand: 'rgb(var(--vk-brand-bg) / <alpha-value>)',
      'brand-card': 'rgb(var(--vk-brand-surface) / <alpha-value>)',
      'brand-line': 'rgb(var(--vk-brand-border) / <alpha-value>)',
      'brand-foreground': 'rgb(var(--vk-brand-text) / <alpha-value>)',
      'brand-muted': 'rgb(var(--vk-brand-muted) / <alpha-value>)',
      'brand-accent': 'rgb(var(--vk-brand-accent) / <alpha-value>)',
      'brand-accent-2': 'rgb(var(--vk-brand-accent-2) / <alpha-value>)',
    },
    boxShadow: {
      none: 'none',
      sm: 'var(--vk-shadow-sm)',
      card: 'var(--vk-shadow)',
      lg: 'var(--vk-shadow-lg)',
      accent: 'var(--vk-shadow-accent)',
      danger: 'var(--vk-shadow-danger)',
      brand: 'var(--vk-shadow-brand)',
    },
    extend: {
      // Small text is never set in a thin weight. A font-* class still wins over these.
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem', fontWeight: '500' }],
        sm: ['0.875rem', { lineHeight: '1.25rem', fontWeight: '500' }],
      },
      fontFamily: {
        // Interface text uses fonts already on the device: Inter if it is installed, then the
        // platform's own. Only the code font is bundled (see @font-face in src/index.css).
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', "'Segoe UI'", 'Roboto', 'sans-serif'],
        // Every font-mono value gets a slashed zero, so 0 and O can't be confused.
        mono: [["'VaultKey Mono'", 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'], { fontFeatureSettings: '"zero"' }],
      },
    },
  },
  plugins: [],
} satisfies Config
