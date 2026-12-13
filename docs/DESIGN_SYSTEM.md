# VaultKey design system

VaultKey uses a premium dark cybersecurity identity: Zinc 950 backgrounds, Zinc 900 surfaces,
deep forest-green secondary surfaces and a restrained emerald accent. The theme is driven by
CSS custom properties in `src/index.css`, consumed through Tailwind arbitrary values such as
`bg-[rgb(var(--vk-surface))]` and through the semantic colour names mapped from the same
variables in `tailwind.config.ts` (`bg-surface`, `text-muted-foreground`, `border-line`, …).

## Color tokens

Light and dark values are defined in `:root`, `@media (prefers-color-scheme: dark)`, and manual `[data-theme]` overrides.

- `--vk-bg` — page background (dark: Zinc 950)
- `--vk-surface` — cards and panels (dark: Zinc 900)
- `--vk-surface-2` — inputs, secondary and forest-tinted surfaces
- `--vk-border` — borders and dividers
- `--vk-text` — primary text
- `--vk-text-muted` — secondary text (dark: Zinc 400 range)
- `--vk-accent` — links and focus accents (emerald)
- `--vk-accent-strong` — solid accent buttons (white text, >= 4.5:1)
- `--vk-accent-stronger` — hover state for solid accent buttons
- `--vk-accent-soft` — selected navigation and soft highlights
- `--vk-brand-bg`, `--vk-brand-surface`, `--vk-brand-border`, `--vk-brand-text`, `--vk-brand-muted` — always-dark deep-forest brand surfaces (auth panel, mobile header), identical in both themes; mapped in Tailwind as `brand`, `brand-card`, `brand-line`, `brand-foreground`, `brand-muted`
- `--vk-success`, `--vk-warning`, `--vk-danger` — status colors
- `--vk-danger-hover` — hover state for solid danger buttons (white text, >= 4.5:1)
- `--vk-danger-text`, `--vk-warning-text` — readable status text on each theme
- `--vk-warning-surface`, `--vk-warning-border` — warning callout surfaces (`Alert` in `src/ui/components.tsx`)

Prefer these tokens over ad-hoc Tailwind palettes (`amber-*`, `slate-*`, …). Use flat
surfaces — no decorative gradients — and never use colour as the only indicator.

## Typography

- UI: a system sans-serif stack; Inter is used only when already installed locally (no web font is downloaded — the CSP allows `font-src 'self'` only, and the app must work offline).
- Technical values: Tailwind's system monospace stack via `font-mono`; no web font is downloaded.
- Screen titles use the shared `Screen` component (32px, tight tracking); body text is 16px to avoid mobile input zoom.

## Icons

- Inline SVG marks only (no icon dependency); one outline style, 2px stroke, decorative icons `aria-hidden`, icon-only controls get an accessible name. Emoji are never structural icons — favorites use an SVG star.

## Accessibility

- All interactive elements use visible focus rings.
- Color pairs exercised by the axe checks meet WCAG 2.2 AA contrast (>= 4.5:1 for normal text) in both themes.
- Reduced motion is respected globally.
- Hover states use solid colors, not opacity, on white-text buttons.
