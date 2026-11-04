# PCB Layout Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first PCB layout lab where a student places the parts of a given circuit, routes single-sided copper by dragging corner by corner, passes a board check, and saves a true-scale PDF to print, etch, drill and solder.

**Architecture:** Pure engines under `src/lib/` hold every decision worth testing:
- the board model and edits (`pcb.ts`);
- the board check (`pcbCheck.ts`);
- a stroke font (`strokeFont.ts`);
- the PDF writer and sheet geometry (`pcbPdf.ts`);
- gesture classification (`pcbGesture.ts`).

Circuits and footprints are content data under `src/content/pcb/`. The screen in `src/interactives/pcb/` is plain SVG (no three.js), registered as `simId: 'pcb'`, and records each check through `store.ts`.

**Tech Stack:** React 19, TypeScript strict, Vite, Vitest (jsdom), existing `store.ts`, `download.ts` and `download-native.ts`. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-04-pcb-layout-design.md`. Read it before any task. Where this plan corrects the spec (listed under "Spec corrections"), the plan wins, and the task named there edits the spec text to match.

## Global Constraints

- Units are millimetres everywhere in the engines. Parts snap to a 2.54 mm grid; trace corners snap to a 1.27 mm routing grid.
- Board check values:
  - clearance 0.5 mm;
  - minimum trace width 1.0 mm;
  - copper and pads at least 1.0 mm from the board edge;
  - annular ring at least 0.4 mm (see correction 1);
  - copper text strokes at least 0.6 mm and exempt from the trace-width rule.
- Default trace widths are 1.5 mm, and 2.0 mm on the power supply nets `VRAW`, `V5` and `GND`.
- Board sizes: starter 35 x 25 mm, power supply 60 x 40 mm, LED flasher 50 x 35 mm.
- Only a passing board can be printed. Any edit after a pass locks Print again.
- There is no autorouter, no route suggestion, and no finished layout of any circuit anywhere under `src/`. Routed fixtures live only under `tests/fixtures/pcb/`.
- Single layer, with no jumpers, vias or surface-mount parts.
- **PDF output:**
  - pure ASCII, built in code with no fetched fonts or assets;
  - page size short bond, 612 x 792 pt;
  - all content inside a 200 x 270 mm safe area centred on the page;
  - the standard Helvetica font, with "ohm" written for Ω.
- Records:
  - `simId: 'pcb'` and `moduleId: 'labs'`;
  - one record per Check press;
  - `evidence.version: 1`, and success is `evidence.passed`;
  - Save PDF records nothing.
- Saved boards live in a new optional `pcb` field of `StoreV1`. `SCHEMA_VERSION` stays 1. `toBundle` leaves `pcb` out of the export.
- No em dashes (U+2014) or en dashes (U+2013) in any student-facing string, the PDF, or the docs. Guard with `new RegExp('[\\u2013\\u2014]')`.
- Red (`--danger`) only for the safety notes. Copper, rat lines and check errors use other colours (errors in `--caution`).
- Mutation-check every guard: put the defect in, watch the test fail, restore, and say so in the report.
- Branch `feat/pcb-layout`. Never push. Never stage `android/`. Commit with explicit paths. The trailer credits the model that wrote the commit.
- Browser checks use the `epas-dev` config in `.claude/launch.json` (http://localhost:5173), route `#/labs/pcb`. If a consent screen appears, choose "Use the app without taking part".

## Spec corrections (the plan wins; the named task edits the spec)

1. **Pads (Task 1).** A TO-220's legs need a 1.0 mm drill. An oval 1.7 mm pad on that drill leaves a 0.35 mm ring, below the spec's 0.45 mm.
   - The 7805 gets oval pads 1.8 mm along the pin row by 2.8 mm across it, with a 1.0 mm drill. That leaves a 0.74 mm gap between pins and a 0.4 mm ring.
   - The minimum annular ring rule becomes 0.4 mm.
   - Other 2.54 mm pitch parts keep oval 1.7 x 2.4 mm pads with a 0.8 mm drill.
2. **Oval orientation wording (Task 1).** Spec 5 says "1.7 mm across the row and 2.4 mm along it". The 0.84 mm gap it states only works the other way round: 1.7 mm is the extent along the pin row, and 2.4 mm is across it.
3. **One or two pages (Task 4).** Spec 6.1 says "One PDF". The power supply's two copper sheets, placement sheet, parts list, schematic and safety note may not fit one short bond page legibly. The PDF is one file of one or two pages, with the 50 mm bar and the header on every page.

## Review Focus

1. **A pinch that starts while a finger is mid-drag** must cancel the drag, never commit a corner or trace. Pinned in Task 6 (`pcbGesture` tests).
2. **A saved board from an older circuit definition** (a part or pin later renamed, a trace now off the board) must load without crashing. Unknown parts are dropped, the rest is kept, and the pass is cleared. Pinned in Task 5 (`restoreBoard` tests).
3. **A trace lifted in empty space** (not on copper) leaves a corner, not a lost trace. The check reports it as a dangling end (a warning), never a crash. Pinned in Tasks 2 and 3.
4. **Rotating a part next to the board edge** so its pads leave the board must be caught by the check (edge and off-board errors). Pinned in Task 3.
5. **The printout must come out at true size and the right way round.** The 50 mm bar must be exactly 50 mm in PDF points. The toner sheet's copper must be the editor view, and the marker sheet's copper must be its mirror. Pinned in Task 4.

---

## File structure

| File | Responsibility |
|---|---|
| `src/content/pcb/footprints.ts` | footprint data: pads (id, offset, shape, size, drill), courtyard, silkscreen outline and polarity mark |
| `src/content/pcb/circuits.ts` | the three circuits: parts (ref, value, footprint, description), netlist, board size, power nets, schematic drawing data |
| `src/lib/pcb.ts` | board model types, transforms (rotation, pad world positions), grid and angle snapping, pure edits, copper islands, rat lines, `restoreBoard` |
| `src/lib/pcbCheck.ts` | the board check, error kinds and locations, `pcbEvidence`, `nextAttempt` |
| `src/lib/strokeFont.ts` | single-stroke glyphs for A to Z and 0 to 9, `textStrokes` |
| `src/lib/pcbPdf.ts` | minimal ASCII PDF writer and the sheet layout (`boardPdf`) |
| `src/lib/pcbGesture.ts` | pointer state machine: drag segment, pan and zoom, tap |
| `src/lib/store.ts` | `pcb?` field, `loadBoard`, `saveBoard`, `clearBoard` |
| `src/lib/export.ts` | `toBundle` omits `pcb` |
| `src/ui/download.ts` | `downloadPdf` |
| `src/interactives/pcb/PcbLab.tsx` | the screen: circuit picker, modes, top bar, check, print, start over |
| `src/interactives/pcb/BoardView.tsx` | SVG board: grid, parts, pads, copper, rat lines, errors, magnifier |
| `src/interactives/pcb/PartTray.tsx` | unplaced parts |
| `src/interactives/pcb/SchematicView.tsx` | the circuit drawn from its schematic data, tap to highlight |
| `src/interactives/registry.ts`, `src/content/labs.ts` | `pcb` entry and Labs card |
| `src/lib/types.ts`, `src/routes/TaskSheet.tsx`, `src/content/tasks/t1.ts`, `t2.ts` | optional `lab` link on a task sheet |
| `tests/fixtures/pcb/*.ts` | one routed board per circuit, test-only |

Tests:
- `tests/pcb-content.test.ts` (guard)
- `tests/pcb.test.ts`
- `tests/pcb-check.test.ts` (guard)
- `tests/pcb-pdf.test.ts` (guard)
- `tests/pcb-gesture.test.ts`
- `tests/pcb-store.test.ts`
- additions to `tests/export.test.ts`

---

### Task 1: Footprints and circuits

**Files:**
- Create: `src/content/pcb/footprints.ts`, `src/content/pcb/circuits.ts`, `src/lib/pcb.ts` (types and transforms only in this task)
- Test: `tests/pcb-content.test.ts`
- Modify: the spec (corrections 1 and 2)

**Interfaces (produces):**
- `type Pt = { x: number; y: number }`
- `type PadShape = 'round' | 'oval'`
- `interface PadDef { id: string; x: number; y: number; shape: PadShape; w: number; h: number; drill: number }`. For `oval`, `w` runs along the footprint's x axis.
- `interface Footprint { id: string; pads: PadDef[]; courtyard: { x: number; y: number; w: number; h: number }; outline: Pt[][]; polarity?: { kind: 'plus' | 'band' | 'flat' | 'tab'; at: Pt } }`
- `type CircuitId = 'starter' | 'psu' | 'flasher'`
- `interface PartDef { ref: string; value: string; footprint: string; describe: string }`
- `interface Circuit { id: CircuitId; title: string; board: { w: number; h: number }; parts: PartDef[]; nets: Record<string, string[]>; powerNets: string[]; schematic: SchematicData; offBoard?: string }`. A net member is written `"R1.1"`.
- `SchematicData`: the builder's shape, with symbols, positions and wires, enough for Task 7 to draw.
- `FOOTPRINTS: Record<string, Footprint>`, `CIRCUITS: Record<CircuitId, Circuit>`, `CIRCUIT_ORDER: CircuitId[]`
- In `pcb.ts`: `type Rot = 0 | 90 | 180 | 270`, `padWorld(fp: Footprint, pad: PadDef, at: Pt, rot: Rot): { center: Pt; w: number; h: number }`, `netOf(circuit, ref, padId): string | null`

**Footprint values (spec 7 with corrections 1 and 2):**

| Footprint id | Pads | Pitch | Pad | Drill |
|---|---|---|---|---|
| `axial-400` (resistors, 1N4007) | 2 | 10.16 | round 2.2 | 1.0 |
| `radial-5.0` (1000 µF) | `+`, `-` | 5.0 | round 2.2 | 1.0 |
| `radial-2.54` (10 µF, 100 µF) | `+`, `-` | 2.54 | oval 1.7 x 2.4 | 0.8 |
| `disc-5.08` (ceramic) | 2 | 5.08 | round 2.2 | 1.0 |
| `led-5mm` | `A`, `K` | 2.54 | oval 1.7 x 2.4 | 0.8 |
| `to92-ebc` | `E`, `B`, `C` | 2.54 | oval 1.7 x 2.4 | 0.8 |
| `to220-igo` (7805) | `IN`, `GND`, `OUT` | 2.54 | oval 1.8 x 2.8 | 1.0 |
| `terminal-2` (screw) | 2 | 5.08 | round 2.2 | 1.2 |
| `wire-pads-2` (battery clip) | `+`, `-` | 5.08 | round 2.2 | 1.0 |

The 7805 courtyard includes the heatsink keep-out. Diodes and LEDs use pad ids `A` and `K`.

**Netlists (spec 7; the teacher reviews them):**
- **starter:**
  - `VBAT: J1.+, R1.1`
  - `N1: R1.2, LED1.A`
  - `GND: LED1.K, J1.-`
- **psu:**
  - `AC1: J1.1, D1.A, D3.K`
  - `AC2: J1.2, D2.A, D4.K`
  - `VRAW: D1.K, D2.K, C1.+, C2.1, U1.IN`
  - `GND: D3.A, D4.A, C1.-, C2.2, U1.GND, C3.2, C4.-, LED1.K, J2.2`
  - `V5: U1.OUT, C3.1, C4.+, R1.1, J2.1`
  - `NLED: R1.2, LED1.A`
  - `powerNets: ['VRAW', 'V5', 'GND']`
  - `offBoard`: "The transformer, its primary, the mains lead and the switch are off this board. Wire and insulate them by the Task 1 procedure."
- **flasher:**
  - `VCC: J1.+, R1.1, R2.1, R3.1, R4.1`
  - `NL1: R1.2, LED1.A`
  - `Q1C: LED1.K, Q1.C, C1.+`
  - `Q2B: C1.-, R2.2, Q2.B`
  - `NL2: R4.2, LED2.A`
  - `Q2C: LED2.K, Q2.C, C2.+`
  - `Q1B: C2.-, R3.2, Q1.B`
  - `GND: Q1.E, Q2.E, J1.-`

Values, with `describe` strings as in the spec's parts lists:
- flasher: R1 and R4 470 ohm, R2 and R3 47 k ohm, C1 and C2 10 µF 16 V;
- psu: C1 1000 µF 25 V, C2 0.33 µF, C3 0.1 µF, C4 100 µF 16 V, R1 1 k ohm.

- [ ] **Step 1: Write the failing guard tests** in `tests/pcb-content.test.ts`:
  - `every part names a footprint that exists`;
  - `every net member names a real part and one of its pads`;
  - `every pad of every placed part is on exactly one net`;
  - `no net has fewer than two members`;
  - `pitches and drills match the table`. Assert each row above, the oval sizes, and the 0.84 and 0.74 mm gaps between neighbouring pads.
  - `every pad keeps a ring of at least 0.4 mm`;
  - `board sizes are 35x25, 60x40 and 50x35`;
  - `power nets of the psu are VRAW, V5 and GND`;
  - `no student-facing string has an em or en dash`;
  - `padWorld rotates a pad about the part origin`. For example, an `axial-400` pad 2 at `(10.16, 0)` rotated 90 lands at `(0, 10.16)` relative to the origin, and its oval w and h swap.
- [ ] **Step 2: Run** `npx vitest run tests/pcb-content.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Write the data and `padWorld`/`netOf`.** Footprints are pure data with the origin at pad 1. `padWorld` rotates clockwise in screen coordinates (y down), and swaps `w`/`h` at 90 and 270.
- [ ] **Step 4: Run** the test, then `npx tsc -b`. Expected: PASS.
- [ ] **Step 5: Mutation-check** two guards: make one psu pin appear on two nets, and make the 7805 drill 0.8. Watch both fail, then restore.
- [ ] **Step 6: Edit the spec** for corrections 1 and 2 (section 5's Pads paragraph and the ring row of the table). Then commit:

```bash
git add src/content/pcb src/lib/pcb.ts tests/pcb-content.test.ts docs/superpowers/specs/2026-11-04-pcb-layout-design.md
git commit -m "feat: PCB footprints, the three circuits and their netlists"
```

---

### Task 2: Board edits, snapping and connectivity

**Files:**
- Modify: `src/lib/pcb.ts`
- Test: `tests/pcb.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `padWorld`, `netOf`, `CIRCUITS`, `FOOTPRINTS`.
- Produces:
  - `interface Placement { ref: string; at: Pt; rot: Rot }`
  - `interface Trace { id: string; width: number; points: Pt[] }`. A trace has 2 or more points and no stored net.
  - `interface Board { circuit: CircuitId; placements: Placement[]; traces: Trace[]; passed: boolean }`
  - `emptyBoard(id: CircuitId): Board`
  - `snapPart(p: Pt): Pt` (2.54 grid)
  - `snapCorner(from: Pt, to: Pt): Pt`. This snaps to the 1.27 grid along the nearest of the 8 directions (0, 45, 90 degrees and so on) from `from`.
  - `type Edit =`
    - `{ kind: 'place'; ref: string; at: Pt }`
    - `| { kind: 'rotate'; ref: string }`
    - `| { kind: 'unplace'; ref: string }`
    - `| { kind: 'addTrace'; trace: Trace }`
    - `| { kind: 'extendTrace'; id: string; to: Pt }`
    - `| { kind: 'deleteTrace'; id: string }`
  - `applyEdit(b: Board, e: Edit): Board`. It is pure, and it always sets `passed: false` when the board changed.
  - `copperAt(b: Board, p: Pt): { kind: 'pad'; ref: string; pad: string } | { kind: 'trace'; id: string } | null`. Hit test within the copper's own extent.
  - `defaultWidth(b: Board, start: Pt): number`. It returns 2.0 when `start` touches a pad of a power net, else 1.5.
  - `islands(b: Board): { pads: string[]; traces: string[] }[]`. These are copper islands by geometric contact: two copper items join when their shapes overlap. Pads are written `"R1.1"`.
  - `ratLines(b: Board): { from: Pt; to: Pt; net: string }[]`. One line joins each pair of disconnected islands of the same net (nearest pads, as a spanning tree over the islands).
  - `remaining(b: Board): number`. This is the count of rat lines.

- [ ] **Step 1: Write the failing tests** in `tests/pcb.test.ts`:
  - `snapCorner keeps 0, 45 and 90 degree angles on the 1.27 grid`. For example, from `(0,0)` towards `(3.0, 1.0)` it gives `(2.54, 0)`, and towards `(2.6, 2.4)` it gives `(2.54, 2.54)`.
  - `placing and rotating a part moves its pads`.
  - `any change clears passed`. Apply each edit kind to a board with `passed: true` and expect `false`. Expect `true` to stay when the edit changes nothing, such as deleting a missing trace.
  - `a trace touching two pads of one net joins them into one island and removes that rat line`.
  - `a trace may start or end on the middle of another trace of the same net (T junction)`.
  - `a trace touching pads of two nets makes one island holding both` (the check turns this into a short).
  - `a trace that ends in empty space is kept with its last corner` (Review Focus 3).
  - `rat lines count the connections left`. On an empty starter board with all parts placed, `remaining` is 3.
  - `defaultWidth is 2.0 on psu power nets and 1.5 elsewhere`.
- [ ] **Step 2: Run** `npx vitest run tests/pcb.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement the edits, snapping and islands.**
  - Contact geometry: a pad is its rectangle or oval (an oval is a capsule). A trace segment is a capsule of radius `width / 2`.
  - Two items touch when their shapes overlap.
  - Use union-find over pads and segments.
- [ ] **Step 4: Run** the tests and `npx tsc -b`. Expected: PASS.
- [ ] **Step 5: Commit.**

```bash
git add src/lib/pcb.ts tests/pcb.test.ts
git commit -m "feat: PCB board edits, snapping, copper islands and rat lines"
```

---

### Task 3: The board check, and proof each circuit can be routed

**Files:**
- Create: `src/lib/pcbCheck.ts`, `tests/fixtures/pcb/starter.ts`, `psu.ts`, `flasher.ts`
- Test: `tests/pcb-check.test.ts`

**Interfaces:**
- Consumes: Task 2 `Board`, `islands`, `padWorld`, and the circuit data.
- Produces:
  - `type CheckKind = 'unrouted' | 'short' | 'clearance' | 'width' | 'ring' | 'edge' | 'off-board' | 'overlap' | 'angle' | 'text-zone' | 'dangling'`
  - `interface CheckError { kind: CheckKind; at: Pt; message: string; warning?: boolean }`
  - `interface CheckResult { passed: boolean; errors: CheckError[]; unrouted: number }`. `passed` is true when no non-warning error remains and every part is placed.
  - `checkBoard(b: Board): CheckResult`
  - `TEXT_ZONE(c: Circuit): { x: number; y: number; w: number; h: number }`. This is the corner kept clear for the code text: bottom right, 1.0 mm in from both edges, sized for 6 glyphs at 2.5 mm high.
  - `pcbEvidence(circuit: CircuitId, r: CheckResult, attempt: number): Record<string, unknown>`. Its shape is spec 8 exactly, with `errors` grouped as `{ kind, count }`.
  - `nextAttempt(sims: SimRecord[], circuit: CircuitId): number`. This is 1 plus the number of `pcb` records for that circuit.
- Values: clearance 0.5, min width 1.0, edge 1.0, ring 0.4. Angles must be multiples of 45 degrees. A dangling end is a warning.
- Messages: say what is wrong and where, in plain words, such as "R2 pin 1 is not connected yet.". Never suggest a route or a direction.

- [ ] **Step 1: Write the failing guard tests** in `tests/pcb-check.test.ts`, one per kind on a small hand-built board:
  - `unrouted`;
  - `short` (one island holds two nets);
  - `clearance` (0.45 mm apart fails, 0.55 passes);
  - `width` (0.9 fails, 1.0 passes);
  - `edge`;
  - `off-board` (Review Focus 4: rotate a part at the edge so a pad leaves);
  - `overlap`;
  - `angle`;
  - `text-zone`;
  - `dangling` (warning only: the board still passes if nothing else is wrong);
  - `an unplaced part fails the check`;
  - `messages never contain "route", "go via" or "try" and have no dashes`.
- [ ] **Step 2: Write the routed fixtures**, one hand-routed `Board` per circuit, within the board sizes. Add the tests:
  - `every circuit can be routed on one layer: the fixture passes the check`. This is the proof the spec requires.
  - `no file under src imports from tests`. Scan `src/` source text for `tests/fixtures`.
- [ ] **Step 3: Run** `npx vitest run tests/pcb-check.test.ts`. Expected: FAIL until the code exists.
- [ ] **Step 4: Implement `checkBoard`, `TEXT_ZONE`, `pcbEvidence` and `nextAttempt`.**
  - Clearance is the distance between copper shapes of different islands.
  - A short is one island holding pads of two nets.
  - If a fixture cannot be made to pass at the given board size, enlarge that circuit's board in `circuits.ts`, say so in the report, and update spec section 7. Never relax a rule.
- [ ] **Step 5: Run** the tests and `npx tsc -b`. Expected: PASS.
- [ ] **Step 6: Mutation-check:**
  - drop the clearance comparison, and watch the `clearance` test fail;
  - make `dangling` a hard error, and watch the dangling test fail;
  - import a fixture from `src/lib/pcb.ts`, and watch the no-import test fail.

  Restore each.
- [ ] **Step 7: Commit.**

```bash
git add src/lib/pcbCheck.ts tests/fixtures/pcb tests/pcb-check.test.ts
git commit -m "feat: PCB board check, and routed fixtures proving each circuit fits one layer"
```

---

### Task 4: Stroke font, copper text and the PDF

**Files:**
- Create: `src/lib/strokeFont.ts`, `src/lib/pcbPdf.ts`
- Modify: `src/ui/download.ts` (add `downloadPdf`)
- Test: `tests/pcb-pdf.test.ts`
- Modify: the spec (correction 3)

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces:
  - `textStrokes(text: string, at: Pt, height: number): Pt[][]`. Glyphs A to Z and 0 to 9, single stroke. Unknown characters are skipped.
  - `copperText(b: Board, code: string): Pt[][]`. This draws the last 6 characters of `code`, placed in `TEXT_ZONE` and drawn as the editor sees it from the component side: **mirrored**, so it reads correctly on the copper.
  - `boardPdf(b: Board, opts: { code: string; date: string }): string`. Its output is an ASCII PDF, one or two pages.
  - `downloadPdf(filename: string, pdf: string): void`. It calls the existing `save` with `application/pdf`; inside the APK the file goes out through the existing `saveNative` path.
- PDF content follows spec 6.2 with correction 3.
  - **Header on every page:** "EPAS PCB layout", the circuit title, the code, the date, "board check passed".
  - **The 50 mm bar on every page,** with its caption.
  - **Toner sheet:** the copper exactly as the editor coordinates (component side view). Caption: "For toner transfer: laser print on glossy paper, iron this side down. The board name reads backwards here; that is correct."
  - **Marker sheet:** the copper mirrored left to right. Caption: "For marker: lay this on the copper side and trace it. The board name reads normally here."
  - **Placement and drilling sheet:** the component side, unmirrored, with outlines, refs, polarity marks and drill dots. It carries "Wear eye protection when drilling."
  - **Parts list:** refs, values written with "ohm", resistor colour codes in words, drill sizes and board size.
  - **The schematic,** with the psu's `offBoard` note.
  - **The etching safety note:** "Wear gloves and eye protection and work where the air moves. Ferric chloride stains and corrodes. The iron for toner transfer is hot enough to burn. Give the used etchant back to your teacher; never pour it down the drain."
  - Copper is drawn black on white. Pads have a white drill dot.

- [ ] **Step 1: Write the failing tests** in `tests/pcb-pdf.test.ts`. Use a fixture board from Task 3.
  - `the PDF is pure ASCII and starts with %PDF-1.4`.
  - `every page is 612 by 792 points and all drawing stays inside the 200 x 270 mm safe area`. Parse the content stream coordinates.
  - `the 50 mm bar is exactly 141.73 points long` (50 / 25.4 x 72, to 0.01).
  - `the header names the circuit, the code and "board check passed"`.
  - `the marker copper is the mirror of the toner copper`. Their x coordinates must be reflected about each sheet's centre line, and their y coordinates equal.
  - `copper text is the last six characters of the code and is mirrored on the toner sheet`.
  - `text uses "ohm" and contains no character above 127 and no dash`.
  - `the psu PDF carries the off-board mains note and the etching safety note`.
  - `a board that has not passed cannot be turned into a PDF`. `boardPdf` throws.
- [ ] **Step 2: Run** `npx vitest run tests/pcb-pdf.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Write a minimal writer with these objects:
  - catalog;
  - pages;
  - page;
  - an uncompressed content stream;
  - Helvetica `/Type1` with `/WinAnsiEncoding`;
  - a correct xref with byte offsets.

  The coordinate transform is mm to pt (`72 / 25.4`), with y flipped to PDF's bottom-left origin. Circles are four Bézier arcs. Ovals are round-capped strokes. Lay out the sheets yourself, keeping the order above; spill onto page 2 when page 1 is full.
- [ ] **Step 4: Run** the tests and `npx tsc -b`. Expected: PASS. Open one generated PDF from a fixture in the browser and confirm it renders.
- [ ] **Step 5: Mutation-check:**
  - swap which sheet is mirrored, and watch the mirror test fail;
  - change the mm-to-pt factor by 1 percent, and watch the bar test fail.

  Restore.
- [ ] **Step 6: Edit the spec** for correction 3, then commit:

```bash
git add src/lib/strokeFont.ts src/lib/pcbPdf.ts src/ui/download.ts tests/pcb-pdf.test.ts docs/superpowers/specs/2026-11-04-pcb-layout-design.md
git commit -m "feat: PCB print file, true scale ASCII PDF with toner and marker sheets"
```

---

### Task 5: Saving boards, records and the export

**Files:**
- Modify: `src/lib/store.ts`, `src/lib/export.ts`, `src/lib/pcb.ts` (add `restoreBoard`)
- Test: `tests/pcb-store.test.ts`, `tests/export.test.ts`

**Interfaces:**
- Produces:
  - `StoreV1.pcb?: Partial<Record<CircuitId, Board>>`
  - `loadBoard(id: CircuitId): Board | null`. It runs the stored value through `restoreBoard`.
  - `saveBoard(b: Board): void`
  - `clearBoard(id: CircuitId): void`
  - `restoreBoard(raw: unknown, id: CircuitId): Board`. It drops unknown refs, malformed traces, and traces with fewer than 2 points. It keeps the rest, sets `passed: false`, and returns `emptyBoard(id)` for anything unusable.

- [ ] **Step 1: Write the failing tests:**
  - `a board saves and loads back`.
  - `SCHEMA_VERSION is still 1 and an old store with no pcb field loads unchanged`.
  - `restoreBoard keeps known parts, drops an unknown ref and a one-point trace, and clears passed` (Review Focus 2).
  - `restoreBoard returns an empty board for garbage`.
  - `clearBoard removes only that circuit`.
  - `nextAttempt does not reset when a board is cleared` (records are untouched).
  - In `tests/export.test.ts`: `toBundle leaves saved boards out and keeps every pcb sim record`.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** in `store.ts`, using the existing `update` and `loadState`. `toBundle` copies state without the `pcb` key.
- [ ] **Step 4: Run** `npx vitest run tests/pcb-store.test.ts tests/export.test.ts`, then `npm test`. Expected: PASS.
- [ ] **Step 5: Commit.**

```bash
git add src/lib/store.ts src/lib/export.ts src/lib/pcb.ts tests/pcb-store.test.ts tests/export.test.ts
git commit -m "feat: save PCB boards on the phone, out of the export bundle"
```

---

### Task 6: The layout screen (place, route, check)

This task is design and interaction work. Read `docs/DESIGN.md` and `src/interactives/workbench/Workbench.tsx` for the house look, and `src/interactives/meter/MeterLab.tsx` for how a lab screen records.

**Files:**
- Create: `src/lib/pcbGesture.ts`, `src/interactives/pcb/PcbLab.tsx`, `BoardView.tsx`, `PartTray.tsx`
- Modify: `src/interactives/registry.ts` (`pcb: PcbLab`), `src/content/labs.ts` (a STANDALONE card: id `pcb`, title "PCB layout", blurb "Lay out a circuit board on your phone, check it and print it to etch.")
- Test: `tests/pcb-gesture.test.ts`

**Interfaces:**
- `pcbGesture.ts`:
  - `type GestureState`
  - `initialGesture(): GestureState`
  - `step(s: GestureState, e: { type: 'down' | 'move' | 'up' | 'cancel'; id: number; p: Pt }): { state: GestureState; action: GestureAction }`
  - `type GestureAction =`
    - `{ kind: 'none' }`
    - `| { kind: 'segment'; from: Pt; to: Pt; final: boolean }`
    - `| { kind: 'panzoom'; dx: number; dy: number; scale: number; about: Pt }`
    - `| { kind: 'tap'; p: Pt }`
  - Rules:
    - One pointer that moves more than 6 px becomes a segment.
    - A second pointer at any time switches to pan and zoom and **discards** the segment (Review Focus 1).
    - Lifting after a pinch never produces a segment or a tap.
    - A press and release under 6 px is a tap.
  - Coordinates are screen pixels; the screen converts them.

**Screen behaviour (spec 4):**
- **Circuit picker:** starter, psu, flasher.
- **Modes:** Place and Route, with a Schematic button (the Schematic view is a placeholder until Task 7).
- **Top bar:** title, `remaining(b)` as "N left", and Check.
- **Place mode:**
  - drag from the tray or the board with `snapPart`;
  - Rotate and Remove for the selected part.
- **Route mode:**
  - a segment starts only on copper (`copperAt`);
  - it previews with `snapCorner`;
  - lifting commits a corner: the first lift makes an `addTrace` with `defaultWidth`, and later lifts make `extendTrace`;
  - lifting on copper of the same island-to-be ends the trace;
  - a magnifier bubble about 60 px above the fingertip shows the grid point.
- **Editing:**
  - tapping a trace selects it, and Delete removes it;
  - Undo keeps a stack of up to 100 earlier boards.
- **Two fingers** pan and zoom in every mode.
- **Check:**
  - runs `checkBoard`;
  - lists the errors as text;
  - marks each error on the board in `--caution`;
  - tapping an error centres it;
  - records `recordSim({ simId: 'pcb', moduleId: 'labs', score: r.passed ? 1 : 0, at, evidence: pcbEvidence(id, r, nextAttempt(loadState().sims, id)) })`;
  - on a pass sets `passed: true` and saves.
- **Print** shows only while `b.passed`. Task 7 wires it.
- **Start over** asks to confirm, then calls `clearBoard`.
- **Saving:** `saveBoard` after every edit, throttled to once a second, and on leaving the screen.
- **Copper colour:** a copper orange in the house palette (never `--danger`). Rat lines are thin and dashed.
- **Accessibility:** the screen says "Placing and routing need a touch screen or a mouse." Check results are text in an `aria-live` region.

- [ ] **Step 1: Write the failing tests** in `tests/pcb-gesture.test.ts`:
  - `a short press is a tap`;
  - `a drag becomes a segment and commits on up`;
  - `a second finger mid-drag cancels the segment and pans` (no `segment` with `final: true` follows);
  - `lifting the last finger after a pinch produces nothing`;
  - `cancel discards everything`.
- [ ] **Step 2: Run** them, expecting FAIL. Implement `pcbGesture.ts`, then run again, expecting PASS.
- [ ] **Step 3: Build the screen, then register it and add the card.** `tests/registry.test.tsx` must pass unchanged.
- [ ] **Step 4: Browser check** at 390 x 844 dark and 1440 x 900 light:
  - place all starter parts;
  - route all three nets, including one T junction;
  - press Check with one connection missing (an error is shown and recorded), then fix it and pass;
  - move a part after the pass and confirm Print hides;
  - pinch-zoom mid-route with two fingers (in the browser tool, simulate with two pointer sequences) and confirm no stray trace;
  - reload and confirm the board is still there.

  Read `localStorage` `epas.v1` only to confirm the records. Save captures `pcb-route-mobile.png`, `pcb-check-desktop.png` and `pcb-starter-passed-mobile.png` in the plan workspace `checkpoint/` folder, and open each.
- [ ] **Step 5: Run** `npx tsc -b` and `npm test`, then commit.

```bash
git add src/lib/pcbGesture.ts src/interactives/pcb src/interactives/registry.ts src/content/labs.ts tests/pcb-gesture.test.ts
git commit -m "feat: the PCB layout screen: place, route by dragging corner by corner, check"
```

**CHECKPOINT (controller):** show the teacher the three captures before Task 7.

---

### Task 7: Schematic view, Save PDF and task links

**Files:**
- Create: `src/interactives/pcb/SchematicView.tsx`
- Modify: `src/interactives/pcb/PcbLab.tsx`, `src/lib/types.ts` (`PerformanceTask.lab?: string`), `src/routes/TaskSheet.tsx`, `src/content/tasks/t1.ts`, `t2.ts`

**Behaviour:**
- **SchematicView:**
  - draws the circuit from `SchematicData` in SVG with standard symbols;
  - tapping a part highlights it on the board when the student switches back;
  - shows the psu `offBoard` note in the safety callout style.
- **Print button** (visible only while `passed`): `downloadPdf(\`epas-pcb-${id}-${codeTail}.pdf\`, boardPdf(b, { code, date }))`, where `code` comes from `loadState().participant.code`.
- **Task links:**
  - `t1` and `t2` get `lab: 'pcb'`;
  - `TaskSheet.tsx` shows a link "Lay out the board on your phone" to `#/labs/pcb` when `task.lab` is set;
  - the quoted `brief` is untouched, so `tests/tasks.test.ts` must pass.
- **Exploit-family check:** nothing on the schematic (part order, positions, a highlight) may lay out or route the board. The schematic's own drawing positions are a circuit diagram, not board positions.

- [ ] **Step 1: Build.** Then run `npx tsc -b` and `npm test`. Expected: PASS.
- [ ] **Step 2: Browser check:**
  - pass the flasher with a hand-routed board in the browser;
  - Save PDF;
  - open the downloaded file and confirm the header, both copper sheets (code text backwards on the toner sheet, normal on the marker sheet), the placement sheet, parts list, schematic, safety note and 50 mm bar;
  - confirm the Task 1 sheet's link opens the lab.

  Capture `pcb-schematic-mobile.png` and `pcb-pdf.png`, a screenshot of the PDF.
- [ ] **Step 3: Commit.**

```bash
git add src/interactives/pcb src/lib/types.ts src/routes/TaskSheet.tsx src/content/tasks/t1.ts src/content/tasks/t2.ts
git commit -m "feat: PCB schematic view, Save PDF and links from the task sheets"
```

---

### Task 8: Docs and final checks

**Files:** `CLAUDE.md`, `docs/DESIGN.md`, `docs/RESEARCH-CONTEXT.md`, `docs/superpowers/plans/STATUS.md`, `docs/superpowers/plans/CARRY-FORWARD.md`

- [ ] **Step 1: `CLAUDE.md`:**
  - engine rows for `pcb.ts`, `pcbCheck.ts`, `strokeFont.ts`, `pcbPdf.ts` and `pcbGesture.ts`;
  - `src/content/pcb/` as a shared registry;
  - the new guard suites (`pcb-content`, `pcb-check`, `pcb-pdf`), described by what they check, with the count updated;
  - the "no finished layout under src" rule beside the exploit family.
- [ ] **Step 2: `RESEARCH-CONTEXT.md`:**
  - the lab;
  - the `pcb` record shape;
  - success as `evidence.passed` (a fifth encoding);
  - `attempt` counts every check on the device;
  - results reach the teacher in the JSON bundle only, not in new CSV columns.
- [ ] **Step 3: `CARRY-FORWARD.md` plan 13:**
  - the teacher's checks from spec 13 (circuit values, rule values against a real etch, the safety wording, a first real print);
  - every deferred minor and ruling from the ledger.

  **`STATUS.md`:** the plan 13 row.

  **`DESIGN.md`:** a short "PCB layout" section on copper colour, rat lines, error marks and the magnifier.
- [ ] **Step 4: Final checks.** Run:
  - `npx tsc -b`;
  - `npm test`;
  - `npm run verify:offline`;
  - `npm run build:file` (report the single-file size).

  Then grep the touched files for dashes. Commit `CLAUDE.md` and `docs/` with explicit paths.

---

## After the tasks (controller)

1. One batched browser round at 390 and 1440: all three circuits placed, routed, checked and printed, plus a reload mid-board.
2. Final whole-branch review on the most capable model, hunting for:
   - any surface that lays out or routes the board for the student;
   - a record written twice or never;
   - a PDF that prints at the wrong size or the wrong way round.

   Then one fix wave and a scoped re-review.
3. Merge locally into master. Do not push, redeploy or rebuild the APK without the teacher's say-so.
