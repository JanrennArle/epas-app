# 3D Workbench: Design Specification

**Date:** 2026-09-24
**Status:** Approved in conversation, awaiting written-spec review
**Parent spec:** `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md`
**Visual authority:** `docs/DESIGN.md` (Shadow Board)

---

## 1. Purpose

The parts labs today show a flat line diagram (flat iron, TV boards) or a list to match (rechargeable lamp, control board). The teacher wants students to meet the real object: a 3D appliance they can turn, zoom, take apart and put back, where tapping a part tells them what it is and what it does.

The 3D Workbench is one new lab with an appliance switcher. It is practice. It never feeds the pre-test, post-test or gain.

## 2. Decisions taken in the design conversation

| Question | Decision |
|---|---|
| Devices | Mixed: some decent phones, some old ones, lab PCs. 3D where the device can run it, a simple view where it cannot. |
| Appliances | Flat iron, rechargeable LED lamp, electric fan, flat screen TV, appliance control board. Built so a CCTV camera, amplifier or fire alarm device later is one new data file. |
| Disassembly | Both an Explode slider for looking and a guided take-apart in real servicing order. |
| Extras | Danger parts marked, Where to test, Put it back together, See-through shell. |
| Placement | Labs only for now. Designed so a lesson can embed it later with one block and no code change. |
| How models are made | Built in code from real 3D shapes (approach A). No downloaded or AI-generated models. |

## 3. The constraint this changes

`docs/PRODUCT.md` and section 6.5 of the parent spec say "SVG, no canvas, no WebGL" because the app must run on low-end Android phones. This feature deliberately relaxes that rule **for the 3D Workbench only**, on three conditions that keep the original reason intact:

1. The 3D code loads only when the Workbench opens. No other screen gets heavier or slower.
2. A phone that cannot run it gets a simple view that works everywhere (section 9).
3. Everything is still bundled and precached. No CDN, no runtime download, nothing fetched from the internet.

`docs/PRODUCT.md`, `docs/DESIGN.md` and the parent spec are updated to say exactly this, so the next reader sees an exception with a reason, not a contradiction.

## 4. What the student sees and does

A lab titled **3D workbench** in the Labs gallery, in the **Practice** group. Card blurb: "Turn, zoom and take apart five appliances, then find each part by what it does." (The blurb names no part, per the card rule in `CLAUDE.md`.)

**Layout.** The 3D view fills the width on a phone and sits left of the info panel on a wide screen. Above it, an appliance switcher: Flat iron, Rechargeable lamp, Electric fan, Television, Control board. Below the switcher, a tab bar for the four modes. A reset view button sits on the view.

**Controls.** Drag or one finger rotates. Pinch or scroll zooms, clamped so the camera never enters a part or loses the appliance. Two fingers pan on touch. The camera eases back when Reset is pressed.

**Mode 1: Explore.**
- Tap a part: it highlights, and the panel shows its **name**, **what it is**, **what it does**, and **Where to test**: the multimeter setting, where the probes go, and what a healthy part reads. Every test is made with the appliance unplugged.
- **See-through** toggle: parts marked as shell fade to a faint ghost so the inside shows.
- **Explode** slider: every part slides out along its own direction, from assembled (0) to fully spread (1).

**Mode 2: Take apart.**
- Step 1 is always the safety step, shown as a safety callout: unplug, and discharge the capacitor where the appliance has one. The student confirms it before anything else is possible.
- Then one step at a time: the part to remove next is outlined, the panel says what the step is and why, and tapping the outlined part moves it off to the side. Tapping any other part says "Not yet" with the reason.
- The step count shows progress. At the end the appliance lies fully disassembled.

**Mode 3: Find the part.**
- Part names are hidden, and the Explore panel is unavailable while this mode runs.
- The app asks one question at a time, in a shuffled order each run ("Which part cuts the power permanently if the iron overheats?"). The student taps a part on the model.
- The first tap on each question is what counts. If it is wrong, the panel says so in the caution colour, outlines the right part, and gives the one-line reason, then moves on.
- At the end: "You found N of M." One record is written (section 8).

**Mode 4: Put it back.**
- Starts from the fully disassembled state. The student taps parts in the order they go back in, which is the take-apart order reversed.
- A wrong pick is refused with the reason ("The thermostat sits on the soleplate before the cover goes on") and the student tries again.
- The last step names the power transition in its own text: "Restore the supply and check it heats," per the power-state rule in `CLAUDE.md`.
- At the end one record is written (section 8).

**Danger parts.** A part flagged dangerous (a capacitor that can hold a charge after unplugging, a mains power board) carries a red outline in every mode, and its panel opens with a safety callout. Red is used for nothing else in the Workbench.

**Reduced motion.** Explode, take-apart and reassembly moves jump straight to their end positions. Camera easing is replaced by an instant cut.

## 5. The five appliances

Part lists are the starting point for authoring. Each will be checked against the module lessons for accuracy.

| Appliance | Module | Parts (about 10 to 14 each) | Danger parts |
|---|---|---|---|
| Flat iron | M4 | Soleplate, heating element, thermostat, temperature dial, thermal fuse, pilot lamp, terminal block, cord and strain relief, cover shell, handle, screws | None once unplugged |
| Rechargeable LED lamp | M4 | Front diffuser, LED board, driver and charging board, dropper capacitor, rechargeable cell, switch, charge indicator, fold-out plug, housing, handle | Dropper capacitor (mains side, can hold a charge) |
| Electric fan | M3 | Front guard, blade, spinner, rear guard, motor housing, stator winding, rotor and shaft, run capacitor, thermal fuse, speed switch, stand, base, cord | Run capacitor |
| Flat screen TV | M9 | Back cover, stand, power supply board, main board, T-con board, LED backlight strips, LCD panel, speakers, IR and keypad board, ribbon cables | Power supply board (primary capacitor) |
| Control board | M9 | Circuit board, microcontroller, relay, opto isolator, voltage regulator, electrolytic capacitor, fuse, terminal block, transformer or supply section, heat sink | Supply section filter capacitor |

The part names used in the existing flat activities (`src/content/activities/flat-iron-parts.ts`, `lighting-parts.ts`, `tv-boards.ts`, `control-board.ts`) are reused where the same part appears, so the fallback and the 3D view agree.

## 6. Architecture

The feature follows the app's existing pattern: content as data, logic in a pure tested engine, a thin screen.

### 6.1 Units

| File | Responsibility |
|---|---|
| `src/lib/workbench.ts` | **New.** Pure types and the engine: next take-apart step, whether a tap is the right one, reassembly order and checking, Find the part shuffling and scoring. No three.js import. |
| `src/content/workbench/index.ts` | **New.** The appliance registry, `APPLIANCES` keyed by id, in switcher order. |
| `src/content/workbench/iron.ts`, `lamp.ts`, `fan.ts`, `tv.ts`, `control-board.ts` | **New.** One appliance each: parts, shapes, text, take-apart order, questions. |
| `src/interactives/workbench/Workbench.tsx` | **New.** The lab shell: switcher, mode tabs, info panel, keyboard part list, fallback choice, recording. Registered as simId `workbench`. |
| `src/interactives/workbench/Scene3D.tsx` | **New.** Lazy-loaded React wrapper around the canvas: mounts, resizes, disposes, reports taps. |
| `src/interactives/workbench/scene.ts` | **New.** Imperative three.js: renderer, camera, orbit controls, lighting, render-on-demand loop, picking, highlight and outline, explode, see-through, part moves, context loss handling. |
| `src/interactives/workbench/shapes.ts` | **New.** Turns the data shape vocabulary (6.2) into three.js geometry. |
| `src/interactives/workbench/materials.ts` | **New.** The shared material set (6.3). |
| `src/interactives/workbench/SimpleView.tsx` | **New.** The no-3D view (section 9). |
| `src/interactives/registry.ts` | **Modify.** One entry: `workbench: Workbench`. |
| `src/content/labs.ts` | **Modify.** One `STANDALONE` entry for the Workbench. |
| `tests/workbench.test.ts` | **New.** The engine. |
| `tests/workbench-content.test.ts` | **New.** Guards over all appliance data (section 10). |

### 6.2 The appliance data model

```ts
type Vec3 = [number, number, number]

type Shape =
  | { kind: 'box'; size: Vec3; radius?: number }                         // rounded box
  | { kind: 'cylinder'; radiusTop: number; radiusBottom: number; height: number; segments?: number }
  | { kind: 'lathe'; profile: [number, number][]; segments?: number }     // turned parts: knobs, motor cans, spinners
  | { kind: 'extrude'; outline: [number, number][]; depth: number; bevel?: number } // soleplates, shells, boards
  | { kind: 'torus'; radius: number; tube: number }
  | { kind: 'tube'; path: Vec3[]; radius: number }                        // wires, cords, guard rings

interface ShapeInstance {
  shape: Shape
  material: MaterialKey
  position?: Vec3
  rotation?: Vec3   // radians
  scale?: Vec3
}

interface PartTest {
  setting: string   // e.g. "Continuity"
  probes: string    // where the probes go
  healthy: string   // what a healthy part reads
}

interface Part {
  id: string
  name: string
  what: string      // what it is
  does: string      // what it does
  test?: PartTest
  danger?: string   // safety warning; presence marks the part dangerous
  shell?: boolean   // fades in See-through
  base?: boolean    // never removed: the frame the rest is built on (an iron's soleplate, a TV's panel frame)
  explode: Vec3     // direction and distance at Explode = 1
  shapes: ShapeInstance[]
}

interface TakeApartStep {
  id: string
  remove: string[]  // part ids removed in this step; empty only for the safety step
  text: string      // what to do
  why: string       // why
}

interface FindQuestion {
  id: string
  prompt: string
  answer: string    // part id
  reason: string    // one line shown after a wrong first tap
}

interface Appliance {
  id: string
  name: string
  moduleId: string
  teacherReviewed: boolean
  camera: { position: Vec3; target: Vec3 }
  parts: Part[]
  takeApart: TakeApartStep[]   // first step is the safety step
  reassemblyFinish: string     // the last reassembly step's text, naming the power transition
  questions: FindQuestion[]
  fallbackActivity?: string    // id in src/content/activities, when a flat activity exists
}
```

Reassembly is derived, never authored: it is `takeApart` reversed, minus the safety step, followed by `reassemblyFinish`. One source of truth means the two orders cannot drift apart.

### 6.3 Look and materials

- Physically based materials (`MeshStandardMaterial`): brushed steel, chrome, dark and light plastic, rubber, copper, circuit board green, ceramic, glass, and an LED emitter. One shared set, created once.
- Reflections from three.js's `RoomEnvironment`, generated in code. No image files, no HDR download.
- One key light, one fill, the environment, and a soft contact shadow under the appliance drawn as a blurred shape, not a live shadow map.
- The scene background is the Shadow Board surface colour for the current theme. The highlight is the board's paint colour; the danger outline is `--danger`; the "take this next" outline is the plate yellow.
- Target look: a clean product render, not a photograph. The flat iron checkpoint (section 12) is where the teacher judges it.

### 6.4 Rendering and performance

- `three` is added as a dependency (currently 0.186.x) with `@types/three`. Orbit controls come from the package's own addons.
- `Scene3D` is loaded with `React.lazy`, so Vite puts three.js in its own chunk that only the Workbench fetches. The single-file build already sets `inlineDynamicImports`, so it stays one file.
- Render on demand: a frame is drawn only when the camera moves, a part moves or the selection changes. Idle means no GPU work.
- Pixel ratio capped at 2, and at 1.5 when `navigator.deviceMemory` reports 4 GB or less.
- Budget: at most 40,000 triangles per appliance, enforced by a guard test that builds the geometry.
- Geometry is built once per appliance switch and disposed on switch and on unmount.
- WebGL context loss (common when an Android phone backgrounds the app) is handled: rendering stops, and on restore the scene is rebuilt from data.

### 6.5 Accessibility

- Every part is reachable without the canvas: a **part list** beside the view. In Explore, Take apart and Put it back it shows part names. In Find the part it shows numbered buttons ("Part 1" to "Part N") matching numbered markers on the model, so it is completable by keyboard without the list naming the answers.
- The info panel is a live region, so the selected part is announced.
- 44 px targets, visible focus, the app's reduced-motion rules.

## 7. How the engine works

All pure functions in `src/lib/workbench.ts`, unit-tested first.

- `reassemblyOrder(appliance)` returns the derived reassembly steps.
- `nextTakeApart(appliance, removedPartIds)` returns the next step, or null when done.
- `checkTakeApartTap(appliance, removedPartIds, tappedPartId)` returns ok, or not yet with the reason.
- `checkReassemblyTap(appliance, placedPartIds, tappedPartId)` returns ok, or wrong with the reason.
- `findRun(appliance, seed)` returns the questions in a shuffled order. The seed makes it testable; the screen passes a random one per run.
- `scoreFind(answers)` and `scoreReassembly(wrongPicks, steps)` return a score from 0 to 1 and the list of wrong items.

## 8. What is recorded

Two of the four modes write a record, through `recordSim` in `src/lib/store.ts`, never through `localStorage` directly.

| Mode | Record |
|---|---|
| Find the part | `simId: 'workbench'`, `moduleId: 'labs'`, `score` = first-tap correct / questions, `evidence: { appliance, mode: 'find', wrong: [question ids] }` |
| Put it back | `simId: 'workbench'`, `moduleId: 'labs'`, `score` = steps placed right first time / steps, `evidence: { appliance, mode: 'rebuild', wrong: [step ids] }` |

Explore and Take apart write nothing, so the engagement columns count real exercise runs, not browsing.

Success is `evidence.wrong.length === 0`, the same convention `match` and `hotspot` already use, so no new encoding joins the four `CARRY-FORWARD.md` lists. `sims_run` and `sims_distinct` in the class CSV pick these records up with no export change; their codebook wording is already generic and needs none.

## 9. The simple view (fallback)

The Workbench starts in the simple view when a WebGL context cannot be created, or when the student chooses it. A **Use simple view** / **Try 3D** switch is always visible, and the choice is remembered for the session only (in React state, not storage).

- Flat iron and TV: the existing hotspot activity (`fallbackActivity`).
- Rechargeable lamp and control board: the existing match activity.
- Electric fan (no flat activity exists): a readable parts list with each part's name, what it is, what it does and Where to test, plus the take-apart steps as a numbered list. No quiz in this view for the fan.

Fallback activities record under their own simIds as they do today.

## 10. Guard tests

`tests/workbench-content.test.ts`, run over every appliance in the registry. Each is mutation-checked before it is trusted, per `CLAUDE.md`.

1. Every part id is unique within its appliance; every id named in `takeApart`, `questions` and `fallbackActivity` resolves.
2. Every part without `base` appears in exactly one take-apart step; every `base` part appears in none; each appliance has at least one base part.
3. The first take-apart step removes nothing and its text starts with the unplug instruction; the reassembly finish names restoring the supply.
4. Every question's answer is a distinct part; no question's prompt contains its answer part's name or id.
5. The answer order of the authored questions is not the order the parts are listed in, forwards or backwards (the pool-order tell from `tests/activities.test.ts`).
6. No part text or question uses the words "fail", "fails", "failed", "faulty" or "symptom", so the Workbench cannot become a symptom-to-part lookup for the fault labs.
7. Only parts with `danger` set are drawn with the danger outline. The lamp, fan, TV and control board each have at least one danger part, pinned by appliance id so a model rebuilt without one fails.
8. Every `test.setting` is one of: Resistance, Continuity, Diode, DC volts, Capacitance. The first four are the multimeter trainer's modes; Capacitance is the setting Module 3 and the fan fault lab already use for the run capacitor.
9. Triangle count per appliance is at most 40,000 (geometry built in the test with three.js in Node).
10. No em dash or en dash in any string.

`tests/registry.test.tsx` continues to hold the Labs gallery: the new standalone lab is reachable, and its card names no part.

## 11. Safety and accuracy

Part descriptions and test readings are technical content students act on near mains voltage. Each appliance carries `teacherReviewed: false` and the Workbench shows the same "Not yet reviewed" caution banner the modules show, until the teacher sets it to true. Every Where to test entry is an unpowered measurement, and any appliance with a charge-holding capacitor names discharging it in the safety step, matching the M1 procedure.

## 12. Build order

1. Engine, types and guard tests (no 3D).
2. Viewer core with the flat iron: rotate, zoom, tap, Explore panel, see-through, explode.
3. Take apart, Find the part, Put it back, danger outline and Where to test, all on the iron.
4. Simple view, Labs registration, recording, offline check, and a size check on the APK and the single HTML file.
5. **Checkpoint: stop and show the teacher the flat iron** in screenshots and live. Changes to the look are made here.
6. Rechargeable lamp and electric fan.
7. Television and control board.
8. Final checks: full review, a throttled-CPU phone profile run, and doc updates (`docs/DESIGN.md`, `docs/PRODUCT.md`, the parent spec's section 6.5, `CLAUDE.md`, `STATUS.md`, `CARRY-FORWARD.md`, `docs/RESEARCH-CONTEXT.md`).

## 13. Testing

- **Engine and content:** Vitest, written first. Guard tests mutation-checked.
- **Screen:** not unit-tested, per the project's rule. Driven in a real browser: every mode on every appliance, at 390 px and 1440 px, light and dark, plus a run with the CPU throttled to stand in for a budget phone. WebGL works in headless Chromium through its software renderer.
- **Builds:** `npm run verify:offline` must pass with the new chunk precached; `npm run build:file` must still produce one file; the APK must build and its size is reported.

## 14. Risks

1. **Realism.** The models will read as clean product renders. The checkpoint in step 5 exists so the look is approved on one appliance before it is repeated on four.
2. **Accuracy.** Five appliances of technical text. Mitigated by authoring from the module lessons and by the `teacherReviewed` flag.
3. **Weak phones.** Mitigated by lazy loading, render on demand, the triangle budget, the pixel ratio cap and the simple view.
4. **Size.** About 150 KB more (compressed) the first time the Workbench is opened on the website; the APK and single HTML file each grow by about 200 KB.

## 15. Not in this version

- Embedding the Workbench in lessons. Designed for (a lesson block `{ kind: 'interactive', simId: 'workbench', config: { appliance: 'iron' } }` will open straight on that appliance), not built.
- CCTV camera, amplifier and fire alarm devices. One data file each when wanted.
- Free drag-apart in any order, AR, sound.
