# VaultKey design system

The look of KAMAZAY: dark charcoal, deep emerald and a little bright green, calm and restrained. **There is one look**:
no light version, no theme choice **(tested)**. The shield in its safe dial is the one bold thing; everything around it stays plain. The colours are CSS custom properties in
`src/index.css` and used through the semantic class names in `tailwind.config.ts`
(`bg-surface`, `text-muted-foreground`, `border-line`, …).

Rules marked **(tested)** fail the build when broken: `tests/unit/design-rules.test.ts` checks the
source and `tests/e2e/layout.spec.ts` checks every screen at 320, 360, 768 and 1280 px.

## Color tokens

Every value is written once, in `:root`.

| Token | Class | Use |
|---|---|---|
| `--vk-bg` | `background` | Page |
| `--vk-bg-2` | `background-2` | Navigation, alternate bands |
| `--vk-surface` | `surface` | Cards |
| `--vk-surface-2` | `surface-2` | Boxes inside a card, secondary buttons, hover |
| `--vk-elevated` | `elevated` | Dialogs and notices that float above the page |
| `--vk-field` | `field` | Inside of a field, and the box a password is shown in |
| `--vk-border` | `line` | Quiet edges: secondary buttons, filter pills |
| `--vk-field-edge` | `edge` | Edge of a field, 3:1 against its surroundings |
| `--vk-text`, `--vk-text-muted` | `foreground`, `muted-foreground` | Text |
| `--vk-text-faint` | `faint` | Small headings of lists of links, names of dates |
| `--vk-accent` | `accent` | Links, icons, small green text |
| `--vk-accent-vivid` | `vivid` | Focus ring, meters, checkboxes |
| `--vk-accent-deep` | `deep` | “Okay” in the strength split, always with its name and number |
| `--vk-accent-strong`, `--vk-accent-stronger`, `--vk-on-accent` | `primary`, `primary-hover`, `on-primary` | Main button and its text |
| `--vk-accent-soft` | `accent-soft` | Selected items, success |
| `--vk-danger`, `--vk-danger-hover`, `--vk-on-danger` | `danger`, `danger-hover`, `on-danger` | Destructive button and its text |
| `--vk-danger-text`, `--vk-danger-surface` | `dangertext`, `danger-surface` | Errors |
| `--vk-warning-text`, `--vk-warning-surface` | `warningtext`, `warning-surface` | Warnings |
| `--vk-brand-*` | `brand`, `brand-card`, `brand-line`, `brand-foreground`, `brand-muted`, `brand-accent`, `brand-accent-2` | The panel and the shield of the first screens |

- **One hue per family (tested).** Greens and neutrals sit on OKLCH hue 162, amber on 79, red on 23.
  To add a shade, change lightness and chroma, never the hue.
- **Contrast (tested).** Text reaches 4.5:1 on every surface it is used on, field edges and the focus ring 3:1.
  Green buttons have near-black text, because white on `#00C989` is hard to read.
- **Tokens only (tested).** Tailwind's own palette is switched off, so `amber-*` or `zinc-*` does nothing.
- **Say it in words.** Colour never carries a message alone: "2 due", "Overdue by 3 days".
- For a callout use `Alert`, with `tone` and the fitting `role`.

## Surfaces and lines

- Cards stand apart by surface colour, shadow and a faint light rim (`--vk-rim`), as glass has at its edge. There is no blur, which is slow on phones **(tested)**. A box inside a card changes
  tone (`surface-2`) and has no outline or shadow.
- Lines belong to things a person can operate: fields, secondary buttons, filter pills. No
  dividers, stripes or rules between sections; use space.
- **Shadows are tinted** with the colour that casts them or lies under them: `shadow-accent`,
  `shadow-danger`, `shadow-brand`. Never neutral grey.
- **A surface means “you act on this”.** `Card` with `quiet` has none, and is for what is only worth knowing:
  suggestions, past activity, limits. A screen of equal cards has no order, so don't build one.
- **Light, not decoration.** `.ambient` is one soft light behind the page and `.lit` marks the main card of a screen, one per screen. `.brand-panel` is the panel of the first screens. All radial with eased stops; no linear gradients **(tested)**.
- **Glow is only for the shield and the main button.**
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

- **One strong button per task.** Filled green is for the thing most people came to do: Copy on an item and in the
  Generator, Add item in the Vault. A chosen tab or filter is `accent-soft`, so it does not look like a second one.
- A button that opens a delete question is `danger-quiet`. Solid red is the answer inside the question.

## Shared parts

| Part | For |
|---|---|
| `ShieldArt`, `ScoreShield` (`shell/Shield.tsx`) | The shield of the first screens and empty lists; the shield whose edge fills with the score |
| `ItemIcon`, `TYPE_SHAPES` (`vault/ItemIcon.tsx`) | The first letter of a login, or the shape of its type |
| `Screen` (`icon`, `note`, `actions`, `wide`) | Title row of every screen |
| `Card`, `Stats`, `Alert`, `EmptyState`, `Loading`, `Secret`, `Button`, `CopyIconButton` (`components.tsx`) | Everything inside it. `Secret` draws digits and symbols greener than letters |
| `Dialog` | Centred, or a bottom sheet on a phone. One with a text field stays centred, clear of the on-screen keyboard |

## Score

The percentage is the share of checked passwords with nothing to fix, rounded down. It always stands beside words that say so
and say what it cannot tell. With nothing to check there is no number. Never call it a rating of how safe someone is.

## Page order

- **The Vault is for finding and copying.** Search comes first, then the items. Filters are behind a button on a phone
  and beside an open item, with the number that is on. Each item with a password has its own copy button, and it
  copies without showing anything.
- Actions for a whole screen sit beside its title (`Screen` with `actions`). Actions for one value sit beside that value.
- Help is in the navigation once the vault is open. The round button is only for screens without navigation.
- A notice says exactly what is due: “1 password is due tomorrow” is not yet late, so it is amber. Red is for late.

## Layout and motion

- Full-height screens use `svh`, not `dvh` or `vh`, so nothing jumps when a phone's address bar hides **(tested)**.
- Nothing scrolls sideways at any width, whatever a person types **(tested)**. Fix the cause; never hide the overflow.
- **Animate `transform` and `opacity` only (tested).** The browser draws them apart from page scripts, so
  they hold their frame rate (24 FPS is the floor) on a slow phone. Colours change at once. No blur.
- **Motion presets** live in `src/index.css` as tokens. Use a class, never a new number:

  | Class | Time | For |
  |---|---|---|
  | `press`, `press-small` | 120 ms | A button or a checkbox gives slightly while held |
  | `enter-small`, `enter-drop`, `enter-panel` | 180 ms | Notices, opened panels; `drop` and `panel` come from above, where they belong |
  | `enter-sequence`, `enter-rows` | 180 ms, 20 ms apart | Parts of Overview and Settings; the first 8 items of the vault list, never while searching |
  | `pop` | 180 ms, slight spring | A star that was just switched on, the tick after copying |
  | `meter-step` | 180 ms | Strength meter |
  | dialogs | 240 ms | Grow from 97%, from the button that opened them. Closing is immediate |
  | dialogs on a phone | 240 ms | A bottom sheet rises from the edge of the screen |
  | `lift` | 180 ms | A card that is a button rises 2 px under the pointer |
  | `enter-page` | 260 ms | A new screen |
  | `enter-welcome` | 520 ms, 60 ms apart | First screens only, because they are seen rarely |
  | `dial` | 1800 ms at most, once | The safe dial on the first screens turns while a password is checked. The vault opens as soon as it can, wherever the dial is |

- Nothing moves at a constant speed, and everything can be used from the first frame.
- **One thing loops: the safe behind the sidebar** (`SafeArt`, 20 s a round), at the owner's wish. The dial turns like a
  combination and the shield lights up when it comes to rest. It sits in the free space between Lock and Help. In a
  window under 55rem high it lies behind the names, dimmed to 0.28 so they keep 4.5:1 over its brightest line
  **(tested)**. Phones have no sidebar and no loop. Every part is a layer of its own and only `transform` and `opacity` change.
- A password is never faded, moved or kept for an animation. Showing and hiding one is immediate.
- Movement stops when the device asks for less, or when “Reduce motion” is on in Settings.

### The twenty motion rules of the product brief

| Rule | In VaultKey |
|---|---|
| Exaggeration | The large dial on the first screens, and a small spring on the star and the copy tick. A security warning never bounces, so it can't be taken for decoration |
| Connection to the source | A dialog grows from its button, an opened panel comes from its heading, quick find from the top of the screen |
| Staggered appearance | Parts of Overview and Settings, the first 8 vault rows, the first screens. Not search results: they change with every key |
| Compression and expansion | Buttons and checkboxes give while held. Nothing that shows a password is ever stretched |
| Elastic bounce | `--vk-ease-spring`, one small overshoot, on the star and the copy tick only |
| Interaction thresholds | Deleting asks first and can be undone; erasing needs a typed word. Hover only changes colour |
| Anticipation | The press on the button, and the dial that turns while a key is worked out. Nothing waits for it, and unlocking never does |
| Fitts's law | Controls are at least 44 px high; the main ones sit at the bottom on phones |
| Acceleration and deceleration | `--vk-ease-out` everywhere; no movement at a constant speed |
| Natural smoothness | Only `transform` and `opacity`; no layout moves, so nothing flickers or jumps |
| Inertia and momentum | The browser's own scrolling, unchanged |
| Secondary actions | The tick on a copy button, the star, the strength meter |
| Arc-based movement | Not used. There are no illustrations or floating objects that travel |
| Background effects | One: the safe behind the sidebar. Everywhere else the background is still |
| Timing | The `--vk-time-*` tokens in the table above |
| Interruptible animation | Everything works from the first frame. Escape closes a dialog while it is still opening |
| Follow-through | A short notice after saving, copying and deleting, never before the work is done |
| Volume and depth | Surface steps, a light rim and tinted shadows. No blur |
| Frequency of use | A press takes 120 ms, a screen 260 ms, the welcome screens 520 ms, the dial as long as unlocking takes |
| Peak and ending | Every movement runs once and ends at rest. The safe behind the sidebar repeats, with a rest in every round |

Dragging and swiping are not used either: VaultKey has nothing to reorder, and a swipe is too easy to make by accident for an action on a password.

## Icons and images

- The dial (`Shield.tsx`) uses the parts of the Vault icon, in `brand-line`, around the shield and never behind text. Its larger version behind the sidebar is the one exception, see *Layout and motion*.
- Checkboxes are drawn in CSS (`.check`), because the browser's empty one is neutral grey.
- Inline SVG marks only (no icon dependency); one outline style, 2px stroke, decorative icons `aria-hidden`, icon-only controls get an accessible name. Emoji are never structural icons — favorites use an SVG star.
- The favicon, app icons and `public/preview.png` are drawn from `ShieldMark.tsx` and the tokens by
  `node scripts/render-brand-images.mjs`. Run it after changing either.

## Voice and claims

- Say what VaultKey does, then what it can't. Never “unhackable”, “military-grade”, “zero-knowledge”.
- A finding is something wrong with a saved item. A suggestion is advice. Never mix the two.
- “VaultKey” is the product, “KAMAZAY” the brand that makes it: “VaultKey by KAMAZAY”.

## Accessibility

- **Never remove the focus ring (tested).** Every control reached with Tab shows it, and so does a heading that receives focus by keyboard.
- Color pairs exercised by the axe checks meet WCAG 2.2 AA contrast (>= 4.5:1 for normal text).
- Hover states use solid colors, not opacity.
