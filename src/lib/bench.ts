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

/** Why a typed reading is not accepted: nothing typed, no unit, not a plain decimal, or a minus sign where no reading can be below zero. */
export type ReadingIssue = 'empty' | 'no-unit' | 'format' | 'negative'

/**
 * The student's typed number and chosen unit as a reading, or why it is not one.
 * Only plain decimals are accepted, with a point or a comma: no exponent, no hex, no
 * letters after the digits (a "k" typed into the number would be a second unit). A
 * minus sign is allowed only in volts, the one reading on this bench that can be below
 * zero (a charged capacitor read the wrong way round on DC volts).
 */
export function parseReading(text: string, unit: Unit | null): { reading: TypedReading | null; issue: ReadingIssue | null } {
  const t = text.trim()
  if (t === '') return { reading: null, issue: 'empty' }
  const m = /^(-?)(\d+(?:[.,]\d*)?|[.,]\d+)$/.exec(t)
  if (!m) return { reading: null, issue: 'format' }
  if (m[1] === '-' && (unit === null || DIMENSION[unit] !== 'volt')) return { reading: null, issue: unit === null ? 'no-unit' : 'negative' }
  if (unit === null) return { reading: null, issue: 'no-unit' }
  const value = Number(`${m[1]}${(m[2] ?? '').replace(',', '.')}`)
  return Number.isFinite(value) ? { reading: { overRange: false, value, unit }, issue: null } : { reading: null, issue: 'format' }
}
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

export const logOf = (run: Run, id: string): SampleLog => run.logs[id] ?? EMPTY_LOG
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

/** True once the student has done anything on this run worth not discarding silently: logged a display, or entered any part of an answer. */
export function runStarted(run: Run): boolean {
  return run.samples.some(s => {
    const log = logOf(run, s.id)
    const a = run.answers[s.id]
    return log.shown.length > 0 || (!!a && (a.reading !== null || a.verdict !== null))
  })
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

/** The typed reading is the best-range display of this one suitable function, and the student saw it. */
function readingMatchesFn(s: Sample, log: SampleLog, typed: TypedReading, fn: MeterFn): boolean {
  const best = bestDisplay(s, fn)
  if (best.overload) return typed.overRange && log.shown.some(x => x.overload && dialPosition(x.dial)?.fn === fn)
  if (typed.overRange) return false
  const pos = dialPosition(best.dial)
  if (!pos || !log.shown.some(x => x.dial === best.dial && x.text === best.text)) return false
  if (DIMENSION[typed.unit] !== DIMENSION[pos.unit]) return false
  const shownValue = Number(best.text) * pos.unitScale
  return Math.abs(typed.value * UNIT_SCALE[typed.unit] - shownValue) <= pos.res * 0.5000001
}

/** The typed reading is the best display of a suitable function, and the student saw it. */
export function checkReading(s: Sample, log: SampleLog, typed: TypedReading | null): boolean {
  if (!typed) return false
  return suitableFns(s).some(fn => readingMatchesFn(s, log, typed, fn))
}

/**
 * Which suitable function the reading credit actually came from: the one the typed
 * reading matched, when it was credited (a capacitor can be credited on capacitance or
 * on Ω). Falls back to the first suitable function when nothing was typed or the
 * reading was not credited, so a caller always has a function to describe.
 */
export function creditedFn(s: Sample, log: SampleLog, typed: TypedReading | null): MeterFn | null {
  const suitable = suitableFns(s)
  const hit = typed ? suitable.find(fn => readingMatchesFn(s, log, typed, fn)) : undefined
  return hit ?? suitable[0] ?? null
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
