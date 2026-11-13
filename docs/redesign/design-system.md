# design-system.md: Warm Paper

Written 2026-11-13 by the planner, revised the same day after the teacher chose Warm Paper and asked for
it to feel premium, in the way Apple's interfaces do. **This file replaces `docs/DESIGN.md` when the
build lands** (the plan's task 7.2 copies it over). Until then `docs/DESIGN.md` describes `master`.

The reference implementation of everything below is `docs/redesign/mockups/_src/shared.css`. Where this
file and that CSS disagree, this file wins and the CSS is fixed.

**Mode:** Operate. A student completes a task on a phone at a workshop bench, often with no signal.
Scanability and the accessibility floor outrank expression.

**World:** none. The Shadow Board (pegboard, tape headings, steel plates, tool slots, the lamp, the
opening animation) is retired in full (R9). Two scoped worlds survive unchanged inside simulations:
`.instrument` and `.service` (section 10).

**Light only.** There is no dark mode (R11). `:root` sets `color-scheme: light` and no
`prefers-color-scheme` rule exists outside `.instrument` and `.service`.

---

## 1. The idea: restraint

Warm Paper is a warm off-white ground, white surfaces, near-black ink and almost nothing else. It reads
as premium because of what is left out. Every rule below follows from five decisions (R33):

1. **Type does the work.** Hierarchy comes from size, weight and tracking, not from boxes and colour.
   Large text is set tight; small labels are quiet grey.
2. **Surfaces have no borders.** A white surface on the paper ground separates itself. Where a boundary
   is needed it is a hairline or a whisper of shadow, never a 1px box around everything.
3. **Ink is the brand.** The primary button is a near-black capsule. The single accent, a calm blue, is
   for links, selection and focus only. Nothing is tinted with it.
4. **Lists are grouped.** Related rows sit on one rounded surface, parted by inset hairlines, with a
   small grey heading above and an optional grey note below.
5. **Motion answers the finger.** Things respond on press, move on strong ease-out curves, finish fast,
   and never perform.

What made the first draft look machine-made, and is now banned (section 11): tinted icon tiles, a tinted
box behind "What you'll learn", coloured stripes down the side of callouts, a bordered and shadowed card
around every block, numbered circles, an underline bar under the current tab, a logo square with a glyph
in it, and an indigo accent.

---

## 2. Colour tokens

### 2.1 Theme tokens

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F5F3EE` | Page ground; the outline; fills inside the white reading surface (notes, worked examples) |
| `--surface` | `#FFFFFF` | Cards, grouped lists, the reading surface of the player, the lab frame |
| `--surface-2` | `#EEEBE5` | A solid fill where an alpha fill cannot be used (the simulations read tokens) |
| `--surface-3` | `#E5E2DB` | A stronger solid fill on `--paper` |
| `--ink` | `#1D1C1A` | Primary text, the primary button, progress fill |
| `--ink-2` | `#4A4843` | Secondary text |
| `--ink-3` | `#68645D` | Meta text, labels, section headings, numerals |
| `--line` | `#E2DFD8` | Hairlines between rows and around quiet controls |
| `--hairline` | `rgba(29, 28, 26, 0.10)` | The edge of a translucent bar |
| `--control-line` | `#8B877F` | The ring of a radio, checkbox or text input (3:1 or better) |
| `--fill` | `rgba(29, 28, 26, 0.05)` | Hover on rows and quiet buttons |
| `--fill-strong` | `rgba(29, 28, 26, 0.08)` | Secondary buttons, chips, the current outline row, pressed rows, the progress track |
| `--accent` | `#0066CC` | Links, quiet buttons, the selected radio, the current phone tab, the focus ring |
| `--accent-strong` | `#004F9F` | Accent pressed |
| `--accent-soft` | `#EAF1F9` | Reserved for the simulations' legacy pressed states. Not used by app chrome |
| `--primary-bg` | `#1D1C1A` | Primary button fill |
| `--primary-bg-hover` | `#3A3835` | Primary button hover |
| `--primary-ink` | `#FFFFFF` | Text on a primary button |
| `--bar` | `rgba(245, 243, 238, 0.82)` | Translucent top bar and tab bar over `--paper` |
| `--bar-surface` | `rgba(255, 255, 255, 0.84)` | Translucent player bar, test bar and next-item bar over `--surface` |

Contrast, measured: `--ink` on `--surface` 17:1. `--ink-2` on `--surface` 9.1:1. `--ink-3` is 5.9:1 on
`--surface`, 5.3:1 on `--paper` and 4.6:1 on `--fill-strong` over `--paper` (its worst case, the current
outline row, which also switches its meta line to `--ink-2`). `--accent` is 5.6:1 on `--surface` and
5.0:1 on `--paper`. `--control-line` is 3.6:1 on `--surface` and 3.2:1 on `--paper`.

### 2.2 Fixed semantic tokens

| Token | Value | Meaning |
|---|---|---|
| `--danger` | `#B3372A` | **Safety hazards only** |
| `--danger-bg` | `#FBEEEB` | Ground of the safety callout |
| `--pass` | `#186A3F` | Correct, within tolerance, passed, done |
| `--pass-bg` | `#E9F4EC` | Ground of correct feedback |
| `--caution` | `#8A500A` | Incorrect answer, out of tolerance, warning |
| `--caution-bg` | `#FAF0DD` | Ground of "not quite" feedback and non-hazard warnings |
| `--focus` | `var(--accent)` | Focus ring |
| `--scrim` | `rgba(29, 28, 26, 0.32)` | Behind the outline drawer and dialogs |
| `--plate` | `#F2C230` | **Lab highlight only**: the 3D part in play. Not a button colour any more |
| `--plate-ink` | `#141816` | Ink on `--plate` |

**Red is reserved for safety hazards.** Never for a wrong answer, an error, a required field, a delete
button or emphasis. A wrong answer is `--caution` plus the words "Not quite." `--danger`, `--pass` and
`--caution` keep their current light-mode values, so every simulation that reads them is unchanged.

### 2.3 Legacy token names stay alive

The simulations read tokens by name (the 3D scenes read `--surface`, `--plate` and `--danger` from the
page; `.wb-*`, `.pcb`, `.sign`, `.callout`, `.plate` and `.label` are used inside lab components). Their
insides are not edited, so **every token name that exists in `src/index.css` today keeps existing**, with
a value from this file:

| Legacy token | New value |
|---|---|
| `--paper`, `--surface`, `--ink`, `--ink-2`, `--ink-3`, `--line`, `--danger`, `--pass`, `--caution`, `--plate`, `--plate-ink` | as above |
| `--paint` | `var(--ink)` |
| `--chrome` | `var(--accent)` |
| `--hole` | `var(--line)` (nothing paints holes any more) |
| `--shade` | `rgba(29, 28, 26, 0.10)` |
| `--lamp` | `transparent` |
| `--m1` .. `--m9` | unchanged (two frozen lab diagrams read them) |
| `--font-sans`, `--font-mono`, `--font-pixel` | unchanged |
| `--font-display` | `var(--font-sans)` |
| `--pitch` | unchanged, including its 768 px and 1200 px steps |
| `--radius-card` | `18px` |
| `--radius-control` | `12px` |
| `--ease-out`, `--ease-in-out` | unchanged |

Phase 1 of the plan starts with an inventory of every token and class the simulations use, because the
planner did not open `src/index.css`. If the inventory finds a name not listed here, it is kept and given
the nearest value from this file, and this table is extended.

---

## 3. Type

Two families, both already in `node_modules`, bundled through `@fontsource`, never fetched (R10).

| Role | Family | Token | Weights used |
|---|---|---|---|
| Everything a student reads or presses | Atkinson Hyperlegible Next Variable | `--font-sans` | 400, 500, 600, 650, 700 (one variable file) |
| Meter readings, measured values, the student code | Geist Mono Variable | `--font-mono` | 500 |
| Service Mode only | DotGothic16 | `--font-pixel` | 400, inside `.service` only |

Barlow Condensed is removed from the bundle once no rule uses it. No uppercase text anywhere outside
`.service`.

**Tracking is tied to size.** Large text is tightened, body is left alone, small labels are opened a
hair. A single letter-spacing for every size is wrong at one end or the other.

| Token | Size / line height | Weight | Tracking | Use |
|---|---|---|---|---|
| `--text-2xs` | 11px / 14px | 500 | 0 | Phone tab bar labels only |
| `--text-xs` | 13px / 18px | 500 (600 for headings of groups) | +0.005em | Labels, meta lines, group headings, table heads. `--ink-3` |
| `--text-sm` | 15px / 22px | 400 or 500 | -0.005em | Outline rows, secondary text |
| `--text-md` | 17px / 26px | 400 | 0 | Body. The reading column. Never smaller for lesson prose |
| `--text-lg` | 19px / 26px | 650 | -0.01em | `h3`, a procedure's title, a worked example's title |
| `--text-xl` | 22px / 28px (24px / 30px from 768 px) | 650 | -0.015em | `h2` in a reading, card titles, the score line |
| `--text-2xl` | 28px / 34px (32px / 38px from 768 px) | 650 | -0.022em | Item and module titles (`h1`) |
| `--text-3xl` | 34px / 40px (44px / 48px from 768 px) | 700 | -0.025em | The large title of Home and Labs |

`body` is `--text-md` in `--ink` on `--paper`, with `-webkit-font-smoothing: antialiased`. Sizes are set
in `rem` so the browser's text size setting is honoured. Headings are real `h1` to `h3` in document
order. Numbers in progress text, scores and step numerals use `font-variant-numeric: tabular-nums`.

A **label** (`.label`, `.group-head`, `.item-meta`) is `--text-xs` in `--ink-3`. It is the only device
used above a title. It carries real data ("Module 1 • Week 1", "Reading • 7 min"), never decoration.

---

## 4. Space, shape, elevation

**Spacing scale** (multiples of 4): 4, 8, 12, 16, 20, 24, 28, 32, 44, 48, 64. Sections are separated by
44px or more. White space is the main separator in this system; when in doubt, add space, not a line.

**Page gutters:** 20px below 768 px, 32px from 768 px.

**Widths:** pages (Home, module, Labs, Progress) are one centred column of 760px. The reading column is
680px. A lab is up to 1040px.

**Radii:** `--radius-pill` 999px (every button, chip and icon button), `--radius-control` 12px (inputs),
14px (option rows, callouts, feedback, chosen-order rows), `--radius-card` 18px (cards, grouped lists,
the lab frame), 22px (the lead card on Home and the module page), 10px (outline rows). Shapes are
concentric: a control inside a card has a smaller radius than the card.

**Elevation.** Three soft, two-layer shadows tinted with the ink colour. No hard offsets, no borders
doubling as shadows.

| Token | Value | Use |
|---|---|---|
| `--shadow-1` | `0 1px 2px rgba(29,28,26,.04), 0 2px 12px rgba(29,28,26,.04)` | Cards and grouped lists on `--paper` |
| `--shadow-2` | `0 2px 6px rgba(29,28,26,.05), 0 8px 24px rgba(29,28,26,.07)` | The lab frame (with a 1px `--line` ring, because it sits on white) |
| `--shadow-3` | `0 8px 20px rgba(29,28,26,.08), 0 24px 60px rgba(29,28,26,.16)` | The outline drawer, dialogs |

A card is `--surface` with `--radius-card` and `--shadow-1` and **no border**. Cards never nest. Inside
the white reading surface a card (a worked example, a test's intro) is a `--paper` fill with no shadow.

**Breakpoints:** 768 px (bottom tab bar becomes top tabs, type steps up) and 1024 px (the outline is
pinned). Mobile first.

---

## 5. Motion

Decided in this order for every element: should it move at all, why, which curve, how fast.

| Token | Value | Use |
|---|---|---|
| `--dur-press` | 140ms | Press feedback, hover, selection |
| `--dur-fade` | 200ms | Feedback appearing, a caret turning |
| `--dur-drawer-in` | 320ms | The drawer and a dialog entering |
| `--dur-drawer-out` | 220ms | The same leaving. Exits are faster than entrances |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Anything entering or answering a press |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen changing size (the progress fill) |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | The drawer |

| Element | Treatment | Why |
|---|---|---|
| Buttons, chips | `scale(0.97)` on `:active`, `--dur-press` `--ease-out` | The interface must feel that it heard the press |
| Icon buttons | `scale(0.94)` and `--fill` on `:active` | Small targets need a larger cue |
| Option rows | `scale(0.99)` on `:active`; the ring and radio change over `--dur-press` | A full 0.97 on a wide row reads as a jolt |
| List rows, outline rows | Background to `--fill-strong` on `:active`. No scale | Rows are tapped dozens of times a day |
| Hover | Background change, `--dur-press`. Only inside `@media (hover: hover) and (pointer: fine)` | Touch devices must not get stuck hovers |
| Route change, item change | None. Instant. The new item starts at the top | Seen hundreds of times; animation would only delay reading |
| Outline drawer | `translateX(-100%)` to `0`, `--dur-drawer-in` `--ease-drawer`; scrim fades with it; leaves in `--dur-drawer-out` along the same path | Occasional, spatial: it comes from where the button is and goes back there |
| Quiz feedback | Fades in and rises 4px over `--dur-fade` (`@starting-style`) | Prevents a jarring jump; seen a few times per quiz |
| Section caret | Rotates over `--dur-fade` | State indication |
| Progress fill | Width over 400ms `--ease-in-out`, only when it changes while on screen | Rare, and it is the reward |
| An item becoming done | No animation | The check is enough |

Rules: name the properties in every `transition` (never `all`); animate only `transform` and `opacity`,
plus `background-color` and `box-shadow` for press states; no `ease-in`; nothing enters from `scale(0)`;
no animation on a keyboard-initiated action; no confetti, shimmer, parallax or scroll-driven effect.

**Reduced motion is gentler, not absent.** Under `prefers-reduced-motion: reduce` press scales are
removed, the drawer cross-fades in 150ms instead of sliding, feedback fades without rising, and the
progress fill and caret change at once. Colour and opacity changes stay.

---

## 6. Materials, focus and touch

**The bars are a translucent material.** The top bar, the phone tab bar, the player bar, the test bar
and the next-item bar use `--bar` or `--bar-surface` with
`backdrop-filter: saturate(180%) blur(16px)` and a `--hairline` edge, so content scrolls under them.
Nothing else is translucent, and a translucent layer never sits on another.

- `@supports not (backdrop-filter: blur(1px))`: the bars are solid `--paper` or `--surface`.
- `prefers-reduced-transparency: reduce` and `prefers-contrast: more`: the same solid bars.
- `prefers-contrast: more` also sets `--line` and `--hairline` to `--control-line` and `--ink-3` to
  `--ink-2`.
- If the Phase 1 review sees scroll jank on a low-end Android phone, the bars become solid for every
  device by changing the two tokens. Smooth scrolling outranks the material.

**Focus ring:** `outline: 3px solid var(--focus); outline-offset: 2px;` on `:focus-visible`, on every
interactive element, never removed. Inside `.instrument` it stays work-lamp yellow and inside `.service`
amber, as today.

**Touch targets:** 44 by 44 px minimum for anything pressable. Rows are 52px or taller, option rows 54px,
the next-item button 50px. Feedback begins on press, not on release.

---

## 7. Components

Class names are the ones the build should use. Sizes are exact.

### 7.1 Top bar `.topbar`

- Height 52px below 768 px, 56px from 768 px. `--bar` material, `--hairline` bottom edge, sticky.
- Left: the wordmark, text only: "EPAS" in 17px 700 with -0.02em tracking, then "Grade 12" in 500
  `--ink-3`. There is no logo mark.
- From 768 px: the tabs, 28px to the right of the wordmark. Right: the student code (`--font-mono`,
  12px, `--ink-3`).
- **Player top bar below 1024 px** `.playerbar` replaces it (52px, `--bar-surface`): an Outline icon
  button in `--accent` (Phosphor `List`; the word "Outline" beside it from 480 px), the module name
  centred in 15px 650 with "7 of 11 items done" under it in 12px `--ink-3`, and a close icon button
  (Phosphor `X`, `aria-label="Back to the module"`).
- **Test mode** `.testbar`: only the test's name and a quiet "Leave". No tabs, no outline button.

### 7.2 Tabs `.tabs` and the bottom tab bar `.tabbar`

Three destinations: Learn (Phosphor `House`), Labs (`Flask`), Progress (`ChartBar`).

- **`.tabs` (from 768 px):** plain text, 15px 500, `--ink-3`. Current: `--ink`, weight 650,
  `aria-current="page"`. No underline, no pill. Hover: `--ink`.
- **`.tabbar` (below 768 px):** fixed to the bottom, 58px plus `env(safe-area-inset-bottom)`, `--bar`
  material, `--hairline` top edge, three equal columns. Each tab: a 24px icon over an 11px label,
  `--ink-3`. Current: `--accent`, icon `weight="fill"`, label 650.
- The bottom tab bar is **not shown in the player or in test mode**.

### 7.3 Side outline `.outline`

- Width 340px, **`--paper` ground** with a `--hairline` right edge, pinned from 1024 px
  (`position: sticky; top: 56px; height: calc(100dvh - 56px); overflow-y: auto`). The main column beside
  it is `--surface`, so the reading sits on white and the outline recedes.
- **Head** (padding 22px 10px 4px 20px): "Module 1 • Week 1" as a label, the module title in 19px 650,
  and a close icon button in `--ink-3` (`aria-label="Hide the outline"`). Closing it from 1024 px
  collapses the column and shows a secondary "Show outline" button at the top left of the main column.
  Remembered for the session only.
- **Progress** (padding 14px 20px 18px): "7 of 11 items done" as a label, then a 4px progress bar. No
  box around it.
- **Section** `.outline-section`: a button, 44px tall, the section name as a group heading (13px 600
  `--ink-3`), "1 of 4" in 13px 500 at the right, then a 16px caret (Phosphor `CaretDown`, rotates when
  open). The current item's section starts open; the others start closed below 1024 px and open from
  1024 px.
- **Item** `.outline-item` (a link): min-height 52px, margin 0 10px, padding 8px 10px, radius 10px, a
  20px status icon, 12px, then the title (15px 500, up to 3 lines) and the meta line (13px `--ink-3`).

| State | Status icon | Row |
|---|---|---|
| To do | 18px ring, 1.5px `--control-line` | Hover `--fill`; pressed `--fill-strong` |
| Current | its own state's icon | `--fill-strong` ground, title 650, meta `--ink-2`, `aria-current="true"`. No accent bar, no tint |
| Done | Phosphor `CheckCircle` `weight="fill"`, `--pass`, 20px | Unchanged text |
| Locked | Phosphor `LockSimple`, `--ink-3`, 18px | Title and meta `--ink-3`; not a link; `aria-disabled="true"`; a third line "Opens after the pre-test" |

- A test row's meta is "Test • 3 questions"; after a sitting, "Test • Done".
- One `nav` with `aria-label="Module outline"`; sections are `h3` plus a list.
- **Order.** Items are listed in teaching order. This is a table of contents, not an answer pool: no
  item in it is the answer to a question. What the titles say is bound by `lessons.md` rule 8.

### 7.4 The outline as a drawer (below 1024 px)

- Width `min(86vw, 340px)`, full height, `--paper`, `--shadow-3`, slides from the left on
  `--ease-drawer`. `--scrim` covers the rest and fades with it; a tap on the scrim closes it.
- A modal dialog: `role="dialog"`, `aria-modal="true"`, `aria-label="Module outline"`. Focus moves to its
  close button on open and returns to the Outline button on close. `Escape` closes it. Focus is trapped.
  The page behind does not scroll.
- It scrolls the current item into view when it opens. Choosing an item closes it.
- It is opened by a tap, so a CSS transition is right for it: a transition can be reversed mid-flight if
  the student taps the scrim while it is still opening. If a drag-to-close gesture is ever added, it must
  track the finger 1:1 and hand its velocity to a spring; do not fake that with a fixed transition.

### 7.5 The next-item bar `.nextbar`

- **Below 1024 px:** fixed to the bottom, `--bar-surface` material, `--hairline` top edge, padding 8px
  16px plus the safe-area inset. A 44px round Previous button (secondary fill, Phosphor `ArrowLeft`,
  `aria-label="Previous item"`) and the primary capsule (50px) filling the rest.
- **From 1024 px:** `position: sticky; bottom: 0` at the foot of the main column, 76px, the same
  material; its content row is capped at the reading width: a quiet "Previous" on the left, the primary
  capsule on the right, as in the reference.

| Item and state | Primary label |
|---|---|
| Reading | "Go to next item" with Phosphor `ArrowRight` |
| Lab, not yet marked | "Mark lab as done", in the **secondary** style: the simulation's own primary button is that screen's primary |
| Lab, marked | "Go to next item" |
| Practice quiz, not submitted | none: the quiz's own "Check answers" is the primary action; the bar shows a quiet "Skip for now" |
| Practice quiz, submitted | "Go to next item" (this is today's "Mark this outcome complete") |
| Pre-test submitted | "Start the first lesson" |
| Last item of the module | "Back to the module" |
| Next item is locked | "Take the pre-test first" |

Pressing it on a Reading marks the reading done, then navigates.

### 7.6 Cards and grouped lists

**Card** `.card`: `--surface`, radius 18px, `--shadow-1`, padding 20px (28px from 768 px), no border.

**Lead card** `.card.lead` (Home and the module page): radius 22px. A label ("Week 1 • Module 1"), the
module title, a 4px progress bar with its words under it, then, above a `--line` hairline, the "Up next"
label and title on the left and the primary "Continue" capsule on the right (stacked, full-width button,
below 640 px).

**Grouped list** `.group`: a `ul` on `--surface`, radius 18px, `--shadow-1`, `overflow: hidden`. Above it
a `.group-head` (13px 600 `--ink-3`, padding 0 16px 8px). Under it an optional `.group-foot` (13px
`--ink-3`, padding 8px 16px 0) for a note such as the competency. Rows are parted by a 1px `--line` that
starts after the icon (inset 54px) and runs to the right edge.

**Row** `.row` (a link): min-height 64px, padding 12px 14px 12px 16px, a 24px icon in `--ink-2` drawn
plainly (no tile, no tint), 14px, the text block, then a 20px chevron (Phosphor `CaretRight`) in
`#B5B1A9`. The text block is an optional label, the title (17px 600, -0.01em) and an optional second
line (15px `--ink-2`). A module row in progress shows a 4px bar (max 220px) between title and second
line. Hover `--fill`; pressed `--fill-strong`.

Home's nine modules, the module page's sections, "This module prepares you for", and the Labs gallery
are all grouped lists.

### 7.7 Buttons `.btn` and chips `.chip`

Every button is a capsule (`border-radius: 999px`), 44px tall, padding 0 20px, 16px 600, -0.005em. The
large size (`.btn--lg`) is 50px tall, padding 0 26px. Labels are verbs in sentence case. An icon (20px)
sits 8px from the label.

| Variant | Rest | Hover | Disabled |
|---|---|---|---|
| `.btn--primary` | `--primary-bg`, `--primary-ink` | `--primary-bg-hover` | `--fill` ground, `--ink-3` text |
| `.btn--secondary` | `--fill-strong`, `--ink`. No border | `rgba(29,28,26,.12)` | `--fill`, `--ink-3` |
| `.btn--quiet` | transparent, `--accent` text, padding 0 12px | `--fill` | `--ink-3` |

**One primary button per screen.** A second strong action is secondary. A simulation's own primary
button inside a lab frame counts as that screen's primary. There is no red button and no blue button.
The legacy `.plate--primary`, `.plate--quiet` and `.plate` classes are restyled to these three so the
buttons inside simulations match without editing the simulations.

`.chip`: a capsule, 36px tall inside a 44px hit area, padding 0 16px, 14px 600, `--fill-strong`,
`--ink-2`. Pressed (`aria-pressed="true"`): `--ink` ground, white text. `.wb-chip` takes these values.

### 7.8 The reading column `.reading`

The reading sits on `--surface`, 680px wide, with 32px above it (64px from 1024 px) and 112px below so
the next-item bar never covers the last line.

- **Item head:** the meta line as a label ("Reading • 7 min", 13px 600 `--ink-3`, no icon), then the
  `h1` 6px under it and 28px above what follows.
- **"What you'll learn"** `.learn`: no box. A `--line` hairline above and below, 20px of padding, the
  heading as a label, and the lines with a small ink check mark (11 by 6 px, 1.75px stroke) in the
  margin, 8px apart. 32px below.
- **Paragraphs:** `--text-md`, 18px apart. **`h2`:** 48px above, 12px below. **`h3`:** 36px above, 14px
  below.
- **Table** `.table`: no outer border and no fills. The head row is label text over a `--line` hairline;
  rows are parted by hairlines; cells are padded 12px 16px 12px 0; the first column is 600. The wrapper
  scrolls sideways on its own when the table is wider than the column.
- **Steps** `.steps`: an ordered list. The numeral is plain text, 650, `--ink-3`, tabular, in a 24px
  column; the step text starts 36px in; 14px between steps. No circles. A `title` renders as an `h3`.
- **Worked example** `.example`: a `--paper` fill, radius 18px, padding 22px 24px 24px, no shadow. The
  label "Worked example", the title (`--text-lg`), the `given` paragraph, the steps as a compact numbered
  list with plain numerals, then, over a hairline, the result starting with "Result." in 650.
- **Note** `.callout--note`: a `--paper` fill, radius 14px, padding 16px 20px 18px, the word "Note" as a
  label. No stripe.
- **Diagram** `.diagram`: the SVG at full column width, no frame; the caption under it as a label.
- **Key points** `.summary`: an `h2` "Key points", then the lines with a 5px `--ink-3` dot, 10px apart.

### 7.9 The safety callout `.callout--safety`

A `--danger-bg` fill, radius 14px, padding 16px 20px 18px, **no border and no stripe**. Head: Phosphor
`Warning` `weight="fill"` 20px in `--danger` and the word "Safety" in 13px 650 `--danger`. Body:
`--text-md` in `--ink` at full contrast. `role="note"` with `aria-label="Safety"`. It is the only red
object on any screen, which is why it needs nothing else to be seen.

`.callout--caution` (a non-hazard warning): `--caution-bg`, the same shape, its label in `--caution`.

### 7.10 The practice quiz `.quiz`

- Head: the label "Practice quiz • 3 questions", the `h1`, and the line "Practice. Check your answers,
  read the feedback, and try again if you want." in `--ink-2`.
- Each question is a `fieldset` with **no card**: a `--line` hairline above it and 32px of space on each
  side of the line. "Question 1 of 3" as a label, the stem in 20px 650 (-0.012em), then the options,
  8px apart.
- **Option row** `.option`: min-height 54px, padding 14px 16px, radius 14px, `--surface`, an inset 1px
  `--line` ring, a 22px radio (1.5px `--control-line`) then 14px then the text. Selected: an inset 2px
  `--accent` ring and the radio filled `--accent` with a white check. The whole row is the label.
- **True or false:** two option rows, side by side from 480 px.
- **Put in order:** today's behaviour restyled. The chosen order is a list of `--paper` rows (radius
  14px, plain numeral, a quiet "Remove"), with an empty row ("Tap the next step below", inset
  `--line` ring) where the next step will go. The pool is secondary buttons with radius 14px that wrap.
- **After "Check answers":** a correct choice gets an inset 2px `--pass` ring, `--pass-bg` and a `--pass`
  radio; the feedback box (`--pass-bg`, radius 14px, Phosphor `CheckCircle` fill) starts with "Correct."
  in 650. A wrong choice gets the same in `--caution` with Phosphor `Info` fill and "Not quite." Colour
  never carries the result alone.
- The score line "You scored 2 out of 3." is `--text-xl`.
- What is revealed, and when, is exactly what `Quiz.tsx` does today. The redesign restyles it only.

### 7.11 The test runner `.test`

A different component from the quiz, with no feedback styles in its stylesheet at all. The whole screen
is on `--surface`.

- **Before:** a quiet back link, the label "Test • 3 questions", the `h1`, then a `--paper` card with
  three plain lines (5px dots) and the primary "Start the pre-test".
- **Sitting:** test mode chrome. Every question on one page, as today, each parted by a hairline like
  the quiz, with the same option rows. No rationale, no correct or wrong state, no colour change after
  choosing beyond the selected state.
- **Foot:** the next-item bar's shape: "2 of 3 answered" on the left (15px `--ink-2`), the primary
  "Submit" capsule on the right, disabled until every question is answered.
- **After submit:** the label "Test • Done", the `h1` "Pre-test recorded", a `--paper` card with the
  score line the app shows today and one primary button. No per-item review.
- "Leave" opens a dialog (`--surface`, radius 22px, `--shadow-3`, centred, enters at `scale(0.96)` and
  opacity 0 over `--dur-fade`): "Leave the test? Your answers so far will not be saved." Buttons "Keep
  going" (primary) and "Leave" (secondary).

### 7.12 Progress bars `.progress`

A 4px track in `--fill-strong`, pill radius, the fill in `--ink`. At 100 percent the fill is `--pass`.
`role="progressbar"` with `aria-valuenow`, `aria-valuemax` and an `aria-label`, always next to the same
fact in words. Thin on purpose: the words carry the number, the bar carries the feeling.

### 7.13 The frame around a simulation `.lab-frame`

- From 768 px: `--surface`, radius 18px, a 1px `--line` ring plus `--shadow-2`, `overflow: hidden`.
  Below 768 px it runs edge to edge with a hairline above and below and no radius.
- **Head** (48px, 1px `--line` under it): the lab's name in 15px 600 and, at the right, a quiet "Full
  screen" button (Phosphor `ArrowsOutSimple`). No icon before the name.
- **Body:** the simulation, untouched, at full frame width. The frame sets no colours inside it.
- **Full screen** is a class on the same mounted frame (`position: fixed; inset: 0; z-index: 50;
  radius 0`), never a route change, so the simulation's state is not lost. The button becomes "Exit full
  screen"; `Escape` exits.
- In the player the frame is up to 1040px wide; the title and brief above it stay at 680px.
- Under the frame, one label: "Your work in this lab is saved on this device."
- **No WebGL** (and a lost context, and a chunk that fails to load): the lab's own fallback renders
  inside the same frame (`SimpleView`, `FlatMeter`), with the lab's own notice. The frame does not
  change.

### 7.14 Inputs and the restyled lab classes

`.input`: 44px tall, padding 0 14px, radius 12px, `--surface`, an inset 1px `--control-line` ring, no
border; readings are typed in `--font-mono` 500.

`.sign` becomes `.card`. `.callout`, `.callout--note`, `.callout--caution` and `.callout--safety` take
the values in 7.8 and 7.9. `.label` becomes the label of section 3. `.back` becomes a quiet button with
Phosphor `ArrowLeft`. `.tape` and `.tape-heading` render as plain headings until their last use is
replaced, then they are deleted with `.board`, `.lamp`, `.slot` and `.rack`.

---

## 8. Icons

Phosphor only, one family, `weight="regular"`, drawn plainly in `--ink-2` or `--ink-3`. `weight="fill"`
is for the done check, the current phone tab, the safety icon and the feedback icons. An icon never sits
in a tinted tile or circle. Module icons keep today's mapping (`src/ui/board/tools.ts`): M1 Gauge, M2
Cpu, M3 Fan, M4 LightbulbFilament, M5 SecurityCamera, M6 Siren, M7 BellRinging, M8 SpeakerHifi, M9
Television. Bench task rows use `Wrench`. Item types are named in words on the meta line, not by an
icon. No emoji. (The mockups draw stand-in icons by hand because they cannot import Phosphor; the build
uses Phosphor.)

---

## 9. Diagrams in readings

Inline SVG components in `src/content/diagrams/`, drawn with tokens: strokes `--ink` 1.75px, secondary
strokes `--ink-3` 1.25px, fills `--paper`, one highlight in `--accent`, labels in `--font-sans` 13px or
larger. `--danger` appears in a diagram only on a real hazard (a live terminal, a charged capacitor).
Real object colours (resistor bands, a red probe lead) are allowed as objects, as in the multimeter lab.
Each diagram has a `viewBox`, scales to the column, and takes its `alt` from the block. A diagram is
never shown on a quiz or a test.

---

## 10. The two scoped worlds

**`.instrument` stays as it is** (R8). The multimeter trainer and power supply panels keep their fixed
dark skin (`#141A21`) and the scope keeps `--paint: #F2C230; --chrome: #F2C230;` so the focus ring reads
on it. It is a physical instrument drawn dark, sitting inside a light `.lab-frame`.

**`.service` stays as it is** (R8). The eight fault-diagnosis labs keep the full sixteen-colour palette,
DotGothic16, the scene, the windows, the menu, the caret and `.win--danger`. Service Mode appears only
inside a `.lab-frame` body. Its skin never appears in the outline, the frame head or the next-item bar.

Both scopes declare their own colours and must not start reading the new accent: after Phase 1 a
browser check confirms the meter panels and one Service Mode scenario look exactly as on `master`.

---

## 11. Banned

- Red (`--danger`) for anything other than a safety hazard
- Em dashes and en dashes in any user-visible copy
- Emoji anywhere in the interface
- A second accent colour; a purple, indigo or violet accent; per-module colour coding
- An icon in a tinted tile or circle; a logo square with a glyph
- A tinted box behind ordinary content (the three semantic fills and the `--paper` fill are the only
  fills)
- A coloured stripe down the side of a card or callout
- A 1px border around a card; a card inside a card; a bordered and shadowed box around every block
- Numbered circles; an underline bar or pill under the current tab
- Blue or coloured primary buttons; square or lightly rounded buttons
- Dark mode rules outside the two scopes; `prefers-color-scheme` queries
- Uppercase labels, wide letter-spacing, condensed display type
- Gradient text, gradient buttons, glows; translucency anywhere but the five bars
- Hard offset shadows, the pegboard texture, rivets, tape headings
- Streaks, points, badges, confetti, daily goals
- `transition: all`; `ease-in`; anything entering from `scale(0)`; bounce
- Hand-drawn icon paths in the app; any icon family but Phosphor
- Any fetched font, image, script or stylesheet
- `.service`'s skin outside a fault-diagnosis lab body

---

## 12. Accessibility floor

Carried over from `docs/DESIGN.md` section 9 and extended. Not negotiable.

- WCAG AA for all text: 4.5:1 for text, 3:1 for large text and for the ring of a control. Every pair in
  section 2 was measured.
- A visible focus ring on every interactive element (section 6), never removed.
- Touch targets 44px minimum.
- Meaning never rests on colour alone: done has a check, locked has a lock and words, correct and "not
  quite" have words and an icon, progress has words, the current row has weight as well as a fill.
- Real headings in order, one `h1` per screen. Landmarks: `header`, `nav` (tabs), `nav` (outline),
  `main`. A "Skip to content" link is the first focusable element.
- The drawer and dialogs trap focus, close on `Escape`, and return focus to what opened them.
- When the item changes in the player, focus moves to the new item's `h1` and the page scrolls to the
  top.
- `prefers-reduced-motion`, `prefers-reduced-transparency` and `prefers-contrast` are each honoured
  (sections 5 and 6).
- Text can be zoomed to 200 percent without loss: sizes in `rem`, no fixed-height text containers.
- The reading column works at 320 px wide with no sideways scroll except inside a table wrapper.

---

## 13. The three labs

Sections 10 to 12 of `docs/DESIGN.md` (the 3D Workbench, the 3D multimeter, PCB layout) describe lab
internals that this redesign does not change. **They are carried over word for word** when this file
replaces `docs/DESIGN.md`, with only these edits:

- "ordinary Shadow Board (`.sign`, `.callout`, one yellow primary plate)" becomes "the ordinary app
  surface (`.card`, `.callout`, one primary button)".
- The Workbench and multimeter scenes read `--surface` for their background, which is now white, and
  re-read on `prefers-color-scheme` change, which no longer happens. Both are harmless; the scene code
  is not edited.
- "plate yellow" for the 3D highlight stays true: `--plate` keeps its value and is now used for nothing
  else.
- The PCB section's dark-mode copper value (`#D98A4A`) is dropped with dark mode. Copper `#B4652C` stays
  about 19 degrees of hue from `--danger`; the rule that copper appears only as copper on the board
  stays.
- The "Not canonized" note about `.win--danger` is carried over unchanged.
