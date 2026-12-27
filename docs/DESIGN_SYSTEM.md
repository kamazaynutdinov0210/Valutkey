# VaultKey design system

The look of KAMAZAY: dark charcoal, deep emerald and a little bright green, calm and restrained. **There is one look**:
no light version, no theme choice **(tested)**. The bold things are a glowing shield and a valley with green light flowing over
it, after the owner's own picture; cards, lists and text stay plain. The colours are CSS custom properties in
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
| `--vk-tile-green`, `-blue`, `-lime`, `-violet` | `.tile`, `.tile-blue`, … | The square of an item or of a card's heading, with near-white signs at 4.5:1 |
| `--vk-violet`, `--vk-violet-surface` | `suggest`, `.glow-violet` | The suggestions card and its button |
| `--vk-brand-*` | `brand`, `brand-card`, `brand-line`, `brand-foreground`, `brand-muted`, `brand-accent`, `brand-accent-2` | The panel and the shield of the first screens |

- **One hue per family (tested).** Greens and neutrals sit on OKLCH hue 162, amber on 79, red on 23. Item tiles may also be
  blue (250), lime (130) or violet (295), and Suggestions are violet. These three are for nothing else.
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
- **Light, not decoration.** The valley fills the whole window behind the open vault (`Scene open`, `.scene-open`): the sidebar and the scroll bars have no panel, cards let 16% of the picture through, and the light stays weak enough for text to pass 4.5:1 anywhere. `.lit` marks the main card of a screen. `.glow-green` is for the open item in the list, the password check and what a check cannot tell; `.glow-violet` for suggestions. `.brand-panel` is the header of the public pages. All radial with eased stops; no linear gradients **(tested)**.
- **Glow is only for the shield, the valley, the main button, tiles and the two glowing cards.**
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

- **One strong button per task.** Filled green is for the thing most people came to do: Copy on an item,
  Generate new in the Generator, Add item in the Vault. A chosen kind of item is solid green too, like a switch.
- A button that opens a delete question is `danger-quiet`. Solid red is the answer inside the question.

## Shared parts

| Part | For |
|---|---|
| `Scene` (`shell/Scene.tsx`) | The valley: strong behind the first screens, quiet (`open`) behind the whole window of an open vault, and as a strip of light in an open item (`scene-strip`) |
| `ShieldArt`, `ShieldOnStand`, `ScoreRing` (`shell/Shield.tsx`) | The shield of the first screens and empty lists; the one on its stand in the Generator; the ring that fills with the score |
| `ItemIcon`, `TYPE_SHAPES` (`vault/ItemIcon.tsx`) | What an item is for: the shape of its type, a sign when a login's name or category says bank, mail, photo, shop, travel or film, otherwise its first letter. The words are looked for on the device only |
| `Screen` (`icon`, `note`, `bar`, `actions`, `wide`) | Title row of every screen. A `bar` takes the place of the title in a wide window |
| `Card`, `Stats`, `Alert`, `EmptyState`, `Loading`, `Secret`, `Button`, `CopyIconButton` (`components.tsx`) | Everything inside it. `Secret` draws digits and symbols greener than letters |
| `Dialog` | Centred, or a bottom sheet on a phone. One with a text field stays centred, clear of the on-screen keyboard |

## Score

The percentage is the share of checked passwords with nothing to fix, rounded down. It always stands beside words that say so
and say what it cannot tell. With nothing to check there is no number. Never call it a rating of how safe someone is.

## Page order

- **The Vault is for finding and copying.** Search comes first, then the kinds and the items. Other filters are behind
  a button, with the number that is on. An open item stands beside the list, and keeps its place when the window changes width. Each item with a password has its own copy button, and it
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
  | `dial` | 1800 ms at most, once | The ring around the shield turns while a password is checked. The vault opens as soon as it can, wherever the ring is |
  | `nav-mark` | 260 ms | The mark in the sidebar slides to the screen just opened |
  | `enter-ring` | 1040 ms, once | The score ring turns into place |
  | `arrow`, `refresh`, `.tile` in a row | 180 to 260 ms | The arrow moves on, the refresh sign turns and a tile tilts, under the pointer or while held |

- Nothing moves at a constant speed, and everything can be used from the first frame.
- **Only pictures loop**, at the owner's wish: light flows over the valley and sparks rise from its forest, the shield floats while its glow
  breathes and a glint crosses it, rings rise from its stand, and two tiles on Overview sway. Times are the
  `--vk-time-drift`, `-wave`, `-float` and `-spark` tokens (7 to 46 s). The rules for them:
  - They are decoration, hidden from screen readers, and never the only sign of anything.
  - Each moving part is a picture of its own and only `transform` and `opacity` change. Across a whole window the mountains
    stand still, because moving them costs frames on a computer without a graphics card.
  - Text over them keeps 4.5:1 against the brightest spot behind it, at every moment **(tested**, `tests/e2e/scene.spec.ts`**)**.
    In a window under 55rem high the names lie over the light, so the picture is dimmed as one group.
- A password is never faded, moved or kept for an animation. Showing and hiding one is immediate.
- Movement stops when the device asks for less, or when “Reduce motion” is on in Settings.

### The twenty motion rules of the product brief

| Rule | In VaultKey |
|---|---|
| Exaggeration | The large shield on the first screens, and a small spring on the star and the copy tick. A security warning never bounces, so it can't be taken for decoration |
| Connection to the source | A dialog grows from its button, an opened panel comes from its heading, quick find from the top of the screen |
| Staggered appearance | Parts of Overview and Settings, the first 8 vault rows, the first screens. Not search results: they change with every key |
| Compression and expansion | Buttons and checkboxes give while held. Nothing that shows a password is ever stretched |
| Elastic bounce | `--vk-ease-spring`, one small overshoot, on the star and the copy tick only |
| Interaction thresholds | Deleting asks first and can be undone; erasing needs a typed word. Hover changes colour, and moves an arrow or a tile a little |
| Anticipation | The press on the button, and the ring that turns while a key is worked out. Nothing waits for it, and unlocking never does |
| Fitts's law | Controls are at least 44 px high; the main ones sit at the bottom on phones |
| Acceleration and deceleration | `--vk-ease-out` everywhere; no movement at a constant speed |
| Natural smoothness | Only `transform` and `opacity`; no layout moves, so nothing flickers or jumps |
| Inertia and momentum | The browser's own scrolling, unchanged |
| Secondary actions | The tick on a copy button, the star, the strength meter |
| Arc-based movement | The light over the valley swings and tilts as it moves; sparks drift sideways while they rise |
| Background effects | The valley in the places named above, and nowhere else |
| Timing | The `--vk-time-*` tokens in the table above |
| Interruptible animation | Everything works from the first frame. Escape closes a dialog while it is still opening |
| Follow-through | A short notice after saving, copying and deleting, never before the work is done |
| Volume and depth | Surface steps, a light rim and tinted shadows. No blur |
| Frequency of use | A press takes 120 ms, a screen 260 ms, the welcome screens 520 ms, the ring as long as unlocking takes |
| Peak and ending | Every movement that answers an action runs once and ends at rest. Only pictures repeat, slowly |

Dragging and swiping are not used either: VaultKey has nothing to reorder, and a swipe is too easy to make by accident for an action on a password.

## Icons and images

- The valley, the light, the shield and its stand are original. `node scripts/render-artwork.mjs` draws them from formulas, in the one green,
  into `src/assets/art/` (about 310 kB in all, stored for offline use). The shield has the outline of `ShieldMark`.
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
