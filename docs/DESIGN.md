# DESIGN.md

Visual authority for the EPAS Interactive Learning App. Records the world as it shipped on branch `feat/shadow-board`, superseding the 2026-09-06 teal-and-pastel record in full.

**Mode:** Operate. The visitor completes a task on a phone in a workshop, often with no signal. Scanability and the accessibility floor outrank expression. The one exception is the module map's opening drop, the app's single authored Persuade moment.

**World:** Shadow Board. The app is a technician's pegboard: nine modules are nine tools with painted outlines, and finishing a module hangs the tool on its hook. The eight fault-diagnosis labs switch to a scoped second world, Service Mode: a sixteen-colour pixel repair shop.

---

## 1. Colour

### Ground and ink

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#E3E8E4` | `#24302A` | Page ground, perforated pegboard |
| `--surface` | `#EEF2EF` | `#2C3A33` | Cards, panels, plates behind content |
| `--hole` | `#CBD2CD` | `#1B231F` | The pegboard's own holes, painted into `body`'s background |
| `--ink` | `#18201C` | `#E6EBE7` | Primary text |
| `--ink-2` | `#3F4A44` | `#B3BDB7` | Secondary text |
| `--ink-3` | `#56615B` | `#97A39C` | Tertiary text, labels |
| `--line` | `#C3CBC6` | `#3A4A42` | Hairlines, borders |

No pure black, no pure white anywhere in the base palette. The page ground is not flat: `body` paints one radial-gradient dot per `--pitch` cell, so the board texture is structural, not a background image.

### Paint and chrome

The board has exactly one painted colour, and which colour that is flips with the theme:

- **Light mode:** `--paint` = `#26302B`, a near-black paint. `--chrome` (structural furniture: rack borders, icons, nav underline, focus ring, links, checked controls) equals `--paint` here, so light mode reads as one tone.
- **Dark mode:** `--paint` = `#F2C230`, work-lamp yellow. `--chrome` becomes `#C9D6CC`, a chalk-on-steel grey distinct from the paint, so the yellow plate stays the one yellow object on a dark screen (~9:1 on `#24302A`).

**The yellow plate** (`--plate: #F2C230`, `--plate-ink: #141816`, both fixed regardless of theme) is the one primary action per screen: a single painted-steel button (`.plate--primary`) with two rivets, a soft gradient face and a resting drop shadow. A screen has at most one.

### Semantic status

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `--danger` | `#B3372A` | `#EF7A68` | **Safety hazards only** |
| `--pass` | `#186A3F` | `#6FD49B` | Correct, within tolerance, passed |
| `--caution` | `#8A500A` | `#E8B25A` | Incorrect answer, out of tolerance, warning |

**Red is reserved for safety hazards.** In an app about live mains voltage, red cannot also mean "wrong answer." Incorrect answers and quiz feedback use `--caution` plus written text, never colour alone (`desktop-quiz-submitted.png` confirms: wrong answers get an amber "Not quite." line, not a red mark).

### Module tints, retired

Nine `--m1`..`--m9` washes still exist as tokens but are load-bearing for exactly two things: `src/content/activities/flat-iron-parts.ts` (M4) and `src/content/activities/tv-boards.ts` (M9), frozen lab diagrams that fill component parts with them. No route, card or tile reads a module tint for identity. **Module identity is carried by a Phosphor icon (the tool) and the tape-heading title, not by colour.** Do not reintroduce per-module colour coding outside those two frozen diagrams; the shipped system deliberately replaced pastel-tile identity with the tool metaphor.

### The lamp

`--lamp` (`rgba(255,244,214,0.55)` light / `rgba(255,226,150,0.20)` dark) and `--shade` (a near-black wash used for drop shadows, tinted per theme) are the only alpha tokens. `--lamp` lights the tool board from a fixed `--lx`/`--ly` point with two stacked radial gradients; `--shade` is the drop-shadow tint for plates, signs and callouts, never pure black.

---

## 2. Type

Four families, each doing one job. No CDN; all self-hosted via `@fontsource`.

| Role | Family | Token | Notes |
|---|---|---|---|
| Body text | Atkinson Hyperlegible Next Variable | `--font-sans` | Default `body` font, 17px (`1.0625rem`), 1.6 leading. Chosen for legibility on low-end screens, not for character. |
| Headings, labels, nav, plates | Barlow Condensed (600/700) | `--font-display` | Every tape heading, `.label`, `.back`, `.nav-link`, `.plate`, `.callout` lede and `.rack .t`/`.w` module titles. Bold, condensed, uppercase, letter-spaced 0.06-0.09em. This is the voice of the board's own signage, not body prose. |
| Measured and technical readings | Geist Mono Variable | `--font-mono` | Declared as `--font-mono`; used inside the multimeter trainer's digital readout and other simulation numerics. |
| Service Mode | DotGothic16 | `--font-pixel` | Only inside `.service`. Pixel-shop dialogue, menus, readings. Never leaks outside a fault-diagnosis lab. |

### The tape heading

Headings are not styled `<h1>`/`<h2>`/`<h3>` text; they are a real heading element wrapping a `<span class="tape">`, an embossed label-tape graphic (dark ground, repeating fine ribbing, inset highlight/shadow text-shadow, `box-decoration-break: clone` so a heading that wraps still looks like continuous tape line by line).

| Size | Class | clamp | Leading | Use |
|---|---|---|---|---|
| Hero | `tape-heading--hero` | `2.1rem` to `4.2rem` | 1.45 | Module-map headline only |
| Page | `tape-heading--page` | `1.45rem` to `2.2rem`, max 32ch | 1.5 | Route and lesson titles |
| Section | `tape-heading--section` | `1.1rem` to `1.35rem` | 1.5 | In-lesson subheads |

### Everything else

- `.label`: 0.95rem, 700, uppercase, 0.08em tracking, `--ink-2`. Used for standalone captions such as rail sidebars.
- `.back` / `.nav-link`: Barlow Condensed 600, uppercase, 44px min-height (touch target), underline-on-current rather than a filled pill.
- Body copy stays in Atkinson Hyperlegible Next at the base size; lesson prose is not artificially widened or narrowed beyond its container.

Restrained scale: hierarchy comes from the tape device and weight, not from a long size ramp.

---

## 3. Shape, elevation and the pegboard ground

**Radius:** `--radius-card: 6px` (cards, signs, callouts, rack tiles), `--radius-control: 3px` (plates, service window borders). Pills are not part of this system; nothing in the shipped build uses a full-round control.

**The ground is the grid.** `--pitch` (24px, 32px at 768px, 36px at 1200px) is both the hole spacing painted into `body`'s background and the spacing unit every board component multiplies (`.wrap`, `.rack`, `.board`, `.sign` padding). Changing `--pitch` changes the whole rhythm at once.

**Elevation is a cast shadow, not a blur.** `.sign` and `.callout` carry a flat, hard-offset shadow (`4px 4px 0 var(--shade)`) with a 2px solid `--line` border, reading as a signboard screwed to the board rather than a floating card. `.plate--primary` carries a small resting shadow (`0 3px 0`, plus a soft `--shade` glow) that grows on hover. This hard-offset device belongs to the pegboard/sign-painting world on purpose; it is not a neobrutalism import and is not banned here.

**Tool slots** (`.slot`) are the board's own visual unit: an aspect-ratio-1 cell holding a painted outline (`stroke: var(--paint)`), a soft blurred cast shadow, and a steel-gradient fill (SVG `linearGradient#steel`) clipped from the bottom up by `--fill` to show partial module progress. An unstarted, non-next module shows outline only (`.empty`); the single next module to work on additionally shows a faint (`opacity: 0.32`) preview of its own tool (`.ghost`) so progress has a visible payoff before any module is finished.

---

## 4. Component vocabulary

Real class names that exist in `src/index.css` and are used by more than one screen. A value or class used once is not listed here.

| Class | What it is |
|---|---|
| `.wrap` | Page content width clamp, `min(100% - pitch*2, pitch*34)`, centred |
| `.tape` / `.tape-heading[--hero\|--page\|--section]` | The label-tape heading device, see §2 |
| `.plate[--primary\|--quiet]` | Painted-steel button/link. Primary is the one yellow plate per screen; quiet is an outlined ghost button. `.plate--wrap` lets a long label (task titles) wrap instead of overflow |
| `.sign` | A bordered, hard-shadowed panel: the base "mounted signboard" surface |
| `.callout[--note\|--caution\|--safety]` | A `.sign`-family box with a bold lede line. `--safety` adds a diagonal hazard-stripe wash and turns the lede `--danger`; reserved for actual safety content |
| `.label` | Small uppercase caption text |
| `.back` | The "&larr; back to X" link, 44px tall |
| `.nav-link` | Top nav items, underline-on-`aria-current` |
| `.rack` | The module list, one column on phones, a 12-col grid at 768px (each `<li>` spans `--span`). `.rack .here` and `.rack .hung` mark the current and finished modules with a solid border |
| `.board` / `.lamp` / `.slot` | The 3x3 tool board and its lamp glow, see §3 |
| `.press`, `.tile` | Generic pressable affordance: `scale(0.98)` on `:active`, nothing else |
| `.lesson-layout` / `.lesson-main` / `.lesson-rail` | Two-column lesson reader above 1100px; the rail (a large decorative module icon, sticky) is hidden below that width rather than reflowed |
| `.instrument` | Scope override, see §5 |
| `.service` and its children | Scope override, see §5 |

---

## 5. The two scoped theme breaks

### `.instrument`

`.instrument { --paint: #F2C230; --chrome: #F2C230; }`. The multimeter trainer and power supply simulator panels keep a fixed dark skin (`#141A21`) in both themes, and this override keeps two tokens legible on it: `--chrome` so the focus ring stays visible (light mode's near-black chrome is close to invisible on that dark ground, about 1.3:1), and `--paint` for consistency with the rest of the board's dark-mode look. It is a token override only, not a separate palette (it inherits `--surface`, `--ink`, etc. from the ambient theme). The mode and stage buttons' own active-state yellow is hard-coded in `MultimeterTrainer.tsx` and `PowerSupplySim.tsx`, not read from either overridden token.

### `.service`

Service Mode (the eight fault-diagnosis labs only) is a full palette and font swap: a sixteen-colour pixel-shop scheme (`--night`, `--deep`, `--dusk`, `--teal`, `--amber`, `--sunset`, `--white`, `--grey`, `--phosphor`, `--sv-danger`), `--font-pixel` (DotGothic16) at 1.125rem/1.7, and its own paint/accent (`--amber`). It renders a `.scene` (4:3, 16:9 from 900px, `image-rendering: pixelated`) framed by a thick double-rule border, `.win` dialogue windows with a title bar, a `.menu` of investigative actions with a phosphor-green `.used` state and a chevron cursor on focus/hover, `.reading` output lines, and `.check` safety checkboxes (22px, 44px hit target). `.win--danger` swaps the border and title to `--sv-danger` for a hazard-framed window. This is the app's one full theme break and it stays inside the lab panel: it never leaks into lesson, quiz or navigation chrome.

---

## 6. Motion

Rationed and tied to how often a student sees it.

| Element | Treatment |
|---|---|
| Any pressable control (`.press`, `.tile`, `.plate`, rack tiles) | `scale(0.98)` on `:active`, 140ms `--ease-out`. `.plate` also drops `translateY(1px)`. Nothing else. |
| Page navigation | No transition. Instant. |
| Module map opening (first launch only) | The one authored moment: the lamp fades up (520ms), painted outlines draw in stroke-by-stroke per slot (700ms, staggered 70ms), then every started/finished tool's steel drops onto its hook on a critically-damped spring (response 0.45s, no bounce). Runs once per app launch (`played` module flag, not persisted), and any pointer, key, wheel or touch input finishes it immediately. |
| Service Mode cursor | A blinking amber caret, `steps(1)` 1s |
| Quiz feedback | Colour-plus-text only; no animation is defined for it |

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
```

Rules actually enforced in code: `prefers-reduced-motion: reduce` collapses all animation/transition durations to 0.01ms globally, and additionally the board-opening sequence has its own reduced-motion branch that skips straight to the finished board (full lamp opacity, outlines drawn, tools placed, no spring). The service cursor's blink is also explicitly disabled under reduced motion. Hover-only effects (`.plate--quiet:hover`, `.rack a:hover`, `.back:hover`, `.nav-link:hover`, service menu hover) are gated behind `@media (hover: hover) and (pointer: fine)` so touch devices never get a stuck hover state.

No confetti, no celebration animation anywhere in the build.

---

## 7. Icons

Phosphor, `weight="fill"` for the board's tools (outline/shadow/steel layers all reuse the same filled glyph), used as one family throughout. Module-to-icon mapping (`src/ui/board/tools.ts`): M1 Gauge, M2 Cpu, M3 Fan, M4 LightbulbFilament, M5 SecurityCamera, M6 Siren, M7 BellRinging, M8 SpeakerHifi, M9 Television, with `Wrench` as the fallback for an unrecognised id. No hand-drawn SVG icon paths, no emoji anywhere in the interface.

---

## 8. Banned

- Emoji as icons, or anywhere in the interface
- A second accent colour, or a competing paint colour, alongside `--paint`
- Module identity carried by colour (retired; see §1). New per-module colour coding outside the two frozen lab diagrams
- Section-number eyebrows and standalone kicker labels as decoration. Week numbers are exempt: they are real curriculum data ("Module 4 · Week 4 to 5"), not decoration
- Red (`--danger`) for anything other than a safety hazard
- Em dashes in any user-visible copy
- Div-based fake screenshots, gradient mesh/aurora backgrounds, three-equal-feature-card layouts
- `.service`'s pixel/DotGothic16 skin appearing outside a fault-diagnosis lab panel
- Glyph/system-display icon fonts; Phosphor only

---

## 9. Accessibility floor

- WCAG AA minimum for text; the chrome/paint split (§1) exists specifically to keep the accent legible in both themes
- Visible focus ring on every interactive element: 3px solid `--chrome` (`--chrome` is overridden to work-lamp yellow inside `.instrument`, so the ring reads on the dark meter and power-supply panels; `--amber` inside `.service`), 3px offset, never removed
- Touch targets 44px minimum (`.back`, `.nav-link`, `.plate`, `.service .check`, `.service .menu button` all pin `min-height: 44px` or larger explicitly)
- Both themes (light pegboard, dark after-hours board) render from the same markup via `prefers-color-scheme`, not a class toggle, and were captured in both for review
- `prefers-reduced-motion: reduce` is honoured globally plus with two named exceptions handled explicitly (board opening, service cursor)
- The tool board (`.board`) is `aria-hidden` with no focusable element inside it; the rack beneath it is the real, keyboard-reachable navigation, so the decorative board never traps or duplicates focus
- Tape headings are real heading elements, not styled decoration on top of plain text, so screen readers get real document structure

---

## 10. The 3D Workbench

The app's one WebGL surface (`src/interactives/workbench/`, the `/labs/workbench` lab). It is not a third scoped theme: the panel beside the canvas is ordinary Shadow Board (`.sign`, `.callout`, one yellow primary plate), and only the canvas draws its own world. The lab's own classes (`.wb-*` in `src/index.css`) are used on this screen alone: `.wb-chip` is the appliance, mode and parts chip (44px, pressed state a `--chrome` border over a 12% `--chrome` wash, hover only behind `(hover: hover) and (pointer: fine)`), and `.wb-reset` collapses to a 44px icon below 600px so it covers as little of the model as possible.

**Scene.** The background is `--surface`, and the highlight and danger colours are `--plate` and `--danger`, all read from the page when the canvas mounts and read again when `prefers-color-scheme` changes. Light is a `RoomEnvironment` run through a PMREM generator in code (the reflections; nothing is fetched), one white key light and a faint ambient, under ACES filmic tone mapping. There are no real-time shadows: a soft contact shadow, a radial gradient drawn into a small canvas, lies on a plane just under the appliance's base parts (under its whole footprint when it has none).

**Materials.** Sixteen keys in `materials.ts`: steel, chrome, brushed aluminium (a seeded streak texture generated in code as its roughness map), brass, copper, dark, light and coloured plastic (each with a thin clearcoat, as on moulded appliance plastic), clear plastic at 35% opacity, rubber, ceramic, circuit board, chip, glass, and amber and white LEDs that glow on their own. Every part clones its material, so highlighting one never touches another. On a low-power device (reported memory of 4 GB or less) the clearcoat is left off, which keeps the cheaper standard shader, antialiasing is off and the pixel ratio is capped at 1.5 instead of 2.

**Outlines.** Inverted-hull outlines, depth tested, their width scaled to the appliance's largest dimension so they read the same on a small board and a long iron.

- **One highlight, plate yellow,** for the part in play: the selected part in Explore, the next part to remove in Take apart, and the right answer revealed after a wrong first tap in Find the part. The three never show together, so one colour is unambiguous, and the yellow reads on dark and light parts in both themes. The highlighted part also lifts faintly in the same yellow (emissive 0.02), little enough that a blue cover stays blue; a part that glows on its own keeps its own glow. Put it back highlights nothing, because finding the next part is the exercise.
- **Danger red, on parts with a `danger` warning only,** a little thinner than the highlight. On a highlighted danger part the yellow hull is widened by the red's width, so the full yellow band shows outside the red ring. **The red is hidden in Find the part,** because every danger part is also the answer to one of its questions; there the highlight returns to its ordinary width. The warning stays in Explore, Take apart and Put it back, and in the simple view's safety callouts.
- A fluted or grooved shape is outlined from its smooth envelope, so the grooves do not poke through the outline as stripes.

**See-through and Explode.** See-through (a checkbox in Explore, always on in Find the part) fades the casing parts to 12% opacity with depth writes off, and a tap then passes through the casing to the nearest part behind it; a casing part is picked only when nothing else is on the ray. Explode (a slider in Explore, fixed at full in Find the part) moves each part along its authored vector; a part set aside in Take apart, or not yet placed in Put it back, sits at 1.7 times that vector. In Find the part a numbered dark disc labels each part, drawn over everything, and a tap on a disc always answers with its part.

**Camera.** Each appliance's authored camera gives a viewing direction only. The fit projects the corners of every shape's own box through the camera and sets distance and target so the larger of the projected width and height fills 85% of the view, centred, on the narrower of the two fields of view. It refits on a new appliance, a new mode, Reset view and a resize, and follows the Explode slider and removals with a damped glide, but only until the student turns or zooms; after that the camera stays where they put it until Reset view. Zoom is limited to between 0.35 and 3 times the fitted distance.

**Motion.** Parts and camera glide with exponential damping and the scene renders only while something moves. Under `prefers-reduced-motion: reduce` both snap and orbit damping is off.

---

## 11. The 3D multimeter

The app's second WebGL surface (`src/interactives/meter/`, the `/labs/multimeter` lab). It shares the Workbench's renderer conventions and its `shapes.ts` and `materials.ts` rather than a separate set, and the panel beside the canvas is ordinary Shadow Board with the Workbench's own `.wb-*` chip and panel classes; nothing about it is a third scoped theme.

**Materials.** The meter body is a dark moulded case (`meter-face`) in a yellow rubber boot (`holster`), with a green-grey LCD (`lcd`) and steel stand and bail. Bench parts reuse finishes already in `materials.ts`: a tan resistor body, a blue electrolytic sleeve, an amber ceramic disc, an orange glass diode body, and red, green and yellow LEDs that carry their own glow, lit only when the diode test makes them conduct.

**Real object colours, not the safety token.** The red probe lead (`lead-red`, a deep crimson PVC, darker and bluer than `--danger`) and the red resistor colour band (`#C4262E` in the flat view's own palette) are painted parts, not warnings, and nothing else on the lab is drawn in their hue. `tests/meter-models.test.ts` checks every part finish shared with the Workbench, but the red LED, for hue distance from the safety red.

**The analog scale's AC ink.** The YX-360TRn-style analog face draws its AC V scale in a dark orange (`#9A5619`, 4.8:1 against the cream plate) rather than the real meter's red, because `--danger` is reserved for safety hazards, and the face's own drawn legend says so.

**Results in `--pass` and `--caution`, never `--danger`.** Test the parts and the analog mode mark a right answer `--pass` and a wrong one `--caution` plus text, the same rule as quiz feedback everywhere else in the app.

**One safety callout.** The lab carries a single `--danger` callout: an electrolytic capacitor can hold a charge and must be checked on DC volts and discharged before an ohms or capacitance reading. It shows in Free look, Practice and Test the parts, every mode with a bench part, and not in Read the analog meter, which has no part, no probes and nothing to discharge.

---

## 12. PCB layout

The third interactive surface after the two 3D labs, drawn in flat SVG (`src/interactives/pcb/`) with the `.pcb` scope in `src/index.css`, used on `/labs/pcb` alone.

**Copper is a real object colour, not a token.** `--pcb-copper` is a copper orange (`#B4652C`, lightened to `#D98A4A` in dark mode). It is only about 19 degrees of hue from `--danger` in both themes (25 against 6 degrees in light mode, 27 against 8 in dark), which is close, and no test holds the distance; what keeps the two apart is that copper only ever appears as copper on the board, never on a note or a message. The board, edge, silkscreen and hole colours are their own `--pcb-*` values. Red stays reserved for the lab's safety notes. The board is drawn from the component side, with the copper seen through it.

**Rat lines show what is left, never how to do it.** An unmade connection is a thin dashed line in `--pcb-rat` between the nearest pads of two copper islands. It joins pads that still need joining and draws no route, no corner and no suggestion of where copper should go.

**Check errors are `--caution`, warnings are quiet.** An error is a ring and a numbered badge in `--caution` at the place, with the same number in the list beside the board. A warning (a dangling trace end) is a dashed ring in `--ink-3`, so a board that passes does not look like it failed. After any edit the markers go dashed until the next Check.

**The magnifier.** While a finger is down on the board, a 112 px round loupe sits above the fingertip, fixed to the viewport, showing the copper and a crosshair at the point the trace will land. It draws the copper without the error markers.

**Touch.** Controls are at least 44 px. The board uses `touch-action: none`, so one finger routes or drags, two fingers pan and pinch, and a second finger during a drag cancels it.

---

## Not canonized

Service Mode's `.win--danger` red-framed hazard window and the `--sv-danger` token exist only for the physical-hazard framing inside the fault labs (a live/dangerous point flagged before a student touches it). They are not recorded here as a general "danger panel" component for future non-safety surfaces, because the only shipped use is a genuine safety callout inside a scoped world; promoting it to a reusable pattern would risk the same drift the base `--danger` rule already guards against (red creeping onto non-hazard content).
