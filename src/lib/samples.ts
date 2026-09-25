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
  /**
   * The part lies end for end: a polar part's second lead (cathode, minus) on the left.
   * Drawn from its own stream of the seed, so it never depends on the fault. Always
   * false for a part with no polarity.
   */
  flipped: boolean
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
  return { id, ...spec, tolerance, marking: markingOf(spec, tolerance), actual, charge, flipped: POLAR[spec.kind] && orientationOf(seed) }
}

/** The kinds whose two leads differ, so which way round they lie is something to read. */
export const POLAR: Record<PartKind, boolean> = {
  resistor: false, ceramic: false, fuse: false, electrolytic: true, rectifier: true, 'signal-diode': true, led: true,
}

/**
 * Which way round a part lies: a stream of its own, keyed on the seed alone, so the
 * draws that set its value and fault leave it untouched and a good part and a faulty
 * one from the same seed lie the same way.
 */
function orientationOf(seed: number): boolean {
  return mulberry32(Math.imul(seed ^ 0x2c1b3c6d, 0x297a2d39) ^ 0x68e31da4)() < 0.5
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

/**
 * Everything a model may be built from. The fault is not in it, except the one thing a
 * real eye can see. `flipped` turns a polar part end for end, so its band, stripe or
 * longer leg is on the left for about half the samples and must be read, not assumed.
 */
export interface PartLook { kind: PartKind; variant: string; marking: Marking; blownGlass: boolean; flipped: boolean }

export function lookOf(s: Sample): PartLook {
  return {
    kind: s.kind, variant: s.variant, marking: s.marking,
    blownGlass: s.kind === 'fuse' && s.variant === 'glass' && s.fault === 'open',
    flipped: POLAR[s.kind] && s.flipped,
  }
}

/**
 * A part's leads as they lie, left to right. "Lead 1" is always the left one, whatever
 * its polarity, so a label never names the anode or the minus lead for the student.
 */
export function leadOrder(look: Pick<PartLook, 'kind' | 'flipped'>): readonly string[] {
  const leads = LEADS[look.kind]
  return look.flipped ? [...leads].reverse() : leads
}
