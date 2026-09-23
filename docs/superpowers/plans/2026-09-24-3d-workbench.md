# 3D Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new Labs exercise, the 3D Workbench, where a student turns, zooms, takes apart and rebuilds five appliances built in code, taps any part to learn what it is, what it does and how to test it, and is quizzed on finding parts by what they do.

**Architecture:** Appliances are typed data files (`src/content/workbench/`). A pure engine (`src/lib/workbench.ts`) owns take-apart order, reassembly checking and quiz scoring, and is unit-tested. A lazily loaded three.js scene (`src/interactives/workbench/scene.ts`) renders the data; a React shell (`Workbench.tsx`) owns modes, the info panel, the keyboard part list, recording and the simple-view fallback. It registers as one standalone lab, `workbench`.

**Tech Stack:** React 19, TypeScript strict, Vite, Vitest (jsdom), `three@^0.186.0` and `@types/three@^0.186.0` (new), `@phosphor-icons/react` (existing). No other dependency.

**Spec:** `docs/superpowers/specs/2026-09-24-3d-workbench-design.md`. Read it before any task. Where this plan and the spec differ, the ruling at the end of this header explains why.

## Global Constraints

- **Behaviour elsewhere is frozen.** No change to scoring, recording, consent, routing, the service worker, any lesson, any bank item or any existing activity. The Workbench is additive.
- **It never feeds the pre-test, post-test or gain.** Records use `moduleId: 'labs'` exactly as `LabFullScreen` passes it.
- **Persistence goes through `recordSim` in `src/lib/store.ts` only.** Never touch `localStorage`. The simple-view choice lives in React state, not storage.
- **Offline, no CDN, no runtime download.** three.js is bundled. Reflections come from `RoomEnvironment`, generated in code. No image, HDR or model file is fetched.
- **WebGL only inside the Workbench.** `Scene3D` is loaded with `React.lazy`; no other screen may import `three`.
- **No surface may carry an answer.** The Labs card names no part. In Find the part, names are hidden, the keyboard list shows "Part 1" to "Part N", and questions are shuffled per run.
- **Red (`--danger`) is reserved for safety.** In the Workbench it outlines only parts with `danger` set. A wrong answer uses `--caution`.
- **No em dashes or en dashes anywhere** in any string, including CSS `content:` and `aria-label`s.
- **Power state is named in the step text.** The first take-apart step starts "Unplug"; the reassembly finish starts "Restore the supply".
- **44 px minimum targets, visible focus, reduced motion honoured** (moves and camera easing jump to their end).
- **Hover styles only behind `@media (hover: hover) and (pointer: fine)`.** One yellow primary plate per screen.
- **TypeScript runs with `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`.**
- **Mutation-check every guard test before believing it.** Break the data, watch the guard fail, restore.
- **Every task ends with** `npx tsc -b`, `npm test` all green, and a commit ending with a blank line then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **The UI is not unit-tested** (project rule). Engines and content are; screens are driven in a real browser.

**Ruling on spec section 4 and guard 3 (discharge).** The spec says step 1 is "unplug, and discharge the capacitor where there is one". A capacitor cannot be discharged before the case is open, so step 1 says only to unplug, and the discharge instruction lives in the take-apart step that exposes or removes the dangerous part. Guard 3 is written that way: for every danger part, the step that removes it, or an earlier step, contains the word "discharge". Cost if wrong: one sentence moved per appliance.

**Checkpoint.** After Task 5 the controller stops and shows the teacher the flat iron (screenshots and the live lab). Tasks 6 and 7 are not dispatched until the teacher approves the look. This is an explicit exception to the standing "do not stop mid-plan" preference, agreed in the design conversation.

---

## File structure

| File | Responsibility |
|---|---|
| `src/lib/workbench.ts` | **New.** Types and the pure engine. No `three` import. |
| `tests/workbench.test.ts` | **New.** Engine tests. |
| `src/content/workbench/index.ts` | **New.** `APPLIANCES`, `APPLIANCE_ORDER`, `getAppliance`. |
| `src/content/workbench/iron.ts` | **New.** Flat iron. |
| `src/content/workbench/lamp.ts`, `fan.ts` | **New in Task 6.** |
| `src/content/workbench/tv.ts`, `control-board.ts` | **New in Task 7.** |
| `src/interactives/workbench/shapes.ts` | **New.** Data shapes to `THREE.BufferGeometry`. |
| `tests/workbench-content.test.ts` | **New.** Guards over every appliance, including the triangle budget. |
| `src/interactives/workbench/materials.ts` | **New.** The shared physically based material set. |
| `src/interactives/workbench/scene.ts` | **New.** Imperative three.js scene. |
| `src/interactives/workbench/Scene3D.tsx` | **New.** Lazy React wrapper around the scene (default export). |
| `src/interactives/workbench/SimpleView.tsx` | **New.** The no-3D view. |
| `src/interactives/workbench/Workbench.tsx` | **New.** The lab shell. |
| `src/interactives/registry.ts` | **Modify.** Add `workbench`. |
| `src/content/labs.ts` | **Modify.** Add the standalone lab. |
| `src/routes/Labs.tsx` | **Modify.** Icon for `workbench`; full width for it. |
| `src/index.css` | **Modify.** Workbench layout classes. |
| `package.json`, `package-lock.json` | **Modify.** `three`, `@types/three`. |
| Docs (Task 8) | `docs/PRODUCT.md`, `docs/DESIGN.md`, the parent spec section 6.5, `CLAUDE.md`, `docs/superpowers/plans/STATUS.md`, `CARRY-FORWARD.md`, `docs/RESEARCH-CONTEXT.md`. |

World units are centimetres, `y` is up, and the appliance sits on `y = 0`.

---

### Task 1: The engine

**Files:**
- Create: `src/lib/workbench.ts`
- Test: `tests/workbench.test.ts`

**Interfaces:**
- Produces (every later task relies on these exact names):
  - Types `Vec3`, `MaterialKey`, `Shape`, `ShapeInstance`, `TestSetting`, `PartTest`, `Part`, `TakeApartStep`, `FindQuestion`, `Appliance`, `TakeApartState`, `ReassemblyStep`, `TapResult`, `Score`.
  - `TEST_SETTINGS: readonly TestSetting[]`
  - `partById(a: Appliance, id: string): Part | undefined`
  - `removableParts(a: Appliance): Part[]`
  - `currentTakeApartStep(a: Appliance, st: TakeApartState): TakeApartStep | null`
  - `checkTakeApartTap(a: Appliance, st: TakeApartState, partId: string): TapResult`
  - `applyTakeApartTap(st: TakeApartState, partId: string): TakeApartState`
  - `reassemblyOrder(a: Appliance): ReassemblyStep[]`
  - `currentReassemblyStep(a: Appliance, placed: string[]): ReassemblyStep | null`
  - `checkReassemblyTap(a: Appliance, placed: string[], partId: string): TapResult`
  - `findRun(a: Appliance, seed: number): FindQuestion[]`
  - `scoreFind(run: FindQuestion[], firstTaps: Record<string, string>): Score`
  - `scoreReassembly(steps: ReassemblyStep[], wrongStepIds: string[]): Score`

- [ ] **Step 1: Write the failing tests.** `tests/workbench.test.ts`:

```ts
import {
  applyTakeApartTap, checkReassemblyTap, checkTakeApartTap, currentReassemblyStep,
  currentTakeApartStep, findRun, partById, reassemblyOrder, removableParts, scoreFind,
  scoreReassembly,
} from '../src/lib/workbench'
import type { Appliance, Part, TakeApartState } from '../src/lib/workbench'

function part(id: string, extra: Partial<Part> = {}): Part {
  return { id, name: id.toUpperCase(), what: 'w', does: 'd', explode: [0, 1, 0], shapes: [], ...extra }
}

const box: Appliance = {
  id: 'box', name: 'Box', moduleId: 'm1', teacherReviewed: false,
  camera: { position: [10, 10, 10], target: [0, 0, 0] },
  parts: [part('base', { base: true, explode: [0, 0, 0] }), part('lid'), part('screw'), part('board'), part('cap', { danger: 'd' })],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug it.', why: 'y' },
    { id: 's1', remove: ['screw'], text: 'Remove the screw.', why: 'y' },
    { id: 's2', remove: ['lid'], text: 'Lift the lid.', why: 'y' },
    { id: 's3', remove: ['board', 'cap'], text: 'Discharge the cap, then lift out the board.', why: 'y' },
  ],
  reassemblyFinish: 'Restore the supply and check it works.',
  questions: [
    { id: 'q1', prompt: 'p1', answer: 'lid', reason: 'r1' },
    { id: 'q2', prompt: 'p2', answer: 'board', reason: 'r2' },
    { id: 'q3', prompt: 'p3', answer: 'cap', reason: 'r3' },
  ],
}

const fresh: TakeApartState = { safetyDone: false, removed: [] }

describe('parts', () => {
  it('finds a part by id and lists the removable ones', () => {
    expect(partById(box, 'lid')?.name).toBe('LID')
    expect(partById(box, 'nope')).toBeUndefined()
    expect(removableParts(box).map(p => p.id)).toEqual(['lid', 'screw', 'board', 'cap'])
  })
})

describe('take apart', () => {
  it('starts on the safety step and refuses every tap until it is confirmed', () => {
    expect(currentTakeApartStep(box, fresh)?.id).toBe('s0')
    const r = checkTakeApartTap(box, fresh, 'screw')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('Unplug it.')
  })

  it('accepts only the part the current step removes', () => {
    const st = { safetyDone: true, removed: [] }
    expect(currentTakeApartStep(box, st)?.id).toBe('s1')
    expect(checkTakeApartTap(box, st, 'screw').ok).toBe(true)
    const r = checkTakeApartTap(box, st, 'lid')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('Remove the screw.')
  })

  it('keeps a step open until every part it names is removed', () => {
    let st: TakeApartState = { safetyDone: true, removed: ['screw', 'lid'] }
    expect(currentTakeApartStep(box, st)?.id).toBe('s3')
    st = applyTakeApartTap(st, 'board')
    expect(currentTakeApartStep(box, st)?.id).toBe('s3')
    st = applyTakeApartTap(st, 'cap')
    expect(currentTakeApartStep(box, st)).toBeNull()
  })

  it('explains a base part and a part already off', () => {
    const st = { safetyDone: true, removed: ['screw'] }
    const base = checkTakeApartTap(box, st, 'base')
    expect(base.ok).toBe(false)
    if (!base.ok) expect(base.reason).toContain('frame')
    const again = checkTakeApartTap(box, st, 'screw')
    expect(again.ok).toBe(false)
    if (!again.ok) expect(again.reason).toContain('already off')
  })

  it('does not add a part twice', () => {
    expect(applyTakeApartTap({ safetyDone: true, removed: ['screw'] }, 'screw').removed).toEqual(['screw'])
  })
})

describe('reassembly', () => {
  it('is the take-apart order reversed, without the safety step', () => {
    expect(reassemblyOrder(box).map(s => s.place)).toEqual([['board', 'cap'], ['lid'], ['screw']])
  })

  it('accepts the next part and explains a part that goes later', () => {
    expect(currentReassemblyStep(box, [])?.place).toEqual(['board', 'cap'])
    expect(checkReassemblyTap(box, [], 'cap').ok).toBe(true)
    const r = checkReassemblyTap(box, [], 'screw')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('goes back after')
    expect(currentReassemblyStep(box, ['board', 'cap', 'lid', 'screw'])).toBeNull()
  })

  it('explains a part already in place and a base part', () => {
    const placed = checkReassemblyTap(box, ['board', 'cap'], 'board')
    expect(placed.ok).toBe(false)
    if (!placed.ok) expect(placed.reason).toContain('already in place')
    const base = checkReassemblyTap(box, [], 'base')
    expect(base.ok).toBe(false)
    if (!base.ok) expect(base.reason).toContain('never came off')
  })

  it('scores the steps placed right first time', () => {
    const steps = reassemblyOrder(box)
    expect(scoreReassembly(steps, [])).toEqual({ score: 1, wrong: [] })
    const s = scoreReassembly(steps, [steps[1]!.id])
    expect(s.score).toBeCloseTo(2 / 3)
    expect(s.wrong).toEqual([steps[1]!.id])
  })
})

describe('find the part', () => {
  it('returns every question once, in an order that depends on the seed', () => {
    const a = findRun(box, 1).map(q => q.id)
    expect([...a].sort()).toEqual(['q1', 'q2', 'q3'])
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(s => findRun(box, s).map(q => q.id).join()))
    expect(orders.size).toBeGreaterThan(1)
  })

  it('is the same for the same seed', () => {
    expect(findRun(box, 42)).toEqual(findRun(box, 42))
  })

  it('scores first taps, and an unanswered question is wrong', () => {
    const run = findRun(box, 3)
    const taps: Record<string, string> = {}
    for (const q of run) taps[q.id] = q.answer
    expect(scoreFind(run, taps)).toEqual({ score: 1, wrong: [] })
    const [first] = run
    delete taps[first!.id]
    const s = scoreFind(run, taps)
    expect(s.score).toBeCloseTo(2 / 3)
    expect(s.wrong).toEqual([first!.id])
  })
})
```

- [ ] **Step 2: Run, expect FAIL** (`Cannot find module '../src/lib/workbench'`).

Run: `npx vitest run tests/workbench.test.ts`

- [ ] **Step 3: Write `src/lib/workbench.ts`.**

```ts
/**
 * The 3D Workbench: appliance data types and the rules for taking an
 * appliance apart, putting it back, and finding parts by what they do.
 * Pure and total, like every engine in this folder. Nothing here knows
 * about three.js; the scene renders what these types describe.
 */

export type Vec3 = [number, number, number]

export type MaterialKey =
  | 'steel' | 'chrome' | 'aluminium' | 'brass' | 'copper'
  | 'plastic-dark' | 'plastic-light' | 'plastic-colour' | 'plastic-clear'
  | 'rubber' | 'ceramic' | 'pcb' | 'chip' | 'glass' | 'led' | 'led-white'

export type Shape =
  | { kind: 'box'; size: Vec3; radius?: number }
  | { kind: 'cylinder'; radiusTop: number; radiusBottom: number; height: number; segments?: number }
  | { kind: 'lathe'; profile: [number, number][]; segments?: number }
  | { kind: 'extrude'; outline: [number, number][]; depth: number; bevel?: number }
  | { kind: 'torus'; radius: number; tube: number }
  | { kind: 'tube'; path: Vec3[]; radius: number }

export interface ShapeInstance {
  shape: Shape
  material: MaterialKey
  position?: Vec3
  /** Euler angles in radians, applied in XYZ order. */
  rotation?: Vec3
  scale?: Vec3
}

export const TEST_SETTINGS = ['Resistance', 'Continuity', 'Diode', 'DC volts', 'Capacitance'] as const
export type TestSetting = (typeof TEST_SETTINGS)[number]

export interface PartTest {
  setting: TestSetting
  probes: string
  /** What a healthy part reads. Never what a bad one reads. */
  healthy: string
}

export interface Part {
  id: string
  name: string
  what: string
  does: string
  test?: PartTest
  /** A safety warning. Its presence marks the part dangerous. */
  danger?: string
  /** Fades to a ghost when See-through is on. */
  shell?: boolean
  /** Never removed: the frame the rest is built on. */
  base?: boolean
  /** Direction and distance the part travels at Explode = 1. */
  explode: Vec3
  shapes: ShapeInstance[]
}

export interface TakeApartStep {
  id: string
  /** Parts removed in this step. Empty only for the safety step. */
  remove: string[]
  text: string
  why: string
}

export interface FindQuestion {
  id: string
  prompt: string
  answer: string
  /** One line shown after a wrong first tap. */
  reason: string
}

export interface Appliance {
  id: string
  name: string
  moduleId: string
  teacherReviewed: boolean
  camera: { position: Vec3; target: Vec3 }
  parts: Part[]
  /** The first step is the safety step and removes nothing. */
  takeApart: TakeApartStep[]
  /** The last reassembly instruction. It names restoring the supply. */
  reassemblyFinish: string
  questions: FindQuestion[]
  /** An id in src/content/activities, shown in the simple view. */
  fallbackActivity?: string
}

export interface TakeApartState {
  safetyDone: boolean
  removed: string[]
}

export interface ReassemblyStep {
  id: string
  place: string[]
}

export type TapResult = { ok: true } | { ok: false; reason: string }

export interface Score {
  /** 0 to 1. */
  score: number
  wrong: string[]
}

export function partById(a: Appliance, id: string): Part | undefined {
  return a.parts.find(p => p.id === id)
}

export function removableParts(a: Appliance): Part[] {
  return a.parts.filter(p => !p.base)
}

function nameOf(a: Appliance, id: string): string {
  return partById(a, id)?.name ?? id
}

function listNames(a: Appliance, ids: string[]): string {
  const names = ids.map(id => nameOf(a, id))
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function currentTakeApartStep(a: Appliance, st: TakeApartState): TakeApartStep | null {
  if (!st.safetyDone) return a.takeApart[0] ?? null
  for (const step of a.takeApart.slice(1)) {
    if (step.remove.some(id => !st.removed.includes(id))) return step
  }
  return null
}

export function checkTakeApartTap(a: Appliance, st: TakeApartState, partId: string): TapResult {
  const part = partById(a, partId)
  if (!part) return { ok: false, reason: 'That is not part of this appliance.' }
  const step = currentTakeApartStep(a, st)
  if (!st.safetyDone) return { ok: false, reason: `Not yet. First: ${a.takeApart[0]?.text ?? ''}` }
  if (part.base) return { ok: false, reason: `${part.name} stays. It is the frame the rest is built on.` }
  if (st.removed.includes(partId)) return { ok: false, reason: `${part.name} is already off.` }
  if (!step) return { ok: false, reason: 'Everything is already apart.' }
  if (step.remove.includes(partId)) return { ok: true }
  return { ok: false, reason: `Not yet. Next: ${step.text}` }
}

export function applyTakeApartTap(st: TakeApartState, partId: string): TakeApartState {
  if (st.removed.includes(partId)) return st
  return { ...st, removed: [...st.removed, partId] }
}

/** The take-apart order reversed, without the safety step. Never authored. */
export function reassemblyOrder(a: Appliance): ReassemblyStep[] {
  return a.takeApart
    .slice(1)
    .reverse()
    .map(s => ({ id: `re-${s.id}`, place: [...s.remove] }))
}

export function currentReassemblyStep(a: Appliance, placed: string[]): ReassemblyStep | null {
  return reassemblyOrder(a).find(s => s.place.some(id => !placed.includes(id))) ?? null
}

export function checkReassemblyTap(a: Appliance, placed: string[], partId: string): TapResult {
  const part = partById(a, partId)
  if (!part) return { ok: false, reason: 'That is not part of this appliance.' }
  if (part.base) return { ok: false, reason: `${part.name} never came off.` }
  if (placed.includes(partId)) return { ok: false, reason: `${part.name} is already in place.` }
  const step = currentReassemblyStep(a, placed)
  if (!step) return { ok: false, reason: 'Everything is already back.' }
  if (step.place.includes(partId)) return { ok: true }
  const missing = step.place.filter(id => !placed.includes(id))
  return { ok: false, reason: `${part.name} goes back after ${listNames(a, missing)}.` }
}

/** A small seeded generator, so a run is reproducible in a test. */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/** The questions in a shuffled order. The screen passes a fresh seed per run. */
export function findRun(a: Appliance, seed: number): FindQuestion[] {
  const out = [...a.questions]
  const rand = mulberry32(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}

/** Scored on first taps. A question never answered counts as wrong. */
export function scoreFind(run: FindQuestion[], firstTaps: Record<string, string>): Score {
  const wrong = run.filter(q => firstTaps[q.id] !== q.answer).map(q => q.id)
  return { score: run.length ? (run.length - wrong.length) / run.length : 0, wrong }
}

export function scoreReassembly(steps: ReassemblyStep[], wrongStepIds: string[]): Score {
  const wrong = steps.filter(s => wrongStepIds.includes(s.id)).map(s => s.id)
  return { score: steps.length ? (steps.length - wrong.length) / steps.length : 0, wrong }
}
```

- [ ] **Step 4: Run, expect PASS.** `npx vitest run tests/workbench.test.ts`. Then mutation-check two: make `reassemblyOrder` skip the `.reverse()` and watch "is the take-apart order reversed" fail; make `scoreFind` ignore missing taps (`firstTaps[q.id] !== undefined && ...`) and watch "an unanswered question is wrong" fail. Restore both.

- [ ] **Step 5: Verify and commit.** `npx tsc -b`, `npm test`.

```bash
git add src/lib/workbench.ts tests/workbench.test.ts
git commit -m "feat: the workbench engine: take apart, rebuild and find the part

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: three.js, shapes, the flat iron, and the content guards

**Files:**
- Modify: `package.json`, `package-lock.json`
- Create: `src/interactives/workbench/shapes.ts`, `src/content/workbench/index.ts`, `src/content/workbench/iron.ts`, `tests/workbench-content.test.ts`

**Interfaces:**
- Consumes: every type from Task 1.
- Produces: `buildGeometry(shape: Shape): THREE.BufferGeometry`, `triangleCount(g: THREE.BufferGeometry): number` in `shapes.ts`; `APPLIANCES: Record<string, Appliance>`, `APPLIANCE_ORDER: string[]`, `getAppliance(id: string): Appliance | undefined` in `src/content/workbench/index.ts`; `iron: Appliance`.

- [ ] **Step 1: Install.**

```bash
npm install three@^0.186.0
npm install -D @types/three@^0.186.0
```

- [ ] **Step 2: Write `src/interactives/workbench/shapes.ts`.**

```ts
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Shape } from '../../lib/workbench'

/**
 * Turns the data shape vocabulary into geometry. Every geometry ends with
 * vertex normals, which the outline shader in scene.ts pushes vertices along.
 */
export function buildGeometry(shape: Shape): THREE.BufferGeometry {
  switch (shape.kind) {
    case 'box': {
      const [w, h, d] = shape.size
      const r = shape.radius ?? 0
      return r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d)
    }
    case 'cylinder':
      return new THREE.CylinderGeometry(shape.radiusTop, shape.radiusBottom, shape.height, shape.segments ?? 24)
    case 'lathe':
      return new THREE.LatheGeometry(shape.profile.map(([x, y]) => new THREE.Vector2(x, y)), shape.segments ?? 32)
    case 'extrude': {
      // Outline points are [x, z] in plan view. The shape is drawn in XY with
      // y = -z, extruded along +Z, then rotated so the extrusion runs up +Y.
      const s = new THREE.Shape(shape.outline.map(([x, z]) => new THREE.Vector2(x, -z)))
      const bevel = shape.bevel ?? 0
      const g = new THREE.ExtrudeGeometry(s, {
        depth: shape.depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 12,
      })
      g.rotateX(-Math.PI / 2)
      g.computeVertexNormals()
      return g
    }
    case 'torus':
      return new THREE.TorusGeometry(shape.radius, shape.tube, 12, 40)
    case 'tube': {
      const curve = new THREE.CatmullRomCurve3(shape.path.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
      return new THREE.TubeGeometry(curve, Math.max(16, shape.path.length * 12), shape.radius, 10, false)
    }
  }
}

export function triangleCount(g: THREE.BufferGeometry): number {
  const index = g.getIndex()
  const position = g.getAttribute('position')
  return Math.floor((index ? index.count : position ? position.count : 0) / 3)
}
```

- [ ] **Step 3: Write `src/content/workbench/iron.ts`.**

```ts
import type { Appliance } from '../../lib/workbench'

/** A 1000 to 1200 W dry iron, side on: tip toward +x, cord out of the heel. */
export const iron: Appliance = {
  id: 'iron',
  name: 'Flat iron',
  moduleId: 'm4',
  teacherReviewed: false,
  camera: { position: [24, 17, 26], target: [-1, 4, 0] },
  fallbackActivity: 'flat-iron-parts',
  parts: [
    {
      id: 'soleplate',
      name: 'Soleplate',
      what: 'The flat, polished metal plate that touches the cloth.',
      does: 'Spreads the heat from the element evenly over the fabric and lets the iron glide.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        { shape: { kind: 'extrude', outline: [[-12, -5.5], [5.5, -5.5], [13, 0], [5.5, 5.5], [-12, 5.5]], depth: 0.8, bevel: 0.25 }, material: 'chrome' },
      ],
    },
    {
      id: 'element',
      name: 'Heating element',
      what: 'A coil of resistance wire sealed inside a metal tube and cast into the soleplate.',
      does: 'Turns electric current into heat. Nearly all of the iron\'s power is used here.',
      test: {
        setting: 'Resistance',
        probes: 'Across the two element terminals, with the wires to them disconnected.',
        healthy: 'A low, steady reading, roughly 40 to 55 ohms for a 1000 to 1200 W iron on 220 to 230 V.',
      },
      base: true,
      explode: [0, 1.5, 0],
      shapes: [
        { shape: { kind: 'tube', path: [[-9, 1.4, -3], [3, 1.4, -3], [7, 1.4, 0], [3, 1.4, 3], [-9, 1.4, 3]], radius: 0.4 }, material: 'steel' },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 1.2 }, material: 'brass', position: [-9, 2, -3] },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 1.2 }, material: 'brass', position: [-9, 2, 3] },
      ],
    },
    {
      id: 'thermostat',
      name: 'Thermostat',
      what: 'A switch built on a bimetallic strip, which bends as it warms.',
      does: 'Opens its contacts when the plate reaches the chosen temperature and closes them again as it cools, which is why the pilot lamp keeps turning on and off.',
      test: {
        setting: 'Continuity',
        probes: 'Across the two thermostat terminals, iron cold, dial turned to its highest setting.',
        healthy: 'Continuity, near 0 ohms. Turned fully to off, it reads open.',
      },
      explode: [0, 5, 0],
      shapes: [
        { shape: { kind: 'box', size: [3.2, 0.8, 2.2], radius: 0.15 }, material: 'ceramic', position: [-2, 1.6, 0] },
        { shape: { kind: 'box', size: [3.4, 0.15, 0.9] }, material: 'steel', position: [-2, 2.15, 0] },
        { shape: { kind: 'cylinder', radiusTop: 0.25, radiusBottom: 0.25, height: 3.2 }, material: 'steel', position: [-2, 3.8, 0] },
      ],
    },
    {
      id: 'dial',
      name: 'Temperature dial',
      what: 'The knob you turn to choose the fabric setting.',
      does: 'Turns the thermostat\'s adjusting spindle, which sets how far the strip must bend before it opens.',
      explode: [0, 7, 6],
      shapes: [
        { shape: { kind: 'lathe', profile: [[0, 0], [1.7, 0], [1.8, 0.4], [1.55, 1.2], [0, 1.3]] }, material: 'plastic-dark', position: [-2, 5.5, 0] },
        { shape: { kind: 'box', size: [0.3, 0.2, 1.3] }, material: 'plastic-light', position: [-2, 6.85, -0.8] },
      ],
    },
    {
      id: 'fuse',
      name: 'Thermal fuse',
      what: 'A one-time safety cut-out, with its temperature rating printed on the body.',
      does: 'Opens permanently if the iron overheats, for example if the thermostat contacts weld shut. It does not reset and must be replaced with one of the same rating.',
      test: {
        setting: 'Continuity',
        probes: 'Across the fuse\'s two leads, with one lead disconnected.',
        healthy: 'Continuity, near 0 ohms.',
      },
      explode: [0, 3, 6],
      shapes: [
        { shape: { kind: 'cylinder', radiusTop: 0.35, radiusBottom: 0.35, height: 1.6 }, material: 'ceramic', position: [-7, 2, 1.8], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'tube', path: [[-8.6, 2, 1.8], [-9.4, 2, 2.4], [-9.8, 2, 3]], radius: 0.07 }, material: 'copper' },
        { shape: { kind: 'tube', path: [[-5.4, 2, 1.8], [-4.4, 2.3, 1.2], [-3.4, 2.2, 0.6]], radius: 0.07 }, material: 'copper' },
      ],
    },
    {
      id: 'lamp',
      name: 'Pilot lamp',
      what: 'A small neon indicator lamp wired across the element.',
      does: 'Glows while the thermostat is feeding current to the element, so you can see when the iron is heating.',
      explode: [4, 6, 0],
      shapes: [
        { shape: { kind: 'lathe', profile: [[0, 0], [0.5, 0], [0.5, 0.6], [0.32, 0.95], [0, 1.05]], segments: 20 }, material: 'led', position: [5, 5.4, 0] },
      ],
    },
    {
      id: 'terminal',
      name: 'Terminal block',
      what: 'A heat-proof ceramic block with screw terminals, at the heel of the iron.',
      does: 'Joins the supply cord to the iron\'s internal wiring, away from the hottest part of the plate.',
      explode: [-6, 3, 0],
      shapes: [
        { shape: { kind: 'box', size: [2.4, 1, 3.2], radius: 0.15 }, material: 'ceramic', position: [-10.4, 1.8, 0] },
        { shape: { kind: 'cylinder', radiusTop: 0.35, radiusBottom: 0.35, height: 0.4 }, material: 'brass', position: [-10.4, 2.45, -0.8] },
        { shape: { kind: 'cylinder', radiusTop: 0.35, radiusBottom: 0.35, height: 0.4 }, material: 'brass', position: [-10.4, 2.45, 0.8] },
      ],
    },
    {
      id: 'cord',
      name: 'Supply cord',
      what: 'The flexible two-core supply cord and the rubber sleeve that grips it where it enters.',
      does: 'Brings mains power in. The sleeve stops the cord bending sharply at the entry, where repeated flexing breaks the conductors.',
      test: {
        setting: 'Continuity',
        probes: 'From each plug pin to the matching conductor at the terminal block, flexing the cord near the entry as you watch.',
        healthy: 'Steady continuity on both conductors that does not flicker as the cord flexes, and none between the two.',
      },
      explode: [-9, 0, 0],
      shapes: [
        { shape: { kind: 'tube', path: [[-11, 2, 0], [-14, 2.4, 0], [-18, 1.5, 1.2], [-24, 0.6, 3]], radius: 0.45 }, material: 'rubber' },
        { shape: { kind: 'cylinder', radiusTop: 0.85, radiusBottom: 0.7, height: 3 }, material: 'rubber', position: [-13.4, 2.3, 0], rotation: [0, 0, Math.PI / 2] },
      ],
    },
    {
      id: 'cover',
      name: 'Cover shell',
      what: 'The plastic upper housing.',
      does: 'Keeps fingers away from live terminals and hot metal, and carries the dial and the handle.',
      shell: true,
      explode: [0, 10, 0],
      shapes: [
        { shape: { kind: 'extrude', outline: [[-11.5, -5], [5, -5], [12, 0], [5, 5], [-11.5, 5]], depth: 4, bevel: 0.7 }, material: 'plastic-light', position: [0, 1.1, 0] },
      ],
    },
    {
      id: 'handle',
      name: 'Handle',
      what: 'The moulded grip above the cover.',
      does: 'Lets you hold and steer the iron while keeping your hand clear of the heat.',
      shell: true,
      explode: [0, 15, 0],
      shapes: [
        { shape: { kind: 'tube', path: [[-10, 5.6, 0], [-9, 10, 0], [-2, 11.4, 0], [5, 10, 0], [8, 6, 0]], radius: 1 }, material: 'plastic-dark' },
      ],
    },
    {
      id: 'screws',
      name: 'Housing screws',
      what: 'The screws that hold the housing and handle to the soleplate.',
      does: 'Clamp the upper parts down so they cannot shift or expose the live terminals.',
      explode: [-5, 8, 0],
      shapes: [
        { shape: { kind: 'cylinder', radiusTop: 0.35, radiusBottom: 0.25, height: 1.4 }, material: 'chrome', position: [-11, 6.3, -3.4] },
        { shape: { kind: 'cylinder', radiusTop: 0.35, radiusBottom: 0.25, height: 1.4 }, material: 'chrome', position: [-11, 6.3, 3.4] },
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the iron and let it cool completely before you open it.', why: 'The element carries mains voltage when plugged in, and the soleplate stays hot enough to burn for a long time after.' },
    { id: 's1', remove: ['screws'], text: 'Remove the housing screws at the heel.', why: 'They clamp the housing and handle to the soleplate.' },
    { id: 's2', remove: ['dial'], text: 'Pull the temperature dial straight off its spindle.', why: 'The dial sits over the cover and must come off before the cover can lift.' },
    { id: 's3', remove: ['handle'], text: 'Lift away the handle.', why: 'It is held by the screws you removed and sits over the cover.' },
    { id: 's4', remove: ['cover'], text: 'Lift the cover shell off the soleplate.', why: 'This exposes the thermostat, the thermal fuse and the wiring.' },
    { id: 's5', remove: ['cord'], text: 'Loosen the terminal screws and free the supply cord.', why: 'With the cord free you can test it on its own, end to end.' },
    { id: 's6', remove: ['lamp'], text: 'Unclip the pilot lamp and its leads.', why: 'It is wired across the element and comes out as one piece.' },
    { id: 's7', remove: ['fuse'], text: 'Undo the crimped connectors and remove the thermal fuse.', why: 'It is joined by crimps, never solder, because soldering heat could open it.' },
    { id: 's8', remove: ['thermostat'], text: 'Unscrew the thermostat from the soleplate.', why: 'It is screwed down so it senses the plate temperature directly.' },
    { id: 's9', remove: ['terminal'], text: 'Unscrew the terminal block.', why: 'This leaves only the soleplate with its cast-in element.' },
  ],
  reassemblyFinish: 'Restore the supply and check that the iron heats, the pilot lamp cycles on and off, and the plate settles at the dial setting.',
  questions: [
    { id: 'q1', prompt: 'Which part switches the heat on and off to hold the temperature you chose?', answer: 'thermostat', reason: 'The thermostat\'s bimetallic strip bends as it warms and opens its contacts at the set temperature.' },
    { id: 'q2', prompt: 'Which part cuts the power permanently if the iron overheats?', answer: 'fuse', reason: 'The thermal fuse opens once at its rated temperature and never closes again.' },
    { id: 'q3', prompt: 'Which part turns electric current into heat?', answer: 'element', reason: 'The heating element is the resistance coil cast into the soleplate.' },
    { id: 'q4', prompt: 'Which part shows you when the iron is being supplied?', answer: 'lamp', reason: 'The pilot lamp glows whenever the thermostat is closed.' },
    { id: 'q5', prompt: 'Which part joins the supply cord to the internal wiring?', answer: 'terminal', reason: 'The ceramic terminal block at the heel is where the cord is screwed down.' },
    { id: 'q6', prompt: 'Which part keeps fingers away from the live connections?', answer: 'cover', reason: 'The cover shell encloses the terminals and the hot metal.' },
  ],
}
```

- [ ] **Step 4: Write `src/content/workbench/index.ts`.**

```ts
import type { Appliance } from '../../lib/workbench'
import { iron } from './iron'

/** Switcher order. Adding an appliance is one file plus one line here. */
export const APPLIANCE_ORDER: string[] = ['iron']

export const APPLIANCES: Record<string, Appliance> = {
  iron,
}

export function getAppliance(id: string): Appliance | undefined {
  return APPLIANCES[id]
}
```

- [ ] **Step 5: Write the guards.** `tests/workbench-content.test.ts`:

```ts
import { APPLIANCES, APPLIANCE_ORDER } from '../src/content/workbench'
import { ACTIVITIES } from '../src/content/activities'
import { TEST_SETTINGS, reassemblyOrder } from '../src/lib/workbench'
import type { Appliance } from '../src/lib/workbench'
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'

const all = APPLIANCE_ORDER.map(id => APPLIANCES[id]).filter((a): a is Appliance => a !== undefined)

/** Every student-facing string an appliance carries. */
function strings(a: Appliance): string[] {
  const out = [a.name, a.reassemblyFinish]
  for (const p of a.parts) {
    out.push(p.name, p.what, p.does)
    if (p.danger) out.push(p.danger)
    if (p.test) out.push(p.test.setting, p.test.probes, p.test.healthy)
  }
  for (const s of a.takeApart) out.push(s.text, s.why)
  for (const q of a.questions) out.push(q.prompt, q.reason)
  return out
}

/** Appliances that must carry at least one danger part. Pinned by id. */
const MUST_HAVE_DANGER = ['lamp', 'fan', 'tv', 'control-board']

describe('workbench appliances', () => {
  it('registers every appliance in the switcher, and only those', () => {
    expect([...APPLIANCE_ORDER].sort()).toEqual(Object.keys(APPLIANCES).sort())
    for (const a of all) expect(APPLIANCES[a.id], a.id).toBe(a)
  })

  it('gives every part a unique id and resolves every reference', () => {
    for (const a of all) {
      const ids = a.parts.map(p => p.id)
      expect(new Set(ids).size, a.id).toBe(ids.length)
      for (const s of a.takeApart) for (const id of s.remove) expect(ids, `${a.id} ${s.id}`).toContain(id)
      for (const q of a.questions) expect(ids, `${a.id} ${q.id}`).toContain(q.answer)
      if (a.fallbackActivity) expect(ACTIVITIES[a.fallbackActivity], a.id).toBeDefined()
    }
  })

  it('removes every non-base part in exactly one step, and never a base part', () => {
    for (const a of all) {
      expect(a.parts.some(p => p.base), `${a.id} has a base`).toBe(true)
      const removed = a.takeApart.flatMap(s => s.remove)
      for (const p of a.parts) {
        const n = removed.filter(id => id === p.id).length
        expect(n, `${a.id} ${p.id}`).toBe(p.base ? 0 : 1)
      }
    }
  })

  it('gives every removable part somewhere to move', () => {
    for (const a of all) {
      for (const p of a.parts) {
        if (p.base) continue
        expect(Math.hypot(...p.explode), `${a.id} ${p.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('starts with an unplug step that removes nothing, and ends by restoring the supply', () => {
    for (const a of all) {
      const first = a.takeApart[0]
      expect(first?.remove, a.id).toEqual([])
      expect(first?.text.startsWith('Unplug'), a.id).toBe(true)
      expect(a.reassemblyFinish.startsWith('Restore the supply'), a.id).toBe(true)
      expect(a.takeApart.slice(1).every(s => s.remove.length > 0), a.id).toBe(true)
      expect(reassemblyOrder(a).length, a.id).toBe(a.takeApart.length - 1)
    }
  })

  // A charge-holding part cannot be discharged before the case is open, so
  // the discharge instruction lives in the step that reaches it, or earlier.
  it('says to discharge before any danger part comes out', () => {
    for (const a of all) {
      for (const p of a.parts.filter(q => q.danger)) {
        const at = a.takeApart.findIndex(s => s.remove.includes(p.id))
        const upTo = a.takeApart.slice(0, at + 1).map(s => s.text).join(' ')
        expect(/discharge/i.test(upTo), `${a.id} ${p.id}`).toBe(true)
      }
    }
  })

  it('marks at least one danger part where the appliance holds a charge', () => {
    for (const id of MUST_HAVE_DANGER) {
      const a = APPLIANCES[id]
      if (!a) continue
      expect(a.parts.some(p => p.danger), id).toBe(true)
    }
  })

  it('never gives away an answer in its own question', () => {
    for (const a of all) {
      const answers = a.questions.map(q => q.answer)
      expect(new Set(answers).size, a.id).toBe(answers.length)
      for (const q of a.questions) {
        const part = a.parts.find(p => p.id === q.answer)!
        expect(q.prompt.toLowerCase(), `${a.id} ${q.id}`).not.toContain(part.name.toLowerCase())
        expect(new RegExp(`\\b${q.answer}\\b`, 'i').test(q.prompt), `${a.id} ${q.id}`).toBe(false)
      }
    }
  })

  it('does not ask its questions in the order the parts are listed', () => {
    for (const a of all) {
      const answers = a.questions.map(q => q.answer)
      const listed = a.parts.map(p => p.id).filter(id => answers.includes(id))
      expect(answers.join(), `${a.id} forwards`).not.toBe(listed.join())
      expect(answers.join(), `${a.id} backwards`).not.toBe([...listed].reverse().join())
    }
  })

  // Descriptions say what a part is, what it does and how to test a healthy
  // one. Failure talk would turn the Workbench into a lookup table for the
  // fault labs, which ask the student to reason from readings.
  it('carries no failure or symptom language', () => {
    for (const a of all) {
      for (const s of strings(a)) {
        expect(/\b(fail|fails|failed|failing|faulty|symptom|symptoms)\b/i.test(s), `${a.id}: ${s}`).toBe(false)
      }
    }
  })

  it('uses only the meter settings the modules teach', () => {
    for (const a of all) {
      for (const p of a.parts) if (p.test) expect(TEST_SETTINGS, `${a.id} ${p.id}`).toContain(p.test.setting)
    }
  })

  it('has no em or en dash in any string', () => {
    for (const a of all) for (const s of strings(a)) expect(/[\u2013\u2014]/.test(s), `${a.id}: ${s}`).toBe(false)
  })

  it('stays within the triangle budget', () => {
    for (const a of all) {
      let n = 0
      for (const p of a.parts) {
        for (const inst of p.shapes) {
          const g = buildGeometry(inst.shape)
          n += triangleCount(g)
          g.dispose()
        }
      }
      expect(n, a.id).toBeLessThanOrEqual(40_000)
      expect(n, a.id).toBeGreaterThan(0)
    }
  })
})
```

- [ ] **Step 6: Run.** `npx vitest run tests/workbench-content.test.ts`. Expect PASS. Then mutation-check five guards, one at a time, restoring each: (a) move `'cover'` into step `s3` alongside `'handle'` and also leave it in `s4` (watch "exactly one step" fail); (b) change `s0` text to start "Switch off" (watch the unplug guard fail); (c) change `q3` prompt to "Which part is the heating element?" (watch the give-away guard fail); (d) reorder the six questions to thermostat, fuse, element... into the parts order element, thermostat, fuse, lamp, terminal, cover (watch the order guard fail); (e) add "if it fails" to the fuse's `does` text (watch the language guard fail). Report each red run.

- [ ] **Step 7: Verify and commit.** `npx tsc -b`, `npm test`, `npm run build`.

```bash
git add package.json package-lock.json src/interactives/workbench/shapes.ts src/content/workbench tests/workbench-content.test.ts
git commit -m "feat: the flat iron as workbench data, with content guards

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Materials, the scene, and its React wrapper

**Files:**
- Create: `src/interactives/workbench/materials.ts`, `src/interactives/workbench/scene.ts`, `src/interactives/workbench/Scene3D.tsx`

**Interfaces:**
- Consumes: Task 1 types; `buildGeometry` from Task 2.
- Produces:
  - `createMaterials(): Record<MaterialKey, THREE.MeshStandardMaterial>`
  - `interface SceneTheme { background: string; select: string; next: string; danger: string }`
  - `interface SceneState { selected: string | null; next: string | null; reveal: string | null; removed: string[]; explode: number; seeThrough: boolean; markers: Record<string, number> | null }`
  - `interface SceneHandle { setAppliance(a: Appliance): void; update(s: SceneState): void; setTheme(t: SceneTheme): void; resetView(): void; resize(): void; dispose(): void }`
  - `createScene(canvas: HTMLCanvasElement, opts: { onPick: (partId: string | null) => void; onContextLost: () => void; reducedMotion: boolean; lowPower: boolean; theme: SceneTheme }): SceneHandle`
  - `Scene3D` (default export) with props `{ appliance: Appliance; state: SceneState; onPick: (partId: string | null) => void; onFail: () => void; resetSignal: number }`

This task has no unit tests: it is rendering code, verified in the browser in Task 5. It must type-check and must not be imported by anything that jsdom tests render.

- [ ] **Step 1: Write `src/interactives/workbench/materials.ts`.**

```ts
import * as THREE from 'three'
import type { MaterialKey } from '../../lib/workbench'

type Spec = { color: number; metalness: number; roughness: number; emissive?: number; emissiveIntensity?: number; opacity?: number }

const SPECS: Record<MaterialKey, Spec> = {
  steel: { color: 0x9aa3a8, metalness: 0.9, roughness: 0.35 },
  chrome: { color: 0xe6eaed, metalness: 1, roughness: 0.14 },
  aluminium: { color: 0xc8cdd1, metalness: 0.85, roughness: 0.45 },
  brass: { color: 0xc9a54a, metalness: 1, roughness: 0.3 },
  copper: { color: 0xb8733b, metalness: 1, roughness: 0.35 },
  'plastic-dark': { color: 0x25292c, metalness: 0, roughness: 0.55 },
  'plastic-light': { color: 0xe8ebe7, metalness: 0, roughness: 0.45 },
  'plastic-colour': { color: 0x2f7fb8, metalness: 0, roughness: 0.4 },
  'plastic-clear': { color: 0xf2f5f4, metalness: 0, roughness: 0.08, opacity: 0.35 },
  rubber: { color: 0x1b1d1e, metalness: 0, roughness: 0.9 },
  ceramic: { color: 0xece6d8, metalness: 0, roughness: 0.7 },
  pcb: { color: 0x1f6b3a, metalness: 0.1, roughness: 0.55 },
  chip: { color: 0x131517, metalness: 0.2, roughness: 0.4 },
  glass: { color: 0x2a3238, metalness: 0.2, roughness: 0.06 },
  led: { color: 0xffb347, metalness: 0, roughness: 0.3, emissive: 0xff8a1f, emissiveIntensity: 1.4 },
  'led-white': { color: 0xffffff, metalness: 0, roughness: 0.25, emissive: 0xfff4dc, emissiveIntensity: 1.1 },
}

/** One material per key. Parts clone these so highlighting one part never touches another. */
export function createMaterials(): Record<MaterialKey, THREE.MeshStandardMaterial> {
  const out = {} as Record<MaterialKey, THREE.MeshStandardMaterial>
  for (const [key, s] of Object.entries(SPECS) as [MaterialKey, Spec][]) {
    out[key] = new THREE.MeshStandardMaterial({
      color: s.color,
      metalness: s.metalness,
      roughness: s.roughness,
      emissive: s.emissive ?? 0x000000,
      emissiveIntensity: s.emissiveIntensity ?? 0,
      transparent: s.opacity !== undefined,
      opacity: s.opacity ?? 1,
    })
  }
  return out
}
```

- [ ] **Step 2: Write `src/interactives/workbench/scene.ts`.**

```ts
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Appliance, MaterialKey, Vec3 } from '../../lib/workbench'
import { buildGeometry } from './shapes'
import { createMaterials } from './materials'

export interface SceneTheme { background: string; select: string; next: string; danger: string }

export interface SceneState {
  selected: string | null
  /** The part the take-apart step wants next: the plate-yellow outline. */
  next: string | null
  /** The right answer, shown after a wrong first tap in Find the part. */
  reveal: string | null
  removed: string[]
  explode: number
  seeThrough: boolean
  /** Part id to marker number, shown only in Find the part. */
  markers: Record<string, number> | null
}

export interface SceneHandle {
  setAppliance(a: Appliance): void
  update(s: SceneState): void
  setTheme(t: SceneTheme): void
  resetView(): void
  resize(): void
  dispose(): void
}

interface Options {
  onPick: (partId: string | null) => void
  onContextLost: () => void
  reducedMotion: boolean
  lowPower: boolean
  theme: SceneTheme
}

interface PartNode {
  id: string
  group: THREE.Group
  explode: THREE.Vector3
  target: THREE.Vector3
  shell: boolean
  materials: THREE.MeshStandardMaterial[]
  focus: THREE.Mesh[]
  dangerHull: THREE.Mesh[]
  marker: THREE.Sprite | null
  centre: THREE.Vector3
}

const REMOVED_FACTOR = 1.7
const PICK_SLOP = 6

/** Pushes vertices out along their normals: an outline drawn from the back faces. */
function outlineMaterial(color: string, thickness: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normal * ${thickness.toFixed(4)};`,
    )
  }
  return m
}

function markerSprite(n: number, size: number): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')
  if (g) {
    g.fillStyle = '#141816'
    g.beginPath()
    g.arc(32, 32, 30, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#F2F3EE'
    g.font = 'bold 34px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(n), 32, 34)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }))
  s.renderOrder = 10
  s.scale.set(size, size, size)
  return s
}

function contactShadow(width: number, depth: number): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,0.35)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  }
  const tex = new THREE.CanvasTexture(c)
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = -0.02
  return m
}

const v = (p: Vec3 | undefined, fallback = 0) => new THREE.Vector3(p?.[0] ?? fallback, p?.[1] ?? fallback, p?.[2] ?? fallback)

export function createScene(canvas: HTMLCanvasElement, opts: Options): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.lowPower, powerPreference: 'default' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.5 : 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = env
  const key = new THREE.DirectionalLight(0xffffff, 1.4)
  key.position.set(12, 20, 10)
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.25))

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !opts.reducedMotion
  controls.dampingFactor = 0.12

  const base = createMaterials()
  let theme = opts.theme
  let root = new THREE.Group()
  scene.add(root)
  let nodes: PartNode[] = []
  let state: SceneState = { selected: null, next: null, reveal: null, removed: [], explode: 0, seeThrough: false, markers: null }
  let home = { position: new THREE.Vector3(20, 15, 20), target: new THREE.Vector3() }
  let cameraGoal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let radius = 10
  let raf = 0
  let last = 0
  let disposed = false

  const focusMaterial = outlineMaterial(theme.select, 0.12)
  const dangerMaterial = outlineMaterial(theme.danger, 0.06)

  function schedule() {
    if (!raf && !disposed) raf = requestAnimationFrame(frame)
  }

  function frame(t: number) {
    raf = 0
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60
    last = t
    let moving = false
    const k = 1 - Math.exp(-dt * 12)
    for (const n of nodes) {
      if (opts.reducedMotion) n.group.position.copy(n.target)
      else if (n.group.position.distanceToSquared(n.target) > 1e-5) {
        n.group.position.lerp(n.target, k)
        moving = true
      } else n.group.position.copy(n.target)
    }
    if (cameraGoal) {
      if (opts.reducedMotion) {
        camera.position.copy(cameraGoal.position)
        controls.target.copy(cameraGoal.target)
        cameraGoal = null
      } else {
        camera.position.lerp(cameraGoal.position, k)
        controls.target.lerp(cameraGoal.target, k)
        if (camera.position.distanceToSquared(cameraGoal.position) < 1e-4) cameraGoal = null
        moving = true
      }
    }
    const changed = controls.update()
    renderer.render(scene, camera)
    if (moving || changed || cameraGoal) schedule()
    else last = 0
  }

  function clearAppliance() {
    root.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        if (o instanceof THREE.Mesh && !o.userData.hull) o.geometry.dispose()
        const m = o.material as THREE.Material | THREE.Material[]
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (mat === focusMaterial || mat === dangerMaterial) continue
          if (mat instanceof THREE.SpriteMaterial || mat instanceof THREE.MeshBasicMaterial) mat.map?.dispose()
          mat.dispose()
        }
      }
    })
    scene.remove(root)
    root = new THREE.Group()
    scene.add(root)
    nodes = []
  }

  function setAppliance(a: Appliance) {
    clearAppliance()
    const bounds = new THREE.Box3()
    for (const p of a.parts) {
      const group = new THREE.Group()
      const materials: THREE.MeshStandardMaterial[] = []
      const focus: THREE.Mesh[] = []
      const dangerHull: THREE.Mesh[] = []
      for (const inst of p.shapes) {
        const geometry = buildGeometry(inst.shape)
        const material = base[inst.material as MaterialKey].clone()
        materials.push(material)
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.copy(v(inst.position))
        if (inst.rotation) mesh.rotation.set(...inst.rotation)
        if (inst.scale) mesh.scale.set(...inst.scale)
        mesh.userData.partId = p.id
        group.add(mesh)
        const hull = new THREE.Mesh(geometry, focusMaterial)
        hull.userData.hull = true
        hull.raycast = () => {}
        hull.visible = false
        mesh.add(hull)
        focus.push(hull)
        if (p.danger) {
          const d = new THREE.Mesh(geometry, dangerMaterial)
          d.userData.hull = true
          d.raycast = () => {}
          mesh.add(d)
          dangerHull.push(d)
        }
      }
      root.add(group)
      group.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(group)
      bounds.union(box)
      nodes.push({
        id: p.id, group, explode: v(p.explode), target: new THREE.Vector3(), shell: !!p.shell,
        materials, focus, dangerHull, marker: null, centre: box.getCenter(new THREE.Vector3()),
      })
    }
    const size = bounds.getSize(new THREE.Vector3())
    radius = Math.max(size.x, size.y, size.z)
    root.add(contactShadow(size.x * 1.5, size.z * 1.9))
    home = { position: v(a.camera.position), target: v(a.camera.target) }
    camera.position.copy(home.position)
    controls.target.copy(home.target)
    controls.minDistance = radius * 0.6
    controls.maxDistance = radius * 4
    camera.near = radius / 100
    camera.far = radius * 20
    camera.updateProjectionMatrix()
    update(state)
  }

  function update(s: SceneState) {
    state = s
    const markerSize = radius * 0.06
    for (const n of nodes) {
      const removed = s.removed.includes(n.id)
      n.target.copy(n.explode).multiplyScalar(removed ? REMOVED_FACTOR : s.explode)
      const see = s.seeThrough && n.shell
      for (const m of n.materials) {
        const clear = m.userData.clear ?? (m.userData.clear = m.transparent && m.opacity < 1)
        m.transparent = see || clear
        m.opacity = see ? 0.12 : clear ? 0.35 : 1
        m.depthWrite = !see
        m.needsUpdate = true
      }
      const colour = s.selected === n.id ? theme.select : s.reveal === n.id ? theme.select : s.next === n.id ? theme.next : null
      for (const h of n.focus) h.visible = colour !== null
      if (colour) focusMaterial.color.set(colour)
      const number = s.markers?.[n.id]
      if (number !== undefined && !n.marker) {
        n.marker = markerSprite(number, markerSize)
        n.marker.position.copy(n.centre).add(new THREE.Vector3(0, markerSize * 1.2, 0))
        n.group.add(n.marker)
      } else if (number === undefined && n.marker) {
        n.group.remove(n.marker)
        n.marker.material.map?.dispose()
        n.marker.material.dispose()
        n.marker = null
      }
    }
    schedule()
  }

  function setTheme(t: SceneTheme) {
    theme = t
    scene.background = new THREE.Color(t.background)
    dangerMaterial.color.set(t.danger)
    update(state)
  }

  let down: { x: number; y: number } | null = null
  const raycaster = new THREE.Raycaster()
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > PICK_SLOP) { down = null; return }
    down = null
    const r = canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(root.children, true).find(h => typeof h.object.userData.partId === 'string')
    opts.onPick(hit ? (hit.object.userData.partId as string) : null)
  }
  const onLost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; opts.onContextLost() }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('webglcontextlost', onLost)
  controls.addEventListener('change', schedule)

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    schedule()
  }

  setTheme(theme)
  resize()

  return {
    setAppliance,
    update,
    setTheme,
    resetView() { cameraGoal = { position: home.position.clone(), target: home.target.clone() }; schedule() },
    resize,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('webglcontextlost', onLost)
      controls.removeEventListener('change', schedule)
      controls.dispose()
      clearAppliance()
      for (const m of Object.values(base)) m.dispose()
      focusMaterial.dispose()
      dangerMaterial.dispose()
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
```

- [ ] **Step 3: Write `src/interactives/workbench/Scene3D.tsx`.**

```tsx
import { useEffect, useRef } from 'react'
import type { Appliance } from '../../lib/workbench'
import { createScene } from './scene'
import type { SceneHandle, SceneState, SceneTheme } from './scene'

function readTheme(): SceneTheme {
  const css = getComputedStyle(document.documentElement)
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    background: get('--surface', '#EEF2EF'),
    select: get('--chrome', '#26302B'),
    next: get('--plate', '#F2C230'),
    danger: get('--danger', '#B3372A'),
  }
}

/**
 * The canvas. Loaded with React.lazy by Workbench.tsx, so three.js lands in its
 * own chunk that only this lab ever fetches.
 */
export default function Scene3D({ appliance, state, onPick, onFail, resetSignal }: {
  appliance: Appliance
  state: SceneState
  onPick: (partId: string | null) => void
  onFail: () => void
  resetSignal: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handle = useRef<SceneHandle | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let h: SceneHandle
    try {
      h = createScene(canvas, {
        onPick: id => pick.current(id),
        onContextLost: () => fail.current(),
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        lowPower: ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4,
        theme: readTheme(),
      })
    } catch {
      fail.current()
      return
    }
    handle.current = h
    const ro = new ResizeObserver(() => h.resize())
    ro.observe(canvas)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => h.setTheme(readTheme())
    mq.addEventListener('change', onScheme)
    return () => {
      ro.disconnect()
      mq.removeEventListener('change', onScheme)
      h.dispose()
      handle.current = null
    }
  }, [])

  useEffect(() => { handle.current?.setAppliance(appliance) }, [appliance])
  useEffect(() => { handle.current?.update(state) }, [state])
  useEffect(() => { if (resetSignal > 0) handle.current?.resetView() }, [resetSignal])

  return <canvas ref={canvasRef} aria-hidden className="wb-canvas" />
}
```

- [ ] **Step 4: Verify.** `npx tsc -b` clean and `npm test` all green (nothing renders these yet). If `@types/three` rejects an exact signature used above (for example `controls.update()` returning a boolean), adjust to the typed API and record the change in the report.

- [ ] **Step 5: Commit.**

```bash
git add src/interactives/workbench/materials.ts src/interactives/workbench/scene.ts src/interactives/workbench/Scene3D.tsx
git commit -m "feat: the workbench 3D scene: lighting, picking, outlines, explode

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The Workbench shell, the simple view, and wiring into Labs

**Files:**
- Create: `src/interactives/workbench/Workbench.tsx`, `src/interactives/workbench/SimpleView.tsx`
- Modify: `src/interactives/registry.ts`, `src/content/labs.ts`, `src/routes/Labs.tsx`, `src/index.css`
- Test: `tests/registry.test.tsx` must pass unchanged

**Interfaces:**
- Consumes: Task 1 engine; `APPLIANCES`, `APPLIANCE_ORDER`, `getAppliance`; `Scene3D` (default export) and `SceneState` type.
- Produces: `Workbench(props: InteractiveProps)`, registered as `workbench`; config key `appliance` opens straight on that appliance (used later by lessons).

- [ ] **Step 1: Write `src/interactives/workbench/SimpleView.tsx`.**

```tsx
import type { Appliance } from '../../lib/workbench'
import { ACTIVITIES } from '../../content/activities'
import { HotspotActivity } from '../HotspotActivity'
import { MatchActivity } from '../MatchActivity'

/**
 * What the Workbench shows when the device cannot run 3D, or the student
 * chooses it. Imports the two activity components directly rather than the
 * registry, because the registry imports the Workbench.
 */
export function SimpleView({ appliance, moduleId }: { appliance: Appliance; moduleId: string }) {
  const fa = appliance.fallbackActivity
  const kind = fa ? ACTIVITIES[fa]?.kind : undefined
  if (fa && kind === 'hotspot') return <HotspotActivity moduleId={moduleId} config={{ activity: fa }} />
  if (fa && kind === 'match') return <MatchActivity moduleId={moduleId} config={{ activity: fa }} />

  return (
    <div className="sign" style={{ padding: 0 }}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {appliance.parts.map(p => (
          <li key={p.id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--line)' }}>
            <h3 className="label" style={{ fontSize: '1.15rem', color: 'var(--ink)', margin: '0 0 4px' }}>{p.name}</h3>
            <p style={{ margin: '0 0 4px' }}>{p.what} {p.does}</p>
            {p.test && (
              <p style={{ margin: 0, color: 'var(--ink-2)' }}>
                Where to test: {p.test.setting}. {p.test.probes} A healthy part reads: {p.test.healthy}
              </p>
            )}
          </li>
        ))}
      </ul>
      <ol style={{ margin: 0, padding: '14px 16px 14px 36px' }}>
        {appliance.takeApart.map(s => <li key={s.id} style={{ marginBottom: 6 }}>{s.text}</li>)}
      </ol>
    </div>
  )
}
```

- [ ] **Step 2: Write `src/interactives/workbench/Workbench.tsx`.**

```tsx
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { ArrowCounterClockwise, Warning } from '@phosphor-icons/react'
import { APPLIANCES, APPLIANCE_ORDER } from '../../content/workbench'
import {
  applyTakeApartTap, checkReassemblyTap, checkTakeApartTap, currentTakeApartStep, findRun,
  partById, reassemblyOrder, removableParts, scoreFind, scoreReassembly,
} from '../../lib/workbench'
import type { Appliance, FindQuestion, TakeApartState } from '../../lib/workbench'
import { recordSim } from '../../lib/store'
import { PlateButton } from '../../ui/board/Plate'
import type { InteractiveProps } from '../types'
import type { SceneState } from './scene'
import { SimpleView } from './SimpleView'

const Scene3D = lazy(() => import('./Scene3D'))

type Mode = 'explore' | 'apart' | 'find' | 'rebuild'
const MODES: { id: Mode; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'apart', label: 'Take apart' },
  { id: 'find', label: 'Find the part' },
  { id: 'rebuild', label: 'Put it back' },
]

function canUseWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

interface FindState { run: FindQuestion[]; index: number; taps: Record<string, string>; answered: boolean; done: boolean }
interface RebuildState { placed: string[]; wrongSteps: string[]; done: boolean }
type Message = { tone: 'note' | 'caution' | 'pass'; text: string } | null

const newFind = (a: Appliance): FindState => ({ run: findRun(a, Math.floor(Math.random() * 2 ** 31)), index: 0, taps: {}, answered: false, done: false })

export function Workbench({ moduleId, config, onEvent }: InteractiveProps) {
  const requested = typeof config?.appliance === 'string' ? config.appliance : ''
  const [applianceId, setApplianceId] = useState(APPLIANCES[requested] ? requested : APPLIANCE_ORDER[0] ?? '')
  const appliance = APPLIANCES[applianceId]
  const [mode, setMode] = useState<Mode>('explore')
  const [simple, setSimple] = useState(() => !canUseWebGL())
  const [selected, setSelected] = useState<string | null>(null)
  const [explode, setExplode] = useState(0)
  const [seeThrough, setSeeThrough] = useState(false)
  const [apart, setApart] = useState<TakeApartState>({ safetyDone: false, removed: [] })
  const [find, setFind] = useState<FindState | null>(null)
  const [rebuild, setRebuild] = useState<RebuildState>({ placed: [], wrongSteps: [], done: false })
  const [message, setMessage] = useState<Message>(null)
  const [resetSignal, setResetSignal] = useState(0)

  // A new appliance or a new mode starts that mode from the beginning.
  useEffect(() => {
    setSelected(null)
    setExplode(0)
    setSeeThrough(false)
    setApart({ safetyDone: false, removed: [] })
    setFind(appliance ? newFind(appliance) : null)
    setRebuild({ placed: [], wrongSteps: [], done: false })
    setMessage(null)
  }, [applianceId, mode, appliance])

  const steps = useMemo(() => (appliance ? reassemblyOrder(appliance) : []), [appliance])

  if (!appliance) {
    return <p style={{ color: 'var(--ink-3)' }}>This activity is not available yet.</p>
  }

  const question = find && !find.done ? find.run[find.index] : undefined
  const markers = mode === 'find'
    ? Object.fromEntries(appliance.parts.map((p, i) => [p.id, i + 1]))
    : null
  const removedForScene =
    mode === 'apart' ? apart.removed
      : mode === 'rebuild' ? removableParts(appliance).map(p => p.id).filter(id => !rebuild.placed.includes(id))
        : []
  const nextPart = mode === 'apart' && apart.safetyDone
    ? currentTakeApartStep(appliance, apart)?.remove.find(id => !apart.removed.includes(id)) ?? null
    : null
  const sceneState: SceneState = {
    selected: mode === 'explore' ? selected : null,
    next: nextPart,
    reveal: mode === 'find' && find?.answered && question && find.taps[question.id] !== question.answer ? question.answer : null,
    removed: removedForScene,
    explode: mode === 'explore' ? explode : 0,
    seeThrough: mode === 'explore' && seeThrough,
    markers,
  }

  function record(modeName: 'find' | 'rebuild', score: number, wrong: string[]) {
    const evidence = { appliance: appliance!.id, mode: modeName, wrong }
    recordSim({ simId: 'workbench', moduleId, score, at: new Date().toISOString(), evidence })
    onEvent?.({ type: 'complete', score, evidence })
  }

  function tap(partId: string | null) {
    if (!partId) { if (mode === 'explore') setSelected(null); return }
    const a = appliance!
    if (mode === 'explore') { setSelected(partId); return }
    if (mode === 'apart') {
      const r = checkTakeApartTap(a, apart, partId)
      if (!r.ok) { setMessage({ tone: 'caution', text: r.reason }); return }
      const next = applyTakeApartTap(apart, partId)
      setApart(next)
      setMessage(currentTakeApartStep(a, next) ? null : { tone: 'pass', text: 'Fully apart. Every part is off except the frame.' })
      return
    }
    if (mode === 'find' && find && question && !find.answered) {
      const taps = { ...find.taps, [question.id]: partId }
      setFind({ ...find, taps, answered: true })
      setMessage(partId === question.answer
        ? { tone: 'pass', text: `Right: ${partById(a, partId)?.name ?? ''}.` }
        : { tone: 'caution', text: `Not that one. ${question.reason}` })
      return
    }
    if (mode === 'rebuild' && !rebuild.done) {
      const r = checkReassemblyTap(a, rebuild.placed, partId)
      const step = steps.find(s => s.place.some(id => !rebuild.placed.includes(id)))
      if (!r.ok) {
        setMessage({ tone: 'caution', text: r.reason })
        if (step && !rebuild.wrongSteps.includes(step.id)) setRebuild({ ...rebuild, wrongSteps: [...rebuild.wrongSteps, step.id] })
        return
      }
      const placed = [...rebuild.placed, partId]
      const done = steps.every(s => s.place.every(id => placed.includes(id)))
      setRebuild({ ...rebuild, placed, done })
      setMessage(null)
      if (done) {
        const s = scoreReassembly(steps, rebuild.wrongSteps)
        record('rebuild', s.score, s.wrong)
      }
    }
  }

  function nextQuestion() {
    if (!find) return
    const index = find.index + 1
    if (index >= find.run.length) {
      const s = scoreFind(find.run, find.taps)
      record('find', s.score, s.wrong)
      setFind({ ...find, done: true, answered: false })
      setMessage({ tone: s.wrong.length ? 'note' : 'pass', text: `You found ${find.run.length - s.wrong.length} of ${find.run.length}.` })
      return
    }
    setFind({ ...find, index, answered: false })
    setMessage(null)
  }

  const part = selected ? partById(appliance, selected) : undefined
  const step = mode === 'apart' ? currentTakeApartStep(appliance, apart) : null

  return (
    <section aria-label={`3D workbench, ${appliance.name}`} className="workbench-lab">
      <div className="wb-chips" role="group" aria-label="Appliance">
        {APPLIANCE_ORDER.map(id => (
          <button key={id} type="button" className="wb-chip" aria-pressed={id === applianceId} onClick={() => setApplianceId(id)}>
            {APPLIANCES[id]?.name}
          </button>
        ))}
      </div>

      {!appliance.teacherReviewed && (
        <div role="status" className="callout callout--caution">
          <strong><Warning weight="bold" aria-hidden />Not yet reviewed</strong>
          The part descriptions and test readings for this appliance have not yet been reviewed by your teacher. Confirm any procedure with them before performing it on real equipment.
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="wb-chips" role="group" aria-label="Mode">
          {MODES.map(m => (
            <button key={m.id} type="button" className="wb-chip" aria-pressed={m.id === mode} onClick={() => setMode(m.id)} disabled={simple}>
              {m.label}
            </button>
          ))}
        </div>
        <button type="button" className="wb-link" onClick={() => setSimple(s => !s)}>
          {simple ? 'Try 3D' : 'Use simple view'}
        </button>
      </div>

      {simple ? (
        <SimpleView appliance={appliance} moduleId={moduleId} />
      ) : (
        <div className="workbench">
          <div className="wb-view">
            <Suspense fallback={<p className="wb-loading">Loading the 3D view</p>}>
              <Scene3D appliance={appliance} state={sceneState} onPick={tap} onFail={() => setSimple(true)} resetSignal={resetSignal} />
            </Suspense>
            <button type="button" className="plate plate--quiet wb-reset" onClick={() => setResetSignal(n => n + 1)}>
              <ArrowCounterClockwise weight="bold" aria-hidden />Reset view
            </button>
          </div>

          <div className="wb-panel">
            <div className="sign" aria-live="polite">
              {mode === 'explore' && (
                <>
                  {part ? (
                    <>
                      {part.danger && (
                        <div className="callout callout--safety" role="note"><strong><Warning weight="fill" aria-hidden />Safety</strong>{part.danger}</div>
                      )}
                      <h3 className="label" style={{ fontSize: '1.3rem', color: 'var(--ink)', margin: '0 0 6px' }}>{part.name}</h3>
                      <p style={{ margin: '0 0 6px' }}><strong>What it is.</strong> {part.what}</p>
                      <p style={{ margin: '0 0 6px' }}><strong>What it does.</strong> {part.does}</p>
                      {part.test && (
                        <p style={{ margin: 0 }}>
                          <strong>Where to test.</strong> Unplugged, meter on {part.test.setting}. {part.test.probes} A healthy part reads: {part.test.healthy}
                        </p>
                      )}
                    </>
                  ) : (
                    <p style={{ margin: 0 }}>Tap any part to see what it is and what it does. Drag to turn the {appliance.name.toLowerCase()}, pinch or scroll to zoom.</p>
                  )}
                  <label className="wb-control">
                    <span>Explode</span>
                    <input type="range" min={0} max={1} step={0.01} value={explode} onChange={e => setExplode(Number(e.target.value))} />
                  </label>
                  <label className="wb-control">
                    <input type="checkbox" checked={seeThrough} onChange={e => setSeeThrough(e.target.checked)} />
                    <span>See-through casing</span>
                  </label>
                </>
              )}

              {mode === 'apart' && (
                <>
                  {!apart.safetyDone ? (
                    <div className="callout callout--safety" role="note">
                      <strong><Warning weight="fill" aria-hidden />Safety first</strong>
                      {appliance.takeApart[0]?.text} {appliance.takeApart[0]?.why}
                      <div style={{ marginTop: 10 }}>
                        <PlateButton variant="primary" onClick={() => setApart({ ...apart, safetyDone: true })}>I have done this</PlateButton>
                      </div>
                    </div>
                  ) : step ? (
                    <>
                      <p className="label" style={{ margin: '0 0 4px' }}>Step {appliance.takeApart.indexOf(step)} of {appliance.takeApart.length - 1}</p>
                      <p style={{ margin: '0 0 6px', fontWeight: 700 }}>{step.text}</p>
                      <p style={{ margin: 0, color: 'var(--ink-2)' }}>{step.why}</p>
                    </>
                  ) : null}
                </>
              )}

              {mode === 'find' && find && (
                find.done ? (
                  <PlateButton variant="primary" onClick={() => { setFind(newFind(appliance)); setMessage(null) }}>Try again</PlateButton>
                ) : question ? (
                  <>
                    <p className="label" style={{ margin: '0 0 4px' }}>Question {find.index + 1} of {find.run.length}</p>
                    <p style={{ margin: '0 0 10px', fontWeight: 700 }}>{question.prompt}</p>
                    {find.answered && <PlateButton variant="primary" onClick={nextQuestion}>Next</PlateButton>}
                  </>
                ) : null
              )}

              {mode === 'rebuild' && (
                rebuild.done ? (
                  <p style={{ margin: 0 }}><strong>Last step.</strong> {appliance.reassemblyFinish}</p>
                ) : (
                  <>
                    <p className="label" style={{ margin: '0 0 4px' }}>{rebuild.placed.length} of {removableParts(appliance).length} parts back</p>
                    <p style={{ margin: 0 }}>Tap the part that goes back next.</p>
                  </>
                )
              )}

              {message && (
                <p role="status" style={{ margin: '10px 0 0', color: message.tone === 'caution' ? 'var(--caution)' : message.tone === 'pass' ? 'var(--pass)' : 'var(--ink)' }}>
                  {message.text}
                </p>
              )}
            </div>

            <ul className="wb-parts" aria-label="Parts">
              {appliance.parts.map((p, i) => (
                <li key={p.id}>
                  <button type="button" className="wb-chip" aria-pressed={mode === 'explore' && selected === p.id} onClick={() => tap(p.id)}>
                    {mode === 'find' ? `Part ${i + 1}` : p.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 3: Register and list.**

`src/interactives/registry.ts`: add `import { Workbench } from './workbench/Workbench'` and the entry `workbench: Workbench,` after `troubleshoot`.

`src/content/labs.ts`: append to `STANDALONE`:

```ts
  {
    id: 'workbench',
    simId: 'workbench',
    title: '3D workbench',
    blurb: 'Turn, zoom and take apart appliances, then find each part by what it does.',
  },
```

`src/routes/Labs.tsx`: add `Cube` to the phosphor import and `workbench: Cube,` to `LAB_TOOLS`. In `LabFullScreen`, change the width rule to
`maxWidth: lab.simId === 'troubleshoot' || lab.simId === 'workbench' ? 'none' : '62ch'`.

- [ ] **Step 4: Add the CSS** to `src/index.css`, after the Service Mode section:

```css
/* ---------- the 3D workbench ---------- */
.workbench-lab { display: grid; gap: calc(var(--pitch) * 0.5); }
.workbench { display: grid; gap: calc(var(--pitch) * 0.5); }
@media (min-width: 1000px) { .workbench { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); align-items: start; } }
.wb-view {
  position: relative; min-width: 0; aspect-ratio: 4 / 3;
  background: var(--surface); border-radius: 6px; overflow: hidden;
  box-shadow: 3px 3px 0 color-mix(in srgb, var(--ink) 18%, transparent);
}
@media (min-width: 1000px) { .wb-view { aspect-ratio: 16 / 11; } }
.wb-canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; }
.wb-canvas:active { cursor: grabbing; }
.wb-reset { position: absolute; top: 10px; right: 10px; background: var(--surface); }
.wb-loading { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; color: var(--ink-2); }
.wb-panel { display: grid; gap: calc(var(--pitch) * 0.4); min-width: 0; }
.wb-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.wb-chip {
  min-height: 44px; padding: 0 14px; border: 2px solid var(--line); border-radius: 3px;
  background: transparent; color: var(--ink); cursor: pointer;
  font-family: var(--font-display); font-weight: 700; font-size: 1rem; letter-spacing: 0.05em; text-transform: uppercase;
  transition: transform 140ms var(--ease-out);
}
.wb-chip:active { transform: scale(0.98); }
.wb-chip[aria-pressed="true"] { border-color: var(--chrome); background: color-mix(in srgb, var(--chrome) 12%, transparent); }
.wb-chip:disabled { opacity: 0.5; cursor: default; }
@media (hover: hover) and (pointer: fine) { .wb-chip:not(:disabled):hover { border-color: var(--chrome); } }
.wb-parts { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.wb-link { min-height: 44px; background: none; border: 0; padding: 0 4px; color: var(--ink); text-decoration: underline; text-underline-offset: 4px; font: inherit; cursor: pointer; }
.wb-control { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-top: 10px; }
.wb-control input[type="range"] { flex: 1; accent-color: var(--chrome); }
.wb-control input[type="checkbox"] { width: 22px; height: 22px; accent-color: var(--chrome); }
@media (prefers-reduced-motion: reduce) { .wb-chip { transition: none; } }
```

- [ ] **Step 5: Verify.** `npx tsc -b`, `npm test` (the registry suite classifies `workbench` through `STANDALONE`; it must pass unchanged), `npm run build`. Confirm with `ls dist/assets` that three.js sits in its own chunk (a second large `.js` file besides `index-*.js`) and grep that the main `index-*.js` does not contain the string `WebGLRenderer`.

- [ ] **Step 6: Commit.**

```bash
git add src/interactives/workbench/Workbench.tsx src/interactives/workbench/SimpleView.tsx src/interactives/registry.ts src/content/labs.ts src/routes/Labs.tsx src/index.css
git commit -m "feat: the 3D workbench lab with explore, take apart, find and rebuild

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Browser walk, builds, and the checkpoint captures

**Files:** fixes only, in the files Tasks 1 to 4 created, if the walk finds defects.

- [ ] **Step 1: Drive the lab.** Start `epas-dev` (`mcp__Claude_Browser__preview_start` with name `epas-dev`, or Playwright against `http://localhost:5173`). Pass consent. Open `#/labs`, confirm the **3D workbench** card, open it.

- [ ] **Step 2: Walk every mode on the flat iron at 1440x900 and 390x844, light and dark.** Check and report each:
  - The iron renders lit and shaded, no black screen, no console errors; drag rotates, wheel or pinch zooms within limits, Reset returns the view.
  - Explore: tapping each of the 11 parts shows its panel; Explode spreads and closes the parts; See-through ghosts the cover and handle.
  - Take apart: every part tap is refused until "I have done this"; the yellow outline marks the next part; a wrong tap gives the reason; all nine steps complete.
  - Find the part: numbered markers show, the list shows "Part 1" to "Part 11" with no names, a wrong first tap outlines the right part, the run ends with "You found N of 6". Then read `localStorage['epas.v1']` in the console and confirm one new `sims` record with `simId: 'workbench'`, `moduleId: 'labs'`, `evidence.mode: 'find'`.
  - Put it back: a wrong pick gives "goes back after ...", the finish shows the "Restore the supply" text, one `rebuild` record is written.
  - Use simple view shows the existing flat iron hotspot activity; Try 3D returns.
  - `document.documentElement.scrollWidth - innerWidth` is not positive on any of these screens.

- [ ] **Step 3: Budget phone run.** With Chrome DevTools Protocol CPU throttling at 6x (Playwright: `const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })`), open the lab and report the time from navigation to first rendered frame, and whether rotation stays responsive.

- [ ] **Step 4: Builds.** Run `npm run verify:offline` (the three.js chunk must be precached), `npm run build:file` (must still write one file; report its size before and after), and `npm run build:apk` then the Gradle build from `docs/INSTALL-OFFLINE.md` (report the APK size before and after; do not copy it into `release/`, and do not commit the line-ending changes `cap sync` leaves in `android/app/capacitor.build.gradle` and `android/capacitor.settings.gradle`).

- [ ] **Step 5: Captures for the teacher.** Save to `.superpowers/sdd/2026-09-24-3d-workbench/checkpoint/`: `iron-explore-desktop.png` (a part selected), `iron-explode-desktop.png` (Explode at 1), `iron-seethrough-desktop.png`, `iron-apart-desktop.png` (mid take-apart), `iron-find-mobile.png`, `iron-dark-desktop.png`. Full frames, entrance settled.

- [ ] **Step 6: Commit any fixes** with messages that say what was wrong. `npx tsc -b` and `npm test` green first.

**CONTROLLER: STOP HERE.** Show the teacher the six captures and the live lab. Tasks 6 and 7 wait for their approval of the look. Any look change they ask for is applied to `materials.ts`, `scene.ts` or `iron.ts` before Task 6 starts, so the other four appliances inherit it.

---

### Task 6: Rechargeable lamp and electric fan

**Files:**
- Create: `src/content/workbench/lamp.ts`, `src/content/workbench/fan.ts`
- Modify: `src/content/workbench/index.ts` (`APPLIANCE_ORDER = ['iron', 'lamp', 'fan']`, and both in `APPLIANCES`)

**Interfaces:**
- Consumes: the `Appliance` type; the look approved at the checkpoint.
- Produces: `lamp: Appliance`, `fan: Appliance`.

The text content below is final and is transcribed exactly. The geometry tables give every shape with its numbers; write each row as one `ShapeInstance` literal in the order listed. If the checkpoint changed the look (for example materials), follow the approved version.

- [ ] **Step 1: Write `src/content/workbench/lamp.ts`.** `id: 'lamp'`, `name: 'Rechargeable lamp'`, `moduleId: 'm4'`, `teacherReviewed: false`, `fallbackActivity: 'lighting-parts'`, `camera: { position: [24, 16, 30], target: [0, 5, 0] }`. The lamp is a box body 18 wide (x), 11 tall (y), 7 deep (z), face toward +z.

Parts, in this order:

| id | name | what | does | test | danger | flags | explode |
|---|---|---|---|---|---|---|---|
| housing | Housing | The rear plastic case that everything mounts into. | Holds the boards, the cell and the switch in place and keeps the mains wiring enclosed. | none | none | base | [0,0,0] |
| diffuser | Front diffuser | The clear or frosted front cover. | Spreads the light from the LEDs evenly and keeps dust and fingers off the board. | none | none | shell | [0,0,9] |
| screws | Case screws | The screws that hold the front diffuser to the housing. | Keep the case closed so the mains side of the charger cannot be touched. | none | none | | [0,4,8] |
| leds | LED board | A circuit board carrying rows of small white LEDs. | Turns electric current into light. | Diode: Across one LED, red probe on the anode side. / Healthy: A forward reading in one direction only, the same for every LED on the board; many meters light the LED faintly. | none | | [0,0,6] |
| driver | LED driver | A small circuit that feeds the LED board. | Holds the current through the LEDs steady as the cell voltage falls, so the light stays even. | none | none | | [-5,0,5] |
| charger | Charging board | The circuit board that charges the cell from the mains, with its rectifier diodes and charge indicator. | Controls how much current goes into the cell and stops when it is full. | none | none | | [5,2,5] |
| dropper | Dropper capacitor | A film capacitor in the mains side of the charging board. | Drops the mains voltage down to a small charging current without a transformer. | Capacitance: Across its two leads, after discharging it and with one lead lifted. / Healthy: Close to the value printed on it, for example 0.9 to 1.1 microfarads for a 1 microfarad part. | This capacitor is on the mains side and can hold a charge after the lamp is unplugged. Discharge it through a resistor and check it reads near 0 V on DC volts before touching the board. | | [6,5,5] |
| cell | Rechargeable cell | A sealed rechargeable battery, commonly a 4 V lead-acid block or lithium-ion cells. | Stores the energy that runs the lamp when it is unplugged. | DC volts: Red to the positive terminal, black to the negative, with the lamp switched off. / Healthy: At or a little above its rated voltage, for example 4.0 to 4.3 V on a charged 4 V lead-acid cell. | none | | [0,-4,5] |
| switch | Control switch | The slide or push switch on the top of the case. | Selects off, low or high brightness by choosing how the driver feeds the LEDs. | Continuity: Across the switch terminals, worked through each position. / Healthy: Continuity in each on position and none in off. | none | | [0,6,0] |
| plug | Fold-out plug | The pair of mains pins that fold out of the case. | Bring mains power to the charging board while the lamp charges. | Continuity: From each pin to its wire on the charging board. / Healthy: Continuity on each pin, and no beep between the two pins. | none | | [-8,0,0] |

Geometry (units cm):

| part | shape | material | position | rotation |
|---|---|---|---|---|
| housing | box [18,11,4] radius 1.2 | plastic-light | [0,5.5,-1.5] | |
| housing | tube path [[-7,11,-1.5],[-6,14,-1.5],[6,14,-1.5],[7,11,-1.5]] radius 0.7 (the handle) | plastic-light | | |
| diffuser | box [17,10,0.6] radius 0.5 | plastic-clear | [0,5.5,2.2] | |
| screws | cylinder r 0.25/0.2 h 1 | chrome | [-8,1,2.2] | [PI/2,0,0] |
| screws | cylinder r 0.25/0.2 h 1 | chrome | [8,1,2.2] | [PI/2,0,0] |
| leds | box [15,7,0.2] | pcb | [0,6,1.4] | |
| leds | 24 LEDs: cylinder r 0.25/0.25 h 0.3, material led-white, rotation [PI/2,0,0], at x = -6.3 + 1.8 * i for i in 0..7 and y = 3.6, 6, 8.4, z = 1.6 (write all 24 as literals) | led-white | | |
| driver | box [3,2.5,0.2] | pcb | [-6,2.2,0.8] | |
| driver | box [0.8,0.8,0.4] | chip | [-6,2.2,1] | |
| charger | box [6,3,0.2] | pcb | [4.5,2.4,0.2] | |
| charger | cylinder r 0.25/0.25 h 0.3 | led | [2,3.4,0.4] | [PI/2,0,0] |
| charger | 4 rectifier diodes: cylinder r 0.18/0.18 h 0.7, material chip, rotation [0,0,PI/2], at [3.2,1.6,0.4], [4.2,1.6,0.4], [5.2,1.6,0.4], [6.2,1.6,0.4] | chip | | |
| dropper | box [2.2,1.4,0.9] radius 0.15 | plastic-colour | [6,3,0.8] | |
| cell | box [7,4,3] radius 0.2 | plastic-dark | [0,2.6,-1.6] | |
| cell | cylinder r 0.3/0.3 h 0.5 | brass | [-2,4.8,-1.6] | |
| cell | cylinder r 0.3/0.3 h 0.5 | brass | [2,4.8,-1.6] | |
| switch | box [2.4,0.8,1.2] radius 0.2 | plastic-dark | [0,11.2,-1] | |
| plug | box [0.4,2,0.12] | brass | [-9.6,6,-1.1] | |
| plug | box [0.4,2,0.12] | brass | [-9.6,6,-2.1] | |

Take apart (verbatim):
- s0, remove []: "Unplug the lamp from the wall, fold the pins away and switch it off." / "The charging board is connected straight to the mains while the lamp is plugged in."
- s1, ['screws']: "Remove the case screws." / "They hold the front diffuser on."
- s2, ['diffuser']: "Lift off the front diffuser." / "It covers the LED board and must come off first."
- s3, ['leds', 'driver']: "Unclip the LED board and its driver and lift them out on their wires." / "They sit in front of the charging board and the cell."
- s4, ['charger', 'dropper']: "Discharge the dropper capacitor through a resistor and check it reads near 0 V on DC volts, then lift out the charging board with it." / "The dropper capacitor is on the mains side and can hold a charge after unplugging."
- s5, ['cell']: "Unplug the cell leads and lift out the cell." / "It is heavy, so remove it before turning the case over."
- s6, ['switch']: "Unscrew the control switch from the top of the case." / "It is the only part left on the top panel."
- s7, ['plug']: "Unscrew the fold-out plug block." / "This leaves the empty housing."

`reassemblyFinish`: "Restore the supply to charge it, check the charge indicator lights, then unplug and check each brightness setting on the cell."

Questions (verbatim; answers deliberately out of part order):
- q1 "Which part stores the energy that runs the lamp when it is unplugged?" answer cell, reason "The rechargeable cell stores the energy; everything else only moves it."
- q2 "Which part controls how much current goes into the cell and stops when it is full?" answer charger, reason "The charging board meters the charge and cuts it off at full."
- q3 "Which part turns electricity into light?" answer leds, reason "The LED board carries the light-emitting diodes."
- q4 "Which part drops the mains voltage to a small current without a transformer?" answer dropper, reason "The dropper capacitor limits the current on the mains side."
- q5 "Which part holds the current through the LEDs steady as the cell voltage falls?" answer driver, reason "The driver regulates the LED current."
- q6 "Which part selects the brightness?" answer switch, reason "The control switch chooses how the driver feeds the LEDs."

- [ ] **Step 2: Write `src/content/workbench/fan.ts`.** `id: 'fan'`, `name: 'Electric fan'`, `moduleId: 'm3'`, `teacherReviewed: false`, no `fallbackActivity` (the simple view lists its parts), `camera: { position: [48, 38, 58], target: [0, 22, 0] }`. A desk fan: base on the ground, a pole up to a head whose axis runs along +z at y = 34.

Parts, in this order:

| id | name | what | does | test | danger | flags | explode |
|---|---|---|---|---|---|---|---|
| base | Base | The weighted foot the fan stands on. | Keeps the fan steady and houses the speed switch. | none | none | base | [0,0,0] |
| stand | Stand | The upright pole that carries the head. | Holds the head at working height and carries the wiring up to the motor. | none | none | base | [0,0,0] |
| stator | Stator winding | The fixed coils of enamelled copper wire inside the motor. | Carry the current that makes the turning magnetic field which drives the rotor. | Resistance: Across the main winding leads at the switch end, with the fan unplugged. / Healthy: A steady reading of a few hundred ohms, for example 250 to 350 ohms on a small desk fan. | none | base | [0,0,0] |
| front-guard | Front guard | The wire grille in front of the blade. | Keeps fingers and objects out of the spinning blade. | none | none | shell | [0,0,22] |
| spinner | Spinner | The cap that holds the blade on the shaft. | Clamps the blade to the motor shaft. It has a left-hand thread so it cannot work loose as the blade turns. | none | none | | [0,0,17] |
| blade | Blade | The moulded plastic fan blade. | Pushes the air as the motor turns it. | none | none | | [0,0,13] |
| rear-guard | Rear guard | The wire grille behind the blade. | Closes the back of the blade space and locates the front guard. | none | none | shell | [0,0,8] |
| housing | Motor housing | The two covers around the motor. | Enclose the motor and its capacitor and keep the windings clean. | none | none | shell | [0,9,-6] |
| capacitor | Run capacitor | A cylindrical capacitor wired to the motor windings. | Shifts the current in the second winding so the motor starts and turns in one direction. | Capacitance: Across its two leads, after discharging it and with one lead lifted. / Healthy: Within 5 percent of the value printed on it, for example 1.4 to 1.6 microfarads for a 1.5 microfarad capacitor. | It can hold a charge after the fan is unplugged. Discharge it through a resistor and check it reads near 0 V on DC volts before touching its leads. | | [-9,6,-6] |
| rotor | Rotor and shaft | The rotating core of the motor on its steel shaft. | Is pulled round by the stator's magnetic field and turns the blade. | none | none | | [0,0,-14] |
| fuse | Thermal fuse | A small one-time cut-out tucked into the winding under a sleeve. | Opens permanently if the winding overheats, and does not reset. | Continuity: Across its two leads, with one lead freed from the winding. / Healthy: Continuity, near 0 ohms. | none | | [8,6,-4] |
| switch | Speed switch | The row of piano keys in the base. | Chooses which winding tap is fed, which sets the speed, and switches the fan off. | Continuity: From the common terminal to each speed terminal, pressing each key in turn. / Healthy: Continuity only on the key that is pressed. | none | | [0,-4,12] |
| cord | Supply cord | The two-core supply cord and its grommet. | Brings mains power to the switch. | Continuity: From each plug pin to its conductor at the switch, flexing the cord near the grommet. / Healthy: Steady continuity on both conductors, and none between them. | none | | [-14,0,0] |

Geometry (units cm):

| part | shape | material | position | rotation |
|---|---|---|---|---|
| base | box [24,4,20] radius 1.5 | plastic-light | [0,2,0] | |
| stand | cylinder r 1.2/1.4 h 26 | plastic-light | [0,17,-4] | |
| stator | cylinder r 5/5 h 5 | copper | [0,34,-5] | [PI/2,0,0] |
| stator | torus radius 4.6 tube 0.9 | copper | [0,34,-2.4] | |
| front-guard | torus radius 15 tube 0.3 | chrome | [0,34,4] | |
| front-guard | 12 spokes: tube radius 0.12, path [[0,34,5.2],[15*cos(a),34+15*sin(a),4]] for a = i*PI/6, i in 0..11 (write all 12 as literals, values to 2 decimals) | chrome | | |
| front-guard | cylinder r 3/3 h 0.4 (the badge) | plastic-colour | [0,34,5.3] | [PI/2,0,0] |
| spinner | lathe profile [[0,0],[1.6,0],[1.6,0.6],[1,1.4],[0,1.6]] | plastic-colour | [0,34,1.8] | [PI/2,0,0] |
| blade | 3 blades: box [4.5,12,0.4] radius 0.8, for a = 0, 2PI/3, 4PI/3: position [6.5*sin(a), 34 + 6.5*cos(a), 1] and rotation [0, 0, -a], written as three literals to 2 decimals. The blades are flat; three Euler order XYZ cannot pitch a blade about its own long axis after this rotation, and flat blades read correctly. | plastic-colour | | |
| blade | cylinder r 2/2 h 2 (hub) | plastic-colour | [0,34,1] | [PI/2,0,0] |
| rear-guard | torus radius 15 tube 0.3 | chrome | [0,34,-1] | |
| rear-guard | 12 spokes: tube radius 0.12, path [[0,34,-2.6],[15*cos(a),34+15*sin(a),-1]] for a = i*PI/6 | chrome | | |
| housing | lathe profile [[0,0],[6.2,0],[6.4,3],[5.6,8],[0,8.6]] | plastic-light | [0,34,-2.6] | [-PI/2,0,0] |
| capacitor | cylinder r 1.2/1.2 h 4 | plastic-dark | [-4,39,-6] | |
| rotor | cylinder r 3.4/3.4 h 4.4 | steel | [0,34,-5] | [PI/2,0,0] |
| rotor | cylinder r 0.4/0.4 h 12 (shaft) | chrome | [0,34,-2] | [PI/2,0,0] |
| fuse | cylinder r 0.3/0.3 h 1.4 | ceramic | [4.8,36,-5] | [0,0,PI/2] |
| switch | box [10,1.6,3] radius 0.3 | plastic-dark | [0,4.4,7] | |
| switch | 4 keys: box [2,1,2.4] radius 0.25 at x = -3.3, -1.1, 1.1, 3.3, y 5.4, z 7 | plastic-colour | | |
| cord | tube path [[-12,2,0],[-18,1.2,2],[-26,0.6,6]] radius 0.4 | rubber | | |

Take apart (verbatim):
- s0, []: "Unplug the fan and wait for the blade to stop." / "The motor windings are live while it is plugged in, and a turning blade can catch fingers."
- s1, ['front-guard']: "Unclip the guard ring and lift off the front guard." / "It covers the blade."
- s2, ['spinner']: "Turn the spinner clockwise to loosen it and take it off." / "It has a left-hand thread, so it undoes the opposite way to a normal nut."
- s3, ['blade']: "Pull the blade straight off the shaft." / "It is a push fit on the flat of the shaft."
- s4, ['rear-guard']: "Unscrew the guard nut and lift off the rear guard." / "This exposes the motor housing."
- s5, ['housing']: "Remove the screws and open the motor housing." / "The motor and its capacitor are inside."
- s6, ['capacitor']: "Discharge the run capacitor through a resistor and check it reads near 0 V on DC volts, then unplug its leads and remove it." / "It can hold a charge after the fan is unplugged."
- s7, ['rotor']: "Remove the rear bearing plate and slide out the rotor and shaft." / "The rotor must come out before you can reach the winding."
- s8, ['fuse']: "Peel back the sleeve on the winding and free the thermal fuse." / "It is tucked into the winding so it feels the winding's temperature."
- s9, ['switch']: "Turn the fan over, open the base and lift out the speed switch." / "It is screwed into the base under the keys."
- s10, ['cord']: "Free the supply cord from the switch and the grommet." / "This leaves the base, the stand and the stator."

`reassemblyFinish`: "Restore the supply and check the fan runs on every speed, turns the right way and the switch turns it off."

Questions (verbatim):
- q1 "Which part helps the motor start and turn in one direction?" answer capacitor, reason "The run capacitor shifts the current in the second winding."
- q2 "Which part chooses how fast the fan runs?" answer switch, reason "The speed switch picks the winding tap that is fed."
- q3 "Which part cuts the power permanently if the winding overheats?" answer fuse, reason "The thermal fuse sits in the winding and opens once."
- q4 "Which part has a left-hand thread?" answer spinner, reason "The spinner is threaded so the blade's turning tightens it."
- q5 "Which part is pulled round by the magnetic field?" answer rotor, reason "The rotor turns inside the fixed stator."
- q6 "Which part pushes the air?" answer blade, reason "The blade is what moves the air."

- [ ] **Step 3: Register both** in `src/content/workbench/index.ts`: import `lamp` and `fan`, set `APPLIANCE_ORDER = ['iron', 'lamp', 'fan']`, add both to `APPLIANCES`.

- [ ] **Step 4: Run the guards.** `npx vitest run tests/workbench-content.test.ts`. All pass. Mutation-check the danger guard: delete the fan capacitor's `danger` text and watch "marks at least one danger part" fail; delete "Discharge" from fan s6 and watch the discharge guard fail. Restore both.

- [ ] **Step 5: Browser walk** both appliances in all four modes at 1440 and 390, light and dark, as in Task 5 Step 2, including the red outline on the dropper and the run capacitor, the safety callout in their Explore panels, and the fan's simple view (parts list). Report what you saw.

- [ ] **Step 6: Verify and commit.** `npx tsc -b`, `npm test`.

```bash
git add src/content/workbench
git commit -m "feat: the rechargeable lamp and the electric fan on the workbench

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Television and control board

**Files:**
- Create: `src/content/workbench/tv.ts`, `src/content/workbench/control-board.ts`
- Modify: `src/content/workbench/index.ts` (`APPLIANCE_ORDER = ['iron', 'lamp', 'fan', 'tv', 'control-board']`)

Same rules as Task 6: text verbatim, one `ShapeInstance` per geometry row.

- [ ] **Step 1: Write `src/content/workbench/tv.ts`.** `id: 'tv'`, `name: 'Television'`, `moduleId: 'm9'`, `teacherReviewed: false`, `fallbackActivity: 'tv-boards'`, `camera: { position: [-40, 30, -70], target: [0, 20, 0] }` (the set is seen from behind). A 32 inch class set: panel 72 wide (x), 42 tall (y). The screen faces +z; the camera starts behind the set, at -z, looking at the boards.

Parts:

| id | name | what | does | test | danger | flags | explode |
|---|---|---|---|---|---|---|---|
| frame | Chassis frame | The metal tray at the back of the panel that everything mounts to. | Holds the boards and the backlight in position and spreads their heat. | none | none | base | [0,0,0] |
| back-cover | Back cover | The plastic rear cover. | Encloses the boards and keeps fingers off the power supply. | none | none | shell | [0,0,-14] |
| stand | Stand | The foot the set stands on. | Holds the set upright and steady. | none | none | | [0,-12,0] |
| psu | Power supply board | The board where the mains cord enters. | Turns the mains into the low-voltage rails every other board runs on. | DC volts: Across its large filter capacitor, with the set unplugged. / Healthy: Near 0 V before you touch the board. | Its large capacitor can hold a dangerous charge after the set is unplugged. Check it reads near 0 V on DC volts and discharge it through a resistor if it does not. | | [-16,0,-10] |
| main | Main board | The board with the aerial and HDMI sockets. | Decodes the incoming signal into a picture and sound and runs the menus. | none | none | | [16,0,-10] |
| tcon | T-con board | The timing board joined to the panel by flat ribbons. | Turns the picture from the main board into the row and column signals that drive the panel. | none | none | | [0,10,-9] |
| ribbons | Ribbon cables | The flat flexible cables between the boards and the panel. | Carry the picture and control signals between the boards. | none | none | | [0,14,-7] |
| speakers | Speakers | Two small speakers at the bottom edge. | Turn the audio signal into sound. | Resistance: Across each speaker's two terminals, with its plug disconnected. / Healthy: A little below its rated impedance, for example 6 to 7 ohms for an 8 ohm speaker. | none | | [0,-8,-8] |
| ir | IR and keypad board | The small board behind the front edge with the remote receiver and buttons. | Receives the remote control and the front buttons and passes them to the main board. | none | none | | [0,-10,4] |
| panel | LCD panel | The sheet of glass that forms the image. | Makes the picture by letting more or less of the backlight through each pixel. Hold it only by its edges and keep it flat. | none | none | | [0,0,12] |
| backlight | Backlight strips | Rows of LEDs behind the panel. | Light the picture from behind. | Diode: Across each LED on the strip, red probe on the anode side. / Healthy: A forward reading in one direction only, the same for every LED on the strip. | none | | [0,0,6] |

Geometry (units cm):

| part | shape | material | position | rotation |
|---|---|---|---|---|
| frame | box [70,40,1] | aluminium | [0,23,-1.2] | |
| back-cover | box [60,32,4] radius 1.5 | plastic-dark | [0,21,-4] | |
| stand | box [30,1.2,16] radius 0.6 | plastic-dark | [0,0.6,-2] | |
| stand | box [6,4,3] radius 0.4 | plastic-dark | [0,3,-2] | |
| psu | box [18,14,0.2] | pcb | [-17,20,-2.2] | |
| psu | cylinder r 1.4/1.4 h 4 (filter capacitor) | plastic-dark | [-20,22,-4.3] | [PI/2,0,0] |
| psu | box [4,3,3] radius 0.3 (transformer) | ceramic | [-14,18,-3.8] | |
| main | box [18,12,0.2] | pcb | [17,20,-2.2] | |
| main | box [3,3,0.4] | chip | [17,21,-2.5] | |
| main | box [2,1.2,1.4] (sockets) | steel | [25,16,-3] | |
| tcon | box [14,4,0.2] | pcb | [0,38,-2.2] | |
| ribbons | box [5,0.1,3] | copper | [-5,40.5,-1.6] | |
| ribbons | box [5,0.1,3] | copper | [5,40.5,-1.6] | |
| speakers | box [8,2.5,3] radius 0.4 | plastic-dark | [-20,4.5,-1.5] | |
| speakers | box [8,2.5,3] radius 0.4 | plastic-dark | [20,4.5,-1.5] | |
| ir | box [6,1.5,0.2] | pcb | [0,3.4,0.4] | |
| panel | box [72,42,1] radius 0.3 | glass | [0,23,0.5] | |
| backlight | 6 strips: box [66,0.8,0.2], material pcb, at y = 8, 14, 20, 26, 32, 38, z = -0.4 | pcb | | |
| backlight | on each strip, 10 LEDs: box [0.8,0.6,0.2] material led-white at x = -30 + 6.6*i (i 0..9), same y, z = -0.2 (write all 60 as literals) | led-white | | |

Take apart (verbatim):
- s0, []: "Unplug the television and leave it unplugged for a few minutes before opening it." / "The power supply board works at mains voltage and its large capacitor can still hold a charge."
- s1, ['stand']: "Lay the set face down on a soft cloth and unscrew the stand." / "Face down on a cloth protects the panel while you work on the back."
- s2, ['back-cover']: "Remove the screws and lift off the back cover." / "This exposes the boards."
- s3, ['psu']: "Check the power board's large capacitor reads near 0 V on DC volts and discharge it through a resistor if it does not. Then unplug its connectors and remove the board." / "It is the only board working at mains voltage."
- s4, ['main']: "Unplug the main board's connectors and remove it." / "Note where each connector goes before you pull it."
- s5, ['tcon', 'ribbons']: "Release the ribbon latches, free the ribbons and remove the T-con board." / "The ribbon latches lift up; pulling a ribbon without opening its latch tears it."
- s6, ['speakers']: "Unplug and unscrew the speakers." / "They sit at the bottom edge of the frame."
- s7, ['ir']: "Unplug and unclip the IR and keypad board." / "It sits behind the front edge."
- s8, ['panel']: "Turn the set over and lift the LCD panel from the frame, holding it only by its edges and keeping it flat." / "Bending or levering the glass cracks it."
- s9, ['backlight']: "Unclip the backlight strips from the frame." / "They sit behind the panel and are reached only once it is off."

`reassemblyFinish`: "Restore the supply and check the picture, the sound, the backlight across the whole screen and the remote control."

Questions (verbatim):
- q1 "Which board has the mains cord entering it and makes the low-voltage rails?" answer psu, reason "The power supply board turns the mains into the rails the others run on."
- q2 "Which part lights the picture from behind?" answer backlight, reason "The backlight strips sit behind the panel."
- q3 "Which board has the aerial and HDMI sockets?" answer main, reason "The main board decodes the incoming signal."
- q4 "Which part is a sheet of glass you must never lever or twist?" answer panel, reason "The LCD panel forms the image and cracks if bent."
- q5 "Which board drives the panel's rows and columns?" answer tcon, reason "The T-con board does the panel timing."
- q6 "Which board receives the remote control?" answer ir, reason "The IR and keypad board carries the remote receiver."

- [ ] **Step 2: Write `src/content/workbench/control-board.ts`.** `id: 'control-board'`, `name: 'Control board'`, `moduleId: 'm9'`, `teacherReviewed: false`, `fallbackActivity: 'control-board'`, `camera: { position: [16, 18, 20], target: [0, 1, 0] }`. An appliance control board in an enclosure, board 16 by 10, components on top.

Parts:

| id | name | what | does | test | danger | flags | explode |
|---|---|---|---|---|---|---|---|
| board | Circuit board | The printed circuit board everything is soldered to. | Carries the copper tracks that join the parts. | none | none | base | [0,0,0] |
| lid | Enclosure lid | The plastic cover over the board. | Keeps fingers and moisture away from the mains side of the board. | none | none | shell | [0,9,0] |
| terminal | Terminal block | The screw terminals along the board edge. | Joins the mains supply and the load wiring to the board. | none | none | | [-6,2,0] |
| transformer | Supply transformer | The small transformer in the supply section. | Steps the mains down to a low voltage for the logic. | Resistance: Across the primary pins, and then across the secondary pins, board unplugged. / Healthy: Tens to a few hundred ohms across the primary, and a low reading across the secondary. | none | | [-4,5,-4] |
| electrolytic | Filter capacitor | The large electrolytic capacitor in the supply section. | Smooths the rectified supply. It is fitted one way round only; the stripe marks negative. | Capacitance: Across its leads after discharging it, with one lead lifted. / Healthy: At least the value printed on it, within its tolerance. | It can hold a charge after the board is unplugged. Check it reads near 0 V on DC volts and discharge it through a resistor if it does not. | | [-2,6,4] |
| fuse | Fuse | The glass fuse in its clips at the supply input. | Opens if too much current flows, protecting the board and the wiring. | Continuity: Across its two end caps, out of its clips. / Healthy: Continuity, near 0 ohms. | none | | [-7,4,4] |
| regulator | Voltage regulator | The three-legged part bolted to the heat sink. | Holds a steady low voltage for the logic and sheds the surplus as heat. | none | none | | [3,7,-3] |
| heatsink | Heat sink | The finned aluminium plate on the regulator. | Draws heat away from the regulator. | none | none | | [3,9,-5] |
| relay | Relay | The rectangular block that switches the load. | Uses a small coil current to switch a much larger load current, and clicks when it operates. | Resistance: Across the coil pins. / Healthy: A steady reading that suits its coil voltage, for example about 400 ohms for a 12 V coil. | none | | [6,6,3] |
| opto | Opto isolator | The small four or six pin chip between the mains side and the logic. | Passes a signal across a gap using light, so the mains side and the logic never touch electrically. | Diode: Across the input LED pins, red probe on the anode. / Healthy: A forward reading of about 1.0 to 1.2 V one way and none the other. | none | | [1,5,5] |
| micro | Microcontroller | The largest chip on the logic side, in a socket. | Reads the inputs, decides what should happen, and drives the outputs. | none | none | | [5,5,-5] |

Geometry (units cm):

| part | shape | material | position | rotation |
|---|---|---|---|---|
| board | box [16,0.16,10] | pcb | [0,0.5,0] | |
| board | box [17,0.5,11] radius 0.3 (enclosure base) | plastic-dark | [0,0.2,0] | |
| lid | box [17,3.2,11] radius 0.6 | plastic-clear | [0,2.3,0] | |
| terminal | box [1.4,1.2,4] radius 0.15 | plastic-colour | [-7.2,1.2,0] | |
| terminal | 3 screws: cylinder r 0.25/0.25 h 0.3, chrome, at [-7.2,1.85,-1.3], [-7.2,1.85,0], [-7.2,1.85,1.3] | chrome | | |
| transformer | box [2.6,2.2,2.2] radius 0.2 | ceramic | [-4,1.7,-2.6] | |
| electrolytic | cylinder r 0.9/0.9 h 2.6 | plastic-dark | [-3.6,1.9,2.6] | |
| fuse | cylinder r 0.3/0.3 h 2 | glass | [-6,1,3.4] | [0,0,PI/2] |
| fuse | cylinder r 0.32/0.32 h 0.4 | chrome | [-7,1,3.4] | [0,0,PI/2] |
| fuse | cylinder r 0.32/0.32 h 0.4 | chrome | [-5,1,3.4] | [0,0,PI/2] |
| regulator | box [1,1.4,0.5] | chip | [1.8,1.3,-3.2] | |
| heatsink | box [2.4,2.4,0.2] | aluminium | [1.8,1.8,-3.6] | |
| relay | box [2,1.6,1.6] radius 0.1 | plastic-colour | [5,1.4,2.4] | |
| opto | box [0.9,0.4,0.7] | chip | [0,0.8,2.6] | |
| micro | box [3.6,0.4,1.4] | chip | [4.2,0.9,-2] | |
| micro | box [3.8,0.2,1.6] (socket) | plastic-dark | [4.2,0.65,-2] | |

Take apart (verbatim):
- s0, []: "Unplug the appliance and remove its supply before opening the control board enclosure." / "Part of this board works at mains voltage."
- s1, ['lid']: "Unclip the enclosure lid." / "It covers the mains side of the board."
- s2, ['terminal']: "Check the filter capacitor reads near 0 V on DC volts and discharge it through a resistor if it does not. Then undo the terminal screws and free the wiring." / "The capacitor can hold a charge, and the wiring must be off before the board can be worked on."
- s3, ['heatsink']: "Undo the screw and lift the heat sink off the regulator." / "The regulator is bolted to it."
- s4, ['relay']: "Desolder and lift out the relay." / "Heat each pin in turn with the iron and use a desoldering pump."
- s5, ['regulator']: "Desolder and lift out the voltage regulator." / "Note which leg is which before it comes out."
- s6, ['opto']: "Desolder and lift out the opto isolator, noting its pin 1 mark." / "It fits one way round only."
- s7, ['electrolytic']: "Desolder the filter capacitor, noting which leg is negative." / "It must go back the same way round."
- s8, ['fuse']: "Ease the fuse out of its clips." / "Hold it by the end caps."
- s9, ['transformer']: "Desolder and lift out the supply transformer." / "It has the heaviest pins and needs the most heat."
- s10, ['micro']: "Ease the microcontroller out of its socket, working both ends evenly with a flat blade." / "Lifting one end first bends the pins."

`reassemblyFinish`: "Restore the supply and check the logic voltage, then run the appliance through each function and listen for the relay."

Questions (verbatim):
- q1 "Which part uses a small current to switch a much larger one, and clicks when it operates?" answer relay, reason "The relay's coil pulls its contacts closed."
- q2 "Which part passes a signal across a gap using light?" answer opto, reason "The opto isolator keeps the mains side and the logic apart."
- q3 "Which part holds a steady low voltage for the logic and runs warm?" answer regulator, reason "The voltage regulator sheds the surplus as heat."
- q4 "Which part smooths the supply and is fitted one way round only?" answer electrolytic, reason "The filter capacitor is polarised."
- q5 "Which part reads the inputs and drives the outputs?" answer micro, reason "The microcontroller runs the program."
- q6 "Which part opens if too much current flows?" answer fuse, reason "The fuse protects the board and the wiring."

- [ ] **Step 3: Register both** and set `APPLIANCE_ORDER = ['iron', 'lamp', 'fan', 'tv', 'control-board']`.

- [ ] **Step 4: Run the guards.** All pass. Check the triangle budget on the TV (60 LED boxes plus strips) is under 40,000; report the count per appliance.

- [ ] **Step 5: Browser walk** both appliances in all four modes at 1440 and 390, light and dark, as in Task 5 Step 2, and the simple view for both (hotspot for the TV, match for the control board). Report what you saw.

- [ ] **Step 6: Verify and commit.** `npx tsc -b`, `npm test`.

```bash
git add src/content/workbench
git commit -m "feat: the television and the control board on the workbench

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Docs and final checks

**Files:**
- Modify: `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/superpowers/specs/2026-09-06-epas-learning-app-design.md` (section 6.5), `CLAUDE.md`, `docs/superpowers/plans/STATUS.md`, `docs/superpowers/plans/CARRY-FORWARD.md`, `docs/RESEARCH-CONTEXT.md`

- [ ] **Step 1: Record the WebGL exception.** In `docs/PRODUCT.md` Constraints, after the low-end Android line, add: "**Exception:** the 3D Workbench lab uses WebGL (three.js). It loads only when that lab opens, falls back to a simple view on devices that cannot run it, and is bundled and precached like everything else." Add the same one-paragraph exception to section 6.5 of the parent spec, and a short "3D Workbench" section to `docs/DESIGN.md` describing the material set, the three outline colours (chrome for selection and the revealed answer, plate yellow for the next part, danger red for danger parts only) and the scene background.

- [ ] **Step 2: `CLAUDE.md`.** In the architecture table add a row: "`workbench.ts` | Take-apart order, reassembly and Find the part scoring for the 3D Workbench". Under Guard tests add: "`tests/workbench-content.test.ts` holds the Workbench appliances: references resolve, every removable part comes off exactly once, the unplug step first and the supply restored last, discharge named before any danger part, no answer in its own question, no question order matching the parts list, no failure or symptom language, and a 40,000 triangle budget." Update the guard suite count.

- [ ] **Step 3: `STATUS.md`, `CARRY-FORWARD.md`, `RESEARCH-CONTEXT.md`.** STATUS: a row for the Workbench (five appliances, four modes) and the new test count. CARRY-FORWARD: a plan 11 section recording that each appliance ships `teacherReviewed: false`, that the fan has no flat fallback activity (its simple view is a parts list with no quiz), and the measured APK and single-file sizes. RESEARCH-CONTEXT: in section 3.2 add the Workbench to the labs table, in section 6.3 note that `simId: 'workbench'` records carry `evidence.mode` (`find` or `rebuild`) and `evidence.appliance`, success is `evidence.wrong.length === 0`, and Explore and Take apart write nothing; in section 8 add a 2026-09 row saying the Workbench was added and does not affect the gain.

- [ ] **Step 4: Final verification.** `npx tsc -b`, `npm test`, `npm run verify:offline`, `npm run build:file`. No em dashes in any doc you touched.

- [ ] **Step 5: Commit.**

```bash
git add docs CLAUDE.md
git commit -m "docs: record the 3D Workbench and its WebGL exception

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the tasks (controller)

1. One batched browser round over all five appliances at 390 and 1440, light and dark, plus the throttled-CPU run. Fix, confirm once, stop.
2. Final whole-branch code review on the most capable model; one fix wave; scoped re-review.
3. Merge locally per the standing preference. Do not push, rebuild the APK into `release/` or redeploy without the teacher's say-so.

## Self-review

- **Spec coverage.** Sections 4 and 5 (modes, appliances): Tasks 2, 4, 6, 7. Section 6 (units, data model, look, performance, accessibility): Tasks 1 to 4. Section 7 (engine): Task 1. Section 8 (recording): Task 4, checked in Task 5. Section 9 (simple view): Task 4. Section 10 (guards): Task 2, extended by data in 6 and 7. Section 11 (review flag): Task 4 banner, `teacherReviewed: false` everywhere. Section 12 (build order and checkpoint): Tasks 1 to 7 and the stop after Task 5. Section 13 (testing): each task. Doc updates: Task 8.
- **Spec refinement recorded:** the discharge instruction moves from step 1 to the step that reaches the danger part, and guard 3 tests that (ruling in the header).
- **Names:** `reassemblyOrder`, `currentTakeApartStep`, `checkTakeApartTap`, `applyTakeApartTap`, `currentReassemblyStep`, `checkReassemblyTap`, `findRun`, `scoreFind`, `scoreReassembly`, `partById`, `removableParts`, `buildGeometry`, `triangleCount`, `createMaterials`, `createScene`, `SceneState`, `SceneTheme`, `SceneHandle`, `APPLIANCES`, `APPLIANCE_ORDER`, `getAppliance` are used with the same signatures in every task.
