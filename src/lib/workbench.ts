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
  /**
   * A sculpted body: a closed plan outline ([x, z] points, smoothed into a curve)
   * stacked into rings. Each layer is [y, scaleX, scaleZ, shiftX]: the outline is
   * scaled about x = 0, z = 0, then moved along x, at height y. Shrinking the scale
   * as y rises gives sloped sides and a rounded top. Repeat a layer to crease the
   * surface there (a sharp edge instead of a smooth one). Flat caps close both ends.
   */
  | { kind: 'loft'; outline: [number, number][]; layers: [number, number, number, number][]; samples?: number }
  /**
   * A tube with an oval cross-section along a smooth path. `section` is the
   * half-size across the path in its plane and the half-size along `up`; `scales`
   * (one per path point) widens or narrows the section as it goes. `closed` joins
   * the end back to the start, for a loop such as a handle.
   */
  | { kind: 'sweep'; path: Vec3[]; section: [number, number]; up?: Vec3; scales?: [number, number][]; closed?: boolean }
  /** A knob with a fluted grip edge and a chamfered top, standing on y = 0. */
  | { kind: 'knob'; radius: number; height: number; flutes: number; depth: number }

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
