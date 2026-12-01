# DESIGN.md: Warm Paper

Visual authority for the EPAS Interactive Learning App. Records the world as it shipped on branch
`redesign/coursera`, superseding the Shadow Board record (`feat/shadow-board`) in full. It was written
as `docs/redesign/design-system.md`, and that file stays beside the plan and the mockups as the design
record; this file is the one the code answers to.

The reference implementation of everything below is `docs/redesign/mockups/_src/shared.css`. Where this
file and that CSS disagree, this file wins and the CSS is fixed.

**Mode:** Operate, and Read inside a lesson. A student completes a task on a phone at a workshop bench,
often with no signal. Scanability and the accessibility floor outrank expression. Award-level work on a
tool is craft, not spectacle: there is no scroll effect, no cursor effect and no entrance choreography
here, and adding one fails the review in section 14.

**World:** none. The Shadow Board (pegboard, tape headings, steel plates, tool slots, the lamp, the
opening animation) is retired in full (R9). Two scoped worlds survive unchanged inside simulations:
`.instrument` and `.service` (section 10).

**Light only.** There is no dark mode (R11). `:root` sets `color-scheme: light` and no
`prefers-color-scheme` rule exists outside `.instrument` and `.service`.

---

## 1. The idea: restraint, and one thing of its own

Warm Paper is a warm off-white ground, white surfaces, near-black ink and almost nothing else. It reads
as premium because of what is left out, and it reads as this app, not as a template, because of one
device nothing else has: the scale. Every rule below follows from eight decisions (R33, R40 to R45):

1. **Type does the work.** Hierarchy comes from size, weight and tracking, not from boxes and colour.
   The large title of Home is 56px on a desktop; a meta line is 15px grey. The steps between are few and
   obvious.
2. **Title first, meta beneath.** Nothing sits above a title: no small label, no kicker, no eyebrow. The
   facts about a thing ("Module 1 • Week 1", "Reading • 7 min") go on one quiet line under its name.
3. **Surfaces have no borders.** A white surface on the paper ground separates itself. Where a boundary
   is needed it is a hairline or a whisper of shadow, never a 1px box around everything.
4. **White is where you act or read; paper is where you choose.** On Home, the module page and Labs the
   only white surface is the card that says what to do next. Lists are drawn straight on the paper.
5. **Ink is the brand.** The primary button is a near-black capsule. The single accent, a calm blue, is
   for links, selection, focus and the "you are here" tick only. Nothing is tinted with it.
6. **Lists are indexes.** A heading row, one ink rule, rows parted by hairlines, like the contents page
   of a well-made book. A module's number is set large and light because the order is real information.
7. **Progress is a scale.** One tick for every item, like the scale on a meter face or a steel rule: a
   long ink tick is done, the blue tick is where you are, a short tick is still to do (section 7.12).
   It is the app's one signature, and it is information, not ornament.
8. **Motion answers the finger.** Things respond on press, move on strong ease-out curves, finish fast,
   and never perform. There is one authored moment: the tick of the item just finished grows into place.

What made the first draft look machine-made, and is banned (section 11): tinted icon tiles, a tinted box
behind "What you'll learn", coloured stripes down the side of callouts, a bordered and shadowed card
around every block, numbered circles, an underline bar under the current tab, a logo square with a
glyph in it, an indigo accent, a small label above every heading, and a phone layout stretched across a
desktop.

---

## 2. Colour tokens

### 2.1 Theme tokens

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F5F3EE` | Page ground; the outline; fills inside the white reading surface (notes, worked examples) |
| `--surface` | `#FFFFFF` | The lead card, the reading surface of the player, the lab frame, the current item's row |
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
| `--tape` | `var(--ink)` (added by 0.4 from the inventory; read only by `.tape`, which renders as a plain heading per 7.14, and dies with it) |
| `--tape-ink` | `var(--surface)` (added by 0.4; as `--tape`) |
| `--steel-hi` | `var(--ink-3)` (added by 0.4; read only by `.slot .hook` on the module-map board, and dies with the board in 3.5) |

Phase 1 of the plan starts with an inventory of every token and class the simulations use, because the
planner did not open `src/index.css`. If the inventory finds a name not listed here, it is kept and given
the nearest value from this file, and this table is extended.

**What the inventory found (task 0.3, `inventory.md`), and where 0.4 put it.** `src/index.css` defines 53
custom properties. 34 were already in this table, and the three global ones it lacked are the last three
rows above. The other 16 are **scoped**, not global, and are deliberately not in this table: the ten
`.service` tokens are recorded in section 10 and the six `.pcb` tokens in section 13, each with its value
kept exactly as it is. Neither scope reads the new tokens. These names are **not tokens** and get no
`:root` value: `--span`, `--lx`, `--ly`, `--ty`, `--i` and `--fill` as used on `.slot .tool`, which
components set inline on the element whose rule reads them (all but `--span` belong to the module-map
board and go with it in 3.5). The board's inline `--fill` shares its name with the new `--fill` of 2.1;
the inline value wins inside `.slot`, so nothing breaks, and the clash ends when the board is deleted.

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
| `--text-2xs` | 12px / 16px | 500 (700 current) | 0 | Phone tab bar labels only |
| `--text-xs` | 13px / 18px | 500 | +0.005em | Field labels, the outline's section names and counts. `--ink-3` |
| `--text-sm` | 15px / 22px | 400 | 0 | **Meta lines** (`.meta`, `.item-meta`), outline rows, blurbs, table cells |
| `--text-md` | 17px / 26px | 400 | 0 | Body. The reading column. Never smaller for lesson prose. Also an index heading (650) |
| `--text-lg` | 19px / 26px | 650 | -0.01em | `h3`, a procedure's title, a worked example's title, an index row's title on a phone |
| `--text-xl` | 22px / 28px (24px / 30px from 768 px) | 650 | -0.015em | `h2` in a reading, the lead card's title, the score line (700) |
| `--text-2xl` | 30px / 36px (36px / 42px from 768 px, 40px / 46px from 1024 px) | 700 | -0.025em to -0.03em | Item and module titles (`h1`) |
| `--text-display` | 36px / 40px (48px / 52px from 768 px, 56px / 58px from 1024 px) | 700 | -0.03em to -0.035em | The statement on Home and on Labs (`.display`). Nowhere else |

The steps are fixed per breakpoint, never fluid: a title must not change size as a side panel opens.
Tracking never goes below -0.04em. Headings use `text-wrap: balance`; paragraphs and list items use
`text-wrap: pretty`.

**Numerals.** Progress words, scores, counts and tables use `font-variant-numeric: tabular-nums`. The
large module number in an index row and the numerals of a step list are weight 300 in `--ink-3`
(28px, or 36px from 1024 px, for the module number; 19px for a step): light and large, so they order
the page without competing with the titles.

`body` is `--text-md` in `--ink` on `--paper`, with `-webkit-font-smoothing: antialiased`. Sizes are set
in `rem` so the browser's text size setting is honoured. Headings are real `h1` to `h3` in document
order.

**Title first, meta beneath (R41).** A meta line (`.meta`, `.item-meta`) is `--text-sm` in `--ink-3` and
sits **under** the title it describes, 3px to 10px below it. Nothing is ever placed above a title. A
block's kind is a run-in at the start of its own heading ("Worked example. A capacitor that is not empty
yet", the first two words in `--ink-3`), not a label over it. The word "Safety" at the head of a safety
callout and "Question 1 of 3" at the head of a question are the two exceptions: one names a hazard and
the other is the legend of a form group.

**Measure.** Lesson prose is at most `--measure` (36rem, 576px) wide, which is about 75 characters of
this face at 17px. Measured in the browser, not assumed.

---

## 4. Space, shape, elevation

**Spacing scale** (multiples of 4): 4, 8, 12, 16, 20, 24, 28, 32, 44, 48, 64. Sections are separated by
44px or more. White space is the main separator in this system; when in doubt, add space, not a line.

**Page gutters:** 20px below 768 px, 32px from 768 px, 40px from 1280 px.

**Widths and the split (R42).** Home, the module page and Labs are **a statement beside an index**.
Below 1024 px they are one column, at most 720px wide: the statement, then the index. From 1024 px the
page is at most 1136px wide and becomes two columns, 5 parts to 7 with a 72px gap: the statement on the
left (`.split-aside`, `position: sticky` 40px under the top bar, so what to do next stays in view while
the index scrolls) and the index on the right (`.split-main`). Progress, Evaluate, Teacher and Consent
are one column of 720px at every width. The reading column is `--measure` (576px). A lab is up to
1040px.

**Radii:** `--radius-pill` 999px (every button, chip and icon button), `--radius-control` 12px (inputs),
14px (option rows, callouts, feedback, chosen-order rows), `--radius-card` 18px (cards, worked examples,
the lab frame), 22px (the lead card on Home and the module page), 14px (index rows, for their hover
and pressed fill), 10px (outline rows). Shapes are
concentric: a control inside a card has a smaller radius than the card.

**Elevation.** Three soft, two-layer shadows tinted with the ink colour. No hard offsets, no borders
doubling as shadows.

| Token | Value | Use |
|---|---|---|
| `--shadow-1` | `0 1px 2px rgba(29,28,26,.04), 0 2px 12px rgba(29,28,26,.04)` | The lead card, and the current item's row on the module page |
| `--shadow-2` | `0 2px 6px rgba(29,28,26,.05), 0 8px 24px rgba(29,28,26,.07)` | The lab frame (with a 1px `--line` ring, because it sits on white) |
| `--shadow-3` | `0 8px 20px rgba(29,28,26,.08), 0 24px 60px rgba(29,28,26,.16)` | The outline drawer, dialogs |

A card is `--surface` with `--radius-card` and `--shadow-1` and **no border**. Cards never nest. Inside
the white reading surface a card (a worked example, a test's intro) is a `--paper` fill with no shadow.

**Breakpoints:** 768 px (bottom tab bar becomes top tabs, type steps up), 1024 px (the outline is
pinned, the index screens split in two, titles step up again) and 1280 px (wider gutters). Mobile
first.

---

## 5. Motion

Decided in this order for every element: should it move at all, why, which curve, how fast.

| Token | Value | Use |
|---|---|---|
| `--dur-press` | 140ms | Press feedback, hover, selection |
| `--dur-fade` | 200ms | Feedback appearing, a caret turning |
| `--dur-drawer-in` | 320ms | The drawer and a dialog entering |
| `--dur-drawer-out` | 220ms | The same leaving. Exits are faster than entrances |
| `--dur-land` | 520ms | The tick landing (the one authored moment) |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Anything entering or answering a press |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen moving or changing size |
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
| Arrow in a button, chevron in an index row | Slides 3px in its own direction on hover, `--dur-fade` `--ease-out`. Fine pointers only | Says "this goes somewhere" before the click |
| **The tick landing** (the one authored moment) | When an item has just been finished, its tick in the scale grows from short to long (`scaleY(0.42)` to 1 from its foot) and turns from `--accent` to `--ink`, `--dur-land` `--ease-out`, 260ms after the screen appears. In the outline its check circle fades in and the check draws itself (`stroke-dashoffset`, 360ms) | The student pressed "Go to next item" or "Submit"; this is the interface answering. It plays once, on the item just finished, never on load for old progress, and never for more than one tick |
| Every other progress change | None | Old progress is a fact, not an event |

Rules: name the properties in every `transition` (never `all`); animate only `transform` and `opacity`,
plus `background-color` and `box-shadow` for press states; no `ease-in`; nothing enters from `scale(0)`;
no animation on a keyboard-initiated action; no confetti, shimmer, parallax or scroll-driven effect;
no entrance animation on a page or a list, and no second authored moment.

**Reduced motion is gentler, not absent.** Under `prefers-reduced-motion: reduce` press scales are
removed, the drawer cross-fades in 150ms instead of sliding, feedback fades without rising, arrows
and chevrons stay still, and the landing tick fades from 40 percent to full in 200ms instead of
growing. Colour and opacity changes stay.

---

## 6. Materials, focus and touch

**The bars are a translucent material.** The top bar, the phone tab bar, the player bar, the test bar
and the next-item bar use `--bar` or `--bar-surface` with
`backdrop-filter: saturate(180%) blur(16px)` and a `--hairline` edge, so content scrolls under them.
Nothing else is translucent, and a translucent layer never sits on another. These five are the "five bars" named in
sections 11 and 14; the update bar is not one of them: it is a solid `--surface` band with `--shadow-2`
(`screens/shell.md`, task 5.6).

- `@supports not (backdrop-filter: blur(1px))`: the bars are solid `--paper` or `--surface`.
- `prefers-reduced-transparency: reduce` and `prefers-contrast: more`: the same solid bars.
- `prefers-contrast: more` also sets `--line` and `--hairline` to `--control-line` and `--ink-3` to
  `--ink-2`.
- If the Phase 1 review sees scroll jank on a low-end Android phone, the bars become solid for every
  device by changing the two tokens. Smooth scrolling outranks the material.

**Focus ring:** `outline: 3px solid var(--focus); outline-offset: 2px;` on `:focus-visible`, on every
interactive element, never removed. Inside `.instrument` it stays work-lamp yellow and inside `.service`
amber, as today. A text input shows an inset 2px `--accent` ring and a 4px `--accent-soft` halo instead.

**The surfaces the browser draws are designed too (R45).** They are the cheapest sign that a screen was
built with care, and the first thing a reviewer checks.

- Selected text: `--ink` ground, `--paper` text (`::selection`).
- The text caret: `--accent` (`caret-color`).
- A link inside prose: `--accent` with a 1px underline offset 0.2em, so it is never marked by colour
  alone. Links that stand alone (a quiet button, a row) carry no underline.
- Placeholder text: `--ink-3` at full opacity (5.9 to 1 on white).
- Scrollbars inside the outline and a table wrapper: thin, `#C4C0B8` on transparent. The page scrollbar
  is the system's.
- The tap highlight is removed (`-webkit-tap-highlight-color: transparent`) because every pressable
  element has its own pressed state, and `touch-action: manipulation` is set on links, buttons, labels
  and inputs so a tap is never delayed.
- `forced-colors: active`: ticks use `CanvasText`, the current tick `Highlight`, and cards, options,
  chips and buttons gain a 1px `CanvasText` border.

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
  button in `--ink` (Phosphor `List`; the word "Outline" beside it from 480 px), the module name
  centred in 15px 650 with "7 of 11 items done" under it in 12px `--ink-3`, and a close icon button
  (Phosphor `X`, `aria-label="Back to the module"`).
- **Test mode** `.testbar`: only the test's name and a quiet "Leave". No tabs, no outline button.

### 7.2 Tabs `.tabs` and the bottom tab bar `.tabbar`

Three destinations: Learn (Phosphor `House`), Labs (`Flask`), Progress (`ChartBar`).

- **`.tabs` (from 768 px):** plain text, 15px 500, `--ink-3`. Current: `--ink`, weight 650,
  `aria-current="page"`. No underline, no pill. Hover: `--ink`.
- **`.tabbar` (below 768 px):** fixed to the bottom, 58px plus `env(safe-area-inset-bottom)`, `--bar`
  material, `--hairline` top edge, three equal columns. Each tab: a 24px icon over a 12px label,
  `--ink-3`. Current: `--ink`, icon `weight="fill"`, label 700. The icon dips to `scale(0.92)` on press.
- The bottom tab bar is **not shown in the player or in test mode**.

### 7.3 Side outline `.outline`

- Width 340px, **`--paper` ground** with a `--hairline` right edge, pinned from 1024 px
  (`position: sticky; top: 56px; height: calc(100dvh - 56px); overflow-y: auto`). The main column beside
  it is `--surface`, so the reading sits on white and the outline recedes.
- **Head** (padding 22px 10px 0 20px): the module title in 19px 650, "Module 1 • Week 1" under it as a
  13px meta line, and a close icon button in `--ink-3` (`aria-label="Hide the outline"`). Closing it from 1024 px
  collapses the column and shows a secondary "Show outline" button at the top left of the main column.
  Remembered for the session only.
- **Progress** (padding 18px 20px 20px): the scale at its small size (section 7.12), then "7 of 11
  items done" under it in 13px 500 `--ink-2`. No box around it.
- **Section** `.outline-section`: a button, 44px tall, the section name as a group heading (13px 600
  `--ink-3`), "1 of 4" in 13px 500 at the right, then a 16px caret (Phosphor `CaretDown`, rotates when
  open). The current item's section starts open; the others start closed below 1024 px and open from
  1024 px.
- **Item** `.outline-item` (a link): min-height 52px, margin 0 10px, padding 8px 10px, radius 10px, a
  20px status icon, 12px, then the title (15px 500, up to 3 lines) and the meta line (13px `--ink-3`).

| State | Status icon | Row |
|---|---|---|
| To do | 18px ring, 1.5px `--control-line` | Hover `--fill`; pressed `--fill-strong` |
| Current | the ring with a solid `--accent` centre (a 3px gap between ring and centre) | `--fill-strong` ground, title 650, meta `--ink-2`, `aria-current="true"`. No accent bar, no tint. The centre matches the blue tick in the scale: both mean "you are here" |
| Done | Phosphor `CheckCircle` `weight="fill"`, `--pass`, 20px | Unchanged text |
| Locked | Phosphor `LockSimple`, `--ink-3`, 18px | Title and meta `--ink-3`; not a link; `aria-disabled="true"`; a third line "Opens after the pre-test" |

- A test row's meta is "Test • 3 questions"; after a sitting, "Test • Done".
- One `nav` with `aria-label="Module outline"` inside an unlabelled `aside`; sections are `h3` plus a
  list. The drawer has `overscroll-behavior: contain` so the page behind it does not scroll.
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

### 7.6 The lead card and the index

**Card** `.card`: `--surface`, radius 18px, `--shadow-1`, padding 20px (28px from 768 px), no border.

**Lead card** `.card.lead` (Home and the module page): radius 22px, padding 22px (28px from 768 px). It
is the only white surface on an index screen.

- On Home: the module title (`h2`, `--text-xl`), "Module 1 • Week 1" under it as a meta line, the scale
  at its large size 22px below, "7 of 11 items done • about 27 min left" 10px under the scale in 15px
  `--ink-2`, then, above a `--line` hairline, the next item's title (17px 650) with "Next • Reading •
  7 min" under it, and the primary "Continue" capsule with a forward arrow.
- On the module page the title, meta line, scale and words sit on the paper above the card, and the
  card holds only the next item and the button.
- The button is full width under the text on a phone and in the desktop split, and sits to the right of
  the text between 560 px and 1024 px.

**Index** `.index-block`: the list form of Home, the module page and Labs.

- **Heading row** `.index-head`: the heading (`h2`, 17px 650 `--ink`) at the left, a count at the right
  (15px `--ink-3`, tabular: "1 of 9 started", "2 of 3", "4"), 12px above a **1px `--ink` rule**. The
  ink rule opens every index, and also opens "What you'll learn" and a table's head. It is the one
  strong line in the system.
- **Rows** `.index > li`: parted by 1px `--line` hairlines. An optional `.index-foot` (15px `--ink-3`,
  12px under the last row) carries a note such as the competency.
- **Row** `.index-row` (a link): min-height 72px, padding 16px 12px (20px 12px from 1024 px), pulled out
  12px each side so its hover and pressed fill (radius 14px) is wider than the rules. The text block,
  then a 20px chevron (Phosphor `CaretRight`) in `#A39F97`. Title `.index-title`: 19px 650 (21px from
  1024 px), -0.012em, balanced. Under it a meta line, or a blurb (15px `--ink-2`) and a meta line.
  Hover: `--fill`, the chevron slides 3px and turns `--ink`. Pressed: `--fill-strong`. No scale.
- **Numbered row** `.index-row--num` (Home's modules only): a first column, 36px (52px from 1024 px),
  holds the module number in weight 300 `--ink-3`, 28px (36px from 1024 px), top-aligned with the
  title. Screen readers hear "Module 2". Under the meta line ("Week 2 • 16 items • Not started" or
  "Week 1 • 7 of 11 items done") sits the module's scale at its small size, 12px below.
- **Item rows on the module page** are the outline's `.outline-item` rows inside an index: 64px tall,
  title 17px 600, meta 15px. The current item's row is `--surface` with `--shadow-1`, the one raised
  row in the list.
- **No icon per row.** A module is known by its number and name and a lab by its name; a picture chosen
  to go with each one would be decoration. Status icons (check, ring, lock) stay, because they are
  state.

Home's nine modules, the module page's sections, "This module prepares you for" and the Labs gallery
are all indexes. Order is always the course's own; an index is never sorted by state.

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

An arrow inside a button (`ArrowRight` after "Continue" and "Go to next item", `ArrowLeft` before a
back link) slides 3px in its own direction on hover.

`.chip`: a capsule, 36px tall inside a 44px hit area, padding 0 16px, 14px 600, `--fill-strong`,
`--ink-2`. Hover: `rgba(29,28,26,.12)` and `--ink`. Pressed (`aria-pressed="true"`): `--ink` ground,
white text. `.wb-chip` takes these values.

### 7.8 The reading column `.reading`

The reading sits on `--surface`, `--measure` (576px, about 75 characters) wide, with 32px above it (72px
from 1024 px) and 112px below so the next-item bar never covers the last line.

- **Item head:** the `h1`, then the meta line 10px under it ("Reading • 7 min", 15px `--ink-3`, no
  icon), then 32px.
- **"What you'll learn"** `.learn`: no box. A 1px `--ink` rule above and a `--line` hairline below, 18px
  and 22px of padding, the heading in 15px 650 `--ink`, and the lines with a small ink check mark (11 by
  6 px, 1.75px stroke) in the margin, 8px apart. 32px below.
- **Paragraphs:** `--text-md`, 18px apart. **`h2`:** 52px above, 12px below. **`h3`:** 40px above, 14px
  below. More space above a heading than below it, always.
- **Table** `.table`: no outer border and no fills. The head row is 13px 650 `--ink-2` over a 1px
  `--ink` rule; rows are parted by hairlines; cells are padded 12px 16px 12px 0, tabular numerals; the
  first column is 600. The wrapper scrolls sideways on its own when the table is wider than the column.
- **Steps** `.steps`: an ordered list. The numeral is 19px, weight 300, `--ink-3`, tabular; the step
  text starts 40px in; steps are parted by a `--line` hairline with 16px on each side. No circles. A
  `title` renders as an `h3`.
- **Worked example** `.example`: a `--paper` fill, radius 18px, padding 22px 24px 24px, no shadow. One
  heading (`--text-lg`) that starts with the run-in "Worked example." in `--ink-3`, the `given`
  paragraph, the steps as a compact numbered list with light numerals, then, over a hairline, the
  result starting with "Result." in 650.
- **Note** `.callout--note`: a `--paper` fill, radius 14px, padding 16px 20px 18px, the word "Note" in
  13px 650 `--ink-2`. No stripe.
- **Diagram** `.diagram`: the SVG at full column width, no frame; the caption under it as a meta line.
- **Key points** `.summary`: an `h2` "Key points", then the lines with a 5px `--ink-3` dot, 10px apart.

### 7.9 The safety callout `.callout--safety`

A `--danger-bg` fill, radius 14px, padding 16px 20px 18px, **no border and no stripe**. Head: Phosphor
`Warning` `weight="fill"` 20px in `--danger` and the word "Safety" in 13px 650 `--danger`. Body:
`--text-md` in `--ink` at full contrast. `role="note"` with `aria-label="Safety"`. It is the only red
object on any screen, which is why it needs nothing else to be seen.

`.callout--caution` (a non-hazard warning): `--caution-bg`, the same shape, its label in `--caution`.

### 7.10 The practice quiz `.quiz`

- Head: the `h1`, the meta line "Practice quiz • 3 questions" under it, and the line "Practice. Check
  your answers, read the feedback, and try again if you want." in `--ink-2`.
- Each question is a `fieldset` with **no card**: a `--line` hairline above it and 32px of space on each
  side of the line. "Question 1 of 3" in 15px `--ink-3` (the group's legend), the stem in 20px 650
  (-0.012em, balanced), then the options, 8px apart.
- **Option row** `.option`: min-height 54px, padding 14px 16px, radius 14px, `--surface`, an inset 1px
  `--line` ring, a 22px radio (1.5px `--control-line`) then 14px then the text. Hover: the ring
  darkens to `--control-line`. Selected: an inset 2px `--accent` ring, an `--accent-soft` fill and the
  radio filled `--accent` with a white check. The whole row is the label.
- **True or false:** two option rows, side by side from 480 px.
- **Put in order:** today's behaviour restyled. The chosen order is a list of `--paper` rows (radius
  14px, plain numeral, a quiet "Remove"), with an empty row ("Tap the next step below", inset
  `--line` ring) where the next step will go. The pool is secondary buttons with radius 14px that wrap.
- **After "Check answers":** a correct choice gets an inset 2px `--pass` ring, `--pass-bg` and a `--pass`
  radio; the feedback box (`--pass-bg`, radius 14px, Phosphor `CheckCircle` fill) starts with "Correct."
  in 650. A wrong choice gets the same in `--caution` with Phosphor `Info` fill and "Not quite." Colour
  never carries the result alone.
- The score line "You scored 2 out of 3." is 24px 700.
- What is revealed, and when, is exactly what `Quiz.tsx` does today. The redesign restyles it only.

### 7.11 The test runner `.test`

A different component from the quiz, with no feedback styles in its stylesheet at all. The whole screen
is on `--surface`.

- **Before:** a quiet back link, the `h1`, the meta line "Test • 3 questions" under it, then a
  `--paper` card with three plain lines (5px dots) and the primary "Start the pre-test".
- **Sitting:** test mode chrome. Every question on one page, as today, each parted by a hairline like
  the quiz, with the same option rows. No rationale, no correct or wrong state, no colour change after
  choosing beyond the selected state.
- **Foot:** the next-item bar's shape: "2 of 3 answered" on the left (15px `--ink-2`), the primary
  "Submit" capsule on the right, disabled until every question is answered.
- **After submit:** the `h1` "Pre-test recorded", the meta line "Test • Done", the score line the app
  shows today, one sentence saying what opened, then the module's scale at its large size with the
  test's own tick landing (section 5) and "1 of 11 items done" under it, then one primary button. No
  card, no per-item review, and nothing that reads as a reward for the score: the tick marks that the
  test was taken, whatever the score was.
- The first question of a sitting has no rule above it; the test bar is its top edge.
- "Leave" opens a dialog (`--surface`, radius 22px, `--shadow-3`, centred, enters at `scale(0.96)` and
  opacity 0 over `--dur-fade`): "Leave the test? Your answers so far will not be saved." Buttons "Keep
  going" (primary) and "Leave" (secondary).

### 7.12 The scale `.scale`

Progress is drawn as a scale: **one tick for every item that counts**, in outline order, like the scale
on a meter face. There is no continuous bar anywhere in the app (R43).

| Tick | Small `.scale` | Large `.scale--lg` | Colour |
|---|---|---|---|
| To do | 2px by 6px | 3px by 9px | `--control-line` |
| Done | 2px by 14px | 3px by 22px | `--ink` |
| Current (the first item not done) | 2px by 14px | 3px by 22px | `--accent` |
| Every tick of a finished module | full height | full height | `--pass` |

- Ticks stand on a common foot (`align-items: flex-end`), 4px apart (6px large). The first tick of each
  section after the first has 6px more (10px large) before it, so the scale is also a small map of the
  module's sections.
- **State is carried by height as well as colour**, so it survives greyscale, a cheap screen in
  sunlight and colour blindness. To-do ticks pass 3 to 1 against both grounds.
- Ticks may shrink below 2px on a very narrow row (`flex: 0 1 2px`, `min-width: 1px`); they never wrap.
  A module has at most about 40 items; 40 small ticks need 236px.
- **Words always go with it**: "7 of 11 items done", and where there is room "about 27 min left". Where
  the words carry the number in a link's own text (a module row) the scale is `aria-hidden`. Where it
  stands alone (the lead card, the module head, the outline, the recorded test) it is
  `role="progressbar"` with `aria-valuemin="0"`, `aria-valuenow`, `aria-valuemax` and an `aria-label`.
- It appears in five places: the Home lead card (large), each module row on Home (small), the module
  page head (large), the outline head (small), and the screen after a test is recorded (large).
- Bench tasks have no tick, because they do not count (R18).
- **The exploit family applies.** A tick says only whether an item is done. It never shows a score, a
  right or wrong answer, or which items were hard. A tick for a test is the same tick as any other.
- The lesson rewrite changes item counts, so a module's scale changes length when its module is
  rewritten. It is derived from `moduleOutline` (`data.md`), never authored.

The scale needs nothing new from `src/lib/course.ts` (`data.md` section 4). The ticks are the items of
`moduleOutline` whose `counts` is true, grouped by section; a tick is long when `itemState` says
`done`; the blue tick is the first that is not. One small pure helper in the engine, with tests, turns
an outline and its facts into `{ sizes, done, current }` so no screen counts ticks for itself. No new
stored data.

### 7.13 The frame around a simulation `.lab-frame`

- From 768 px: `--surface`, radius 18px, a 1px `--line` ring plus `--shadow-2`, `overflow: hidden`.
  Below 768 px it runs edge to edge with a hairline above and below and no radius.
- **Head** (48px, 1px `--line` under it): the lab's name in 15px 600 and, at the right, a quiet "Full
  screen" button (Phosphor `ArrowsOutSimple`). No icon before the name.
- **Body:** the simulation, untouched, at full frame width. The frame sets no colours inside it.
- **Full screen** is a class on the same mounted frame (`position: fixed; inset: 0; z-index: 50;
  radius 0`), never a route change, so the simulation's state is not lost. The button becomes "Exit full
  screen"; `Escape` exits.
- In the player the frame is up to 1040px wide; the title and brief above it stay at `--measure` (576px).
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

Their scoped tokens, kept exactly as they are on `master` (recorded by 0.4 from `inventory.md`; neither
scope has a `prefers-color-scheme` block, so these are their only values):

| Scope | Token | Value |
|---|---|---|
| `.instrument` | `--paint`, `--chrome` | `#F2C230` (overrides the global values so the focus ring reads on the dark panel) |
| `.service` | `--night` | `#10132E` |
| `.service` | `--deep` | `#0A0C1E` (the scope's own ground) |
| `.service` | `--dusk` | `#232A63` |
| `.service` | `--teal` | `#1F6F74` |
| `.service` | `--amber` | `#F2B138` (the focus ring and highlight inside Service Mode) |
| `.service` | `--sunset` | `#E8622C` |
| `.service` | `--white` | `#F1EFE6` (the scope's text) |
| `.service` | `--grey` | `#8B93A8` |
| `.service` | `--phosphor` | `#5BD26B` |
| `.service` | `--sv-danger` | `#D8352A` (Service Mode's safety red, `.win--danger`) |
| `.service` | `--paint` | `#F2B138` (overrides the global value) |

`tests/tokens.test.ts` (task 1.1) checks no `prefers-color-scheme` outside these two scopes; it does not
need to check these values, but a builder who changes one is changing a scoped world, which R8 forbids.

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
- A small label, kicker or eyebrow above a heading (the meta line goes under the title)
- A continuous progress bar, a progress ring, a percentage; progress is the scale and its words
- An icon chosen to decorate a row (one per module, one per lab); only state icons sit in a row
- A phone column stretched across a desktop: the index screens split from 1024 px
- A second authored animation; an entrance animation on a page, a section or a list; anything driven by
  scroll or by the cursor's position; a custom cursor
- A display typeface for labels, buttons or data; monospace used for anything but a measurement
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

Carried over from the Shadow Board record and extended. Not negotiable.

- WCAG 2.2 AA for all text: 4.5:1 for text, 3:1 for large text, for the ring of a control and for the
  ticks of the scale. Every pair is **computed by the mockup build script** from the token values and
  printed in `docs/redesign/mockups/components.html`; the build prints FAIL for any pair under its floor. The lowest
  text pair is `--ink-3` on a pressed row at 4.94 to 1; the lowest non-text pair is `--control-line` on
  `--paper` at 3.23 to 1. Changing a token means rebuilding and reading that table again.
- A visible focus ring on every interactive element (section 6), never removed.
- Touch targets 44px minimum.
- Meaning never rests on colour alone: done has a check, locked has a lock and words, correct and "not
  quite" have words and an icon, progress has words, the current row has weight as well as a fill.
- Real headings in order, one `h1` per screen. Landmarks: `header`, `nav` (tabs), `nav` (outline),
  `main`. A "Skip to content" link is the first focusable element.
- The drawer and dialogs trap focus, close on `Escape`, and return focus to what opened them.
- When the item changes in the player, focus moves to the new item's `h1` and the page scrolls to the
  top.
- `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast` and `forced-colors` are
  each honoured (sections 5 and 6).
- A link inside prose is underlined; colour alone never marks a link or a state.
- Text can be zoomed to 200 percent without loss: sizes in `rem`, no fixed-height text containers.
- The reading column works at 320 px wide with no sideways scroll except inside a table wrapper.

---

## 13. The three labs

The 3D Workbench, the 3D multimeter and PCB layout are lab internals that this redesign did not change.
Their record from the Shadow Board version of this file is carried over below, with only these edits:
"ordinary Shadow Board (`.sign`, `.callout`, one yellow primary plate)" is now "the ordinary app surface
(`.card`, `.callout`, one primary button)"; the scene background and the dark-mode copper value follow
the light-only world; and `.wb-chip` now shares `.chip`'s values. "Plate yellow" for the 3D highlight
stays true: `--plate` keeps its value and is now used for nothing else.

### 13.1 The 3D Workbench

One of the app's two WebGL surfaces (`src/interactives/workbench/`, the `/labs/workbench` lab). It is not a third scoped theme: the panel beside the canvas is the ordinary app surface (`.card`, `.callout`, one primary button), and only the canvas draws its own world. The lab's own classes (`.wb-*` in `src/index.css`) are used on this screen alone: `.wb-chip` is the appliance, mode and parts chip (44px hit area, the same values as `.chip`, pressed state in ink, hover only behind `(hover: hover) and (pointer: fine)`), and `.wb-reset` collapses to a 44px icon below 600px so it covers as little of the model as possible.

**Scene.** The background is the `.wb-view` ground, which sets `--surface` to `--surface-2` (`#EEEBE5`) so a white or pale part still shows an edge; the highlight and danger colours are `--plate` and `--danger`. All three are read from the canvas's parent when the scene mounts (`readTheme` in `Scene3D.tsx` takes the canvas, so a token scoped to the view is honoured). There is one theme, so nothing is re-read later. Light is a `RoomEnvironment` run through a PMREM generator in code (the reflections; nothing is fetched), one white key light and a faint ambient, under ACES filmic tone mapping. There are no real-time shadows: a soft contact shadow, a radial gradient drawn into a small canvas, lies on a plane just under the appliance's base parts (under its whole footprint when it has none).

**Materials.** Sixteen keys in `materials.ts`: steel, chrome, brushed aluminium (a seeded streak texture generated in code as its roughness map), brass, copper, dark, light and coloured plastic (each with a thin clearcoat, as on moulded appliance plastic), clear plastic at 35% opacity, rubber, ceramic, circuit board, chip, glass, and amber and white LEDs that glow on their own. Every part clones its material, so highlighting one never touches another. On a low-power device (reported memory of 4 GB or less) the clearcoat is left off, which keeps the cheaper standard shader, antialiasing is off and the pixel ratio is capped at 1.5 instead of 2.

**Outlines.** Inverted-hull outlines, depth tested, their width scaled to the appliance's largest dimension so they read the same on a small board and a long iron.

- **One highlight, plate yellow,** for the part in play: the selected part in Explore, the next part to remove in Take apart, and the right answer revealed after a wrong first tap in Find the part. The three never show together, so one colour is unambiguous, and the yellow reads on dark and light parts. The highlighted part also lifts faintly in the same yellow (emissive 0.02), little enough that a blue cover stays blue; a part that glows on its own keeps its own glow. Put it back highlights nothing, because finding the next part is the exercise.
- **Danger red, on parts with a `danger` warning only,** a little thinner than the highlight. On a highlighted danger part the yellow hull is widened by the red's width, so the full yellow band shows outside the red ring. **The red is hidden in Find the part,** because every danger part is also the answer to one of its questions; there the highlight returns to its ordinary width. The warning stays in Explore, Take apart and Put it back, and in the simple view's safety callouts.
- A fluted or grooved shape is outlined from its smooth envelope, so the grooves do not poke through the outline as stripes.

**See-through and Explode.** See-through (a checkbox in Explore, always on in Find the part) fades the casing parts to 12% opacity with depth writes off, and a tap then passes through the casing to the nearest part behind it; a casing part is picked only when nothing else is on the ray. Explode (a slider in Explore, fixed at full in Find the part) moves each part along its authored vector; a part set aside in Take apart, or not yet placed in Put it back, sits at 1.7 times that vector. In Find the part a numbered dark disc with a light rim labels each part, drawn over everything, and a tap on a disc always answers with its part. The disc keeps one size on screen whatever the zoom (24px, 30px on a touch screen), so zooming in spreads crowded discs apart instead of shrinking them; a tap on empty ground within 0.9 of a disc's diameter of its centre answers with that disc's part, and a tap that lands on a part is never moved onto a neighbour's disc.

**Taps.** A tap scores in Put it back and Find the part, so `src/lib/pick.ts` decides what one is: a press that never wanders past its slop (6px for a mouse, 12px for a finger) at any point, lifted within 600ms, with the primary button, and with no second pointer at any time. A turn that swings back, a pinch with one finger held still and a right-button pan are never taps.

**The strip.** Below 1000px the panel sits under the canvas, often off screen on a phone, so a white strip at the top left of the view carries the line the student is working to (the selected part, the take-apart step in full, the question, the count back in place) and the reply to their last tap, and Find the part's Next sits as a small primary button in the bottom right corner, leaving the middle of the model, where a revealed answer lights up, uncovered. The camera fit frames the model in the part of the view below the strip. The strip takes no pointer (only its button does) and is aria-hidden; the panel stays the accessible copy. From 1000px up the strip shows only the name of the part under a mouse, and never in Find the part (`hoverLabel`). Below 600px the view is square, capped at 64% of the screen's height.

**Camera.** Each appliance's authored camera gives a viewing direction only. The fit projects the corners of every shape's own box through the camera and sets distance and target so the larger of the projected width and height fills 85% of the view, centred, on the narrower of the two fields of view. It refits on a new appliance, a new mode, Reset view and a resize, and follows the Explode slider and removals with a damped glide, but only until the student turns or zooms; after that the camera stays where they put it until Reset view. Zoom is limited to between 0.35 and 3 times the fitted distance, and zooms toward the point under the pointer or between the fingers. The camera can orbit a little below level with the bench (0.6 pi from straight down) and no further, so a student never loses the model under it. Over a mouse the cursor turns to a pointer wherever a click would pick a part.

**Motion.** Parts and camera glide with exponential damping and the scene renders only while something moves. Under `prefers-reduced-motion: reduce` both snap and orbit damping is off. While the model moves, the scene times its frames: an average slower than 1/36 s over 30 frames drops the pixel ratio by 0.25, never below 1 and never back up in a session, so a cheap phone turns the model smoothly rather than sharply in jerks.

### 13.2 The 3D multimeter

The app's second WebGL surface (`src/interactives/meter/`, the `/labs/multimeter` lab). It shares the Workbench's renderer conventions and its `shapes.ts` and `materials.ts` rather than a separate set, and the panel beside the canvas is the ordinary app surface with the Workbench's own `.wb-*` chip and panel classes; nothing about it is a third scoped theme.

**Materials.** The meter body is a dark moulded case (`meter-face`) in a yellow rubber boot (`holster`), with a green-grey LCD (`lcd`) and steel stand and bail. Bench parts reuse finishes already in `materials.ts`: a tan resistor body, a blue electrolytic sleeve, an amber ceramic disc, an orange glass diode body, and red, green and yellow LEDs that carry their own glow, lit only when the diode test makes them conduct.

**Real object colours, not the safety token.** The red probe lead (`lead-red`, a deep crimson PVC, darker and bluer than `--danger`) and the red resistor colour band (`#C4262E` in the flat view's own palette) are painted parts, not warnings, and nothing else on the lab is drawn in their hue. `tests/meter-models.test.ts` checks every part finish shared with the Workbench, but the red LED, for hue distance from the safety red.

**The analog scale's AC ink.** The YX-360TRn-style analog face draws its AC V scale in a dark orange (`#9A5619`, 4.8:1 against the cream plate) rather than the real meter's red, because `--danger` is reserved for safety hazards, and the face's own drawn legend says so.

**Results in `--pass` and `--caution`, never `--danger`.** Test the parts and the analog mode mark a right answer `--pass` and a wrong one `--caution` plus text, the same rule as quiz feedback everywhere else in the app.

**One safety callout.** The lab carries a single `--danger` callout: an electrolytic capacitor can hold a charge and must be checked on DC volts and discharged before an ohms or capacitance reading. It shows in Free look, Practice and Test the parts, every mode with a bench part, and not in Read the analog meter, which has no part, no probes and nothing to discharge.

### 13.3 PCB layout

The third interactive surface after the two 3D labs, drawn in flat SVG (`src/interactives/pcb/`) with the `.pcb` scope in `src/index.css`, used on `/labs/pcb` alone.

**Copper is a real object colour, not a token.** `--pcb-copper` is a copper orange (`#B4652C`). It is only about 19 degrees of hue from `--danger` (25 against 6 degrees), which is close, and no test holds the distance; what keeps the two apart is that copper only ever appears as copper on the board, never on a note or a message. The board, edge, silkscreen and hole colours are their own `--pcb-*` values. Red stays reserved for the lab's safety notes. The board is drawn from the component side, with the copper seen through it. The scoped values, light only:

| Token (`.pcb` scope) | Value |
|---|---|
| `--pcb-board` | `#E4D4A9` |
| `--pcb-edge` | `#9A8556` |
| `--pcb-copper` | `#B4652C` |
| `--pcb-silk` | `#26302B` |
| `--pcb-hole` | `#2A2318` |
| `--pcb-rat` | `#3F4A44` |

The `.pcb` scope had a dark set (copper `#D98A4A`); it was deleted with dark mode and is not a third exempt scope.

**Rat lines show what is left, never how to do it.** An unmade connection is a thin dashed line in `--pcb-rat` between the nearest pads of two copper islands. It joins pads that still need joining and draws no route, no corner and no suggestion of where copper should go.

**Check errors are `--caution`, warnings are quiet.** An error is a ring and a numbered badge in `--caution` at the place, with the same number in the list beside the board. A warning (a dangling trace end) is a dashed ring in `--ink-3`, so a board that passes does not look like it failed. After any edit the markers go dashed until the next Check.

**The magnifier.** While a finger is down on the board, a 112 px round loupe sits above the fingertip, fixed to the viewport, showing the copper and a crosshair at the point the trace will land. It draws the copper without the error markers.

**Touch.** Controls are at least 44 px. The board uses `touch-action: none`, so one finger routes or drags, two fingers pan and pinch, and a second finger during a drag cancels it.

### Not canonized

Service Mode's `.win--danger` red-framed hazard window and the `--sv-danger` token exist only for the physical-hazard framing inside the fault labs (a live/dangerous point flagged before a student touches it). They are not recorded here as a general "danger panel" component for future non-safety surfaces, because the only shipped use is a genuine safety callout inside a scoped world; promoting it to a reusable pattern would risk the same drift the base `--danger` rule already guards against (red creeping onto non-hazard content).

---

## 14. The review a designer would give it

Every phase review in `plan.md` that touches a screen runs this list against the running app at 390 px
and 1280 px, and writes the result into Handover notes. A screen that fails a line is not done. It is
the list a professional reviewer works through, in the order they would.

**First ten seconds**

- [ ] The screen says what it is and what to do next without scrolling, at both widths.
- [ ] There is exactly one primary button, and it is the next sensible action.
- [ ] Nothing sits above a title. Every meta line is under the thing it describes.
- [ ] At 1280 px the index screens are split in two and the statement stays in view while the index
      scrolls. Nothing looks like a phone screen stretched wide.

**Hierarchy and type**

- [ ] Title, heading, body and meta can be told apart at arm's length without reading them.
- [ ] Only the sizes in section 3 appear. No size, weight or grey was invented for one screen.
- [ ] Lesson prose is at most about 75 characters wide; headings are balanced; no line ends in one
      orphaned word where `text-wrap` could prevent it.
- [ ] Numbers that change or line up are tabular.

**Consistency**

- [ ] The same thing looks the same everywhere: an item row in the outline and on the module page, the
      scale in all five places, a button in a lesson and inside a lab frame.
- [ ] White is used only where the student acts or reads; lists sit on the paper.
- [ ] Blue appears only on links, a selected answer, the focus ring and the "you are here" marks.
- [ ] Red appears only on a safety hazard. Not on an error, a wrong answer or a lock.

**States**

- [ ] Every control was seen in each state it has: rest, hover, pressed, focused, selected, disabled.
- [ ] Every screen was seen in each state its spec lists, including first run, complete and locked.
- [ ] A locked thing says why it is locked and what opens it.
- [ ] Long content was tried: the longest module title ("Television, Control Boards, Sensors and
      Actuators"), a three-line item title, a module with the most items.

**Accessibility**

- [ ] `mockups/components.html` is rebuilt and every pair passes; no colour in the app is outside the
      tokens.
- [ ] Everything works by keyboard alone, in a sensible order, with the focus ring always visible.
- [ ] Every target is at least 44 by 44 px.
- [ ] No state is carried by colour alone (ticks differ in height, rows in weight and icon, answers in
      words).
- [ ] The page still works at 200 percent text size and at 320 px wide, with no sideways scroll outside
      a table wrapper.
- [ ] Reduced motion, reduced transparency, more contrast and forced colours were each switched on once.

**Motion and feel**

- [ ] Every press is answered within 140ms. Nothing animates on arrival except the one landing tick.
- [ ] The landing tick plays only for the item just finished, and only once.
- [ ] Scrolling is smooth on the oldest phone available with the translucent bars; if not, the bars are
      made solid.

**The surfaces nobody draws**

- [ ] Selected text, the text caret, placeholder text, a link inside prose and the outline's scrollbar
      all match section 6.

**The research instrument**

- [ ] Nothing a student can see before answering names an answer, and no new list follows an answer's
      order (`CLAUDE.md`, the exploit family). The scale shows done or not done and nothing else.
- [ ] The test shows no feedback, and nothing on the recorded screen rewards the score.

What a reviewer will still question, and the answer:

- **"Cream is a default."** The warm ground was chosen by the teacher from three themes (A1). It is kept
  honest by having exactly one white surface per index screen and no second tint.
- **"Translucent bars are decoration."** Content scrolls under all five, which is the one job that
  material has. They fall back to solid on four conditions (section 6).
- **"One typeface is plain."** Deliberate for a tool (R10). The character comes from the light large
  numerals, the ink rules and the scale. A second family was considered in the third pass and not
  added: it would need a new bundled font, and the question was not put to the teacher.
