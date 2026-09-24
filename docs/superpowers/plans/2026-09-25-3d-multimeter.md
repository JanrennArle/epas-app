# 3D Multimeter Lab (Stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the fixed five-part Multimeter Trainer with a 3D DT-9205A digital multimeter lab: generated component samples the student measures and diagnoses, a practice mode, a free look, and an analog-meter reading practice. It is used in Labs and in both Module 1 lessons.

**Architecture:** Four pure engines in `src/lib/` hold all behaviour and scoring: `meter.ts` (the meter), `samples.ts` (parts and the seeded generator), `bench.ts` (a graded run), `analog.ts` (analog reading). Two small pure helpers sit beside them: `meterInput.ts` (tap-to-clip) and `meterHints.ts` (practice hints). The 3D view in `src/interactives/meter/` reuses the Workbench's shape vocabulary and materials. It draws what the engines say and is lazy-loaded, with a flat fallback that drives the same engines.

**Tech Stack:** React 19, TypeScript strict, Vite, Vitest (jsdom), three.js 0.186 (already a dependency), existing Workbench `shapes.ts` and `materials.ts`.

**Spec:** `docs/superpowers/specs/2026-09-25-3d-multimeter-design.md`. Read it before any task. Where this plan corrects the spec (listed under "Spec corrections"), the plan wins and the task that makes the correction edits the spec text to match.

## Global Constraints

- No em dashes (U+2014) or en dashes (U+2013) in any user-visible string, test name a student could see, or doc written for this plan. Guard with `new RegExp('[\\u2013\\u2014]')`, never a literal dash inside a regex.
- Red (`--danger`) is reserved for safety hazards. The only safety red on the lab screen is the safety callout. Real object colours are the only other reds: the red probe lead and the red resistor band. They are not the `--danger` token and are never used for emphasis, errors or wrong answers.
- No fetched assets, no image files, no audio files. Textures (display, dial legends, printed markings) are drawn on canvases in code; the buzzer tone is generated with the Web Audio API.
- Persistence only through `src/lib/store.ts` (`recordSim`). No `localStorage` anywhere else.
- Engines under `src/lib/` import nothing from three.js, React or the DOM. They are total: every input returns a value, and a throw is only for programmer error (picking from an empty list).
- TypeScript runs `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`. Handle `T | undefined` rather than asserting past it where a sensible default exists.
- three.js is imported only under `src/interactives/workbench/` and `src/interactives/meter/`, and the meter's 3D is loaded with `React.lazy` so its code is a separate chunk.
- Records keep `simId: 'multimeter'`. Every new record carries `evidence.version: 2` and `evidence.mode`. Success is `evidence.wrong.length === 0`.
- Triangle budgets: 30,000 for the meter and its leads, 5,000 per part model.
- **Mutation-check every guard** before believing it: put the defect in, watch the test fail, put the code back, and say in the task report what failed.
- Commit on the branch `feat/3d-multimeter` only. Never push. Never stage anything under `android/` (two line-ending-only gradle edits live there); use `git add <explicit paths>`, never `-a` or `git add .`.
- End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Browser checks use the `epas-dev` config in `.claude/launch.json` (http://localhost:5173). The lab is at `#/labs/multimeter`. A consent screen may appear first: choose "Use the app without taking part".

## Spec corrections (the plan wins; the named task edits the spec)

1. **Section 5.1 example (Task 1).** 4.7 kΩ reads `0.005` on 2M and `0.00` on 20M, not `.004` on 20M. A leading zero is always shown.
2. **Section 5.3 wrong jack (Task 1).** With the red plug in mA or 20A on Ω or diode, the display reads `1` (no circuit through the Ω input), and on volts it reads zero. The mistake is still recorded.
3. **Section 6.1 ceramics (Task 2).** Ceramic values run from 100 pF (`101`) to 100 nF (`104`), not from 10 pF, so every ceramic reads clearly above zero on the 2 nF range.
4. **Section 6.1 resistors (Task 2).** 1% (5-band) resistors are drawn only from 100 Ω up. Below 100 Ω a 1% offset is smaller than one count on the 200 Ω range, so a good part would read exactly its marking and the "copy the marking" strategy would score.
5. **Section 6.3 LEDs (Task 2).** The DT-9205A diode position shows at most 1.999 V, so a 2.2 V LED would read `1` exactly like an open one. The lab's LEDs are red 1.60 to 1.85 V and green or yellow 1.75 to 1.95 V; the table in 6.3 is edited to say so and why.
6. **Section 6.4 charge (Task 2).** Charge is independent of the fault among the conditions that can physically hold one (good, leaky, lost capacitance). Open and shorted capacitors never arrive charged. The charge is visible only on a DC volts measurement, which is legitimate evidence, never on the model.
7. **Section 8.1 reading point (Task 3).** The typed reading must match the display on the **best range** for a suitable function (the lowest range that is not over range), and the student must actually have seen that display. Matching any range would let a student who measured on a coarse range type the marked value and score.

---

## File structure

| File | Responsibility |
|---|---|
| `src/lib/meter.ts` | DT-9205A: dial table, display formatting, jacks, probe paths, buzzer, Cx slot, charge, mistakes |
| `src/lib/samples.ts` | part kinds, values, markings (colour bands, ceramic codes), faults, `makeSample`, `generateRun`, `deviceOf`, `lookOf` |
| `src/lib/bench.ts` | graded run: display log, reading check, scoring, mistakes, record evidence |
| `src/lib/analog.ts` | analog ranges and scales, needle fraction, half-division tolerance, run generation, checking, explanations |
| `src/lib/meterInput.ts` | tap-to-clip state machine: pick ids to meter changes |
| `src/lib/meterHints.ts` | practice hint text from the meter state; never judges the part |
| `src/content/meter.ts` | Free look copy for every control and part kind, the safety callout text |
| `src/interactives/meter/model.ts` | the DT-9205A 3D model as shape data, jack and dial geometry |
| `src/interactives/meter/parts.ts` | one model builder per part kind, from `PartLook` only |
| `src/interactives/meter/textures.ts` | canvas textures: display, dial legend, face print, part print |
| `src/interactives/meter/scene.ts` | three.js scene: render on demand, orbit, picking, leads, textures |
| `src/interactives/meter/Scene3D.tsx` | lazy React wrapper around the scene |
| `src/interactives/meter/MeterLab.tsx` | the screen: modes, presets, answer panel, results, recording |
| `src/interactives/meter/ControlList.tsx` | button list that does everything the scene does |
| `src/interactives/meter/FlatMeter.tsx` | the flat fallback drawing of meter and part |
| `src/interactives/meter/AnalogFace.tsx` | the drawn YX-360TRn face |
| `src/interactives/meter/AnalogMode.tsx` | the analog reading run |
| Removed | `src/interactives/MultimeterTrainer.tsx`, `src/lib/measure.ts`, `tests/measure.test.ts` |

Tests: `tests/meter.test.ts`, `tests/meter-samples.test.ts` (guard suite), `tests/meter-bench.test.ts` (guard suite), `tests/analog.test.ts` (guard suite), `tests/meter-input.test.ts`, `tests/meter-hints.test.ts`, `tests/meter-models.test.ts` (guard suite), `tests/analog-face.test.tsx` (guard suite).

---

### Task 1: The meter engine

**Files:**
- Create: `src/lib/meter.ts`
- Test: `tests/meter.test.ts`
- Modify: `docs/superpowers/specs/2026-09-25-3d-multimeter-design.md` (spec corrections 1 and 2)

**Interfaces:**
- Consumes: nothing.
- Produces (exact names later tasks use):
  - `type Jack = 'COM' | 'VOhm' | 'mA' | '20A'`
  - `type MeterFn = 'off' | 'dcv' | 'acv' | 'dca' | 'ohm' | 'diode' | 'cap' | 'hfe'`
  - `interface DialPosition { id; fn; label; full; res; maxCount; unit; unitScale; decimals }`
  - `const DIAL: readonly DialPosition[]`, `dialPosition(id): DialPosition | undefined`, `stepDial(id, dir: 1 | -1): string`
  - `interface Path { ohms; drop: number | null; farads; volts; glows }`, `const OPEN: Path`
  - `interface Device { leads: string[]; path(from, to): Path }`
  - `interface ProbeState { jack: Jack | null; clip: string | null }`
  - `interface MeterState { power: boolean; dial: string; red: ProbeState; black: ProbeState; cx: boolean }`
  - `interface Display { text; unit; overload; beep; glow; unstable; settled }`
  - `type MeterMistake = 'wrong-jack' | 'charged-measure'`
  - `read(m, d: Device | null, t: number): Display` (t is seconds since the probes met the part)
  - `mistakes(m, d): MeterMistake[]`, `probesOn(m, d): boolean`, `jacksRight(m, pos): boolean`
  - `bestRange(fn, value): DialPosition | null`, `climbSeconds(farads): number`, `CHARGE_THRESHOLD`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/meter.test.ts
import { DIAL, OPEN, bestRange, climbSeconds, dialPosition, mistakes, read, stepDial } from '../src/lib/meter'
import type { Device, MeterState, Path } from '../src/lib/meter'

const path = (p: Partial<Path>): Path => ({ ...OPEN, ...p })
/** A two-lead part whose path is the same both ways, except a junction a to b. */
function device(p: Partial<Path>, junction?: { drop: number; glows?: boolean }): Device {
  return {
    leads: ['a', 'b'],
    path(from, to) {
      if (from === to || !['a', 'b'].includes(from) || !['a', 'b'].includes(to)) return OPEN
      const volts = p.volts ? (from === 'a' ? p.volts : -p.volts) : 0
      const j = from === 'a' ? junction : undefined
      return path({ ...p, volts, drop: j ? j.drop : null, glows: j?.glows ?? false })
    },
  }
}
const on = (dial: string, over: Partial<MeterState> = {}): MeterState => ({
  power: true, dial, red: { jack: 'VOhm', clip: 'a' }, black: { jack: 'COM', clip: 'b' }, cx: false, ...over,
})

describe('the display', () => {
  const r = device({ ohms: 4700 })
  it('shows each range at its own resolution, with a leading zero', () => {
    expect(read(on('ohm-20k'), r, 0)).toMatchObject({ text: '4.70', unit: 'kΩ', overload: false })
    expect(read(on('ohm-200k'), r, 0).text).toBe('4.7')
    expect(read(on('ohm-2M'), r, 0)).toMatchObject({ text: '0.005', unit: 'MΩ' })
    expect(read(on('ohm-20M'), r, 0).text).toBe('0.00')
  })
  it('shows a lone 1 over range', () => {
    expect(read(on('ohm-2k'), r, 0)).toMatchObject({ text: '1', overload: true })
    expect(read(on('ohm-200'), device({}), 0)).toMatchObject({ text: '1', overload: true })
  })
  it('is blank when off', () => {
    expect(read(on('off'), r, 0).text).toBe('')
    expect(read({ ...on('ohm-20k'), power: false }, r, 0).text).toBe('')
  })
  it('caps the 1000 V range at 1000', () => {
    expect(read(on('dcv-1000'), device({ volts: 1000 }), 0).text).toBe('1000')
    expect(read(on('dcv-1000'), device({ volts: 1001 }), 0).overload).toBe(true)
  })
})

describe('probes and jacks', () => {
  it('reads nothing through the wrong jack and records the mistake', () => {
    const m = on('ohm-20k', { red: { jack: 'mA', clip: 'a' } })
    expect(read(m, device({ ohms: 4700 }), 0).text).toBe('1')
    expect(mistakes(m, device({ ohms: 4700 }))).toEqual(['wrong-jack'])
  })
  it('records no jack mistake while the probes are off the part', () => {
    expect(mistakes(on('ohm-20k', { red: { jack: 'mA', clip: null } }), device({ ohms: 1 }))).toEqual([])
  })
  it('reads open with a probe unclipped or both on one lead', () => {
    expect(read(on('ohm-200', { red: { jack: 'VOhm', clip: null } }), device({ ohms: 10 }), 0).overload).toBe(true)
    expect(read(on('ohm-200', { red: { jack: 'VOhm', clip: 'b' } }), device({ ohms: 10 }), 0).overload).toBe(true)
  })
})

describe('diode and buzzer', () => {
  const d = device({}, { drop: 0.621 })
  it('shows the drop only with red on the anode', () => {
    expect(read(on('diode'), d, 0)).toMatchObject({ text: '0.621', unit: 'V' })
    expect(read(on('diode', { red: { jack: 'VOhm', clip: 'b' }, black: { jack: 'COM', clip: 'a' } }), d, 0).overload).toBe(true)
  })
  it('lights an LED forward', () => {
    expect(read(on('diode'), device({}, { drop: 1.8, glows: true }), 0).glow).toBe(true)
  })
  it('beeps below 50 ohms and not above', () => {
    expect(read(on('diode'), device({ ohms: 10 }), 0)).toMatchObject({ beep: true, text: '0.010' })
    expect(read(on('diode'), device({ ohms: 220 }), 0)).toMatchObject({ beep: false, text: '0.220' })
  })
})

describe('capacitors', () => {
  it('reads capacitance only in the Cx slot', () => {
    const c = device({ farads: 100e-6 })
    expect(read(on('cap-200u', { cx: true }), c, 0)).toMatchObject({ text: '100.0', unit: 'µF' })
    expect(read(on('cap-200u'), c, 0).text).toBe('0.0')
  })
  it('climbs on ohms and ends over range when good, at the leak when leaky', () => {
    const good = device({ farads: 100e-6 })
    const T = climbSeconds(100e-6)
    expect(read(on('ohm-200k'), good, T / 2).settled).toBe(false)
    expect(read(on('ohm-200k'), good, T)).toMatchObject({ overload: true, settled: true })
    expect(read(on('ohm-200k'), device({ farads: 100e-6, ohms: 47000 }), T).text).toBe('47.0')
  })
  it('wanders and records a mistake when charged', () => {
    const charged = device({ farads: 100e-6, volts: 12 })
    expect(read(on('ohm-20k'), charged, 1)).toMatchObject({ unstable: true, settled: false })
    expect(mistakes(on('ohm-20k'), charged)).toEqual(['charged-measure'])
    expect(mistakes(on('cap-200u', { cx: true }), charged)).toEqual(['charged-measure'])
  })
  it('shows the charge on DC volts, signed by probe direction', () => {
    const charged = device({ volts: 12.34 })
    expect(read(on('dcv-20'), charged, 0).text).toBe('12.34')
    expect(read(on('dcv-20', { red: { jack: 'VOhm', clip: 'b' }, black: { jack: 'COM', clip: 'a' } }), charged, 0).text).toBe('-12.34')
  })
})

describe('the dial', () => {
  it('steps and wraps', () => {
    expect(stepDial('off', -1)).toBe(DIAL[DIAL.length - 1]!.id)
    expect(stepDial(DIAL[DIAL.length - 1]!.id, 1)).toBe('off')
  })
  it('knows every position it lists', () => {
    for (const p of DIAL) expect(dialPosition(p.id)).toBe(p)
  })
  it('finds the best range', () => {
    expect(bestRange('ohm', 4700)?.id).toBe('ohm-20k')
    expect(bestRange('ohm', Infinity)).toBeNull()
    expect(bestRange('cap', 100e-9)?.id).toBe('cap-200n')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/meter.test.ts`
Expected: FAIL, cannot resolve `../src/lib/meter`.

- [ ] **Step 3: Implement**

```ts
// src/lib/meter.ts
/**
 * The DT-9205A digital multimeter: dial, ranges, the 3½ digit display, jacks,
 * probe polarity, the buzzer and the Cx slot. Pure and total. It knows
 * nothing about part kinds: a part reaches it as a Device, the electrical
 * view between its leads, so later stages add parts without touching this.
 */

export type Jack = 'COM' | 'VOhm' | 'mA' | '20A'
export type MeterFn = 'off' | 'dcv' | 'acv' | 'dca' | 'ohm' | 'diode' | 'cap' | 'hfe'

export interface DialPosition {
  id: string
  fn: MeterFn
  /** The legend printed at this position on the dial. */
  label: string
  /** Full scale in base units (V, A, ohms, farads); 0 where there is no range. */
  full: number
  /** One count, in base units. */
  res: number
  /** The highest count the display shows before it reads over range. */
  maxCount: number
  /** The unit annunciator. */
  unit: string
  /** Base units per displayed unit (1000 for kilohms). */
  unitScale: number
  decimals: number
}

function p(id: string, fn: MeterFn, label: string, full: number, res: number, unit: string, unitScale: number, decimals: number, maxCount = 1999): DialPosition {
  return { id, fn, label, full, res, maxCount, unit, unitScale, decimals }
}

/** In dial order, clockwise from OFF. */
export const DIAL: readonly DialPosition[] = [
  p('off', 'off', 'OFF', 0, 1, '', 1, 0),
  p('dcv-1000', 'dcv', '1000', 1000, 1, 'V', 1, 0, 1000),
  p('dcv-200', 'dcv', '200', 200, 0.1, 'V', 1, 1),
  p('dcv-20', 'dcv', '20', 20, 0.01, 'V', 1, 2),
  p('dcv-2', 'dcv', '2', 2, 0.001, 'V', 1, 3),
  p('dcv-200m', 'dcv', '200m', 0.2, 0.0001, 'mV', 0.001, 1),
  p('acv-700', 'acv', '700', 700, 1, 'V', 1, 0, 700),
  p('acv-200', 'acv', '200', 200, 0.1, 'V', 1, 1),
  p('acv-20', 'acv', '20', 20, 0.01, 'V', 1, 2),
  p('acv-2', 'acv', '2', 2, 0.001, 'V', 1, 3),
  p('hfe', 'hfe', 'hFE', 0, 1, '', 1, 0, 1000),
  p('diode', 'diode', 'diode', 2, 0.001, 'V', 1, 3),
  p('ohm-200', 'ohm', '200', 200, 0.1, 'Ω', 1, 1),
  p('ohm-2k', 'ohm', '2k', 2e3, 1, 'kΩ', 1e3, 3),
  p('ohm-20k', 'ohm', '20k', 2e4, 10, 'kΩ', 1e3, 2),
  p('ohm-200k', 'ohm', '200k', 2e5, 100, 'kΩ', 1e3, 1),
  p('ohm-2M', 'ohm', '2M', 2e6, 1e3, 'MΩ', 1e6, 3),
  p('ohm-20M', 'ohm', '20M', 2e7, 1e4, 'MΩ', 1e6, 2),
  p('ohm-200M', 'ohm', '200M', 2e8, 1e5, 'MΩ', 1e6, 1),
  p('cap-2n', 'cap', '2n', 2e-9, 1e-12, 'nF', 1e-9, 3),
  p('cap-20n', 'cap', '20n', 2e-8, 1e-11, 'nF', 1e-9, 2),
  p('cap-200n', 'cap', '200n', 2e-7, 1e-10, 'nF', 1e-9, 1),
  p('cap-2u', 'cap', '2µ', 2e-6, 1e-9, 'µF', 1e-6, 3),
  p('cap-20u', 'cap', '20µ', 2e-5, 1e-8, 'µF', 1e-6, 2),
  p('cap-200u', 'cap', '200µ', 2e-4, 1e-7, 'µF', 1e-6, 1),
  p('dca-2m', 'dca', '2m', 0.002, 1e-6, 'mA', 1e-3, 3),
  p('dca-20m', 'dca', '20m', 0.02, 1e-5, 'mA', 1e-3, 2),
  p('dca-200m', 'dca', '200m', 0.2, 1e-4, 'mA', 1e-3, 1),
  p('dca-20A', 'dca', '20A', 20, 0.01, 'A', 1, 2),
]

export function dialPosition(id: string): DialPosition | undefined {
  return DIAL.find(d => d.id === id)
}

export function stepDial(id: string, dir: 1 | -1): string {
  const n = DIAL.length
  const i = Math.max(0, DIAL.findIndex(d => d.id === id))
  return DIAL[(i + dir + n) % n]?.id ?? 'off'
}

/** The electrical path from one lead to another: red on `from`, black on `to`. */
export interface Path {
  /** Ohms; Infinity when no current can flow. */
  ohms: number
  /** Forward drop in volts when a junction conducts from `from` to `to`; null otherwise. */
  drop: number | null
  farads: number
  /** Volts on `from` relative to `to` (a charged capacitor). */
  volts: number
  /** An LED on this path lights on the diode test. */
  glows: boolean
}

export const OPEN: Path = { ohms: Infinity, drop: null, farads: 0, volts: 0, glows: false }

export interface Device {
  leads: string[]
  path(from: string, to: string): Path
}

export interface ProbeState { jack: Jack | null; clip: string | null }

export interface MeterState {
  power: boolean
  dial: string
  red: ProbeState
  black: ProbeState
  /** The part's leads are in the Cx slot. */
  cx: boolean
}

export interface Display {
  /** '' when blank; '1' when over range. */
  text: string
  unit: string
  overload: boolean
  beep: boolean
  glow: boolean
  /** A charged capacitor under Ω or capacitance: the digits wander and mean nothing. */
  unstable: boolean
  /** The digits have stopped moving. */
  settled: boolean
}

export type MeterMistake = 'wrong-jack' | 'charged-measure'

/** Above this, a capacitor is charged enough to spoil an Ω or capacitance reading. */
export const CHARGE_THRESHOLD = 0.05

/** How long an Ω reading takes to climb across a capacitor of this size. */
export function climbSeconds(farads: number): number {
  return Math.min(3, farads * 2e4)
}

const BLANK: Display = { text: '', unit: '', overload: false, beep: false, glow: false, unstable: false, settled: true }

function format(pos: DialPosition, value: number): { text: string; overload: boolean } {
  if (!Number.isFinite(value)) return { text: '1', overload: true }
  const count = Math.round(Math.abs(value) / pos.res)
  if (count > pos.maxCount) return { text: '1', overload: true }
  const text = ((count * pos.res) / pos.unitScale).toFixed(pos.decimals)
  return { text: value < 0 && count > 0 ? `-${text}` : text, overload: false }
}

/** The lowest range of a function that shows this value without going over. */
export function bestRange(fn: MeterFn, value: number): DialPosition | null {
  if (!Number.isFinite(value)) return null
  const ranges = DIAL.filter(d => d.fn === fn).sort((a, b) => a.full - b.full)
  return ranges.find(d => Math.round(Math.abs(value) / d.res) <= d.maxCount) ?? null
}

export function probesOn(m: MeterState, d: Device | null): boolean {
  const r = m.red.clip
  const b = m.black.clip
  return !!d && r !== null && b !== null && r !== b && d.leads.includes(r) && d.leads.includes(b)
}

export function jacksRight(m: MeterState, pos: DialPosition): boolean {
  if (m.black.jack !== 'COM') return false
  if (pos.fn === 'dca') return m.red.jack === (pos.id === 'dca-20A' ? '20A' : 'mA')
  return m.red.jack === 'VOhm'
}

function probePath(m: MeterState, d: Device | null): Path {
  const r = m.red.clip
  const b = m.black.clip
  return d && r !== null && b !== null ? d.path(r, b) : OPEN
}

function slotPath(d: Device | null): Path {
  const [a, b] = d?.leads ?? []
  return d && a !== undefined && b !== undefined ? d.path(a, b) : OPEN
}

/** Digits a charged capacitor makes the meter show: moving, negative, meaningless. */
function wander(pos: DialPosition, t: number): Display {
  const count = Math.floor((t * 997) % pos.maxCount)
  const text = ((count * pos.res) / pos.unitScale).toFixed(pos.decimals)
  return { text: `-${text}`, unit: pos.unit, overload: false, beep: false, glow: false, unstable: true, settled: false }
}

export function read(m: MeterState, d: Device | null, t: number): Display {
  const pos = dialPosition(m.dial)
  if (!m.power || !pos || pos.fn === 'off') return BLANK
  const show = (value: number, extra: Partial<Display> = {}): Display => ({
    ...BLANK, unit: pos.unit, ...format(pos, value), ...extra,
  })
  if (pos.fn === 'hfe') return show(0)
  if (pos.fn === 'cap') {
    if (!m.cx || !d) return show(0)
    const sp = slotPath(d)
    if (Math.abs(sp.volts) > CHARGE_THRESHOLD) return wander(pos, t)
    return show(sp.farads)
  }
  const live = !m.cx && probesOn(m, d) && jacksRight(m, pos)
  const path = live ? probePath(m, d) : OPEN
  switch (pos.fn) {
    case 'dcv':
      return show(path.volts)
    case 'acv':
    case 'dca':
      return show(0)
    case 'ohm': {
      if (Math.abs(path.volts) > CHARGE_THRESHOLD) return wander(pos, t)
      const T = path.farads > 0 ? climbSeconds(path.farads) : 0
      if (t < T) {
        const target = Number.isFinite(path.ohms) ? path.ohms : pos.full * 1.2
        return show(target * (t / T), { settled: false })
      }
      return show(path.ohms)
    }
    case 'diode':
      if (path.drop !== null) return show(path.drop, { glow: path.glows })
      if (Number.isFinite(path.ohms)) return show(path.ohms * 1e-3, { beep: path.ohms < 50 })
      return show(Infinity)
  }
}

export function mistakes(m: MeterState, d: Device | null): MeterMistake[] {
  const pos = dialPosition(m.dial)
  if (!m.power || !pos || !d || pos.fn === 'off' || pos.fn === 'hfe') return []
  if (pos.fn === 'cap') {
    return m.cx && Math.abs(slotPath(d).volts) > CHARGE_THRESHOLD ? ['charged-measure'] : []
  }
  if (m.cx || !probesOn(m, d)) return []
  if (!jacksRight(m, pos)) return ['wrong-jack']
  if (pos.fn === 'ohm' && Math.abs(probePath(m, d).volts) > CHARGE_THRESHOLD) return ['charged-measure']
  return []
}
```

If TypeScript reports that `read` does not return on every path, add `return BLANK` after the switch.

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/meter.test.ts` then `npx tsc -b`
Expected: PASS, tsc exits 0.

- [ ] **Step 5: Correct the spec (corrections 1 and 2)**

In section 5.1 replace "`1` on 2k, and `.004` on 20M" with "`1` on 2k, `0.005` on 2M and `0.00` on 20M; a leading zero is always shown". In section 5.3 replace the first bullet with: "Red in mA or 20A while on Ω or diode: the display reads `1`, because no Ω circuit runs through those jacks; on volts it reads zero. Either way the engine notes a **wrong jack** mistake."

- [ ] **Step 6: Commit**

```bash
git add src/lib/meter.ts tests/meter.test.ts docs/superpowers/specs/2026-09-25-3d-multimeter-design.md
git commit -m "feat: the DT-9205A meter engine

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Samples, markings and the generator

**Files:**
- Create: `src/lib/samples.ts`
- Test: `tests/meter-samples.test.ts` (a guard suite)
- Modify: the spec (corrections 3 to 6)

**Interfaces:**
- Consumes: `OPEN`, `bestRange`, `Device` from `src/lib/meter.ts`.
- Produces:
  - `type PartKind = 'resistor' | 'electrolytic' | 'ceramic' | 'rectifier' | 'signal-diode' | 'led' | 'fuse'`
  - `type Family = 'resistor' | 'capacitor' | 'diode' | 'led' | 'fuse'`, `FAMILY_OF: Record<PartKind, Family>`
  - `type Fault = 'good' | 'open' | 'shorted' | 'leaky' | 'drifted' | 'lost-capacitance'`
  - `CONDITIONS: Record<PartKind, readonly Fault[]>`, `FAULT_ORDER`, `FAULT_LABEL`, `KIND_LABEL`, `KINDS`
  - `VALUES`, `VARIANTS`, `variantAllowed(kind, nominal, variant)`, `valueLabel(kind, nominal)`
  - `type BandColour`, `type LedColour`, `type Marking`
  - `resistorBands(ohms, tolerance)`, `decodeBands(bands)`, `ceramicCode(farads, letter)`, `decodeCeramic(text)`
  - `interface SampleSpec { kind; nominal; variant; fault }`, `interface Sample extends SampleSpec { id; tolerance; marking; actual: { ohms; farads; drop: number | null }; charge }`
  - `makeSample(id, spec, seed): Sample`, `generateRun(seed, size: 5 | 8): Sample[]`, `isBalanced(specs): boolean`
  - `LEADS: Record<PartKind, readonly string[]>`, `deviceOf(sample, discharged): Device`
  - `interface PartLook { kind; variant; marking; blownGlass: boolean }`, `lookOf(sample): PartLook`
  - `mulberry32(seed)` (exported for `analog.ts` and tests)

- [ ] **Step 1: Write the failing tests**

```ts
// tests/meter-samples.test.ts
import {
  CONDITIONS, FAMILY_OF, KINDS, VALUES, VARIANTS, ceramicCode, decodeBands, decodeCeramic, deviceOf,
  generateRun, isBalanced, lookOf, makeSample, resistorBands, variantAllowed,
} from '../src/lib/samples'
import type { Fault, Sample } from '../src/lib/samples'
import { bestRange } from '../src/lib/meter'

const SEEDS = Array.from({ length: 3000 }, (_, i) => i * 7919 + 1)

describe('markings', () => {
  it('reads the colour code the way the lesson teaches it', () => {
    expect(resistorBands(4700, 0.05)).toEqual(['yellow', 'violet', 'red', 'gold'])
    expect(resistorBands(4700, 0.01)).toEqual(['yellow', 'violet', 'black', 'brown', 'brown'])
    expect(resistorBands(10, 0.05)).toEqual(['brown', 'black', 'black', 'gold'])
    expect(resistorBands(1e6, 0.05)).toEqual(['brown', 'black', 'green', 'gold'])
  })
  it('decodes every band set it can make back to its value', () => {
    for (const ohms of VALUES.resistor) for (const tol of [0.05, 0.01]) {
      if (tol === 0.01 && !variantAllowed('resistor', ohms, '5-band')) continue
      const back = decodeBands(resistorBands(ohms, tol))
      expect(back?.ohms, `${ohms}`).toBeCloseTo(ohms, 6)
      expect(back?.tolerance).toBe(tol)
    }
  })
  it('codes and decodes every ceramic value', () => {
    expect(ceramicCode(100e-9, 'K')).toBe('104K')
    expect(ceramicCode(100e-12, 'J')).toBe('101J')
    for (const f of VALUES.ceramic) expect(decodeCeramic(ceramicCode(f, 'M'))?.farads).toBeCloseTo(f, 15)
  })
})

describe('the generator', () => {
  it('is deterministic per seed', () => {
    expect(generateRun(42, 8)).toEqual(generateRun(42, 8))
  })
  it('keeps every run balanced, for both sizes', () => {
    for (const s of SEEDS) for (const size of [5, 8] as const) {
      const run = generateRun(s, size)
      expect(run.map(x => x.id)).toEqual(Array.from({ length: size }, (_, i) => `S${i + 1}`))
      expect(isBalanced(run), `seed ${s} size ${size}`).toBe(true)
    }
  })
  it('does not tie faults to positions', () => {
    const faulty = Array(8).fill(0)
    for (const s of SEEDS) generateRun(s, 8).forEach((x, i) => { if (x.fault !== 'good') faulty[i]++ })
    for (const n of faulty) expect(n / SEEDS.length).toBeGreaterThan(0.4)
    for (const n of faulty) expect(n / SEEDS.length).toBeLessThan(0.6)
  })
  it('only uses faults each kind can have, and variants each value allows', () => {
    for (const s of SEEDS.slice(0, 500)) for (const x of generateRun(s, 8)) {
      expect(CONDITIONS[x.kind]).toContain(x.fault)
      expect(variantAllowed(x.kind, x.nominal, x.variant)).toBe(true)
    }
  })
})

/** Every kind, value, variant and condition, made with a few seeds. */
function everySample(): Sample[] {
  const out: Sample[] = []
  for (const kind of KINDS) for (const nominal of VALUES[kind]) for (const variant of VARIANTS[kind]) {
    if (!variantAllowed(kind, nominal, variant)) continue
    for (const fault of CONDITIONS[kind]) for (const seed of [1, 2, 3]) out.push(makeSample('S1', { kind, nominal, variant, fault }, seed))
  }
  return out
}

describe('no borderline items', () => {
  const all = everySample()
  it('keeps good parts inside half their tolerance, and faulty ones well outside', () => {
    for (const s of all) {
      if (s.kind === 'resistor' && s.fault === 'good') expect(Math.abs(s.actual.ohms / s.nominal - 1)).toBeLessThanOrEqual(s.tolerance / 2 + 1e-9)
      if (s.kind === 'resistor' && s.fault === 'drifted') expect(s.actual.ohms / s.nominal).toBeGreaterThanOrEqual(1.3)
      if (FAMILY_OF[s.kind] === 'capacitor' && s.fault === 'good') expect(Math.abs(s.actual.farads / s.nominal - 1)).toBeLessThanOrEqual(s.tolerance / 2 + 1e-9)
      if (s.fault === 'lost-capacitance') expect(s.actual.farads / s.nominal).toBeLessThanOrEqual(0.6)
      if (s.fault === 'leaky') { expect(s.actual.ohms).toBeGreaterThanOrEqual(1e3); expect(s.actual.ohms).toBeLessThanOrEqual(1e5) }
    }
  })
  it('never lets a good part read exactly its marking on its best range', () => {
    for (const s of all) {
      if (s.fault !== 'good') continue
      const fn = s.kind === 'resistor' ? 'ohm' : FAMILY_OF[s.kind] === 'capacitor' ? 'cap' : null
      if (!fn) continue
      const value = fn === 'ohm' ? s.actual.ohms : s.actual.farads
      const pos = bestRange(fn, value)
      expect(pos).not.toBeNull()
      expect(Math.round(value / pos!.res), `${s.kind} ${s.nominal}`).not.toBe(Math.round(s.nominal / pos!.res))
    }
  })
  it('keeps every diode and LED drop on the diode range', () => {
    for (const s of all) if (s.actual.drop !== null) expect(s.actual.drop).toBeLessThan(1.999)
  })
})

describe('charge', () => {
  it('only electrolytics that can hold one arrive charged', () => {
    for (const s of everySample()) {
      if (s.charge > 0) expect(s.kind).toBe('electrolytic')
      if (s.fault === 'open' || s.fault === 'shorted') expect(s.charge).toBe(0)
    }
  })
  it('is independent of the fault among those that can hold it', () => {
    const rate = (fault: Fault) => {
      const xs = SEEDS.map(seed => makeSample('S1', { kind: 'electrolytic', nominal: 100e-6, variant: '25V', fault }, seed))
      return xs.filter(x => x.charge > 0).length / xs.length
    }
    const rates = (['good', 'leaky', 'lost-capacitance'] as const).map(rate)
    for (const r of rates) expect(Math.abs(r - rates[0]!)).toBeLessThan(0.08)
  })
  it('is gone after a discharge', () => {
    const s = SEEDS.map(seed => makeSample('S1', { kind: 'electrolytic', nominal: 100e-6, variant: '25V', fault: 'good' }, seed)).find(x => x.charge > 0)!
    expect(deviceOf(s, false).path('plus', 'minus').volts).toBeCloseTo(s.charge)
    expect(deviceOf(s, true).path('plus', 'minus').volts).toBe(0)
  })
})

describe('no answer on the surface', () => {
  it('gives good and faulty parts the same look, except a blown glass fuse', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      const looks = CONDITIONS[kind].map(fault => lookOf(makeSample('S1', { kind, nominal, variant, fault }, 9)))
      for (const l of looks) {
        const blown = kind === 'fuse' && variant === 'glass'
        expect({ ...l, blownGlass: false }).toEqual({ ...looks[0]!, blownGlass: false })
        if (!blown) expect(l.blownGlass).toBe(false)
      }
    }
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/meter-samples.test.ts`
Expected: FAIL, cannot resolve `../src/lib/samples`.

- [ ] **Step 3: Implement**

```ts
// src/lib/samples.ts
/**
 * The bench samples: standard values, the markings a student reads, faults a
 * meter can tell apart, and a seeded generator whose runs are balanced so
 * guessing does not pay. Pure and total. A sample's electrical truth reaches
 * the meter only through deviceOf, and its appearance only through lookOf,
 * which cannot see the fault except for the one deliberate case.
 */
import { OPEN, bestRange } from './meter'
import type { Device } from './meter'

export type PartKind = 'resistor' | 'electrolytic' | 'ceramic' | 'rectifier' | 'signal-diode' | 'led' | 'fuse'
export type Family = 'resistor' | 'capacitor' | 'diode' | 'led' | 'fuse'
export type Fault = 'good' | 'open' | 'shorted' | 'leaky' | 'drifted' | 'lost-capacitance'
export type BandColour =
  | 'black' | 'brown' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'violet' | 'grey' | 'white' | 'gold' | 'silver'
export type LedColour = 'red' | 'green' | 'yellow'
export type Marking =
  | { kind: 'bands'; bands: BandColour[] }
  | { kind: 'text'; text: string }
  | { kind: 'led'; colour: LedColour }

export interface SampleSpec { kind: PartKind; nominal: number; variant: string; fault: Fault }

export interface Sample extends SampleSpec {
  id: string
  tolerance: number
  marking: Marking
  /** What the part really is, electrically. Fixed when the sample is made. */
  actual: { ohms: number; farads: number; drop: number | null }
  /** Residual volts on an electrolytic; 0 otherwise. */
  charge: number
}

export const KINDS: readonly PartKind[] = ['resistor', 'electrolytic', 'ceramic', 'rectifier', 'signal-diode', 'led', 'fuse']
export const FAMILY_OF: Record<PartKind, Family> = {
  resistor: 'resistor', electrolytic: 'capacitor', ceramic: 'capacitor',
  rectifier: 'diode', 'signal-diode': 'diode', led: 'led', fuse: 'fuse',
}
const FAMILIES: readonly Family[] = ['resistor', 'capacitor', 'diode', 'led', 'fuse']
const FAMILY_KINDS: Record<Family, readonly PartKind[]> = {
  resistor: ['resistor'], capacitor: ['electrolytic', 'ceramic'], diode: ['rectifier', 'signal-diode'], led: ['led'], fuse: ['fuse'],
}

/** The conditions a meter can tell apart on each kind; good first. */
export const CONDITIONS: Record<PartKind, readonly Fault[]> = {
  resistor: ['good', 'open', 'drifted'],
  electrolytic: ['good', 'open', 'shorted', 'leaky', 'lost-capacitance'],
  ceramic: ['good', 'open', 'shorted', 'leaky', 'lost-capacitance'],
  rectifier: ['good', 'open', 'shorted'],
  'signal-diode': ['good', 'open', 'shorted'],
  led: ['good', 'open', 'shorted'],
  fuse: ['good', 'open'],
}

/** The order faults are offered in on every sample, never shuffled. */
export const FAULT_ORDER: readonly Fault[] = ['open', 'shorted', 'leaky', 'drifted', 'lost-capacitance']

export const FAULT_LABEL: Record<Fault, string> = {
  good: 'Good', open: 'Open', shorted: 'Shorted', leaky: 'Leaky',
  drifted: 'Value out of tolerance', 'lost-capacitance': 'Lost capacitance',
}

export const KIND_LABEL: Record<PartKind, string> = {
  resistor: 'Resistor', electrolytic: 'Electrolytic capacitor', ceramic: 'Ceramic capacitor',
  rectifier: 'Rectifier diode', 'signal-diode': 'Signal diode', led: 'LED', fuse: 'Fuse',
}

const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]
const E6 = [10, 15, 22, 33, 47, 68]

export const VALUES: Record<PartKind, readonly number[]> = {
  resistor: [...[1, 10, 100, 1000, 10000].flatMap(d => E12.map(v => v * d)), 1_000_000],
  electrolytic: [1, 2.2, 4.7, 10, 22, 47, 100, 150].map(v => v * 1e-6),
  ceramic: [...[10, 100, 1000].flatMap(m => E6.map(v => v * m)), 100_000].map(pf => pf * 1e-12),
  rectifier: [0],
  'signal-diode': [0],
  led: [0],
  fuse: [0.5, 1, 2, 3.15, 5, 10],
}

export const VARIANTS: Record<PartKind, readonly string[]> = {
  resistor: ['4-band', '5-band'],
  electrolytic: ['16V', '25V', '35V', '50V'],
  ceramic: ['J', 'K', 'M'],
  rectifier: ['1N4001', '1N4002', '1N4003', '1N4004', '1N4005', '1N4006', '1N4007'],
  'signal-diode': ['1N4148'],
  led: ['red', 'green', 'yellow'],
  fuse: ['glass', 'ceramic'],
}

/** 1% parts start at 100 ohms: below that a 1% offset is under one count on the 200 ohm range. */
export function variantAllowed(kind: PartKind, nominal: number, variant: string): boolean {
  return VARIANTS[kind].includes(variant) && !(kind === 'resistor' && variant === '5-band' && nominal < 100)
}

const DROPS: Record<string, [number, number]> = {
  rectifier: [0.5, 0.7], 'signal-diode': [0.55, 0.72],
  red: [1.6, 1.85], green: [1.75, 1.95], yellow: [1.75, 1.95],
}

function dropRange(kind: PartKind, variant: string): [number, number] {
  return DROPS[kind === 'led' ? variant : kind] ?? [0.5, 0.7]
}

function toleranceOf(kind: PartKind, variant: string): number {
  if (kind === 'resistor') return variant === '5-band' ? 0.01 : 0.05
  if (kind === 'electrolytic') return 0.2
  if (kind === 'ceramic') return variant === 'J' ? 0.05 : variant === 'K' ? 0.1 : 0.2
  return 0
}

const DIGITS: readonly BandColour[] = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white']
const MULTIPLIER = new Map<number, BandColour>([[-2, 'silver'], [-1, 'gold'], ...DIGITS.map((c, i) => [i, c] as [number, BandColour])])

export function resistorBands(ohms: number, tolerance: number): BandColour[] {
  const digits = tolerance <= 0.01 ? 3 : 2
  const exp = Math.floor(Math.log10(ohms) + 1e-9) - (digits - 1)
  const mant = Math.round(ohms / 10 ** exp)
  const mult = MULTIPLIER.get(exp)
  if (!mult) throw new Error(`no multiplier band for 10^${exp}`)
  const ds = String(mant).padStart(digits, '0').split('').map(ch => DIGITS[Number(ch)] ?? 'black')
  return [...ds, mult, tolerance <= 0.01 ? 'brown' : 'gold']
}

export function decodeBands(bands: readonly BandColour[]): { ohms: number; tolerance: number } | null {
  const n = bands.length === 4 ? 2 : bands.length === 5 ? 3 : 0
  if (!n) return null
  let mant = 0
  for (const c of bands.slice(0, n)) {
    const d = DIGITS.indexOf(c)
    if (d < 0) return null
    mant = mant * 10 + d
  }
  const multColour = bands[n]
  const exp = [...MULTIPLIER].find(([, c]) => c === multColour)?.[0]
  const tolColour = bands[n + 1]
  const tolerance = tolColour === 'gold' ? 0.05 : tolColour === 'brown' ? 0.01 : null
  if (exp === undefined || tolerance === null) return null
  return { ohms: mant * 10 ** exp, tolerance }
}

export function ceramicCode(farads: number, letter: string): string {
  const pf = Math.round(farads * 1e12)
  const exp = Math.floor(Math.log10(pf) + 1e-9) - 1
  return `${Math.round(pf / 10 ** exp)}${exp}${letter}`
}

export function decodeCeramic(text: string): { farads: number; tolerance: number } | null {
  const m = /^(\d)(\d)(\d)([JKM])$/.exec(text)
  if (!m) return null
  const pf = Number(`${m[1]}${m[2]}`) * 10 ** Number(m[3])
  return { farads: pf * 1e-12, tolerance: m[4] === 'J' ? 0.05 : m[4] === 'K' ? 0.1 : 0.2 }
}

/** The value as a student would say it: "4.7 kΩ", "100 µF", "10 nF", "2 A". */
export function valueLabel(kind: PartKind, nominal: number): string {
  const sig = (v: number) => String(Number(v.toPrecision(3)))
  switch (FAMILY_OF[kind]) {
    case 'resistor':
      return nominal >= 1e6 ? `${sig(nominal / 1e6)} MΩ` : nominal >= 1e3 ? `${sig(nominal / 1e3)} kΩ` : `${sig(nominal)} Ω`
    case 'capacitor':
      return nominal >= 1e-6 ? `${sig(nominal * 1e6)} µF` : nominal >= 1e-9 ? `${sig(nominal * 1e9)} nF` : `${sig(nominal * 1e12)} pF`
    case 'fuse':
      return `${sig(nominal)} A`
    default:
      return ''
  }
}

function markingOf(spec: SampleSpec, tolerance: number): Marking {
  const { kind, nominal, variant } = spec
  switch (kind) {
    case 'resistor': return { kind: 'bands', bands: resistorBands(nominal, tolerance) }
    case 'electrolytic': return { kind: 'text', text: `${String(Number((nominal * 1e6).toPrecision(3)))}µF ${variant}` }
    case 'ceramic': return { kind: 'text', text: ceramicCode(nominal, variant) }
    case 'rectifier':
    case 'signal-diode': return { kind: 'text', text: variant }
    case 'led': return { kind: 'led', colour: variant === 'green' ? 'green' : variant === 'yellow' ? 'yellow' : 'red' }
    case 'fuse': return { kind: 'text', text: `${nominal}A 250V` }
  }
}

export function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rand: () => number, xs: readonly T[]): T {
  const x = xs[Math.floor(rand() * xs.length)]
  if (x === undefined) throw new Error('pick from an empty list')
  return x
}

const between = (rand: () => number, lo: number, hi: number) => lo + rand() * (hi - lo)

function shuffle<T>(rand: () => number, items: readonly T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = out[i]
    const b = out[j]
    if (a === undefined || b === undefined) continue
    out[i] = b
    out[j] = a
  }
  return out
}

/**
 * A good part's reading: a little off its marking, inside half its tolerance,
 * and never exactly the marking on its best range, so typing the marked value
 * never passes for a measurement.
 */
function goodValue(rand: () => number, nominal: number, tolerance: number, fn: 'ohm' | 'cap'): number {
  for (let i = 0; i < 64; i++) {
    const v = nominal * (1 + between(rand, -tolerance / 2, tolerance / 2))
    const pos = bestRange(fn, v)
    if (pos && Math.round(v / pos.res) !== Math.round(nominal / pos.res)) return v
  }
  return nominal * (1 + tolerance / 2)
}

function actualOf(rand: () => number, spec: SampleSpec, tolerance: number): Sample['actual'] {
  const { kind, nominal, variant, fault } = spec
  const none: Sample['actual'] = { ohms: Infinity, farads: 0, drop: null }
  switch (FAMILY_OF[kind]) {
    case 'resistor':
      if (fault === 'open') return none
      if (fault === 'drifted') return { ...none, ohms: nominal * (1 + between(rand, 0.3, 2)) }
      return { ...none, ohms: goodValue(rand, nominal, tolerance, 'ohm') }
    case 'capacitor':
      if (fault === 'open') return none
      if (fault === 'shorted') return { ...none, ohms: between(rand, 0.2, 2) }
      if (fault === 'leaky') return { ...none, farads: goodValue(rand, nominal, tolerance, 'cap'), ohms: 10 ** between(rand, 3, 5) }
      if (fault === 'lost-capacitance') return { ...none, farads: nominal * (1 - between(rand, 0.4, 0.8)) }
      return { ...none, farads: goodValue(rand, nominal, tolerance, 'cap') }
    case 'diode':
    case 'led': {
      if (fault === 'open') return none
      if (fault === 'shorted') return { ...none, ohms: between(rand, 0.2, 1.5) }
      const [lo, hi] = dropRange(kind, variant)
      return { ...none, drop: between(rand, lo, hi) }
    }
    case 'fuse':
      return fault === 'open' ? none : { ...none, ohms: between(rand, 0.05, 0.8) }
  }
}

export function makeSample(id: string, spec: SampleSpec, seed: number): Sample {
  const rand = mulberry32(seed)
  const tolerance = toleranceOf(spec.kind, spec.variant)
  const actual = actualOf(rand, spec, tolerance)
  // Only a capacitor that can hold a charge arrives with one, and whether it
  // does is drawn the same way whatever its fault.
  const canHold = spec.kind === 'electrolytic' && (spec.fault === 'good' || spec.fault === 'leaky' || spec.fault === 'lost-capacitance')
  const rating = Number.parseFloat(spec.variant)
  const charged = rand() < 0.5
  const charge = canHold && charged ? between(rand, 3, Math.min(30, Number.isFinite(rating) ? rating : 16)) : 0
  return { id, ...spec, tolerance, marking: markingOf(spec, tolerance), actual, charge }
}

/**
 * A graded run is balanced: at least three part families, 3 to 5 faulty
 * samples in 8 (2 to 3 in 5), and no fault type more than half the faulty
 * ones, so neither "always good" nor "always the commonest fault" pays.
 */
export function isBalanced(specs: readonly SampleSpec[]): boolean {
  const [lo, hi] = specs.length >= 8 ? [3, 5] : [2, 3]
  const faults = specs.filter(s => s.fault !== 'good')
  if (new Set(specs.map(s => FAMILY_OF[s.kind])).size < 3) return false
  if (faults.length < lo || faults.length > hi) return false
  const counts = new Map<Fault, number>()
  for (const s of faults) counts.set(s.fault, (counts.get(s.fault) ?? 0) + 1)
  return [...counts.values()].every(n => n * 2 <= faults.length)
}

function drawSpecs(rand: () => number, size: number): SampleSpec[] {
  const faulty = size >= 8 ? 3 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * 2)
  const faultyAt = new Set(shuffle(rand, Array.from({ length: size }, (_, i) => i)).slice(0, faulty))
  return Array.from({ length: size }, (_, i) => {
    const kind = pick(rand, FAMILY_KINDS[pick(rand, FAMILIES)])
    const nominal = pick(rand, VALUES[kind])
    const variant = pick(rand, VARIANTS[kind].filter(v => variantAllowed(kind, nominal, v)))
    const fault = faultyAt.has(i) ? pick(rand, CONDITIONS[kind].filter(f => f !== 'good')) : 'good'
    return { kind, nominal, variant, fault }
  })
}

export function generateRun(seed: number, size: 5 | 8): Sample[] {
  const rand = mulberry32(Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d))
  let specs = drawSpecs(rand, size)
  for (let attempt = 0; attempt < 500 && !isBalanced(specs); attempt++) specs = drawSpecs(rand, size)
  return specs.map((spec, i) => makeSample(`S${i + 1}`, spec, Math.floor(rand() * 2 ** 31)))
}

export const LEADS: Record<PartKind, readonly string[]> = {
  resistor: ['a', 'b'], ceramic: ['a', 'b'], fuse: ['a', 'b'],
  electrolytic: ['plus', 'minus'],
  rectifier: ['anode', 'cathode'], 'signal-diode': ['anode', 'cathode'], led: ['anode', 'cathode'],
}

export function deviceOf(s: Sample, discharged: boolean): Device {
  const leads = LEADS[s.kind]
  const charge = discharged ? 0 : s.charge
  return {
    leads: [...leads],
    path(from, to) {
      if (from === to || !leads.includes(from) || !leads.includes(to)) return OPEN
      const volts = s.kind === 'electrolytic' ? (from === 'plus' ? charge : -charge) : 0
      const forward = from === 'anode' && s.actual.drop !== null
      return {
        ohms: s.actual.ohms,
        drop: forward ? s.actual.drop : null,
        farads: s.actual.farads,
        volts,
        glows: forward && s.kind === 'led',
      }
    },
  }
}

/** Everything a model may be built from. The fault is not in it, except the one thing a real eye can see. */
export interface PartLook { kind: PartKind; variant: string; marking: Marking; blownGlass: boolean }

export function lookOf(s: Sample): PartLook {
  return { kind: s.kind, variant: s.variant, marking: s.marking, blownGlass: s.kind === 'fuse' && s.variant === 'glass' && s.fault === 'open' }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/meter-samples.test.ts` then `npx tsc -b`
Expected: PASS. If "no borderline items" fails for a value, fix the generator (not the test) and say which value in the report.

- [ ] **Step 5: Mutation-check the guards**

One at a time, restore after each and record what failed:
1. In `drawSpecs`, make every sample at index 0 faulty: `faultyAt.add(0)` → "does not tie faults to positions" fails.
2. In `isBalanced`, change `n * 2 <= faults.length` to `true` → "keeps every run balanced" fails (via the thousands of seeds it no longer rejects; if it still passes, the guard needs a direct assertion on fault counts, so add one).
3. In `goodValue`, return `v` without the count check → "never lets a good part read exactly its marking" fails.
4. In `lookOf`, add `fault: s.fault` to the returned object (and to the interface) → "same look" fails.
5. In `makeSample`, make the charge draw `rand() < (spec.fault === 'good' ? 0.8 : 0.2)` → "independent of the fault" fails.

- [ ] **Step 6: Correct the spec (corrections 3 to 6)**

Section 6.1: ceramic row reads "100 pF to 100 nF"; resistor row adds "5-band from 100 Ω up". Section 6.3: LED rows become "Red LED 1.60 to 1.85 V" and "Green or yellow LED 1.75 to 1.95 V", with one sentence: "The diode position shows at most 1.999 V, so the lab's LEDs stay under it; a real green LED above 2 V reads `1` on this meter, which the teacher should mention." Section 6.4: the charge bullet reads "Whether an electrolytic arrives charged is drawn the same way for good, leaky and lost-capacitance parts. Open and shorted capacitors cannot hold a charge and never arrive charged; the charge shows only on a DC volts measurement."

- [ ] **Step 7: Commit**

```bash
git add src/lib/samples.ts tests/meter-samples.test.ts docs/superpowers/specs/2026-09-25-3d-multimeter-design.md
git commit -m "feat: multimeter samples, markings and the balanced generator

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The graded run

**Files:**
- Create: `src/lib/bench.ts`
- Test: `tests/meter-bench.test.ts` (a guard suite)
- Modify: the spec (correction 7)

**Interfaces:**
- Consumes: `DIAL`, `dialPosition`, `mistakes`, `probesOn`, `read`, `MeterState`, `MeterFn`, `MeterMistake`, `Device` from meter; `deviceOf`, `FAMILY_OF`, `Fault`, `Sample` from samples.
- Produces:
  - `type Unit = 'Ω' | 'kΩ' | 'MΩ' | 'pF' | 'nF' | 'µF' | 'mV' | 'V'`, `UNITS`, `UNIT_SCALE`
  - `type TypedReading = { overRange: true } | { overRange: false; value: number; unit: Unit }`
  - `type Verdict = 'good' | 'faulty'`, `interface Answer { reading; verdict; fault }`
  - `interface Shown { dial: string; text: string; overload: boolean }`
  - `type BenchMistake = MeterMistake | 'no-suitable-reading'`, `MISTAKE_LABEL: Record<BenchMistake, string>`
  - `interface SampleLog { shown: Shown[]; mistakes: MeterMistake[]; discharged: boolean }`
  - `interface Run { samples; logs: Record<string, SampleLog>; answers: Record<string, Answer> }`
  - `newRun(samples)`, `deviceFor(run, id)`, `observe(run, id, m, t)`, `dischargeSample(run, id)`, `setAnswer(run, id, patch)`
  - `suitableFns(sample): MeterFn[]`, `bestDisplay(sample, fn): Shown`, `checkReading(sample, log, typed): boolean`
  - `complete(run): boolean`, `interface SampleResult`, `interface RunResult`, `scoreRun(run): RunResult`, `evidenceOf(run, result, seed): Record<string, unknown>`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/meter-bench.test.ts
import {
  UNIT_SCALE, bestDisplay, checkReading, complete, dischargeSample, evidenceOf, newRun, observe, scoreRun,
  setAnswer, suitableFns,
} from '../src/lib/bench'
import type { Run, TypedReading, Unit } from '../src/lib/bench'
import { DIAL, dialPosition } from '../src/lib/meter'
import type { MeterState } from '../src/lib/meter'
import { LEADS, generateRun, makeSample } from '../src/lib/samples'
import type { Sample } from '../src/lib/samples'

const SEEDS = Array.from({ length: 1500 }, (_, i) => i * 104729 + 3)

function meter(dial: string, red: string | null, black: string | null, cx = false): MeterState {
  return { power: true, dial, red: { jack: 'VOhm', clip: red }, black: { jack: 'COM', clip: black }, cx }
}

/** A thorough student: discharges, then tries every position both ways round and the Cx slot. */
function measureEverything(run: Run, s: Sample): Run {
  let r = dischargeSample(run, s.id)
  const [a, b] = LEADS[s.kind]
  for (const pos of DIAL) {
    r = observe(r, s.id, meter(pos.id, a!, b!), 60)
    r = observe(r, s.id, meter(pos.id, b!, a!), 60)
    r = observe(r, s.id, meter(pos.id, null, null, true), 60)
  }
  return r
}

/** What the thorough student types: the best display of the first suitable function. */
function honestReading(s: Sample): TypedReading {
  const best = bestDisplay(s, suitableFns(s)[0]!)
  return best.overload ? { overRange: true } : { overRange: false, value: Number(best.text), unit: dialPosition(best.dial)!.unit as Unit }
}

describe('reading check', () => {
  const r4k7 = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 5)
  it('accepts the best range display the student saw', () => {
    let run = newRun([r4k7])
    run = observe(run, 'S1', meter('ohm-20k', 'a', 'b'), 0)
    const best = bestDisplay(r4k7, 'ohm')
    expect(best.dial).toBe('ohm-20k')
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text), unit: 'kΩ' })).toBe(true)
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text) * 1000, unit: 'Ω' })).toBe(true)
  })
  it('refuses a reading the student never took on the best range', () => {
    let run = newRun([r4k7])
    run = observe(run, 'S1', meter('ohm-200k', 'a', 'b'), 0)
    const best = bestDisplay(r4k7, 'ohm')
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text), unit: 'kΩ' })).toBe(false)
  })
  it('accepts over range for an open part only after seeing it', () => {
    const open = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'open' }, 5)
    expect(checkReading(open, newRun([open]).logs.S1!, { overRange: true })).toBe(false)
    const run = observe(newRun([open]), 'S1', meter('ohm-20M', 'a', 'b'), 0)
    expect(checkReading(open, run.logs.S1!, { overRange: true })).toBe(true)
  })
  it('does not log through the wrong jack, and records the mistake', () => {
    const m: MeterState = { ...meter('ohm-20k', 'a', 'b'), red: { jack: 'mA', clip: 'a' } }
    const run = observe(newRun([r4k7]), 'S1', m, 0)
    expect(run.logs.S1!.shown).toEqual([])
    expect(run.logs.S1!.mistakes).toEqual(['wrong-jack'])
  })
  it('does not log a charged capacitor until it is discharged', () => {
    const c = SEEDS.map(s => makeSample('S1', { kind: 'electrolytic', nominal: 100e-6, variant: '25V', fault: 'good' }, s)).find(x => x.charge > 0)!
    let run = observe(newRun([c]), 'S1', meter('cap-200u', null, null, true), 60)
    expect(run.logs.S1!.shown).toEqual([])
    expect(run.logs.S1!.mistakes).toEqual(['charged-measure'])
    run = observe(dischargeSample(run, 'S1'), 'S1', meter('cap-200u', null, null, true), 60)
    expect(run.logs.S1!.shown.length).toBe(1)
  })
})

describe('scoring', () => {
  it('gives a thorough, correct student full marks on every run', () => {
    for (const seed of SEEDS.slice(0, 400)) {
      let run = newRun(generateRun(seed, 8))
      for (const s of run.samples) {
        run = measureEverything(run, s)
        run = setAnswer(run, s.id, { reading: honestReading(s), verdict: s.fault === 'good' ? 'good' : 'faulty', fault: s.fault === 'good' ? null : s.fault })
      }
      expect(complete(run)).toBe(true)
      const result = scoreRun(run)
      expect(result.score, `seed ${seed}`).toBe(1)
      expect(result.wrong).toEqual([])
    }
  })
  it('records judging without a suitable reading as a mistake', () => {
    const r = makeSample('S1', { kind: 'resistor', nominal: 220, variant: '4-band', fault: 'good' }, 1)
    const run = setAnswer(newRun([r]), 'S1', { verdict: 'good', reading: { overRange: true } })
    expect(scoreRun(run).samples[0]!.mistakes).toContain('no-suitable-reading')
  })
  it('writes evidence with version 2 and the wrong list', () => {
    const run = newRun(generateRun(7, 5))
    const ev = evidenceOf(run, scoreRun(run), 7)
    expect(ev).toMatchObject({ version: 2, mode: 'test', size: 5, seed: 7 })
    expect((ev.wrong as string[]).length).toBe(5)
  })
})

describe('blind strategies score badly', () => {
  type Strategy = (run: Run, s: Sample) => Run
  const answerAll = (seed: number, size: 5 | 8, f: Strategy) => {
    let run = newRun(generateRun(seed, size))
    for (const s of run.samples) run = f(run, s)
    return scoreRun(run).score
  }
  const strategies: Record<string, Strategy> = {
    'always good': (run, s) => setAnswer(run, s.id, { verdict: 'good', reading: { overRange: true } }),
    'always open': (run, s) => setAnswer(run, s.id, { verdict: 'faulty', fault: 'open', reading: { overRange: true } }),
    'fixed reading': (run, s) => setAnswer(run, s.id, { verdict: 'good', reading: { overRange: false, value: 1, unit: 'kΩ' } }),
  }
  for (const [name, f] of Object.entries(strategies)) {
    it(`${name}: never full marks, mean well under half`, () => {
      for (const size of [5, 8] as const) {
        const scores = SEEDS.map(seed => answerAll(seed, size, f))
        expect(Math.max(...scores)).toBeLessThan(0.5)
        expect(scores.reduce((a, b) => a + b, 0) / scores.length).toBeLessThan(0.4)
      }
    })
  }
  it('typing the marked value never earns the reading point on a good resistor or capacitor', () => {
    for (const seed of SEEDS.slice(0, 300)) {
      let run = newRun(generateRun(seed, 8))
      for (const s of run.samples) run = measureEverything(run, s)
      for (const s of run.samples) {
        if (s.fault !== 'good') continue
        const typed: TypedReading | null =
          s.kind === 'resistor' ? { overRange: false, value: s.nominal, unit: 'Ω' }
          : s.kind === 'electrolytic' || s.kind === 'ceramic' ? { overRange: false, value: s.nominal / UNIT_SCALE['nF'], unit: 'nF' }
          : null
        if (typed) expect(checkReading(s, run.logs[s.id]!, typed), `${s.kind} ${s.nominal}`).toBe(false)
      }
    }
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/meter-bench.test.ts`
Expected: FAIL, cannot resolve `../src/lib/bench`.

- [ ] **Step 3: Implement**

```ts
// src/lib/bench.ts
/**
 * A graded run of the multimeter lab: what the meter showed for each sample,
 * whether a typed reading is one the student really took, and the score.
 * Pure and total. Meter-handling mistakes are recorded beside the score, not
 * taken off it, so the data keeps "knows the parts" apart from "uses the
 * meter safely".
 */
import { DIAL, dialPosition, mistakes, probesOn, read } from './meter'
import type { Device, MeterFn, MeterMistake, MeterState } from './meter'
import { FAMILY_OF, deviceOf } from './samples'
import type { Fault, Sample } from './samples'

export type Unit = 'Ω' | 'kΩ' | 'MΩ' | 'pF' | 'nF' | 'µF' | 'mV' | 'V'
export const UNITS: readonly Unit[] = ['Ω', 'kΩ', 'MΩ', 'pF', 'nF', 'µF', 'mV', 'V']
export const UNIT_SCALE: Record<Unit, number> = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, pF: 1e-12, nF: 1e-9, 'µF': 1e-6, mV: 1e-3, V: 1 }
type Dimension = 'ohm' | 'farad' | 'volt'
const DIMENSION: Record<string, Dimension> = { 'Ω': 'ohm', 'kΩ': 'ohm', 'MΩ': 'ohm', pF: 'farad', nF: 'farad', 'µF': 'farad', mV: 'volt', V: 'volt' }

export type TypedReading = { overRange: true } | { overRange: false; value: number; unit: Unit }
export type Verdict = 'good' | 'faulty'
export interface Answer { reading: TypedReading | null; verdict: Verdict | null; fault: Fault | null }
export interface Shown { dial: string; text: string; overload: boolean }
export type BenchMistake = MeterMistake | 'no-suitable-reading'

export const MISTAKE_LABEL: Record<BenchMistake, string> = {
  'wrong-jack': 'A probe plug was in the wrong jack while measuring.',
  'charged-measure': 'Measured a charged capacitor before discharging it.',
  'no-suitable-reading': 'Judged the part without a reading that could show its condition.',
}

export interface SampleLog { shown: Shown[]; mistakes: MeterMistake[]; discharged: boolean }
export interface Run { samples: Sample[]; logs: Record<string, SampleLog>; answers: Record<string, Answer> }

const EMPTY_LOG: SampleLog = { shown: [], mistakes: [], discharged: false }
const EMPTY_ANSWER: Answer = { reading: null, verdict: null, fault: null }

export function newRun(samples: Sample[]): Run {
  return {
    samples,
    logs: Object.fromEntries(samples.map(s => [s.id, { shown: [], mistakes: [], discharged: false }])),
    answers: Object.fromEntries(samples.map(s => [s.id, { ...EMPTY_ANSWER }])),
  }
}

const logOf = (run: Run, id: string): SampleLog => run.logs[id] ?? EMPTY_LOG
const sampleOf = (run: Run, id: string): Sample | undefined => run.samples.find(s => s.id === id)

export function deviceFor(run: Run, id: string): Device | null {
  const s = sampleOf(run, id)
  return s ? deviceOf(s, logOf(run, id).discharged) : null
}

/**
 * Called whenever the meter changes or time passes while the student works
 * on a sample. Logs a settled, meaningful display taken on the part through
 * the right jacks, and any handling mistake. Returns the same run when
 * nothing changed.
 */
export function observe(run: Run, id: string, m: MeterState, t: number): Run {
  const d = deviceFor(run, id)
  const pos = dialPosition(m.dial)
  if (!d || !pos) return run
  const log = logOf(run, id)
  const found = mistakes(m, d)
  const fresh = found.filter(k => !log.mistakes.includes(k))
  const onPart = pos.fn === 'cap' ? m.cx : !m.cx && probesOn(m, d)
  const shown = read(m, d, t)
  const loggable = onPart && found.length === 0 && shown.settled && !shown.unstable && shown.text !== ''
  const seen = log.shown.some(x => x.dial === m.dial && x.text === shown.text)
  if (!fresh.length && (!loggable || seen)) return run
  const next: SampleLog = {
    ...log,
    mistakes: [...log.mistakes, ...fresh],
    shown: loggable && !seen ? [...log.shown, { dial: m.dial, text: shown.text, overload: shown.overload }] : log.shown,
  }
  return { ...run, logs: { ...run.logs, [id]: next } }
}

export function dischargeSample(run: Run, id: string): Run {
  const log = logOf(run, id)
  return log.discharged ? run : { ...run, logs: { ...run.logs, [id]: { ...log, discharged: true } } }
}

export function setAnswer(run: Run, id: string, patch: Partial<Answer>): Run {
  const prev = run.answers[id] ?? EMPTY_ANSWER
  const next: Answer = { ...prev, ...patch }
  if (next.verdict === 'good') next.fault = null
  return { ...run, answers: { ...run.answers, [id]: next } }
}

/** The functions whose reading can show this kind's condition. */
export function suitableFns(s: Sample): MeterFn[] {
  switch (FAMILY_OF[s.kind]) {
    case 'resistor': return ['ohm']
    case 'fuse': return ['ohm', 'diode']
    case 'capacitor': return ['cap', 'ohm']
    case 'diode':
    case 'led': return ['diode']
  }
}

/**
 * The display a careful technician records for a function: the lowest range
 * that is not over range, in whichever probe direction shows a value; over
 * range when nothing does.
 */
export function bestDisplay(s: Sample, fn: MeterFn): Shown {
  const d = deviceOf(s, true)
  const [a, b] = d.leads
  const ranges = DIAL.filter(p => p.fn === fn).sort((x, y) => x.full - y.full)
  const ways: [string, string][] = a !== undefined && b !== undefined ? [[a, b], [b, a]] : []
  let over: Shown | null = null
  for (const pos of ranges) for (const [red, black] of ways) {
    const m: MeterState = { power: true, dial: pos.id, red: { jack: 'VOhm', clip: red }, black: { jack: 'COM', clip: black }, cx: fn === 'cap' }
    const shown = read(m, d, 60)
    const entry: Shown = { dial: pos.id, text: shown.text, overload: shown.overload }
    if (!shown.overload) return entry
    over ??= entry
  }
  return over ?? { dial: ranges[0]?.id ?? 'off', text: '1', overload: true }
}

/** The typed reading is the best display of a suitable function, and the student saw it. */
export function checkReading(s: Sample, log: SampleLog, typed: TypedReading | null): boolean {
  if (!typed) return false
  return suitableFns(s).some(fn => {
    const best = bestDisplay(s, fn)
    if (best.overload) return typed.overRange && log.shown.some(x => x.overload && dialPosition(x.dial)?.fn === fn)
    if (typed.overRange) return false
    const pos = dialPosition(best.dial)
    if (!pos || !log.shown.some(x => x.dial === best.dial && x.text === best.text)) return false
    if (DIMENSION[typed.unit] !== DIMENSION[pos.unit]) return false
    const shownValue = Number(best.text) * pos.unitScale
    return Math.abs(typed.value * UNIT_SCALE[typed.unit] - shownValue) <= pos.res * 0.5000001
  })
}

export function complete(run: Run): boolean {
  return run.samples.every(s => {
    const a = run.answers[s.id]
    return !!a && a.reading !== null && a.verdict !== null && (a.verdict === 'good' || a.fault !== null)
  })
}

export interface SampleResult {
  id: string
  kind: Sample['kind']
  nominal: number
  fault: Fault
  verdictOk: boolean
  faultOk: boolean
  readingOk: boolean
  mistakes: BenchMistake[]
}
export interface RunResult { samples: SampleResult[]; points: number; max: number; score: number; wrong: string[] }

export function scoreRun(run: Run): RunResult {
  const samples = run.samples.map((s): SampleResult => {
    const a = run.answers[s.id] ?? EMPTY_ANSWER
    const log = logOf(run, s.id)
    const healthy = s.fault === 'good'
    const suitable = suitableFns(s)
    const used = log.shown.some(x => {
      const fn = dialPosition(x.dial)?.fn
      return fn !== undefined && suitable.includes(fn)
    })
    const extra: BenchMistake[] = a.verdict !== null && !used ? ['no-suitable-reading'] : []
    return {
      id: s.id,
      kind: s.kind,
      nominal: s.nominal,
      fault: s.fault,
      verdictOk: a.verdict === (healthy ? 'good' : 'faulty'),
      faultOk: healthy ? a.verdict === 'good' : a.verdict === 'faulty' && a.fault === s.fault,
      readingOk: checkReading(s, log, a.reading),
      mistakes: [...log.mistakes, ...extra],
    }
  })
  const points = samples.reduce((n, r) => n + Number(r.verdictOk) + Number(r.faultOk) + Number(r.readingOk), 0)
  const max = samples.length * 3
  return {
    samples,
    points,
    max,
    score: max ? points / max : 0,
    wrong: samples.filter(r => !(r.verdictOk && r.faultOk && r.readingOk)).map(r => r.id),
  }
}

export function evidenceOf(run: Run, result: RunResult, seed: number): Record<string, unknown> {
  return {
    version: 2,
    mode: 'test',
    size: run.samples.length,
    seed,
    samples: result.samples.map(({ id, kind, nominal, fault, verdictOk, faultOk, readingOk }) => ({ id, kind, value: nominal, fault, verdictOk, faultOk, readingOk })),
    mistakes: result.samples.flatMap(r => r.mistakes.map(kind => ({ sample: r.id, kind }))),
    wrong: result.wrong,
  }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/meter-bench.test.ts` then `npx tsc -b`
Expected: PASS. "gives a thorough, correct student full marks" failing on some seed means a sample is not answerable from measurements: fix the engine (sample or meter), never the test, and name the case in the report.

- [ ] **Step 5: Mutation-check the guards**

One at a time, restore after each:
1. In `checkReading`, drop the `log.shown.some(...)` requirement → "refuses a reading the student never took" fails.
2. In `checkReading`, accept any logged display of a suitable function instead of the best one → "typing the marked value never earns the reading point" fails.
3. In `observe`, log even when `found.length > 0` → "does not log through the wrong jack" fails.
4. In `scoreRun`, give the fault point for `a.verdict === 'faulty'` alone → one blind strategy's mean rises; if no blind test fails, add an assertion that "always open" earns no fault points on non-open faulty samples.

- [ ] **Step 6: Correct the spec (correction 7)**

Section 8.1, reading point: "the typed number and unit match the display on the best range of a function that can show the part's condition (the lowest range that is not over range), and the student actually saw that display. Matching a coarser range does not count: on a coarse range the marked value and the reading often look the same."

- [ ] **Step 7: Commit**

```bash
git add src/lib/bench.ts tests/meter-bench.test.ts docs/superpowers/specs/2026-09-25-3d-multimeter-design.md
git commit -m "feat: graded multimeter runs, reading check and blind-strategy guards

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The analog reading engine

**Files:**
- Create: `src/lib/analog.ts`
- Test: `tests/analog.test.ts` (a guard suite)

**Interfaces:**
- Consumes: `mulberry32` from `src/lib/samples.ts`.
- Produces:
  - `type AnalogFn = 'ohm' | 'dcv' | 'acv' | 'dcma'`, `type AnalogScale = 'ohm' | 'dc10' | 'dc50' | 'dc250' | 'ac10' | 'ac50' | 'ac250'`
  - `interface AnalogRange { id; fn; label; scale; factor }` (`factor` turns a scale reading into base units: Ω, V, A), `ANALOG_RANGES`, `analogRange(id)`
  - `OHM_TICKS`, `OHM_CENTRE`, `SCALE_FULL: Record<Exclude<AnalogScale,'ohm'>, number>`, `SCALE_MINOR`
  - `interface AnalogItem { id: string; range: string; scaleValue: number }`
  - `needleFraction(scale, v): number` (0 at the left stop, 1 at the right), `halfDivision(scale, v): number`
  - `answerOf(item)`, `toleranceOf(item)`, `analogRun(seed): AnalogItem[]`
  - `type AnalogUnit = 'Ω' | 'kΩ' | 'MΩ' | 'mV' | 'V' | 'µA' | 'mA' | 'A'`, `ANALOG_UNITS`, `ANALOG_UNIT_SCALE`, `unitsFor(fn)`
  - `checkAnalog(item, value, unit): boolean`, `formatQuantity(base, fn): string`, `explainAnalog(item): string`
  - `analogEvidence(seed, items, given: Record<string, { value: number; unit: AnalogUnit } | null>)`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/analog.test.ts
import {
  ANALOG_RANGES, OHM_TICKS, analogEvidence, analogRange, analogRun, answerOf, checkAnalog, explainAnalog,
  formatQuantity, halfDivision, needleFraction, toleranceOf,
} from '../src/lib/analog'
import type { AnalogItem } from '../src/lib/analog'

const SEEDS = Array.from({ length: 2000 }, (_, i) => i * 31337 + 11)
const dash = new RegExp('[\\u2013\\u2014]')

describe('scales', () => {
  it('puts 0 ohms at the right stop and the centre value in the middle', () => {
    expect(needleFraction('ohm', 0)).toBe(1)
    expect(needleFraction('ohm', 20)).toBeCloseTo(0.5)
    expect(needleFraction('dc250', 125)).toBeCloseTo(0.5)
  })
  it('uses the local tick spacing on the ohm scale', () => {
    expect(halfDivision('ohm', 3.2)).toBeCloseTo(0.25)
    expect(halfDivision('ohm', 17)).toBeCloseTo(1)
    expect(halfDivision('ohm', 120)).toBeCloseTo(25)
    expect(halfDivision('dc10', 3)).toBeCloseTo(0.1)
    expect(halfDivision('dc250', 3)).toBeCloseTo(2.5)
  })
  it('lists ticks in order', () => {
    for (let i = 1; i < OHM_TICKS.length; i++) expect(OHM_TICKS[i]!).toBeGreaterThan(OHM_TICKS[i - 1]!)
  })
})

describe('reading', () => {
  const at = (range: string, scaleValue: number): AnalogItem => ({ id: 'A1', range, scaleValue })
  it('applies the range factor', () => {
    expect(answerOf(at('ohm-x1k', 18))).toBe(18000)
    expect(answerOf(at('dcv-2.5', 150))).toBeCloseTo(1.5)
    expect(answerOf(at('dcma-25', 200))).toBeCloseTo(0.02)
  })
  it('accepts within half a division, in any unit of the right kind', () => {
    const item = at('ohm-x1k', 18)
    expect(checkAnalog(item, 18, 'kΩ')).toBe(true)
    expect(checkAnalog(item, 18.9, 'kΩ')).toBe(true)
    expect(checkAnalog(item, 18000, 'Ω')).toBe(true)
    expect(checkAnalog(item, 19.1, 'kΩ')).toBe(false)
    expect(checkAnalog(item, 18, 'V')).toBe(false)
  })
  it('explains without dashes', () => {
    for (const r of ANALOG_RANGES) expect(explainAnalog(at(r.id, 5))).not.toMatch(dash)
    expect(formatQuantity(18000, 'ohm')).toBe('18 kΩ')
    expect(formatQuantity(0.0015, 'dcma')).toBe('1.5 mA')
  })
})

describe('runs', () => {
  it('are deterministic, ten items, with every function represented', () => {
    expect(analogRun(5)).toEqual(analogRun(5))
    for (const seed of SEEDS) {
      const items = analogRun(seed)
      expect(items.map(i => i.id)).toEqual(Array.from({ length: 10 }, (_, i) => `A${i + 1}`))
      const fns = items.map(i => analogRange(i.range)!.fn)
      expect(fns.filter(f => f === 'ohm').length).toBeGreaterThanOrEqual(2)
      expect(fns.filter(f => f === 'dcv').length).toBeGreaterThanOrEqual(2)
      expect(fns).toContain('acv')
      expect(fns).toContain('dcma')
      for (const i of items) {
        expect(toleranceOf(i)).toBeGreaterThan(0)
        expect(checkAnalog(i, answerOf(i), analogRange(i.range)!.fn === 'ohm' ? 'Ω' : analogRange(i.range)!.fn === 'dcma' ? 'A' : 'V')).toBe(true)
      }
    }
  })
  it('does not reward a fixed answer', () => {
    let hits = 0
    let total = 0
    for (const seed of SEEDS) for (const i of analogRun(seed)) {
      total++
      const fn = analogRange(i.range)!.fn
      if (checkAnalog(i, fn === 'ohm' ? 20 : 5, fn === 'ohm' ? 'Ω' : fn === 'dcma' ? 'mA' : 'V')) hits++
    }
    expect(hits / total).toBeLessThan(0.1)
  })
  it('records evidence with version 2', () => {
    const items = analogRun(3)
    const ev = analogEvidence(3, items, {})
    expect(ev).toMatchObject({ version: 2, mode: 'analog', seed: 3 })
    expect((ev.wrong as string[]).length).toBe(10)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/analog.test.ts`
Expected: FAIL, cannot resolve `../src/lib/analog`.

- [ ] **Step 3: Implement**

```ts
// src/lib/analog.ts
/**
 * Reading an analog (needle) meter, YX-360TRn layout. A reading is a needle
 * position on one of the printed scales, times the factor the range knob
 * sets. An answer counts within half of the smallest division at the needle,
 * which is how precisely a real scale can be read. Pure and total.
 */
import { mulberry32 } from './samples'

export type AnalogFn = 'ohm' | 'dcv' | 'acv' | 'dcma'
export type AnalogScale = 'ohm' | 'dc10' | 'dc50' | 'dc250' | 'ac10' | 'ac50' | 'ac250'

export interface AnalogRange {
  id: string
  fn: AnalogFn
  /** What the knob points at. */
  label: string
  scale: AnalogScale
  /** Scale reading times this gives ohms, volts or amps. */
  factor: number
}

export const ANALOG_RANGES: readonly AnalogRange[] = [
  { id: 'ohm-x1', fn: 'ohm', label: 'Ω ×1', scale: 'ohm', factor: 1 },
  { id: 'ohm-x10', fn: 'ohm', label: 'Ω ×10', scale: 'ohm', factor: 10 },
  { id: 'ohm-x1k', fn: 'ohm', label: 'Ω ×1k', scale: 'ohm', factor: 1000 },
  { id: 'ohm-x10k', fn: 'ohm', label: 'Ω ×10k', scale: 'ohm', factor: 10000 },
  { id: 'dcv-2.5', fn: 'dcv', label: 'DC V 2.5', scale: 'dc250', factor: 0.01 },
  { id: 'dcv-10', fn: 'dcv', label: 'DC V 10', scale: 'dc10', factor: 1 },
  { id: 'dcv-50', fn: 'dcv', label: 'DC V 50', scale: 'dc50', factor: 1 },
  { id: 'dcv-250', fn: 'dcv', label: 'DC V 250', scale: 'dc250', factor: 1 },
  { id: 'dcv-1000', fn: 'dcv', label: 'DC V 1000', scale: 'dc10', factor: 100 },
  { id: 'acv-10', fn: 'acv', label: 'AC V 10', scale: 'ac10', factor: 1 },
  { id: 'acv-50', fn: 'acv', label: 'AC V 50', scale: 'ac50', factor: 1 },
  { id: 'acv-250', fn: 'acv', label: 'AC V 250', scale: 'ac250', factor: 1 },
  { id: 'acv-1000', fn: 'acv', label: 'AC V 1000', scale: 'ac10', factor: 100 },
  { id: 'dcma-0.25', fn: 'dcma', label: 'DC mA 0.25', scale: 'dc250', factor: 1e-6 },
  { id: 'dcma-2.5', fn: 'dcma', label: 'DC mA 2.5', scale: 'dc250', factor: 1e-5 },
  { id: 'dcma-25', fn: 'dcma', label: 'DC mA 25', scale: 'dc250', factor: 1e-4 },
  { id: 'dcma-250', fn: 'dcma', label: 'DC mA 250', scale: 'dc250', factor: 1e-3 },
]

export function analogRange(id: string): AnalogRange | undefined {
  return ANALOG_RANGES.find(r => r.id === id)
}

/** The ohm scale's printed ticks, 0 at the right stop; ∞ lies beyond the last. */
export const OHM_TICKS: readonly number[] = [
  0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20,
  25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 150, 200, 300, 400, 500, 1000, 2000,
]
/** The ohm value at mid-scale on ×1. Flagged for the teacher to confirm against the class meters. */
export const OHM_CENTRE = 20

export const SCALE_FULL: Record<Exclude<AnalogScale, 'ohm'>, number> = { dc10: 10, dc50: 50, dc250: 250, ac10: 10, ac50: 50, ac250: 250 }
export const SCALE_MINOR: Record<Exclude<AnalogScale, 'ohm'>, number> = { dc10: 0.2, dc50: 1, dc250: 5, ac10: 0.2, ac50: 1, ac250: 5 }

export interface AnalogItem { id: string; range: string; scaleValue: number }

export function needleFraction(scale: AnalogScale, v: number): number {
  if (scale === 'ohm') return OHM_CENTRE / (OHM_CENTRE + v)
  return v / SCALE_FULL[scale]
}

export function halfDivision(scale: AnalogScale, v: number): number {
  if (scale !== 'ohm') return SCALE_MINOR[scale] / 2
  for (let i = 0; i + 1 < OHM_TICKS.length; i++) {
    const lo = OHM_TICKS[i] ?? 0
    const hi = OHM_TICKS[i + 1] ?? lo
    if (v >= lo && v < hi) return (hi - lo) / 2
  }
  return 500
}

export function answerOf(item: AnalogItem): number {
  return item.scaleValue * (analogRange(item.range)?.factor ?? 1)
}

export function toleranceOf(item: AnalogItem): number {
  const r = analogRange(item.range)
  return r ? halfDivision(r.scale, item.scaleValue) * r.factor : 0
}

export type AnalogUnit = 'Ω' | 'kΩ' | 'MΩ' | 'mV' | 'V' | 'µA' | 'mA' | 'A'
export const ANALOG_UNITS: readonly AnalogUnit[] = ['Ω', 'kΩ', 'MΩ', 'mV', 'V', 'µA', 'mA', 'A']
export const ANALOG_UNIT_SCALE: Record<AnalogUnit, number> = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, mV: 1e-3, V: 1, 'µA': 1e-6, mA: 1e-3, A: 1 }

export function unitsFor(fn: AnalogFn): AnalogUnit[] {
  if (fn === 'ohm') return ['Ω', 'kΩ', 'MΩ']
  if (fn === 'dcma') return ['µA', 'mA', 'A']
  return ['mV', 'V']
}

export function checkAnalog(item: AnalogItem, value: number, unit: AnalogUnit): boolean {
  const r = analogRange(item.range)
  if (!r || !unitsFor(r.fn).includes(unit) || !Number.isFinite(value)) return false
  return Math.abs(value * ANALOG_UNIT_SCALE[unit] - answerOf(item)) <= toleranceOf(item) * (1 + 1e-9)
}

const sig3 = (v: number) => String(Number(v.toPrecision(3)))

export function formatQuantity(base: number, fn: AnalogFn): string {
  if (fn === 'ohm') return base >= 1e6 ? `${sig3(base / 1e6)} MΩ` : base >= 1e3 ? `${sig3(base / 1e3)} kΩ` : `${sig3(base)} Ω`
  if (fn === 'dcma') return base >= 1 ? `${sig3(base)} A` : base >= 1e-3 ? `${sig3(base * 1e3)} mA` : `${sig3(base * 1e6)} µA`
  return base < 1 ? `${sig3(base * 1e3)} mV` : `${sig3(base)} V`
}

const SCALE_NAME: Record<AnalogScale, string> = {
  ohm: 'Ω scale at the top',
  dc10: 'DC 0 to 10 scale', dc50: 'DC 0 to 50 scale', dc250: 'DC 0 to 250 scale',
  ac10: 'AC 0 to 10 scale', ac50: 'AC 0 to 50 scale', ac250: 'AC 0 to 250 scale',
}

function factorPhrase(r: AnalogRange): string {
  // mA ranges are read in mA, so their factor is stated against milliamps.
  const f = r.fn === 'dcma' ? r.factor * 1000 : r.factor
  if (Math.abs(f - 1) < 1e-9) return r.fn === 'dcma' ? 'read it directly in mA' : 'read it directly'
  if (f > 1) return `multiply by ${Math.round(f).toLocaleString('en-US')}`
  return `divide by ${Math.round(1 / f).toLocaleString('en-US')}`
}

export function explainAnalog(item: AnalogItem): string {
  const r = analogRange(item.range)
  if (!r) return ''
  return `Knob on ${r.label}. Read the ${SCALE_NAME[r.scale]} and ${factorPhrase(r)}. The needle is at about ${sig3(item.scaleValue)}, so the reading is about ${formatQuantity(answerOf(item), r.fn)}.`
}

function scaleValueFor(rand: () => number, scale: AnalogScale): number {
  if (scale === 'ohm') {
    const intervals = OHM_TICKS.map((lo, i) => [lo, OHM_TICKS[i + 1]] as const).filter(([, hi]) => hi !== undefined && hi <= 500)
    const [lo, hi] = intervals[Math.floor(rand() * intervals.length)] ?? [0, 0.5]
    return Number((lo + rand() * ((hi ?? lo) - lo)).toPrecision(4))
  }
  return Number((SCALE_FULL[scale] * (0.05 + rand() * 0.93)).toPrecision(4))
}

export function analogRun(seed: number): AnalogItem[] {
  const rand = mulberry32(Math.imul(seed ^ 0x1b873593, 0xcc9e2d51))
  const all: AnalogFn[] = ['ohm', 'dcv', 'acv', 'dcma']
  const fns: AnalogFn[] = ['ohm', 'ohm', 'dcv', 'dcv', 'acv', 'dcma']
  while (fns.length < 10) fns.push(all[Math.floor(rand() * all.length)] ?? 'dcv')
  for (let i = fns.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const a = fns[i]
    const b = fns[j]
    if (a !== undefined && b !== undefined) { fns[i] = b; fns[j] = a }
  }
  return fns.map((fn, i) => {
    const ranges = ANALOG_RANGES.filter(r => r.fn === fn)
    const r = ranges[Math.floor(rand() * ranges.length)] ?? ANALOG_RANGES[0]!
    return { id: `A${i + 1}`, range: r.id, scaleValue: scaleValueFor(rand, r.scale) }
  })
}

export function analogEvidence(
  seed: number,
  items: AnalogItem[],
  given: Record<string, { value: number; unit: AnalogUnit } | null>,
): Record<string, unknown> {
  const rows = items.map(i => {
    const g = given[i.id] ?? null
    const ok = g !== null && checkAnalog(i, g.value, g.unit)
    return { id: i.id, fn: analogRange(i.range)?.fn, range: i.range, answer: answerOf(i), given: g ? g.value * ANALOG_UNIT_SCALE[g.unit] : null, ok }
  })
  return { version: 2, mode: 'analog', seed, items: rows, wrong: rows.filter(r => !r.ok).map(r => r.id) }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run tests/analog.test.ts` then `npx tsc -b`
Expected: PASS.

- [ ] **Step 5: Mutation-check**

1. Make `halfDivision` return a constant 50 for the ohm scale → "uses the local tick spacing" and "does not reward a fixed answer" fail.
2. Drop the forced `['ohm','ohm','dcv','dcv','acv','dcma']` start and draw all ten at random → "every function represented" fails.
Restore both.

- [ ] **Step 6: Commit**

```bash
git add src/lib/analog.ts tests/analog.test.ts
git commit -m "feat: analog meter reading engine

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Tap to clip, hints and Free look copy

**Files:**
- Create: `src/lib/meterInput.ts`, `src/lib/meterHints.ts`, `src/content/meter.ts`
- Test: `tests/meter-input.test.ts`, `tests/meter-hints.test.ts`

**Interfaces:**
- Consumes: `stepDial`, `dialPosition`, `DIAL`, `Jack`, `MeterState`, `Display` from meter; `PartKind` from samples.
- Produces:
  - `type Armed = 'tip:red' | 'tip:black' | 'plug:red' | 'plug:black' | 'part'`, `interface InputState { armed: Armed | null }`
  - `JACKS: readonly Jack[]`, `initialMeter(): MeterState`, `clearClips(m): MeterState`
  - `applyPick(input, meter, pick: string | null, leads: readonly string[]): { input; meter; note: string | null }`
  - Pick ids: `tip:red`, `tip:black`, `plug:red`, `plug:black`, `jack:<Jack>`, `lead:<leadId>`, `part`, `cx`, `dial:<positionId>`, `dial:up`, `dial:down`, `power`, `hold`, `display`, `hfe`, `null` for empty space.
  - `hintFor(m: MeterState, shown: Display, onPart: boolean): string`
  - `CONTROL_INFO: Record<string, { name: string; text: string }>`, `PART_INFO: Record<PartKind, { name: string; text: string }>`, `SAFETY_TEXT: string`, `infoFor(pick: string): { name: string; text: string } | null`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/meter-input.test.ts
import { applyPick, clearClips, initialMeter } from '../src/lib/meterInput'
import { CONTROL_INFO, PART_INFO, SAFETY_TEXT, infoFor } from '../src/content/meter'

const leads = ['a', 'b']
const dash = new RegExp('[\\u2013\\u2014]')

describe('tap to clip', () => {
  it('starts off, with the plugs out', () => {
    expect(initialMeter()).toEqual({ power: true, dial: 'off', red: { jack: null, clip: null }, black: { jack: null, clip: null }, cx: false })
  })
  it('clips a tip to a lead in two taps, and unclips on a third', () => {
    let r = applyPick({ armed: null }, initialMeter(), 'tip:red', leads)
    expect(r.input.armed).toBe('tip:red')
    r = applyPick(r.input, r.meter, 'lead:a', leads)
    expect(r.meter.red.clip).toBe('a')
    expect(r.input.armed).toBeNull()
    r = applyPick(r.input, r.meter, 'tip:red', leads)
    expect(r.meter.red.clip).toBeNull()
  })
  it('asks for a tip first', () => {
    expect(applyPick({ armed: null }, initialMeter(), 'lead:a', leads).note).toMatch(/probe tip first/)
  })
  it('plugs one plug per jack', () => {
    let r = applyPick({ armed: 'plug:red' }, initialMeter(), 'jack:COM', leads)
    expect(r.meter.red.jack).toBe('COM')
    r = applyPick({ armed: 'plug:black' }, r.meter, 'jack:COM', leads)
    expect(r.meter.black.jack).toBe('COM')
    expect(r.meter.red.jack).toBeNull()
  })
  it('puts the part in the Cx slot, freeing the clips, and takes it out again', () => {
    let r = applyPick({ armed: 'tip:red' }, initialMeter(), 'lead:a', leads)
    r = applyPick({ armed: 'part' }, r.meter, 'cx', leads)
    expect(r.meter.cx).toBe(true)
    expect(r.meter.red.clip).toBeNull()
    r = applyPick(r.input, r.meter, 'cx', leads)
    expect(r.meter.cx).toBe(false)
  })
  it('turns the dial by step or to a position, and ignores unknown ids', () => {
    let r = applyPick({ armed: null }, initialMeter(), 'dial:up', leads)
    expect(r.meter.dial).toBe('dcv-1000')
    r = applyPick(r.input, r.meter, 'dial:ohm-20k', leads)
    expect(r.meter.dial).toBe('ohm-20k')
    expect(applyPick(r.input, r.meter, 'dial:nonsense', leads).meter.dial).toBe('ohm-20k')
  })
  it('clears clips for a new sample but keeps dial and jacks', () => {
    const m = { ...initialMeter(), dial: 'diode', red: { jack: 'VOhm' as const, clip: 'a' }, cx: true }
    expect(clearClips(m)).toEqual({ ...m, red: { jack: 'VOhm', clip: null }, cx: false })
  })
})

describe('free look copy', () => {
  it('describes every control and part without dashes', () => {
    for (const [id, info] of Object.entries({ ...CONTROL_INFO, ...PART_INFO })) {
      expect(info.name, id).not.toBe('')
      expect(info.text, id).not.toMatch(dash)
    }
    expect(SAFETY_TEXT).not.toMatch(dash)
    expect(infoFor('jack:COM')?.name).toBe('COM jack')
    expect(infoFor('dial:ohm-20k')?.name).toBe('Range dial')
  })
})
```

```ts
// tests/meter-hints.test.ts
import { hintFor } from '../src/lib/meterHints'
import { DIAL, read } from '../src/lib/meter'
import type { MeterState } from '../src/lib/meter'
import { CONDITIONS, KINDS, LEADS, VALUES, VARIANTS, deviceOf, makeSample, variantAllowed } from '../src/lib/samples'

const JUDGING = new RegExp('\\b(good|faulty|open|short|shorted|leaky|leak|drift|drifted|blown|bad|broken|defective|healthy)\\b', 'i')

describe('practice hints', () => {
  it('never judge the part, on any part, condition or dial position', () => {
    for (const kind of KINDS) for (const fault of CONDITIONS[kind]) {
      const nominal = VALUES[kind][0]!
      const variant = VARIANTS[kind].find(v => variantAllowed(kind, nominal, v))!
      const s = makeSample('S1', { kind, nominal, variant, fault }, 3)
      const d = deviceOf(s, false)
      const [a, b] = LEADS[kind]
      for (const pos of DIAL) for (const cx of [false, true]) for (const t of [0, 60]) {
        const m: MeterState = { power: true, dial: pos.id, red: { jack: 'VOhm', clip: cx ? null : a! }, black: { jack: 'COM', clip: cx ? null : b! }, cx }
        const hint = hintFor(m, read(m, d, t), !cx)
        expect(hint, `${kind} ${fault} ${pos.id}`).not.toMatch(JUDGING)
      }
    }
  })
  it('points at over range and at a finer range', () => {
    const m = (dial: string): MeterState => ({ power: true, dial, red: { jack: 'VOhm', clip: 'a' }, black: { jack: 'COM', clip: 'b' }, cx: false })
    const r = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 1)
    const d = deviceOf(r, false)
    expect(hintFor(m('ohm-2k'), read(m('ohm-2k'), d, 0), true)).toMatch(/higher range/)
    expect(hintFor(m('ohm-2M'), read(m('ohm-2M'), d, 0), true)).toMatch(/lower range/)
  })
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run tests/meter-input.test.ts tests/meter-hints.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Implement `src/lib/meterInput.ts`**

```ts
/**
 * Tap to clip: every scene tap and every control-list button arrives as a
 * pick id, and this turns it into a meter change. Pure, so the 3D view, the
 * flat fallback and the control list all behave the same way.
 */
import { dialPosition, stepDial } from './meter'
import type { Jack, MeterState } from './meter'

export type Armed = 'tip:red' | 'tip:black' | 'plug:red' | 'plug:black' | 'part'
export interface InputState { armed: Armed | null }
export interface InputResult { input: InputState; meter: MeterState; note: string | null }

export const JACKS: readonly Jack[] = ['COM', 'VOhm', 'mA', '20A']

export function initialMeter(): MeterState {
  return { power: true, dial: 'off', red: { jack: null, clip: null }, black: { jack: null, clip: null }, cx: false }
}

export function clearClips(m: MeterState): MeterState {
  return { ...m, red: { ...m.red, clip: null }, black: { ...m.black, clip: null }, cx: false }
}

type Probe = 'red' | 'black'
const isProbe = (x: string): x is Probe => x === 'red' || x === 'black'
const isJack = (x: string): x is Jack => (JACKS as readonly string[]).includes(x)

export function applyPick(input: InputState, meter: MeterState, pick: string | null, leads: readonly string[]): InputResult {
  const idle: InputState = { armed: null }
  if (pick === null) return { input: idle, meter, note: null }
  const at = pick.indexOf(':')
  const kind = at < 0 ? pick : pick.slice(0, at)
  const arg = at < 0 ? '' : pick.slice(at + 1)
  switch (kind) {
    case 'tip': {
      if (!isProbe(arg)) break
      if (meter[arg].clip !== null) return { input: idle, meter: { ...meter, [arg]: { ...meter[arg], clip: null } }, note: null }
      return { input: { armed: `tip:${arg}` }, meter, note: null }
    }
    case 'lead': {
      if (!leads.includes(arg)) break
      const armed = input.armed
      if (armed === 'tip:red' || armed === 'tip:black') {
        const probe: Probe = armed === 'tip:red' ? 'red' : 'black'
        return { input: idle, meter: { ...meter, cx: false, [probe]: { ...meter[probe], clip: arg } }, note: null }
      }
      return { input, meter, note: 'Tap a probe tip first, then the lead to clip it to.' }
    }
    case 'plug':
      if (isProbe(arg)) return { input: { armed: `plug:${arg}` }, meter, note: null }
      break
    case 'jack': {
      if (!isJack(arg)) break
      const armed = input.armed
      if (armed === 'plug:red' || armed === 'plug:black') {
        const probe: Probe = armed === 'plug:red' ? 'red' : 'black'
        const other: Probe = probe === 'red' ? 'black' : 'red'
        const freed = meter[other].jack === arg ? { ...meter[other], jack: null } : meter[other]
        return { input: idle, meter: { ...meter, [other]: freed, [probe]: { ...meter[probe], jack: arg } }, note: null }
      }
      return { input, meter, note: 'Tap a probe plug first, then the jack.' }
    }
    case 'part':
      return { input: { armed: 'part' }, meter, note: null }
    case 'cx':
      if (meter.cx) return { input: idle, meter: { ...meter, cx: false }, note: null }
      if (input.armed === 'part') return { input: idle, meter: { ...clearClipsOnly(meter), cx: true }, note: null }
      return { input, meter, note: 'Tap the part first, then the Cx slot.' }
    case 'dial':
      if (arg === 'up' || arg === 'down') return { input: idle, meter: { ...meter, dial: stepDial(meter.dial, arg === 'up' ? 1 : -1) }, note: null }
      if (dialPosition(arg)) return { input: idle, meter: { ...meter, dial: arg }, note: null }
      break
    case 'power':
      return { input: idle, meter: { ...meter, power: !meter.power }, note: null }
  }
  return { input, meter, note: null }
}

function clearClipsOnly(m: MeterState): MeterState {
  return { ...m, red: { ...m.red, clip: null }, black: { ...m.black, clip: null } }
}
```

- [ ] **Step 4: Implement `src/lib/meterHints.ts`**

```ts
/**
 * Practice hints. They describe what the meter is doing and what to try
 * next, and never say anything about the part's condition; the test in
 * tests/meter-hints.test.ts walks every part, condition and dial position.
 */
import { DIAL, dialPosition, jacksRight } from './meter'
import type { Display, MeterFn, MeterState } from './meter'

const SECTION: Record<MeterFn, string> = {
  off: '', dcv: 'DC volts', acv: 'AC volts', dca: 'DC current', ohm: 'ohms', diode: 'diode and buzzer', cap: 'capacitance', hfe: 'hFE',
}

export function hintFor(m: MeterState, shown: Display, onPart: boolean): string {
  const pos = dialPosition(m.dial)
  if (!m.power) return 'The meter is switched off. Press POWER.'
  if (!pos || pos.fn === 'off') return 'Turn the dial to the function you want to use.'
  if (pos.fn === 'cap') {
    if (!m.cx) return 'Capacitance is read in the Cx slot. Tap the part, then the slot.'
  } else {
    if (!jacksRight(m, pos)) {
      return pos.fn === 'dca'
        ? 'For current, the black plug goes in COM and the red plug in mA or 20A.'
        : 'Plug the black lead into COM and the red lead into VΩ.'
    }
    if (!onPart) return 'Clip both probe tips to the leads of the part.'
  }
  if (pos.fn === 'hfe') return 'The hFE setting tests small transistors in the socket. The parts on this bench are not tested this way.'
  if (shown.unstable) return 'The digits keep wandering. Check the part on DC volts for a leftover charge.'
  if (!shown.settled) return 'The reading is still changing. Wait for it to stop.'
  const ranges = DIAL.filter(d => d.fn === pos.fn).sort((a, b) => a.full - b.full)
  const i = ranges.findIndex(d => d.id === pos.id)
  if (shown.overload) {
    if (pos.fn === 'diode') return 'The display shows 1: no current flows this way round. Try the probes the other way too.'
    return i >= 0 && i < ranges.length - 1
      ? 'The display shows 1, which means over range. Try a higher range.'
      : 'The display shows 1 even on the highest range. This meter shows no value here.'
  }
  const count = Math.round(Math.abs(Number(shown.text)) * pos.unitScale / pos.res)
  if (count === 0 && (pos.fn === 'dcv' || pos.fn === 'acv' || pos.fn === 'dca')) return 'The display shows zero. Nothing is driving a voltage or current across these leads.'
  if (i > 0 && count < pos.maxCount / 10) return 'Try a lower range to see more digits.'
  return `The dial is on ${pos.label} ${SECTION[pos.fn]}. The display shows ${shown.text} ${shown.unit}.`
}
```

- [ ] **Step 5: Implement `src/content/meter.ts`**

```ts
/**
 * Free look copy for the multimeter lab: what each control is for and what
 * each part is. Content only; no answers live here, because Free look has no
 * task and the graded modes never show this text.
 */
import type { PartKind } from '../lib/samples'

export interface Info { name: string; text: string }

export const CONTROL_INFO: Record<string, Info> = {
  dial: { name: 'Range dial', text: 'Chooses what the meter measures and the largest value it can show. On a manual range meter you pick the range yourself: start high and turn down until the display shows the most digits without reading 1.' },
  'jack:COM': { name: 'COM jack', text: 'The common input. The black probe plug always goes here.' },
  'jack:VOhm': { name: 'VΩ jack', text: 'The red plug goes here for volts, ohms, the diode test and the buzzer.' },
  'jack:mA': { name: 'mA jack', text: 'For small currents only, in series with a circuit. Never measure volts or ohms with the red plug here.' },
  'jack:20A': { name: '20A jack', text: 'For large currents up to 20 A, for a few seconds at a time. It has no fuse on many meters, so it is used with great care.' },
  cx: { name: 'Cx slot', text: 'Plug a capacitor\'s two leads in here and turn the dial to a capacitance range to read its value. Discharge it first.' },
  hfe: { name: 'hFE socket', text: 'Tests the gain of a small transistor. Each hole is marked E, B or C for NPN and PNP types.' },
  power: { name: 'POWER button', text: 'Switches the meter on and off. Switch off when you finish to save the battery.' },
  hold: { name: 'HOLD button', text: 'Freezes the reading on the display so you can look away from the probes.' },
  display: { name: 'Display', text: 'A 3½ digit display: it counts up to 1999. A lone 1 at the left means the value is over the range you chose.' },
  'tip:red': { name: 'Red probe', text: 'The positive probe. Tap it, then tap a lead, to clip it on.' },
  'tip:black': { name: 'Black probe', text: 'The negative, or common, probe. Tap it, then tap a lead, to clip it on.' },
  'plug:red': { name: 'Red plug', text: 'Tap it, then tap a jack, to plug it in.' },
  'plug:black': { name: 'Black plug', text: 'Tap it, then tap a jack, to plug it in.' },
}

export const PART_INFO: Record<PartKind, Info> = {
  resistor: { name: 'Resistor', text: 'Limits current. Its value is read from the colour bands and checked on an ohms range with the part out of circuit.' },
  electrolytic: { name: 'Electrolytic capacitor', text: 'Stores charge. It has a polarity: the stripe marks the negative lead. Discharge it, then read it in the Cx slot or watch an ohms reading climb.' },
  ceramic: { name: 'Ceramic capacitor', text: 'A small, non-polarised capacitor. The three-digit code gives its value in picofarads: the first two digits, then the number of zeros.' },
  rectifier: { name: 'Rectifier diode', text: 'Lets current through one way only. The band marks the cathode. The diode test shows its forward drop with the red probe on the anode.' },
  'signal-diode': { name: 'Signal diode', text: 'A small, fast diode in a glass body. The black band marks the cathode.' },
  led: { name: 'LED', text: 'A diode that gives light. The longer lead is the anode. On the diode test it shows its forward drop and may glow faintly.' },
  fuse: { name: 'Fuse', text: 'A thin link that melts when too much current flows, protecting the circuit. It is checked for continuity: close to zero ohms.' },
}

export const SAFETY_TEXT =
  'Electrolytic capacitors can hold a charge. Check across the leads on DC volts and discharge through a resistor before you measure ohms or capacitance. In a real appliance a large capacitor can hold a dangerous charge long after it is unplugged. The parts on this bench are out of circuit and unpowered.'

export function infoFor(pick: string): Info | null {
  if (pick.startsWith('dial')) return CONTROL_INFO.dial ?? null
  return CONTROL_INFO[pick] ?? null
}
```

- [ ] **Step 6: Run to verify they pass, then mutation-check**

Run: `npx vitest run tests/meter-input.test.ts tests/meter-hints.test.ts` then `npx tsc -b`. Expected: PASS.
Mutation: make the final hint line read `The part looks good.` → the judging test fails. Restore.

- [ ] **Step 7: Commit**

```bash
git add src/lib/meterInput.ts src/lib/meterHints.ts src/content/meter.ts tests/meter-input.test.ts tests/meter-hints.test.ts
git commit -m "feat: multimeter tap-to-clip input, practice hints and free look copy

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: The 3D meter and the resistor, Free look and Practice

This task is design work: the model must read as a DT-9205A at a glance. Use the most capable model. The Workbench's `scene.ts`, `Scene3D.tsx`, `shapes.ts` and `materials.ts` are the pattern to follow; read them first.

**Files:**
- Modify: `src/lib/workbench.ts` (add material keys), `src/interactives/workbench/materials.ts` (their specs)
- Create: `src/interactives/meter/model.ts`, `parts.ts`, `textures.ts`, `scene.ts`, `Scene3D.tsx`, `ControlList.tsx`, `MeterLab.tsx`
- Modify: `src/interactives/registry.ts` (`multimeter: MeterLab`), `src/content/labs.ts` (the card blurb)
- Test: `tests/meter-models.test.ts` (a guard suite)

**Interfaces:**
- Consumes: everything Tasks 1 to 5 produce; `buildGeometry`, `triangleCount` from `src/interactives/workbench/shapes.ts`; `createMaterials` from `materials.ts`; `ShapeInstance`, `Vec3`, `MaterialKey` from `src/lib/workbench.ts`.
- Produces:
  - `model.ts`: `METER_SHAPES: { inst: ShapeInstance; pick: string }[]` (every mesh with its pick id), `JACK_AT: Record<Jack, Vec3>`, `DIAL_CENTRE: Vec3`, `dialAngle(positionId): number`, `REST: { tip: Record<'red'|'black', Vec3>; plug: Record<'red'|'black', Vec3> }`, `PART_ORIGIN: Vec3`, `CX_AT: Vec3`
  - `parts.ts`: `interface PartModel { shapes: { inst: ShapeInstance; colour?: string; pick: string }[]; leadEnds: Record<string, Vec3>; print: { text: string; at: Vec3; size: [number, number]; rotation?: Vec3 } | null }`, `buildPart(look: PartLook): PartModel`, `BAND_HEX: Record<BandColour, string>`
  - `scene.ts`: `interface MeterSceneState { meter: MeterState; shown: Display; look: PartLook | null; armed: Armed | null }`, `createMeterScene(canvas, opts)` returning `{ setPart(look | null), update(state), setTheme(theme), resetView(), resize(), dispose() }`, where `opts = { onPick(id: string | null), onContextLost(), reducedMotion, lowPower, theme }`
  - `Scene3D.tsx`: default export `{ look, state, onPick, onFail, resetSignal }`
  - `MeterLab.tsx`: `export function MeterLab({ moduleId, config, onEvent }: InteractiveProps)`

- [ ] **Step 1: Materials.** Add these keys to `MaterialKey` in `src/lib/workbench.ts` and specs in `materials.ts`:
  - `meter-face`: dark grey plastic, roughness 0.6.
  - `holster`: the DT-9205A's yellow rubber boot, a warm yellow near `#E8B830`, roughness 0.8, no clearcoat.
  - `lead-red`: a deep crimson PVC near `#9E1B1B`, satin. It must differ in hue and finish from `--danger`, and nothing else uses it.
  - `lead-black`: near black, satin.
  - `lcd`: grey-green `#B9C4A8`; the digits are a canvas texture set by the scene.
  - `resistor-body`: tan `#D9C49A`, roughness 0.7.

  Run `npx vitest run tests/workbench-content.test.ts tests/workbench-shapes.test.ts` to confirm nothing on the Workbench changed.

- [ ] **Step 2: The meter model (`model.ts`).** Pure data, no three.js imports, in centimetres to match a real DT-9205A (about 18.9 × 9.1 × 3.1 cm in its boot). It stands upright, leaning back about 15°, at the left of the mat. Pick ids:
  - `display`
  - `dial`, plus a ring of small invisible-but-pickable tabs, one per `DIAL` position, `dial:<id>`, placed at `dialAngle(id)`
  - `jack:COM`, `jack:VOhm`, `jack:mA`, `jack:20A` (bottom row, in that order from right to left, as on the real meter: 20A, mA, COM, VΩ; check the layout against a photo you already know, and state your choice in the report)
  - `cx` (the capacitance slot above the dial)
  - `hfe` (the round 8-hole socket)
  - `power`
  - `hold`
  - `body` (not pickable for actions, but Free look names it)

  Each probe has a plug body, a boot, a handle and a tip. The tips and plugs are separate groups with pick ids `tip:red`, `tip:black`, `plug:red`, `plug:black`, because the scene moves them.

  `dialAngle` spreads the `DIAL` positions evenly round 360°, OFF at the top.

  `REST` puts the plugs and tips in tidy spots on the mat when unplugged or unclipped. `PART_ORIGIN` is the centre of the mat, to the right of the meter. `CX_AT` is where a part's leads sit when in the slot.

- [ ] **Step 3: The resistor model (`parts.ts`).** `buildPart(look)` switches on `look.kind`. Build the resistor fully:
  - a lathe "dog-bone" body about 6.3 mm long and 2.4 mm across;
  - one thin cylinder band per `look.marking.bands` colour, spaced as on a real part: digits grouped from one end, tolerance band apart at the other; the `colour` field comes from `BAND_HEX`;
  - two tinned leads as tubes bent down to the mat;
  - `leadEnds` `{ a, b }` at the lead tips, pick ids `lead:a` and `lead:b`, with hit areas at least 4 mm across.

  Other kinds return a plain labelled stand-in (a small box, two leads, `leadEnds` for that kind's `LEADS`) until Task 7 replaces them; say so in a comment. Every shape is data only, so `tests/meter-models.test.ts` can build it with `buildGeometry` in Node.

  `BAND_HEX` holds the true code colours. Band red is a real part colour, not the safety token.

- [ ] **Step 4: Textures (`textures.ts`).** Canvas-drawn, no fonts fetched (use `bold 64px monospace` or a system sans):
  - `displayTexture(shown: Display)` redraws the LCD: right-aligned digits in dark grey on the `lcd` colour, the unit annunciator small at the right, and a speaker glyph drawn with paths when `shown.beep`. Blank when `text === ''`.
  - `dialLegend()`: the ring of position labels round the dial, grouped by section, with section names (DCV, ACV, Ω, F, A, hFE, diode symbol).
  - `faceLabels()`: the jack labels (COM, VΩ, mA, 20A), `Cx`, `hFE`, `POWER`, `HOLD` and the model number printed on the face.

- [ ] **Step 5: The scene (`scene.ts`).** Follow the Workbench's `scene.ts`:
  - render on demand;
  - `OrbitControls` with damping off under reduced motion;
  - `RoomEnvironment` reflections, and the contact shadow under the mat;
  - `createMaterials(lowPower)`;
  - one plate-yellow highlight outline for the armed item (the armed tip, plug or part);
  - the `onBeforeCompile` inverted hull with a `customProgramCacheKey` (copy the approach, do not import Workbench internals);
  - camera fit to the meter plus the part, refit on `resetView` and on resize while unmoved;
  - dispose everything on `setPart` and `dispose`;
  - `webglcontextlost` calls `onContextLost`.

  Picking uses a raycast against meshes carrying `userData.pick`. The dial tabs and lead hit areas are invisible meshes (`visible = true`, `material.opacity = 0`, `depthWrite = false`) so they can be hit. A tap with no hit calls `onPick(null)`. A drag (pointer moved more than 6 px) is an orbit, never a pick. A horizontal drag that starts on the dial turns it one detent per 25° and calls `onPick('dial:up')` or `onPick('dial:down')`.

  On `update(state)`:
  - rotate the dial knob to `dialAngle(state.meter.dial)`;
  - place each plug at `JACK_AT[jack]` or `REST.plug`;
  - place each tip at the clipped lead's `leadEnds` entry (offset slightly so the crocodile clip sits on the wire) or at `REST.tip`, or with both at the slot when `meter.cx`;
  - rebuild each lead cable as a `TubeGeometry` along a `CatmullRomCurve3` from the plug, up and over with a gentle sag, to the tip, disposing the old one;
  - redraw the display texture only when `shown.text`, `unit` or `beep` changed;
  - set the LED's emissive when `shown.glow`.

  When `meter.cx` is true the part itself moves to `CX_AT`, standing in the slot.

- [ ] **Step 6: `Scene3D.tsx`.** Copy the Workbench wrapper: lazy default export, `readTheme()` from CSS variables, `ResizeObserver`, a colour-scheme listener, and `try` around `createMeterScene` that calls `onFail`.

- [ ] **Step 7: `ControlList.tsx`.** A list of buttons that emits the same pick ids:
  - a Dial group of every `DIAL` position as a select or button grid, plus up and down;
  - Jacks (for each plug, four jack buttons);
  - Probes (for each tip, one button per lead of the current part, labelled by lead: "Lead 1" and "Lead 2", "+ lead" and "- lead", "Anode" and "Cathode", the names the part's own markings justify);
  - the Cx slot (in and out);
  - Discharge (capacitors only, always shown for every capacitor, never only when charged);
  - Power.

  Buttons use the `.wb-chip` style. It is the keyboard and screen-reader path, so every button has a clear label, and `aria-pressed` where it shows state.

- [ ] **Step 8: `MeterLab.tsx` for Free look and Practice.**
  - State: `mode` (`'free' | 'practice'` in this task), `meter` (`initialMeter()`), `input` (`{ armed: null }`), `sample` (Practice: from a picker; Free look: a fixed good 4.7 kΩ resistor made with `makeSample`), `discharged`, `connectedAt` (ms, reset whenever the meter state or sample changes), `now` (ticked every 100 ms by `setInterval` only while the display is not settled), `simple` (flat view), `info` (Free look text).
  - `const d = deviceOf(sample, discharged)`, `const shown = read(meter, d, (now - connectedAt) / 1000)`.
  - **Free look:** a pick shows `infoFor(pick)` or `PART_INFO[kind]` and does not change the meter, except the dial, the jacks and clipping, which still work so the student can try the controls.
  - **Practice:**
    - a picker: kind (`KIND_LABEL`), value (`VALUES[kind]` shown with `valueLabel`), variant (only those `variantAllowed`), condition (`CONDITIONS[kind]` with `FAULT_LABEL`); a new `makeSample` with a random seed on every change;
    - the hint strip: `hintFor(meter, shown, onPart)`, a toggle to hide it (on by default), and `aria-live="polite"`.
  - Always visible:
    - the display text mirrored in HTML (`aria-live="polite"`) for screen readers;
    - the `SAFETY_TEXT` callout (the `.callout` safety style, the only `--danger` on screen);
    - the Discharge button (for capacitors).
  - Wrap `Scene3D` in `Suspense` and the Workbench's error-boundary pattern. On failure, or when the student chooses the simple view, show a placeholder `ControlList` plus the HTML display (Task 7 builds the real flat view).
  - Presets: `config.preset === 'identify'` shows Free look only; `config.preset === 'test'` shows Practice only **in this task**, with a code comment that Task 7 turns it into a graded run of 5.
  - In Labs (no preset) show a mode switcher with Free look and Practice; Task 7 adds Test the parts, and Task 8 adds Read the analog meter.
  - Nothing is recorded in this task.

- [ ] **Step 9: Wire it in.**
  - `src/interactives/registry.ts`: `multimeter: MeterLab`. Remove the `MultimeterTrainer` import; the file itself is deleted in Task 7.
  - `src/content/labs.ts`: the multimeter card blurb becomes "Use a digital multimeter on resistors, capacitors, diodes, LEDs and fuses, and practise reading an analog meter." This names subjects, never answers; `tests/registry.test.tsx` must pass unchanged.

- [ ] **Step 10: The model guard (`tests/meter-models.test.ts`)**

```ts
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'
import { METER_SHAPES } from '../src/interactives/meter/model'
import { buildPart } from '../src/interactives/meter/parts'
import { CONDITIONS, KINDS, VALUES, VARIANTS, lookOf, makeSample, variantAllowed } from '../src/lib/samples'
import { readFileSync } from 'node:fs'

const tris = (shapes: { inst: { shape: Parameters<typeof buildGeometry>[0] } }[]) =>
  shapes.reduce((n, s) => n + triangleCount(buildGeometry(s.inst.shape)), 0)

describe('multimeter models', () => {
  it('keeps the meter under 30,000 triangles', () => {
    expect(tris(METER_SHAPES)).toBeLessThanOrEqual(30_000)
  })
  it('keeps every part model under 5,000 triangles', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      expect(tris(buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault: 'good' }, 1))).shapes), `${kind} ${variant}`).toBeLessThanOrEqual(5_000)
    }
  })
  it('builds the same model for every condition, except a blown glass fuse', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      const models = CONDITIONS[kind].map(fault => JSON.stringify(buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault }, 1)))))
      if (kind === 'fuse' && variant === 'glass') continue
      for (const m of models) expect(m, `${kind} ${variant}`).toBe(models[0])
    }
  })
  it('keeps the part builder blind to the fault', () => {
    const src = readFileSync('src/interactives/meter/parts.ts', 'utf8')
    for (const word of ['fault', 'actual', 'charge', 'deviceOf']) expect(src, word).not.toMatch(new RegExp(`\\b${word}\\b`))
  })
})
```

Run it. Mutation-check it: temporarily add `fault: s.fault` to what `lookOf` returns and colour the resistor body darker when it is not `'good'`. Watch "same model" fail, then restore. The source scan means `parts.ts` must not contain the words fault, actual, charge or deviceOf even in comments.

- [ ] **Step 11: Browser check (the checkpoint captures).** Start `epas-dev`, open `#/labs/multimeter`. At 1440 × 900 light and 390 × 844 dark:
  - rotate and zoom;
  - plug both leads in by tapping;
  - turn the dial by tapping a tab, by the arrows and by dragging;
  - clip both probes to the resistor;
  - read it on 2k (`1`), 20k (a value) and 200k (fewer digits);
  - unclip;
  - check that the Practice hint text changes sensibly;
  - check that Free look names every control you tap.

  Save captures to `.superpowers/sdd/2026-09-25-3d-multimeter/checkpoint/`:
  - `meter-free-desktop.png`, with the dial legend readable;
  - `meter-practice-desktop.png`, with the probes clipped and a reading showing;
  - `meter-practice-mobile.png`;
  - `meter-dark-desktop.png`.

  Open each image and confirm it looks right. These go to the teacher.

- [ ] **Step 12: Checks and commit.** `npx tsc -b`, `npm test`. Then:

```bash
git add src/lib/workbench.ts src/interactives/workbench/materials.ts src/interactives/meter src/interactives/registry.ts src/content/labs.ts tests/meter-models.test.ts
git commit -m "feat: the 3D DT-9205A with a resistor, free look and practice

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

**CHECKPOINT (controller):** show the teacher the four captures and ask whether the meter looks right before Task 7. Do not start Task 7 until they answer.

---

### Task 7: The other parts, Test the parts, the flat view, and retiring the old trainer

**Files:**
- Modify: `src/interactives/meter/parts.ts`, `MeterLab.tsx`, `ControlList.tsx`, `src/lib/workbench.ts` and `materials.ts` (new part material keys)
- Create: `src/interactives/meter/FlatMeter.tsx`, `src/interactives/meter/AnswerPanel.tsx`, `src/interactives/meter/RunResult.tsx`
- Delete: `src/interactives/MultimeterTrainer.tsx`, `src/lib/measure.ts`, `tests/measure.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 6.
- Produces: `MeterLab` with modes `'free' | 'practice' | 'test'` and presets `identify` (free only) and `test` (graded run of 5 only).

- [ ] **Step 1: Part models.** In `parts.ts`, replace the stand-ins. Each is at most 5,000 triangles and built only from `PartLook`.
  - **Electrolytic:** a can with a rounded top and a scored vent cross. A dark blue sleeve (`electrolytic-sleeve` key) with a lighter stripe down the negative side, printed with minus signs (a canvas print). The value and voltage are printed from `marking.text`. Two radial leads, the negative one shorter. `leadEnds` are `plus` and `minus`.
  - **Ceramic:** an orange-brown disc (`ceramic-disc`) with the code printed from `marking.text`, and two legs.
  - **Rectifier (1N400x):** a black epoxy cylinder with a grey cathode band at the cathode end and the part number printed. Axial leads.
  - **Signal diode (1N4148):** an orange-tinted glass body (`glass-diode`) with a black cathode band. Axial leads.
  - **LED:** a 5 mm lathe dome with a flange, translucent in `led-red`, `led-green` or `led-yellow`. The anode leg is longer. The scene lights it with emissive when `shown.glow`.
  - **Fuse, glass:** a clear tube with two metal end caps and a visible element wire. When `look.blownGlass` is true, the wire is broken with a gap and a faint darkening inside the glass (grey, never red). The end caps are the lead ends (`a`, `b`); there are no wire legs.
  - **Fuse, ceramic:** a white opaque body (`ceramic`) with caps. The rating is printed from `marking.text`. `blownGlass` never applies to it.

  Add the new material keys (`electrolytic-sleeve`, `ceramic-disc`, `glass-diode`, `led-red`, `led-green`, `led-yellow`) with specs. None of them may be close to the `--danger` hue except `led-red`, which is the real colour of a red LED body.

  Re-run `tests/meter-models.test.ts`; all four guards must pass for every kind.

- [ ] **Step 2: Test the parts (graded) in `MeterLab`.**
  - Seed: `Math.floor(Math.random() * 2 ** 31)` per run.
  - Samples: `generateRun(seed, size)`, where size is 8 in Labs and 5 for `preset: 'test'`.
  - State: `run` (`newRun(samples)`), `current` (sample index), `meter`, `input`, `submitted: RunResult | null`.
  - Each render computes `shown` for the current sample with `deviceFor(run, id)`. An effect calls `observe(run, id, meter, t)` on every meter change and on the 100 ms tick while unsettled, and stores the result only when it returns a new object.
  - Previous and Next move between samples; moving calls `clearClips(meter)`, keeping the dial and jacks.
  - Discharge calls `dischargeSample(run, id)`.
  - `AnswerPanel` for the current sample:
    - a reading field (`inputMode="decimal"`), unit buttons from `UNITS`, and an "Over range (1)" button;
    - Good and Faulty buttons;
    - when Faulty, the fault buttons from `FAULT_ORDER` filtered to `CONDITIONS[kind]`, always in that order, labelled with `FAULT_LABEL`.

    Answers call `setAnswer`. No right or wrong is shown before submit.
  - A progress line reads "3 of 8 answered". Submit is enabled when `complete(run)`.
  - On Submit:

```ts
const result = scoreRun(run)
const evidence = evidenceOf(run, result, seed)
recordSim({ simId: 'multimeter', moduleId, score: result.score, at: new Date().toISOString(), evidence })
onEvent?.({ type: 'complete', score: result.score, evidence })
setSubmitted(result)
```

  - `RunResult` lists each sample with:
    - what it was (`KIND_LABEL`, `valueLabel`, `FAULT_LABEL`);
    - verdict, fault and reading, each marked Right or Not right, **in neutral ink**: `--pass` for right, `--caution` for not right, never `--danger`;
    - the reading that was expected (`bestDisplay` of the first suitable function) and the one typed;
    - each mistake's `MISTAKE_LABEL`.

    It also shows the total points and a "New run" button, which starts a fresh seed.
  - Switching mode, switching to or from the simple view (by hand or by fallback), or leaving the screen abandons an unsubmitted run with no record. A new run starts when the mode is entered again (the rule the Workbench learned).

- [ ] **Step 3: Presets final.** `preset: 'test'` shows only Test the parts with 5 samples. `preset: 'identify'` shows only Free look. Remove the Task 6 comment.

- [ ] **Step 4: The flat view (`FlatMeter.tsx`).** An SVG front of the meter with:
  - the display (the same `shown` text);
  - the dial as a ring of buttons at `dialAngle`;
  - the four jacks as buttons;
  - the Cx slot and Power.

  Beside it is a drawn part for the current `PartLook`: resistor bands as rects, printed text, LED colour, the glass fuse's broken wire when `blownGlass`. Each lead is a labelled button. All buttons emit the same pick ids through `applyPick`. It uses no three.js and must not import anything from `src/interactives/meter/scene.ts`. It replaces the Task 6 placeholder in `MeterLab`.

- [ ] **Step 5: Retire the old trainer.**
  - Delete `src/interactives/MultimeterTrainer.tsx`, `src/lib/measure.ts` and `tests/measure.test.ts`.
  - `grep -rn "measure'" src tests` must find nothing that imports the old engine.
  - `tests/store.test.ts` and `tests/export.test.ts` use the string `'multimeter'` only and stay as they are.

- [ ] **Step 6: Browser check.** At 1440 light and 390 dark:
  - one full graded run of 8 in Labs: measure every sample honestly (including a discharge), submit, and read the result;
  - one run of 5 through a Module 1 lesson (find the lesson with `preset: 'test'` in `src/content/m1.ts`);
  - the flat view by the toggle, including a mid-run switch that resets the run;
  - in the store (`localStorage` key `epas.v1`, read it with the browser tool, do not write it), confirm one record per submitted run with `evidence.version === 2` and `evidence.mode === 'test'`, and none for the abandoned run.

  Captures: `meter-test-desktop.png` (mid-run), `meter-result-mobile.png`, `meter-flat-desktop.png`.

- [ ] **Step 7: Checks and commit.** `npx tsc -b`, `npm test`, `npm run verify:offline`.

```bash
git add src/interactives/meter src/lib/workbench.ts src/interactives/workbench/materials.ts tests/meter-models.test.ts
git rm src/interactives/MultimeterTrainer.tsx src/lib/measure.ts tests/measure.test.ts
git commit -m "feat: all core parts, graded runs and the flat view; retire the old trainer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: The analog meter face and its mode

**Files:**
- Create: `src/interactives/meter/AnalogFace.tsx`, `src/interactives/meter/AnalogMode.tsx`
- Modify: `src/interactives/meter/MeterLab.tsx` (add the mode in Labs)
- Test: `tests/analog-face.test.tsx` (a guard suite)

**Interfaces:**
- Consumes: everything in `src/lib/analog.ts`.
- Produces: `AnalogFace({ item }: { item: AnalogItem })`, `AnalogMode({ moduleId, onEvent })`.

- [ ] **Step 1: The face.** An SVG in a viewBox of 600 × 380 with:
  - a cream dial plate;
  - the Ω arc on top: ticks from `OHM_TICKS`, placed by `needleFraction('ohm', v)` mapped to an arc of 100° centred at the top; labels at 0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1k, 2k and ∞; 0 at the right;
  - the DC arc below: major ticks with labels for 0 to 10, 0 to 50 and 0 to 250 as three label rows, and minor ticks at `SCALE_MINOR.dc10` spacing;
  - the AC arc in dark orange `#B5651D` (not red; see the spec), with its own three label rows;
  - a mirror strip (a light grey band with a faint gradient) under the arcs;
  - the needle, a thin dark line from the pivot at `needleFraction(scale, item.scaleValue)` on its scale's arc;
  - the range knob drawn below with every range legend printed round it (fixed text, the same for every item), its pointer at the item's range, and one line beside it reading `Knob: ${label}`;
  - a small legend line: "AC scale printed in orange here; red on the real meter."

  The fixed scale drawing must be identical for every item: derive it from constants only. Only the needle angle and the knob label depend on the item. Give the SVG `role="img"` and `aria-label={`Analog meter, knob on ${label}`}`.

- [ ] **Step 2: The mode (`AnalogMode.tsx`).**
  - A run is `analogRun(seed)` with a fresh seed.
  - For the current item: the face, a number field, unit buttons from `unitsFor(fn)`, and Check.
  - On Check, show "Right" or "Not right" in `--pass` or `--caution`, with `explainAnalog(item)`, then Next.
  - After the tenth answer, record:

```ts
const evidence = analogEvidence(seed, items, given)
const score = (items.length - (evidence.wrong as string[]).length) / items.length
recordSim({ simId: 'multimeter', moduleId, score, at: new Date().toISOString(), evidence })
onEvent?.({ type: 'complete', score, evidence })
```

  - Show the total and a "New run" button.
  - The mode says plainly: "This practice needs you to see the meter face. A screen reader cannot read the needle."
  - Leaving the mode mid-run abandons it without a record.

- [ ] **Step 3: The face guard (`tests/analog-face.test.tsx`)**

```tsx
import { render } from '@testing-library/react'
import { AnalogFace } from '../src/interactives/meter/AnalogFace'
import { ANALOG_RANGES, analogRange, analogRun, answerOf, formatQuantity } from '../src/lib/analog'

const textOf = (el: HTMLElement) => [...el.querySelectorAll('text')].map(t => t.textContent ?? '').join('|')

describe('the analog face', () => {
  it('prints the same scales for every item; only the knob label differs', () => {
    const base = render(<AnalogFace item={{ id: 'A1', range: 'dcv-10', scaleValue: 3 }} />)
    const baseText = textOf(base.container).replace('Knob: DC V 10', '')
    base.unmount()
    for (const seed of [1, 2, 3, 4, 5]) for (const item of analogRun(seed)) {
      const r = render(<AnalogFace item={item} />)
      const label = analogRange(item.range)!.label
      expect(textOf(r.container).replace(`Knob: ${label}`, '')).toBe(baseText)
      r.unmount()
    }
  })
  it('never names the answer in its accessible text', () => {
    for (const item of analogRun(9)) {
      const r = render(<AnalogFace item={item} />)
      const aria = r.container.querySelector('[role="img"]')!.getAttribute('aria-label') ?? ''
      expect(aria).not.toContain(formatQuantity(answerOf(item), analogRange(item.range)!.fn))
      expect(aria).toContain(analogRange(item.range)!.label)
      r.unmount()
    }
  })
  it('knows every range', () => {
    for (const r of ANALOG_RANGES) expect(() => render(<AnalogFace item={{ id: 'A1', range: r.id, scaleValue: 1 }} />).unmount()).not.toThrow()
  })
})
```

`@testing-library/react` is already a dev dependency (`tests/task-sheet.test.tsx` uses it).

Mutation-check: print the formatted answer as a `<text>` under the needle; the first test fails. Restore.

- [ ] **Step 4: Browser check.** Do one full analog run at 390 dark and 1440 light: the scales are legible at 390, the explanations read well, and one record exists with `mode === 'analog'`. Capture `analog-mobile.png` and `analog-desktop.png`.

- [ ] **Step 5: Commit.** `npx tsc -b`, `npm test`.

```bash
git add src/interactives/meter/AnalogFace.tsx src/interactives/meter/AnalogMode.tsx src/interactives/meter/MeterLab.tsx tests/analog-face.test.tsx
git commit -m "feat: analog meter reading practice

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Docs and final checks

**Files:**
- Modify: `CLAUDE.md`, `docs/DESIGN.md`, `docs/RESEARCH-CONTEXT.md`, `docs/superpowers/plans/STATUS.md`, `docs/superpowers/plans/CARRY-FORWARD.md`

- [ ] **Step 1: `CLAUDE.md`.** Read the code before writing any claim.
  - Engines table: replace `measure.ts` with `meter.ts`, `samples.ts`, `bench.ts` and `analog.ts` (one line each), plus `meterInput.ts` and `meterHints.ts`.
  - Content paragraph: `src/content/meter.ts`.
  - The WebGL paragraph: three.js is imported under `src/interactives/workbench/` and `src/interactives/meter/`, and both scenes are lazy.
  - Guard tests: add `tests/meter-samples.test.ts`, `tests/meter-bench.test.ts`, `tests/analog.test.ts`, `tests/meter-models.test.ts` and `tests/analog-face.test.tsx`, each described by what it really checks. Recount the suites honestly.
  - Exploit family: if a new member was found during this plan, add it in the house style and bump the counts. Otherwise add one sentence to the "Measure anything new" paragraph: a typed reading counts only against the best-range display the student saw, because on a coarse range the marked value and the reading look the same.

- [ ] **Step 2: `DESIGN.md`.** Add a short "Multimeter lab" section:
  - the meter's materials;
  - the red probe lead and red resistor band as real object colours, distinct from `--danger`;
  - the analog AC scale drawn in dark orange;
  - results in `--pass` and `--caution`;
  - the one safety callout.

- [ ] **Step 3: `RESEARCH-CONTEXT.md`.**
  - The labs table row for the multimeter.
  - The record shapes for `mode: 'test'` and `mode: 'analog'`.
  - Success as `evidence.wrong.length === 0` for version 2.
  - The warning that version-less multimeter records are the old five-part bench, mean success by `score === 1`, and must never be pooled with version 2.
  - Meter-handling mistakes as a separate measure.
  - A dated row in the change log.

- [ ] **Step 4: `STATUS.md` and `CARRY-FORWARD.md`.**
  - STATUS: a plan 12 row with the test count. Stages 2 and 3 are next.
  - CARRY-FORWARD, a plan 12 section:
    - the teacher's review of the typical readings (spec 6.3) and of `OHM_CENTRE`;
    - the 1.999 V diode limit and the lab's LED ranges;
    - the deferred minors from the ledger;
    - the measured single-file size (`npm run build:file`, the byte size of `release/EPAS-Grade-12.html`) against 1,671,787 before this plan;
    - the old trainer's CARRY-FORWARD entries ("writes one row when all five components have been judged", "multimeter means success by `score === 1`") marked as applying to version-less records only.

- [ ] **Step 5: Final checks.** Run `npx tsc -b`, `npm test`, `npm run verify:offline` and `npm run build:file`. Then grep every file this plan touched for U+2013 and U+2014 and report zero.

- [ ] **Step 6: Commit.**

```bash
git add CLAUDE.md docs
git commit -m "docs: record the 3D multimeter lab

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the tasks (controller)

1. One batched browser round at 390 and 1440, light and dark: Free look, Practice, one graded run of 8, the lesson run of 5, one analog run, and the flat view. Fix, confirm once, stop.
2. Final whole-branch review on the most capable model, hunting explicitly for an eleventh exploit-family member (position, colour, labels, ordering, timing, hints, the flat view, the result screen, anything the 3D shows before measuring). One fix wave, then a scoped re-review.
3. Merge locally into master per the standing preference. Do not push, redeploy or rebuild the APK without the teacher's say-so.

## Self-review

- **Spec coverage.**
  - Section 4 modes: Free look and Practice in Task 6, Test in Task 7, Analog in Task 8.
  - 4.5 presets: Tasks 6 and 7. 4.6 safety callout: Task 6.
  - Section 5 meter: Task 1, drawn in Task 6.
  - Section 6 samples: Task 2. Section 7 analog: Tasks 4 and 8.
  - Section 8 scoring and records: Tasks 3, 7 and 8.
  - Section 9: Task 6 for units, interaction and look, Task 7 for the fallback.
  - Section 10 guards: Tasks 2, 3, 4, 6 and 8.
  - Section 11 safety: Tasks 5 and 6. Section 12 build order and the checkpoint: Task 6. Section 13 browser checks: Tasks 6, 7 and 8 and the controller.
- **Spec corrections:** seven, each made by the task that discovers it.
- **Names:**
  - `read`, `mistakes`, `probesOn`, `jacksRight`, `bestRange`, `dialPosition`, `stepDial`, `DIAL`, `OPEN`;
  - `makeSample`, `generateRun`, `deviceOf`, `lookOf`, `LEADS`, `CONDITIONS`, `FAULT_ORDER`, `FAULT_LABEL`, `KIND_LABEL`, `VALUES`, `VARIANTS`, `variantAllowed`, `valueLabel`;
  - `newRun`, `observe`, `dischargeSample`, `setAnswer`, `bestDisplay`, `checkReading`, `suitableFns`, `complete`, `scoreRun`, `evidenceOf`, `deviceFor`, `MISTAKE_LABEL`;
  - `analogRun`, `answerOf`, `toleranceOf`, `checkAnalog`, `explainAnalog`, `analogEvidence`, `unitsFor`;
  - `applyPick`, `initialMeter`, `clearClips`, `hintFor`, `infoFor`.

  These are used with the same signatures in every task.
