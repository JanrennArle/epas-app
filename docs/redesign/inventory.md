# inventory.md: tokens, classes and the look of the labs before the redesign

Written by task 0.3 on branch `redesign/coursera`, 2026-11-14, from `src/index.css` (557 lines; no code was
changed). Counts: **53 custom properties** defined in `src/index.css`, **90 class names** in its selectors,
**2 `prefers-color-scheme` blocks** in CSS plus **2 in TypeScript**, **273 hard-coded colour literals** under
`src/interactives/`.

How the "used by" columns were made, so a reader knows what they do and do not prove:

- Tokens: a whole-word text search for the token name in every `.ts` and `.tsx` file under
  `src/interactives/`, `src/routes/` and `src/ui/`. This finds `var(--x)`, `get('--x', ...)` and
  `['--x' as string]` alike. "Read by CSS" is whether any rule in `index.css` has `var(--x)`.
- Classes: a search for the class name as a whole token inside `className=`, `class=`, `className:`,
  `classList`, `cls =` and `querySelector` text only (not the whole file), because words like `board`, `lamp`
  and `back` appear all over ordinary code. A class built at run time by string concatenation is missed (see
  the note under section 4). One and two letter classes (`.n`, `.t`, `.w`) can match by accident.
- Files are listed by name when there are five or fewer, otherwise as a count with three examples.

## 1. Names `design-system.md` 2.3 does not list (19)

2.3 says every token name in `index.css` keeps existing. These 19 are not in its table, so 2.3 needs
extending (task 0.4 does it).

| Token | Defined | What reads it | Proposed treatment |
|---|---|---|---|
| `--tape`, `--tape-ink` | `:root`, lines 34 and 35 | `.tape` only (the label-tape heading; `Shell.tsx` brand, `Tape.tsx`) | Chrome token. Deleted with `.tape` in 7.1. In Phase 1 keep the names with values `var(--ink)` and `var(--surface)`, so the brand mark still reads while `Tape` is a plain heading |
| `--steel-hi` | `:root`, line 36 (dark 76) | `.slot .hook` only (the module-map board) | Dies with the board (3.5). Until then `var(--ink-3)` |
| `--night`, `--deep`, `--dusk`, `--teal`, `--amber`, `--sunset`, `--white`, `--grey`, `--phosphor`, `--sv-danger` | `.service` scope, lines 356 and 357 | Service Mode rules; `SystemTroubleshooter.tsx` reads `--amber`, `--grey`, `--phosphor` inline | **Scoped, not global.** They exist only inside `.service`. Record them in design-system.md section 10 (the two scoped worlds), unchanged. Not part of the 2.3 legacy table |
| `--pcb-board`, `--pcb-edge`, `--pcb-copper`, `--pcb-silk`, `--pcb-hole`, `--pcb-rat` | `.pcb` scope, lines 476 to 486 | `pcb/BoardView.tsx` (all six) | **Scoped, not global.** They exist only inside `.pcb`, which has its own dark block (section 3). Record them as the PCB lab's own object colours; the dark values go with the dark block |

Also referenced and **not defined in `index.css`** (set inline by the component that uses the rule, so no
`:root` value is needed): `--span` (`Labs.tsx`, `ModuleMap.tsx`, `ModuleOverview.tsx`, read by `.rack > li`),
`--lx` and `--ly` (`.lamp`), `--ty` (`.slot .tool`, written by `ToolBoard.tsx`), `--i` (`.board-opening`),
`--fill` (`.slot .tool`). All but `--span` belong to the module-map board and go with it in 3.5. Note that
`--fill` is also the name design-system.md 2.1 gives to a new token (`rgba(29, 28, 26, 0.05)`): when 1.1 defines
it on `:root`, the board's inline `--fill` still overrides it inside `.slot`, so nothing breaks, but the
collision should be known.

Names that **are** in 2.3 and that nothing under `interactives/`, `routes/` or `ui/` reads by name, but that
CSS or frozen content reads: `--paint`, `--hole`, `--lamp`, `--shade`, `--plate-ink`, `--ease-out`,
`--font-pixel`, `--m1` to `--m9`. Frozen content under `src/content/` (outside the scan scope, checked
separately) reads `var(--ink-3)` (13 times), `var(--surface)` (9), `var(--m4)` (3) and `var(--m9)` (1).
`--radius-card` and `--radius-control` are defined in `@theme` and read by nothing at all today; they stay
for 2.3's sake. `--font-display` and `--font-mono` are read by TS (inline styles).

## 2. Custom properties

| Token | Defined at line | In design-system.md 2.3 | Read by CSS | Read by TS/TSX (file under interactives, routes, ui) |
|---|---|---|---|---|
| `--font-sans` | 9 | yes | yes | interactives: HotspotActivity.tsx |
| `--font-display` | 10 | yes | yes | interactives: pcb/BoardView.tsx, pcb/SchematicView.tsx; routes: LessonReader.tsx |
| `--font-mono` | 11 | yes | no | interactives: meter/FlatMeter.tsx, meter/MeterLab.tsx, PowerSupplySim.tsx; routes: ModuleMap.tsx, Progress.tsx, Teacher.tsx |
| `--font-pixel` | 12 | yes | yes | none |
| `--radius-card` | 13 | yes | no | none |
| `--radius-control` | 14 | yes | no | none |
| `--paper` | 19, 65 | yes | yes | interactives: HotspotActivity.tsx, MatchActivity.tsx, PowerSupplySim.tsx, SequenceActivity.tsx; ui: Quiz.tsx |
| `--surface` | 20, 66 | yes | yes | interactives: 9 files (AnalogMode.tsx, AnswerPanel.tsx, ControlList.tsx, ...); routes: Consent.tsx, Evaluate.tsx, TaskSheet.tsx, Teacher.tsx |
| `--hole` | 21, 67 | yes | yes | none |
| `--ink` | 22, 68 | yes | yes | interactives: 14 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: 10 files (Assessment.tsx, Consent.tsx, Evaluate.tsx, ...); ui: blocks/BlockRenderer.tsx, Quiz.tsx, UpdatePrompt.tsx |
| `--ink-2` | 23, 69 | yes | yes | interactives: 8 files (HotspotActivity.tsx, AnalogMode.tsx, MeterLab.tsx, ...); routes: 9 files (Assessment.tsx, Consent.tsx, Evaluate.tsx, ...); ui: blocks/BlockRenderer.tsx, Quiz.tsx |
| `--ink-3` | 24, 70 | yes | yes | interactives: 7 files (HotspotActivity.tsx, MatchActivity.tsx, BoardView.tsx, ...); routes: 7 files (Assessment.tsx, Evaluate.tsx, Labs.tsx, ...); ui: blocks/BlockRenderer.tsx |
| `--line` | 25, 71 | yes | yes | interactives: 11 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: Consent.tsx, Evaluate.tsx, Progress.tsx, TaskSheet.tsx, Teacher.tsx; ui: blocks/BlockRenderer.tsx, Quiz.tsx |
| `--paint` | 26, 72, 352, 358 | yes | yes | none |
| `--chrome` | 31, 75, 352 | yes | yes | interactives: MatchActivity.tsx, pcb/BoardView.tsx, pcb/SchematicView.tsx, PowerSupplySim.tsx, SequenceActivity.tsx; routes: 6 files (Assessment.tsx, Evaluate.tsx, ModuleMap.tsx, ...); ui: Quiz.tsx |
| `--plate` | 32 | yes | yes | interactives: meter/Scene3D.tsx, workbench/Scene3D.tsx |
| `--plate-ink` | 33 | yes | yes | none |
| `--tape` | 34 | **NO** | yes | none |
| `--tape-ink` | 35 | **NO** | yes | none |
| `--steel-hi` | 36, 76 | **NO** | yes | none |
| `--danger` | 37, 77 | yes | yes | interactives: SystemTroubleshooter.tsx, workbench/materials.ts, workbench/Scene3D.tsx |
| `--pass` | 38, 78 | yes | no | interactives: 8 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: ModuleOverview.tsx, Progress.tsx; ui: Quiz.tsx |
| `--caution` | 39, 79 | yes | yes | interactives: 11 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: ModuleOverview.tsx, Teacher.tsx; ui: Quiz.tsx |
| `--lamp` | 40, 80 | yes | yes | none |
| `--shade` | 41, 81 | yes | yes | none |
| `--pitch` | 42, 94, 95 | yes | yes | routes: Labs.tsx, LessonReader.tsx, ModuleMap.tsx, ModuleOverview.tsx; ui: Shell.tsx |
| `--m1` | 46, 83 | yes | no | none |
| `--m2` | 47, 84 | yes | no | none |
| `--m3` | 48, 85 | yes | no | none |
| `--m4` | 49, 86 | yes | no | none |
| `--m5` | 50, 87 | yes | no | none |
| `--m6` | 51, 88 | yes | no | none |
| `--m7` | 52, 89 | yes | no | none |
| `--m8` | 53, 90 | yes | no | none |
| `--m9` | 54, 91 | yes | no | none |
| `--ease-out` | 56 | yes | yes | none |
| `--ease-in-out` | 57 | yes | no | none |
| `--night` | 356 | **NO** | yes | none |
| `--deep` | 356 | **NO** | yes | none |
| `--dusk` | 356 | **NO** | yes | none |
| `--teal` | 356 | **NO** | yes | none |
| `--amber` | 356 | **NO** | yes | interactives: SystemTroubleshooter.tsx |
| `--sunset` | 357 | **NO** | no | none |
| `--white` | 357 | **NO** | yes | none |
| `--grey` | 357 | **NO** | yes | interactives: SystemTroubleshooter.tsx |
| `--phosphor` | 357 | **NO** | yes | interactives: SystemTroubleshooter.tsx |
| `--sv-danger` | 357 | **NO** | yes | none |
| `--pcb-board` | 476, 486 | **NO** | no | interactives: pcb/BoardView.tsx |
| `--pcb-edge` | 477, 487 | **NO** | no | interactives: pcb/BoardView.tsx |
| `--pcb-copper` | 478, 488 | **NO** | no | interactives: pcb/BoardView.tsx |
| `--pcb-silk` | 479, 489 | **NO** | no | interactives: pcb/BoardView.tsx |
| `--pcb-hole` | 480, 490 | **NO** | no | interactives: pcb/BoardView.tsx |
| `--pcb-rat` | 481, 491 | **NO** | no | interactives: pcb/BoardView.tsx |

Scopes: lines 19 to 57 and 77 to 91 are `:root` (the dark block, lines 62 to 93, overrides the colour tokens);
352 is `.instrument` (overrides `--paint` and `--chrome` to yellow); 356 and 357 are `.service`; 476 to 486 are
`.pcb` (its own dark block, 484 to 493, follows). `--font-*` and `--radius-*` are in `@theme` (lines 9 to 14).

## 3. `prefers-color-scheme` blocks

CSS, both in `src/index.css`:

1. **Lines 63 to 93, `:root`.** Redefines `--paper`, `--surface`, `--hole`, `--ink`, `--ink-2`, `--ink-3`,
   `--line`, `--paint` (to the plate yellow), `--chrome`, `--steel-hi`, `--danger`, `--pass`, `--caution`,
   `--lamp`, `--shade` and `--m1` to `--m9`. Task 1.1 deletes it. Note `color-scheme: light dark` at line 59.
2. **Lines 484 to 493, `.pcb`.** Redefines the six `--pcb-*` colours for a dark board. This is **outside**
   `.instrument` and `.service`, so task 1.1's test "no `prefers-color-scheme` outside the two scopes" will
   fail on it unless the block is deleted or the test lets `.pcb` through. The plan's list of exempt scopes
   does not mention `.pcb`. Suggested decision for 1.1: delete it, since the board is drawn on `--surface`
   which becomes white in light only, and the light `--pcb-*` values stand.

TypeScript, **not CSS, but they decide the theme**: `matchMedia('(prefers-color-scheme: dark)')` in
`src/interactives/meter/Scene3D.tsx` line 54 and `src/interactives/workbench/Scene3D.tsx` line 53. Each
re-reads the page's tokens (`readTheme`: `--surface`, `--plate` and, in the Workbench, `--danger`) and calls
`setTheme` when the OS scheme flips. After 1.1 the tokens no longer change with the scheme, so the listener
fires and re-reads the same values: harmless, and `src/interactives/` is not edited. The fallbacks inside
`readTheme` are `#EEF2EF` (the old light `--surface`), `#F2C230` (`--plate`) and, in the Workbench, `#B3372A`
(`--danger`); they apply only if a token cannot be read.

Nothing in `tests/` mentions `prefers-color-scheme`.

## 4. Classes

| Class | First line | Named in className/class text of |
|---|---|---|
| `.back` | 68 | routes: Assessment.tsx, Labs.tsx, LessonReader.tsx, ModuleOverview.tsx |
| `.board` | 102 | ui: board/ToolBoard.tsx |
| `.board-opening` | 121 | ui: board/ToolBoard.tsx |
| `.callout` | 76 | interactives: meter/MeterLab.tsx, pcb/SchematicView.tsx, workbench/SimpleView.tsx, workbench/Workbench.tsx; routes: ModuleOverview.tsx, TaskSheet.tsx, Teacher.tsx; ui: blocks/BlockRenderer.tsx |
| `.callout--caution` | 80 | interactives: workbench/Workbench.tsx; routes: ModuleOverview.tsx, Teacher.tsx |
| `.callout--note` | 79 | none |
| `.callout--safety` | 82 | interactives: meter/MeterLab.tsx, pcb/SchematicView.tsx, workbench/SimpleView.tsx, workbench/Workbench.tsx; routes: TaskSheet.tsx |
| `.check` | 171 | interactives: SystemTroubleshooter.tsx |
| `.cursor` | 173 | interactives: SystemTroubleshooter.tsx |
| `.empty` | 114 | ui: board/ToolBoard.tsx |
| `.ghost` | 119 | ui: board/ToolBoard.tsx |
| `.here` | 94 | routes: ModuleMap.tsx |
| `.hook` | 111 | ui: board/ToolBoard.tsx |
| `.hung` | 95 | routes: ModuleMap.tsx |
| `.instrument` | 147 | interactives: PowerSupplySim.tsx |
| `.label` | 67 | interactives: 13 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: 6 files (Assessment.tsx, Evaluate.tsx, LessonReader.tsx, ...); ui: blocks/BlockRenderer.tsx, Shell.tsx |
| `.lamp` | 103 | ui: board/ToolBoard.tsx |
| `.landed` | 134 | ui: board/ToolBoard.tsx |
| `.lesson-layout` | 218 | routes: LessonReader.tsx |
| `.lesson-main` | 223 | routes: LessonReader.tsx |
| `.lesson-rail` | 223 | routes: LessonReader.tsx |
| `.map-hero` | 138 | routes: ModuleMap.tsx |
| `.map-lede` | 141 | routes: ModuleMap.tsx |
| `.menu` | 159 | interactives: SystemTroubleshooter.tsx |
| `.n` | 268 | interactives: pcb/PcbLab.tsx |
| `.nav-link` | 72 | ui: Shell.tsx |
| `.num` | 110 | ui: board/ToolBoard.tsx |
| `.outline` | 105 | ui: board/ToolBoard.tsx |
| `.pcb` | 237 | interactives: pcb/PcbLab.tsx |
| `.pcb-errors` | 264 | interactives: pcb/PcbLab.tsx |
| `.pcb-icon` | 255 | interactives: pcb/PcbLab.tsx |
| `.pcb-layout` | 241 | interactives: pcb/PcbLab.tsx |
| `.pcb-left` | 245 | interactives: pcb/PcbLab.tsx |
| `.pcb-mag` | 251 | interactives: pcb/BoardView.tsx |
| `.pcb-main` | 243 | interactives: pcb/PcbLab.tsx |
| `.pcb-panel` | 243 | interactives: pcb/PcbLab.tsx |
| `.pcb-part` | 258 | interactives: pcb/PartTray.tsx |
| `.pcb-sch` | 273 | interactives: pcb/SchematicView.tsx |
| `.pcb-sch-list` | 277 | interactives: pcb/SchematicView.tsx |
| `.pcb-sch-part` | 275 | interactives: pcb/SchematicView.tsx |
| `.pcb-tools` | 253 | interactives: pcb/PcbLab.tsx |
| `.pcb-top` | 244 | interactives: pcb/PcbLab.tsx |
| `.pcb-tray` | 257 | interactives: pcb/PartTray.tsx |
| `.pcb-view` | 247 | interactives: pcb/BoardView.tsx |
| `.plate` | 49 | interactives: meter/AnalogMode.tsx, meter/MeterLab.tsx, meter/RunResult.tsx, workbench/Workbench.tsx; ui: board/Plate.tsx |
| `.plate--primary` | 51 | interactives: meter/AnalogMode.tsx, meter/MeterLab.tsx, meter/RunResult.tsx |
| `.plate--quiet` | 55 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.plate--wrap` | 63 | routes: ModuleOverview.tsx |
| `.play` | 122 | ui: board/ToolBoard.tsx |
| `.press` | 38 | interactives: PowerSupplySim.tsx, SequenceActivity.tsx; ui: Quiz.tsx |
| `.rack` | 86 | routes: Labs.tsx, ModuleMap.tsx, ModuleOverview.tsx |
| `.rack--labs` | 99 | routes: Labs.tsx |
| `.reading` | 170 | interactives: SystemTroubleshooter.tsx |
| `.scene` | 153 | interactives: service/PixelScene.tsx |
| `.service` | 150 | interactives: SystemTroubleshooter.tsx |
| `.service-grid` | 180 | interactives: SystemTroubleshooter.tsx |
| `.service-stage` | 177 | interactives: SystemTroubleshooter.tsx |
| `.service-talk` | 178 | interactives: SystemTroubleshooter.tsx |
| `.shadow` | 105 | ui: board/ToolBoard.tsx |
| `.sign` | 66 | interactives: 11 files (HotspotActivity.tsx, MatchActivity.tsx, AnalogMode.tsx, ...); routes: 6 files (Assessment.tsx, Consent.tsx, Evaluate.tsx, ...); ui: blocks/BlockRenderer.tsx, Quiz.tsx, UpdatePrompt.tsx |
| `.slot` | 104 | ui: board/ToolBoard.tsx |
| `.sr-only` | 176 | interactives: meter/MeterLab.tsx, SystemTroubleshooter.tsx |
| `.t` | 92 | routes: Labs.tsx, ModuleMap.tsx, ModuleOverview.tsx |
| `.tape` | 42 | ui: board/Tape.tsx, Shell.tsx |
| `.tape-heading` | 43 | ui: board/Tape.tsx |
| `.tape-heading--hero` | 44 | none |
| `.tape-heading--page` | 45 | none |
| `.tape-heading--section` | 46 | none |
| `.tile` | 38 | none |
| `.tool` | 105 | ui: board/ToolBoard.tsx |
| `.used` | 169 | interactives: SystemTroubleshooter.tsx |
| `.w` | 93 | routes: Labs.tsx, ModuleMap.tsx, ModuleOverview.tsx |
| `.warn` | 269 | interactives: pcb/PcbLab.tsx |
| `.wb-canvas` | 189 | interactives: meter/Scene3D.tsx, workbench/Scene3D.tsx |
| `.wb-chip` | 202 | interactives: 6 files (AnalogMode.tsx, AnswerPanel.tsx, ControlList.tsx, ...) |
| `.wb-chips` | 201 | interactives: 6 files (AnalogMode.tsx, AnswerPanel.tsx, ControlList.tsx, ...) |
| `.wb-control` | 209 | interactives: workbench/Workbench.tsx |
| `.wb-link` | 208 | interactives: meter/AnalogMode.tsx, meter/MeterLab.tsx, pcb/PcbLab.tsx, workbench/Workbench.tsx |
| `.wb-loading` | 199 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.wb-panel` | 200 | interactives: meter/AnalogMode.tsx, meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.wb-parts` | 207 | interactives: workbench/Workbench.tsx |
| `.wb-reset` | 191 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.wb-reset-label` | 197 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.wb-view` | 187 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.win` | 155 | interactives: SystemTroubleshooter.tsx |
| `.win--danger` | 156 | interactives: SystemTroubleshooter.tsx |
| `.win-title` | 157 | interactives: SystemTroubleshooter.tsx |
| `.workbench` | 185 | interactives: meter/AnalogMode.tsx, meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.workbench-lab` | 184 | interactives: meter/MeterLab.tsx, workbench/Workbench.tsx |
| `.wrap` | 35 | ui: Shell.tsx |


Five classes have no match in any class text: `.callout--note` (line 79), `.tape-heading--hero`,
`.tape-heading--page`, `.tape-heading--section` (44 to 46) and `.tile` (38). **Four of the five are probably
false negatives**: `Tape.tsx` and the callout code build a modifier by concatenating a variant string, which
a text search cannot see. Treat only `.tile` as truly unused, and confirm the other four against
`src/ui/board/Tape.tsx` and the `callout--` call sites before 7.1 deletes anything.

What the classes in plan 1.2, 7.1 and design-system.md 7.14 are used by today (the ones the restyle must keep
working with no edit to the simulations):

- `.plate` (with `--primary`, `--quiet`, `--wrap`): `meter/AnalogMode.tsx`, `meter/MeterLab.tsx`,
  `meter/RunResult.tsx`, `workbench/Workbench.tsx`, and `ui/board/Plate.tsx` (the wrapper every route uses).
  `src/interactives/` therefore carries real `plate` buttons: 1.2 must restyle `.plate` in place.
- `.sign`: 11 files in `interactives/`, 6 in `routes/`, plus `BlockRenderer.tsx` and `Quiz.tsx`. Heaviest use.
- `.callout`: `meter/MeterLab.tsx`, `pcb/SchematicView.tsx`, `workbench/SimpleView.tsx`,
  `workbench/Workbench.tsx`, `ModuleOverview.tsx`, `TaskSheet.tsx`, `Teacher.tsx`, `BlockRenderer.tsx`.
- `.label`: 13 files in `interactives/`, 6 in `routes/`, plus `BlockRenderer.tsx`, `Quiz.tsx`, `Tape.tsx`, `Shell.tsx`.
- `.back`: `Assessment.tsx`, `Labs.tsx`, `LessonReader.tsx`, `ModuleOverview.tsx` (routes only).
- `.press`: `PowerSupplySim.tsx`, `SequenceActivity.tsx`, `Quiz.tsx`.
- `.wb-*`, `.pcb*` and `.service*` are used by their own lab only (Workbench, PCB lab, Service Mode).
- Board classes (`.board`, `.slot`, `.lamp`, `.map-hero`, `.board-opening`): `ToolBoard.tsx` and
  `ModuleMap.tsx` only. `.rack` is also used by `Labs.tsx` and `ModuleOverview.tsx`, so it survives the board's
  deletion in 3.5 until those two screens are rebuilt (3.4 and 5.1).
- `.lesson-layout`, `.lesson-main`, `.lesson-rail`: `LessonReader.tsx`.
- `.nav-link`, `.wrap`, `.tape`: `Shell.tsx` (`.tape` also in `Tape.tsx`).
- `.instrument` appears in **one** component, `PowerSupplySim.tsx` (a dark panel with an inline `#141A21`
  ground). The multimeter's dark look does not use this class. 1.1 and 1.2 must keep it as is.

## 5. Hard-coded colours under `src/interactives/` (273)

Counted as `#rgb` and `#rrggbb`, `rgb(a)()`, `hsl(a)()` and `0xrrggbb` literals in `.ts` and `.tsx`. None of
the three scenes reads a token for its object colours; only the ground, the highlight and the danger outline
come from the page.

| File | Count | Values (x2 = repeated) |
|---|---|---|
| `meter/FlatMeter.tsx` | 95 | `#9AA3A8`x11 `#EEEEE6`x6 `#0d0f10`x6 `#131517`x5 `#2A2E31`x5 `#F3F2EC`x5 `#D8342C`x3 `#1C211E`x3 `#E4E7E2`x3 `#1D3F7A`x3 and 25 more, among them `#F2C230` and `#9E1B1B` |
| `service/PixelScene.tsx` | 45 | `#10132E`x8 `#F1EFE6`x7 `#E8622C`x7 `#F2B138`x6 `#232A63`x5 `#1F6F74`x5 `#8B93A8`x4 `#0A0C1E`x2 `#5BD26B` |
| `workbench/materials.ts` | 36 | 0x hex, among them `0x9aa3a8 0xeef1f3 0xc9ced2 0xc9a54a 0xb8733b 0x2a2e31 0xe4e7e2 0x1c4f74 0xf2f5f4 0x151718 0xece6d8 0x1f6b3a` and `0xff3b2a` (the danger material) |
| `meter/AnalogFace.tsx` | 23 | `#15171A`x2 `#F2F2EE`x2 `#D8D4C8`x2 `#1B1A17 #B5651D #9A5619 #F3ECD6 #26292C #E9A15C #EDE7D6` and more |
| `meter/parts.ts` | 22 | resistor bands and part finishes: `#1B1B1B`x2 `#6E3B1F #C4262E #E8761C #F1CF26 #2F8A3F #2458B6 #7A3E9E` and more |
| `PowerSupplySim.tsx` | 10 | `#F2C230`x2 `#141A21`x2 `#0C1015 #232D39 #5FE3B0 #7A8798 #1D2630 #8E9CAC` |
| `service/sprites.ts` | 10 | the `.service` palette as literals: `#10132E #0A0C1E #232A63 #1F6F74 #F2B138 #E8622C #F1EFE6 #8B93A8 #5BD26B #D8352A` |
| `meter/textures.ts` | 9 | `#EEEEE6`x2 `#B9C4A8 #1C211E #F0C43A #A7ADAF` and two `rgba` greys |
| `workbench/scene.ts` | 8 | `0xffffff`x2 `#141816 #F2F3EE` and four `rgba(0,0,0,...)` for the contact shadow |
| `meter/scene.ts` | 7 | `0xffffff`x2 `0x4d6572` and four `rgba(0,0,0,...)` |
| `meter/MeterLab.tsx` | 3 | `#B9C4A8 #1C211E #202427` (the LCD, inline) |
| `workbench/Scene3D.tsx` | 3 | `#EEF2EF #F2C230 #B3372A` (the `readTheme` fallbacks) |
| `meter/Scene3D.tsx` | 2 | `#EEF2EF #F2C230` (the same fallbacks) |

Consequences for the plan:

- **The meter, the Workbench and the Service Mode scene are fixed-colour objects and do not follow the
  theme.** After 1.1 only their ground (`--surface`, now white) and highlight (`--plate`) change. This is the
  "white on white" concern of 1.3: several object colours are near-white (`#EEEEE6`, `#F3F2EC`, `#E4E7E2`,
  `0xeef1f3`, `0xf2f5f4`, `0xffffff`) and the scene ground becomes `#FFFFFF`.
- `PowerSupplySim.tsx` carries its own dark panel inline (`#141A21`) and the `.instrument` class: a dark
  island by design, unchanged by the theme.
- `#F2C230` (the plate yellow) is hard-coded in five files besides the token. `#D8342C`, `#9E1B1B`,
  `0xff3b2a` and `#B3372A` are red literals in the 3D scenes; only the Workbench fallback equals `--danger`.
  Not changed here; flagged for 1.3.
- No literal is a dark-mode variant. Nothing in `interactives/` branches on the colour scheme except the two
  `matchMedia` listeners in section 3.

## 6. The look of each lab before the redesign (baseline)

**Screenshots were saved**: 24 JPEGs under `docs/redesign/baseline/`, named `<width>-<scheme>-<lab>.jpg`,
copied from the browser tool's capture folder. Eight kinds of lab: at 390 px in **light and dark** (the dev
browser's own scheme was dark, so a first pass came out dark before the scheme was forced; both are kept
because students' phones will be either) and at 1280 px in **light** only. At 1280 px the pane scaled the
capture to an 800 x 500 frame, so each shows the top of the page only (the Service Mode shot is the scene
without its controls).

Labs used (all reached from `#/labs`, which lists 19 cards; these are one of each shell): multimeter
`#/labs/multimeter`, psu `#/labs/psu`, workbench `#/labs/workbench`, pcb `#/labs/pcb`, troubleshoot
`#/labs/fault-fan` (Service Mode), match `#/labs/control-board`, hotspot `#/labs/flat-iron-parts`, sequence
`#/labs/audio-signal`. The consent screen was answered "Use the app without taking part" in the dev browser;
nothing else in the store was touched.

Common to all of them now: a green-grey painted pegboard with a dot grid; the heading is a black label tape in
Barlow Condensed capitals; the top bar is the black "EPAS" tape plus uppercase condensed links (Modules, Labs,
Progress, Evaluate), wrapping to a second row at 390 px with the brand alone on its own line.

| Lab | 390 px | 1280 px |
|---|---|---|
| **Multimeter** | Tape heading on two lines. Four mode plates (Free look, Practice, Test the parts, Read the analog meter) wrap to two rows, Free look pressed; "Use simple view" is an underlined link. A hatched SAFETY callout fills a third of the screen, then the yellow meter model on a pale ground with a boxed reset-view button top right. | Heading and four mode plates on one row, "Use simple view" right-aligned, a full-width hatched SAFETY callout, then two columns: a large 3D meter with "Reset view" beside a grey LCD strip and a control list ("Tap any part of the meter...", Dial, Turn left / Turn right). |
| **Power supply** | Heading, then a near-black instrument panel with a green sine trace, a readout line (PEAK, DC, RIPPLE), four stage tabs (Secondary yellow), Rectifier and Filter capacitor choices as outlined chips and a large yellow "Test the output" plate with stud dots. | The same panel at about 55 percent of the width, left aligned, with a lot of empty pegboard to its right; trace, tabs, chips and the yellow plate stacked. |
| **3D Workbench** | Five appliance chips (Flat iron selected) wrap to three rows; a "NOT YET REVIEWED" amber callout; four mode chips (Explore selected); then "Use simple view" and the top of the 3D model with a reset-view button. | Appliance chips on one row, the NOT YET REVIEWED callout in two lines, mode chips and "Use simple view" on one row, then two columns: the 3D flat iron (blue body, black handle) beside "Tap any part...", an Explode slider and a See-through casing checkbox, part chips below. |
| **PCB layout** | Heading, a Circuit select ("Starter board"), Place / Route / Schematic chips, "STARTER BOARD 3 left, 3 parts to place", a yellow CHECK plate, a tan board with a dashed keep-clear box, an Undo / Rotate / Remove row, zoom buttons and instruction text. | Select and counter with the CHECK plate on the left, the three mode chips on the right; below, the large tan board on the left and a column with the parts tray (J1, R1, LED1) and a "Board check" card. |
| **Troubleshoot (Service Mode)** | A framed pixel night street with a lit "REPAIR" shop and a fan in the window; a dialog "Troubleshooter: Electric fan" with a blinking cursor; a red-bordered "Before you test" box with checkboxes (white boxes in light, grey in dark). A dark navy island with pixel type. | The pixel scene alone fills the visible frame with the dialog overlapping its lower edge (the 900 px rule), controls below the fold; a navy island on the pale pegboard. |
| **Match** | Heading, then one card (`.sign`: pale panel, 2 px border, hard offset shadow) holding an uppercase condensed instruction and five descriptions each with a native "Choose a part" select; a "Check answers" plate below the fold. | A card about 55 percent wide with the same five description and select rows and a faded "Check answers" plate; empty pegboard to the right. |
| **Hotspot** | Heading, a card with the uppercase instruction, "QUESTION 1 OF 4", the question, a line drawing of a flat iron from the side (pink handle, grey body) with circular hit regions and a thin progress line under it. | The same card at about 55 percent width with the drawing, the "Side view, cover removed" caption and the progress line. |
| **Sequence** | Heading, a card with the uppercase instruction, "THE PATH SO FAR / Nothing placed yet.", "PARTS TO CHOOSE FROM" and five full-width outlined buttons, and a faded yellow "Check the path" plate. | The same card at about 55 percent width, five part buttons stacked, plate below. |

Things later reviews should hold against these:

- Dark mode is a real theme of the app today (Service Mode and the PSU panel look the same in both; everything
  else swaps). The plan deletes it. The 390 dark captures show what students with a dark phone see now.
- At 1280 px the Match, Hotspot, Sequence and PSU cards sit at about 55 percent width, left aligned, because
  `.wrap` is 34 pitch units; the redesign's frame (7.13) replaces this.
- The 3D shells (multimeter, Workbench) draw on `--surface`: pale grey-green today, white after 1.1.
- Not opened, and why: the multimeter's Practice, Test the parts and Read the analog meter modes, and the
  Workbench's other four appliances and three other modes (the task asks for each kind of lab once). The WebGL
  scenes did render in the dev browser, so no `SimpleView` or `FlatMeter` fallback was seen.
- The 390 px browser checks used the emulator's 390 x 844 viewport; the dev server was `epas-dev` and has been stopped.
