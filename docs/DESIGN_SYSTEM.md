# VaultKey design system

Deep forest green on quiet, green-tinted neutrals. The always-dark brand panel is the one bold
thing; everything around it stays plain. The theme is driven by CSS custom properties in
`src/index.css` and used through the semantic class names in `tailwind.config.ts`
(`bg-surface`, `text-muted-foreground`, `border-line`, …).

Rules marked **(tested)** fail the build when broken: `tests/unit/design-rules.test.ts` checks the
source and `tests/e2e/layout.spec.ts` checks every screen at 320, 360, 768 and 1280 px.

## Color tokens

Light values are in `:root`. Dark values are written twice, for a device set to dark and for Dark
chosen in Settings, and must match **(tested)**.

| Token | Class | Use |
|---|---|---|
| `--vk-bg` | `background` | Page |
| `--vk-surface` | `surface` | Cards, fields, secondary buttons |
| `--vk-surface-2` | `surface-2` | Boxes inside a card, navigation, hover |
| `--vk-border` | `line` | Edges of fields and secondary buttons |
| `--vk-text`, `--vk-text-muted` | `foreground`, `muted-foreground` | Text |
| `--vk-accent` | `accent` | Links, focus ring, icons |
| `--vk-accent-strong`, `--vk-accent-stronger` | `primary`, `primary-hover` | Main button |
| `--vk-accent-soft` | `accent-soft` | Selected items, success |
| `--vk-danger`, `--vk-danger-hover` | `danger`, `danger-hover` | Destructive button |
| `--vk-danger-text`, `--vk-danger-surface` | `dangertext`, `danger-surface` | Errors |
| `--vk-warning-text`, `--vk-warning-surface` | `warningtext`, `warning-surface` | Warnings |
| `--vk-brand-*` | `brand`, `brand-card`, `brand-line`, `brand-foreground`, `brand-muted`, `brand-accent` | Always-dark brand surfaces, the same in both themes |

- **One hue per family (tested).** Greens and neutrals sit on OKLCH hue 165, amber on 70, red on 27.
  To add a shade, change lightness and chroma, never the hue.
- **Tokens only (tested).** Tailwind's own palette is switched off, so `amber-*` or `zinc-*` does nothing.
- **Say it in words.** Colour never carries a message alone: "2 due", "Overdue by 3 days".
- For a callout use `Alert`, with `tone` and the fitting `role`.

## Surfaces and lines

- Cards stand apart by surface colour and shadow, with no outline. A box inside a card changes
  tone (`surface-2`) and has no outline or shadow.
- Lines belong to things a person can operate: fields, secondary buttons, filter pills. No
  dividers, stripes or rules between sections; use space.
- **Shadows are tinted** with the colour that casts them or lies under them: `shadow-accent`,
  `shadow-danger`, `shadow-warning`, `shadow-brand`. Never neutral grey.
- **One gradient**, on `.brand-panel`: radial, with eased stops. No linear gradients **(tested)**.
- A highlight reaches 12 px past its text (`.row-link` and the navigation), so the text itself
  stays on the column's edge.
- To fade something, fade its container as one. Overlapping parts faded one by one show through each other.

## Typography

- UI: a system sans-serif stack; Inter is used only when already installed. No web font is downloaded for it.
- Passwords, keys and hashes: `font-mono`, the one bundled font. It is JetBrains Mono (OFL, licence in
  `src/assets/fonts/OFL.txt`) cut down to ASCII, about 5 kB, served from the app itself and
  cached for offline use. It has a **slashed zero** and no ligatures, so every character is shown as itself.
- Screen titles use the shared `Screen` component (32px, tight tracking); body text is 16px to avoid mobile input zoom.
- Text of 14 px or less is weight 500 or more, and nothing is smaller than 11 px **(tested)**.
- Sentence case everywhere; no letter-spaced capitals.
- A block that opens with a quote mark gets `.hang-quote`, so the mark hangs in the margin.

## Buttons and labels

- **A label never wraps and is never cut off (tested).** Shorten it and put the explanation in text
  beside the button. Rows of buttons stack when they do not fit. Only a person's own words,
  such as a title, may end in an ellipsis. The interface uses the device's own font, and some are far
  wider than Inter, so labels are also checked at 320 px with letters spaced out to match.

## Layout and motion

- Full-height screens use `svh`, not `dvh` or `vh`, so nothing jumps when a phone's address bar hides **(tested)**.
- Nothing scrolls sideways at any width, whatever a person types **(tested)**. Fix the cause; never hide the overflow.
- **Animate `transform` and `opacity` only (tested).** The browser draws them apart from page scripts, so
  they hold their frame rate (24 FPS is the floor) on a slow phone. Colours change at once. No blur.
- Reduced motion is respected globally.

## Icons and images

- Inline SVG marks only (no icon dependency); one outline style, 2px stroke, decorative icons `aria-hidden`, icon-only controls get an accessible name. Emoji are never structural icons — favorites use an SVG star.
- The favicon, app icons and `public/preview.png` are drawn from `ShieldMark.tsx` and the tokens by
  `node scripts/render-brand-images.mjs`. Run it after changing either.

## Accessibility

- **Never remove the focus ring (tested).** Every control reached with Tab shows it, and so does a heading that receives focus by keyboard.
- Color pairs exercised by the axe checks meet WCAG 2.2 AA contrast (>= 4.5:1 for normal text) in both themes.
- Hover states use solid colors, not opacity, on white-text buttons.
