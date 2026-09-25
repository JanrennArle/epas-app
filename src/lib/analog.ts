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
