import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Dark when the device is dark (unless the person chose Light), or when they chose Dark.
  darkMode: [
    'variant',
    ['@media (prefers-color-scheme: dark) { &:not([data-theme="light"] *) }', '&:is([data-theme="dark"] *)'],
  ],
  theme: {
    extend: {
      // Semantic colours are backed by the --vk-* custom properties in src/index.css,
      // so a single token change re-skins every screen in both themes.
      colors: {
        background: 'rgb(var(--vk-bg) / <alpha-value>)',
        surface: 'rgb(var(--vk-surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--vk-surface-2) / <alpha-value>)',
        foreground: 'rgb(var(--vk-text) / <alpha-value>)',
        muted: {
          foreground: 'rgb(var(--vk-text-muted) / <alpha-value>)',
        },
        line: 'rgb(var(--vk-border) / <alpha-value>)',
        primary: 'rgb(var(--vk-accent-strong) / <alpha-value>)',
        'primary-hover': 'rgb(var(--vk-accent-stronger) / <alpha-value>)',
        'accent-soft': 'rgb(var(--vk-accent-soft) / <alpha-value>)',
        dangertext: 'rgb(var(--vk-danger-text) / <alpha-value>)',
        warningtext: 'rgb(var(--vk-warning-text) / <alpha-value>)',
        // Always-dark brand surfaces (auth panel, mobile header), same in both themes.
        brand: 'rgb(var(--vk-brand-bg) / <alpha-value>)',
        'brand-card': 'rgb(var(--vk-brand-surface) / <alpha-value>)',
        'brand-line': 'rgb(var(--vk-brand-border) / <alpha-value>)',
        'brand-foreground': 'rgb(var(--vk-brand-text) / <alpha-value>)',
        'brand-muted': 'rgb(var(--vk-brand-muted) / <alpha-value>)',
      },
      fontFamily: {
        // No web font is downloaded (CSP `font-src 'self'` + offline-first): Inter is
        // used only where already installed locally, then the platform sans stack.
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', "'Segoe UI'", 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: 'var(--vk-shadow)',
      },
    },
  },
  plugins: [],
} satisfies Config
