// The resistor colour code, as pure integer arithmetic. A value is never a
// float here: `{ digits, exp }` means digits x 10^exp, so 3.9 kilohms is
// { digits: 39, exp: 2 } and 0.47 ohms is { digits: 47, exp: -2 }.
import type { BandColour } from './samples'
import { mulberry32 } from './samples'

export type BandCount = 4 | 5

/** value = digits x 10^exp. Normalised: digits > 0 and has no trailing zero. */
export interface Ohms { digits: number; exp: number }

export interface ColourRow { colour: BandColour; digit?: number; multiplierExp: number; tolerance?: number }

export interface Decoded { value: Ohms; tolerance: number; min: Ohms; max: Ohms }

export type EncodeResult =
  | { ok: true; bands: BandColour[] }
  | { ok: false; reason: 'needs-five-bands' | 'too-many-digits' | 'out-of-range' | 'bad-tolerance' }

/** The colour table, in its printed order. Tolerances are percent (5 means plus or minus 5 percent). */
export const COLOURS: readonly ColourRow[] = [
  { colour: 'black', digit: 0, multiplierExp: 0 },
  { colour: 'brown', digit: 1, multiplierExp: 1, tolerance: 1 },
  { colour: 'red', digit: 2, multiplierExp: 2, tolerance: 2 },
  { colour: 'orange', digit: 3, multiplierExp: 3 },
  { colour: 'yellow', digit: 4, multiplierExp: 4 },
  { colour: 'green', digit: 5, multiplierExp: 5, tolerance: 0.5 },
  { colour: 'blue', digit: 6, multiplierExp: 6, tolerance: 0.25 },
  { colour: 'violet', digit: 7, multiplierExp: 7, tolerance: 0.1 },
  { colour: 'grey', digit: 8, multiplierExp: 8, tolerance: 0.05 },
  { colour: 'white', digit: 9, multiplierExp: 9 },
  { colour: 'gold', multiplierExp: -1, tolerance: 5 },
  { colour: 'silver', multiplierExp: -2, tolerance: 10 },
]

export const DEFAULT_TOLERANCE: Record<BandCount, number> = { 4: 5, 5: 1 }

export const DECODE_START: readonly BandColour[] = ['orange', 'white', 'red', 'gold']

const FOUR_TOLERANCES = [5, 10, 1, 2]
const FIVE_TOLERANCES = [1, 2, 0.5, 0.25, 0.1, 0.05, 5, 10]

export function tolerancesFor(count: BandCount): number[] {
  return count === 4 ? [...FOUR_TOLERANCES] : [...FIVE_TOLERANCES]
}

function rowOf(colour: BandColour): ColourRow | undefined {
  return COLOURS.find((r) => r.colour === colour)
}

function rowAt(bands: readonly BandColour[], i: number): ColourRow | undefined {
  const c = bands[i]
  return c === undefined ? undefined : rowOf(c)
}

function digitColours(): BandColour[] {
  return COLOURS.filter((r) => r.digit !== undefined).map((r) => r.colour)
}

function digitCount(n: number): number {
  return String(n).length
}

export function ohms(digits: number, exp: number): Ohms {
  if (!Number.isFinite(digits) || digits <= 0) return { digits: 0, exp: 0 }
  let d = Math.round(digits)
  let e = exp
  while (d % 10 === 0) { d /= 10; e += 1 }
  return { digits: d, exp: e }
}

export function sameValue(a: Ohms, b: Ohms): boolean {
  return a.digits === b.digits && a.exp === b.exp
}

/** For display maths and sorting only. */
export function toNumber(v: Ohms): number {
  return v.exp >= 0 ? v.digits * 10 ** v.exp : v.digits / 10 ** -v.exp
}

/** The colours a band position may hold: the position-by-position rule of the printed table. */
export function allowedColours(band: number, count: BandCount): BandColour[] {
  const digits = digitColours()
  const multiplier = COLOURS.filter((r) => r.digit !== undefined || r.colour === 'gold' || r.colour === 'silver').map((r) => r.colour)
  const tolerance = tolerancesFor(count)
  const tolerant = (c: BandColour) => {
    const t = rowOf(c)?.tolerance
    return t !== undefined && tolerance.includes(t)
  }
  const digitPlaces = count - 2
  if (band === 0) return digits.filter((c) => c !== 'black')
  if (band > 0 && band < digitPlaces) return digits
  if (band === digitPlaces) return multiplier
  if (band === digitPlaces + 1) return COLOURS.map((r) => r.colour).filter(tolerant)
  return []
}

export function decode(bands: readonly BandColour[]): Decoded | null {
  if (bands.length !== 4 && bands.length !== 5) return null
  const count: BandCount = bands.length === 4 ? 4 : 5
  for (let i = 0; i < bands.length; i++) {
    const c = bands[i]
    if (c === undefined || !allowedColours(i, count).includes(c)) return null
  }
  const digitPlaces = count - 2
  let digits = 0
  for (let i = 0; i < digitPlaces; i++) {
    const row = rowOf(bands[i] as BandColour)
    if (row?.digit === undefined) return null
    digits = digits * 10 + row.digit
  }
  const mult = rowOf(bands[digitPlaces] as BandColour)
  const tol = rowOf(bands[digitPlaces + 1] as BandColour)
  if (mult === undefined || tol?.tolerance === undefined) return null
  const value = ohms(digits, mult.multiplierExp)
  const hundredths = Math.round(tol.tolerance * 100)
  // value x (1 -/+ t/100) = digits x (10000 -/+ hundredths) x 10^(exp - 4), all integers
  const min = ohms(value.digits * (10000 - hundredths), value.exp - 4)
  const max = ohms(value.digits * (10000 + hundredths), value.exp - 4)
  return { value, tolerance: tol.tolerance, min, max }
}

export function encode(value: Ohms, count: BandCount, tolerance: number): EncodeResult {
  if (!tolerancesFor(count).includes(tolerance)) return { ok: false, reason: 'bad-tolerance' }
  const n = digitCount(value.digits)
  const places = count - 2
  if (value.digits <= 0 || n > 3) return { ok: false, reason: 'too-many-digits' }
  if (count === 4 && n === 3) return { ok: false, reason: 'needs-five-bands' }
  // pad with zeros so the digits fill every digit band
  const padding = places - n
  const padded = value.digits * 10 ** padding
  const multExp = value.exp - padding
  const multRow = COLOURS.find((r) => r.multiplierExp === multExp)
  if (multRow === undefined) return { ok: false, reason: 'out-of-range' }
  const tolRow = COLOURS.find((r) => r.tolerance === tolerance)
  if (tolRow === undefined) return { ok: false, reason: 'bad-tolerance' }
  const bands: BandColour[] = []
  const text = String(padded).padStart(places, '0')
  for (const ch of text) {
    const row = COLOURS.find((r) => r.digit === Number(ch))
    if (row === undefined) return { ok: false, reason: 'too-many-digits' }
    bands.push(row.colour)
  }
  bands.push(multRow.colour, tolRow.colour)
  return { ok: true, bands }
}

/** The same resistor in the other band count, at the target's usual tolerance. Null when it cannot be written. */
export function convertBands(bands: readonly BandColour[], to: BandCount): BandColour[] | null {
  const d = decode(bands)
  if (d === null) return null
  const r = encode(d.value, to, DEFAULT_TOLERANCE[to])
  return r.ok ? r.bands : null
}

// ---- typed values ----

const MAX_SIGNIFICANT = 15

/** A student's typed value: 4.7k, 4k7, 4,700, 4,7k, R47, 2M2, 4.7 kilohms. Null when it is not one. */
export function parseValue(text: string): Ohms | null {
  const s = text.replace(/\s+/g, '')
  if (s === '') return null
  const m = /^([0-9.,]*)(kilohms?|megohms?|gigohms?|meg|[kmgr])?([0-9]*)(Ω|Ω|ohms?)?$/i.exec(s)
  if (m === null) return null
  const pre = m[1] ?? ''
  const unit = m[2]
  const post = m[3] ?? ''
  // a bare lowercase m would be milli, which a resistor never is
  if (unit === 'm') return null
  let unitExp = 0
  if (unit !== undefined) {
    const u = unit.toLowerCase()
    if (u.startsWith('k')) unitExp = 3
    else if (u.startsWith('m')) unitExp = 6
    else if (u.startsWith('g')) unitExp = 9
    else unitExp = 0
  }
  let number: string
  if (post !== '') {
    // the unit letter sits in the decimal position: 4k7, 2M2, R47
    if (unit === undefined || /[.,]/.test(pre)) return null
    number = `${pre === '' ? '0' : pre}.${post}`
  } else {
    if (unit !== undefined && pre === '') return null
    number = pre
  }
  if (number === '') return null
  // comma rule: a comma followed by exactly three digits is a thousands separator, any other comma is a decimal point
  if (number.includes(',')) {
    if (/^\d{1,3}(,\d{3})+$/.test(number)) number = number.replace(/,/g, '')
    else if (/^\d*,\d+$/.test(number)) number = number.replace(',', '.')
    else return null
  }
  const parts = /^(\d*)(?:\.(\d*))?$/.exec(number)
  if (parts === null) return null
  const whole = parts[1] ?? ''
  const frac = parts[2] ?? ''
  if (whole === '' && frac === '') return null
  const digitText = (whole + frac).replace(/^0+/, '')
  if (digitText === '') return null
  if (digitText.length > MAX_SIGNIFICANT) return null
  return ohms(Number(digitText), unitExp - frac.length)
}

// ---- writing values ----

/** digits x 10^shift as plain decimal text. */
function plainDecimal(digits: number, shift: number): string {
  const d = String(digits)
  if (shift >= 0) return d + '0'.repeat(shift)
  const point = d.length + shift
  if (point > 0) return `${d.slice(0, point)}.${d.slice(point)}`
  return `0.${'0'.repeat(-point)}${d}`
}

const UNITS: ReadonlyArray<{ min: number; shift: number; symbol: string; one: string; many: string }> = [
  { min: 9, shift: 9, symbol: 'GΩ', one: 'gigohm', many: 'gigohms' },
  { min: 6, shift: 6, symbol: 'MΩ', one: 'megohm', many: 'megohms' },
  { min: 3, shift: 3, symbol: 'kΩ', one: 'kilohm', many: 'kilohms' },
  { min: -Infinity, shift: 0, symbol: 'Ω', one: 'ohm', many: 'ohms' },
]

export function formatValue(v: Ohms): { symbol: string; words: string } {
  // the power of ten of the leading digit decides the unit
  const lead = v.exp + digitCount(v.digits) - 1
  const unit = UNITS.find((u) => lead >= u.min) as (typeof UNITS)[number]
  const shown = plainDecimal(v.digits, v.exp - unit.shift)
  return { symbol: `${shown} ${unit.symbol}`, words: `${shown} ${shown === '1' ? unit.one : unit.many}` }
}

export function formatRange(d: Decoded): string {
  return `${formatValue(d.min).symbol} to ${formatValue(d.max).symbol}`
}

// ---- explaining ----

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth']
const NUMBER_WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function withCommas(plain: string): string {
  const [whole = '', frac] = plain.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac === undefined ? grouped : `${grouped}.${frac}`
}

/** Short sentences that walk a student through reading the bands, in the voice of Module 1. Empty for bands that do not decode. */
export function explain(bands: readonly BandColour[]): string[] {
  const d = decode(bands)
  if (d === null) return []
  const count = bands.length
  const places = count - 2
  const digitBands = bands.slice(0, places) as BandColour[]
  const digitValues = digitBands.map((c) => rowOf(c)?.digit ?? 0)
  const lines: string[] = []

  const names = digitBands.map((c, i) => `${i === 0 ? capital(c) : c} is ${digitValues[i]}`)
  const joined = names.length === 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  const digitText = digitValues.join('')
  lines.push(places === 2
    ? `${joined}, so the digits are ${digitText}.`
    : `${joined}, so the three digits are ${digitText}.`)

  const multColour = bands[places] as BandColour
  const multRow = rowOf(multColour)
  const exp = multRow?.multiplierExp ?? 0
  const place = ORDINAL[places]
  const digitsWord = places === 2 ? 'two' : 'three'
  if (exp === -1) {
    lines.push(`Gold divides the ${digitsWord} digits by ten: ${formatValue(d.value).words}.`)
  } else if (exp === -2) {
    lines.push(`Silver divides the ${digitsWord} digits by a hundred: ${formatValue(d.value).words}.`)
  } else if (exp === 0) {
    lines.push(`${capital(multColour)} adds no zeros, so the value is ${formatValue(d.value).words}.`)
  } else {
    const fv = formatValue(d.value)
    const full = withCommas(plainDecimal(d.value.digits, d.value.exp))
    const zeros = `${NUMBER_WORD[exp]} ${exp === 1 ? 'zero' : 'zeros'}`
    const tail = fv.symbol.endsWith(' Ω') ? '' : `, which is ${fv.words}`
    lines.push(`${capital(multColour)} is ${exp}, so the ${place} band adds ${zeros}: ${full} ohms${tail}.`)
  }

  const tolColour = bands[places + 1] as BandColour
  const tolPlace = ORDINAL[places + 1]
  lines.push(`${capital(tolColour)} in the ${tolPlace} band means plus or minus ${d.tolerance} percent, so a good one measures anywhere from ${formatRange(d)}.`)
  return lines
}

// ---- standard values ----

export type Series = 'E12' | 'E24' | 'E48' | 'E96' | 'E192'

const E12_VALUES: readonly number[] = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]
const E24_VALUES: readonly number[] = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91]

function computedSeries(n: number): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(Math.round(100 * 10 ** (i / n)))
  return out
}

const SERIES_VALUES: Record<Series, readonly number[]> = {
  E12: E12_VALUES,
  E24: E24_VALUES,
  E48: computedSeries(48),
  E96: computedSeries(96),
  // the one place the rounded formula and the published E192 differ
  E192: computedSeries(192).map((m) => (m === 919 ? 920 : m)),
}

export function seriesFor(tolerance: number): Series {
  if (tolerance >= 10) return 'E12'
  if (tolerance >= 5) return 'E24'
  if (tolerance >= 2) return 'E48'
  if (tolerance >= 1) return 'E96'
  return 'E192'
}

/** The mantissas of a series in one decade: two digits for E12 and E24, three for the rest. */
export function seriesValues(s: Series): readonly number[] {
  return SERIES_VALUES[s]
}

/** A series mantissa as a three digit number, so every series compares on one scale. */
function threeDigit(m: number): number {
  return m < 100 ? m * 10 : m
}

export function standardInfo(value: Ohms, tolerance: number): { series: Series; standard: boolean; below?: Ohms; above?: Ohms } {
  const series = seriesFor(tolerance)
  // 1 percent parts and tighter are routinely sold in E24 values too
  const own = SERIES_VALUES[series].map(threeDigit)
  const list = tolerance <= 1 ? [...new Set([...own, ...E24_VALUES.map(threeDigit)])].sort((a, b) => a - b) : own
  const n = digitCount(value.digits)
  // value = m x 10^e with m in [100, 1000); m is a fraction when there are more than three digits
  const m = value.digits / 10 ** (n - 3)
  const e = value.exp + n - 3
  if (Number.isInteger(m) && list.includes(m)) return { series, standard: true }
  let below: Ohms | undefined
  let above: Ohms | undefined
  for (const c of list) {
    if (c < m) below = ohms(c, e)
    else if (c > m && above === undefined) above = ohms(c, e)
  }
  if (below === undefined) {
    const last = list[list.length - 1]
    if (last !== undefined) below = ohms(last, e - 1)
  }
  if (above === undefined) {
    const first = list[0]
    if (first !== undefined) above = ohms(first, e + 1)
  }
  return { series, standard: false, below, above }
}

// ---- the practice quiz ----

/**
 * Every resistor value Module 1 uses as a colour code or tolerance case. The
 * quiz never draws or lists one, in any band count or tolerance, because a
 * student who practised it here would answer the test from memory.
 * tests/resistor-quiz.test.ts rebuilds this list from the content.
 */
export const EXCLUDED_VALUES: readonly Ohms[] = [
  ohms(27, 1), /* 270 ohms: the pre-test, red, violet, brown, gold */
  ohms(1, 4), /* 10 kilohms: the post-test, brown, black, orange, gold */
  ohms(47, 2), /* 4.7 kilohms: LO2's formative item and LO3's */
  ohms(15, 4), /* 150 kilohms: LO2's worked example */
  ohms(56, -1), /* 5.6 ohms: LO2's gold multiplier example */
  ohms(22, 2), /* 2.2 kilohms: LO2's five-band example */
  ohms(1, 3), /* 1 kilohm: LO3's worked example */
  ohms(22, 1), /* 220 ohms: LO3's second part */
]

export function isExcluded(v: Ohms): boolean {
  return EXCLUDED_VALUES.some((x) => sameValue(x, v))
}

export type QuestionKind = 'read-choose' | 'read-type' | 'mark' | 'range'

/** flipped: the tolerance band is drawn on the left. */
export interface QuizResistor { bands: BandColour[]; flipped: boolean }

export type QuizOption =
  | { kind: 'value'; value: Ohms }
  | { kind: 'bands'; bands: BandColour[] }
  | { kind: 'range'; min: Ohms; max: Ohms; tolerance: number }

export interface Question {
  kind: QuestionKind
  key: Decoded
  keyBands: BandColour[]
  /** Every kind but 'mark'. */
  resistor?: QuizResistor
  /** Four, every kind but 'read-type'. */
  options?: QuizOption[]
  /** Index of the key in options. */
  answer?: number
}

export type QuizCount = 4 | 5 | 'both'

const ALL_KINDS: readonly QuestionKind[] = ['read-choose', 'read-type', 'mark', 'range']

/** The multipliers LO2 teaches: gold, then black to blue. Silver never keys a quiz. */
const QUIZ_MULTIPLIER_EXPS: readonly number[] = [-1, 0, 1, 2, 3, 4, 5, 6]

/**
 * The multipliers a key may use: gold up to the one that keeps the key under
 * 10 megohms, the largest value a bench part in this course carries. Four
 * bands stop at green (9.1 megohms at most), five at yellow (9.76 megohms).
 * Wrong options are held to the same range (see inKeyRange).
 */
const KEY_MULTIPLIER_EXPS: Record<BandCount, readonly number[]> = {
  4: [-1, 0, 1, 2, 3, 4, 5],
  5: [-1, 0, 1, 2, 3, 4],
}

/** LO2's colours only: the quiz never marks a student on a colour no lesson taught. */
function taughtBands(bands: readonly BandColour[]): boolean {
  if (decode(bands) === null) return false
  const n = bands.length
  const mult = rowAt(bands, n - 2)
  const tol = bands[n - 1]
  if (mult === undefined || !QUIZ_MULTIPLIER_EXPS.includes(mult.multiplierExp)) return false
  return n === 4 ? tol === 'gold' || tol === 'silver' : tol === 'brown'
}

/** Each stream of a question has its own constants, so no one choice can follow another. */
function stream(seed: number, c: number, d: number): () => number {
  return mulberry32(Math.imul(seed ^ c, d))
}

function pick<T>(rand: () => number, list: readonly T[]): T | undefined {
  return list[Math.floor(rand() * list.length)]
}

/** The value stream: band count, tolerance, then value, redrawn while excluded. */
function drawKey(seed: number, count: QuizCount): { bands: BandColour[]; key: Decoded } {
  const rand = stream(seed, 0x5bd1e995, 0x27d4eb2f)
  const bandCount: BandCount = count === 'both' ? (rand() < 0.5 ? 4 : 5) : count
  const tolerance = bandCount === 5 ? 1 : rand() < 0.5 ? 5 : 10
  const mantissas = seriesValues(bandCount === 5 ? 'E96' : tolerance === 10 ? 'E12' : 'E24')
  for (;;) {
    const m = pick(rand, mantissas)
    const exp = pick(rand, KEY_MULTIPLIER_EXPS[bandCount])
    if (m === undefined || exp === undefined) continue
    const value = ohms(m, exp)
    if (isExcluded(value)) continue
    const r = encode(value, bandCount, tolerance)
    if (!r.ok) continue
    const key = decode(r.bands)
    if (key !== null) return { bands: r.bands, key }
  }
}

const NEIGHBOURS: ReadonlyArray<readonly [BandColour, BandColour]> = [
  ['red', 'orange'], ['brown', 'red'], ['blue', 'violet'], ['grey', 'white'],
]

/**
 * The values a student gets by a real mistake, most likely first: the
 * multiplier off by one, read from the wrong end, five bands read as four,
 * gold taken as a zero, a neighbouring colour on the first then the second
 * digit, then a hundred times out. Raw: it may hold the key, repeats and
 * excluded values, which makeQuestion drops.
 */
export function mistakeValues(bands: readonly BandColour[]): Ohms[] {
  const d = decode(bands)
  if (d === null) return []
  const v = d.value
  const out: Ohms[] = [ohms(v.digits, v.exp + 1), ohms(v.digits, v.exp - 1)]
  const reversed = decode([...bands].reverse())
  if (reversed !== null) out.push(reversed.value)
  const places = bands.length - 2
  const digitOf = (c: BandColour | undefined) => (c === undefined ? undefined : rowOf(c)?.digit)
  if (bands.length === 5) {
    // the third digit taken as the multiplier
    const a = digitOf(bands[0])
    const b = digitOf(bands[1])
    const c = digitOf(bands[2])
    if (a !== undefined && b !== undefined && c !== undefined) out.push(ohms(a * 10 + b, c))
  }
  const multExp = rowAt(bands, places)?.multiplierExp
  if (multExp !== undefined && multExp < 0) {
    // gold read as one zero, silver as two
    let digits = 0
    for (let i = 0; i < places; i++) digits = digits * 10 + (digitOf(bands[i]) ?? 0)
    out.push(ohms(digits, -multExp))
  }
  for (const place of [0, 1]) {
    for (const [x, y] of NEIGHBOURS) {
      const c = bands[place]
      const swap = c === x ? y : c === y ? x : undefined
      if (swap === undefined) continue
      const next = [...bands]
      next[place] = swap
      const e = decode(next)
      if (e !== null) out.push(e.value)
    }
  }
  out.push(ohms(v.digits, v.exp + 2), ohms(v.digits, v.exp - 2))
  return out
}

function rangeOption(value: Ohms, tolerance: number): QuizOption {
  const h = Math.round(tolerance * 100)
  return {
    kind: 'range', tolerance,
    min: ohms(value.digits * (10000 - h), value.exp - 4),
    max: ohms(value.digits * (10000 + h), value.exp - 4),
  }
}

/**
 * When the real mistakes run out (dropped as the key, a repeat, excluded or
 * not writable in taught colours): a digit read as the colour beside it in
 * the table, then the multiplier three out.
 */
function fallbackValues(bands: readonly BandColour[]): Ohms[] {
  const d = decode(bands)
  if (d === null) return []
  const out: Ohms[] = []
  const places = bands.length - 2
  for (let place = 0; place < places; place++) {
    const digit = rowAt(bands, place)?.digit
    if (digit === undefined) continue
    for (const step of [1, -1]) {
      const row = COLOURS.find((r) => r.digit === digit + step)
      if (row === undefined) continue
      const next = [...bands]
      next[place] = row.colour
      const e = decode(next)
      if (e !== null) out.push(e.value)
    }
  }
  out.push(ohms(d.value.digits, d.value.exp + 3), ohms(d.value.digits, d.value.exp - 3))
  return out
}

/**
 * Whether a value lies where a key of this band count can: from the smallest
 * gold key (1 ohm on four bands, 10 ohms on five) to under 10 megohms. Every
 * option is held to it too, because an option a key can never be is one a
 * student can strike out without reading a band: once keys stopped at 10
 * megohms, a multiplier slip above it was never right, and "pick among the
 * options inside the key range" scored 0.30 to 0.32.
 */
function inKeyRange(v: Ohms, count: BandCount): boolean {
  // the power of ten of the leading digit, in whole integers
  const lead = v.exp + digitCount(v.digits) - 1
  const low = Math.min(...KEY_MULTIPLIER_EXPS[count]) + count - 3
  return lead >= low && lead <= 6
}

/** A value as an option of this kind at this tolerance, or null when the quiz may not show it. */
function asOption(kind: QuestionKind, v: Ohms, count: BandCount, tolerance: number): QuizOption | null {
  if (isExcluded(v)) return null
  if (!inKeyRange(v, count)) return null
  if (kind === 'range') return rangeOption(v, tolerance)
  if (kind === 'mark') {
    const r = encode(v, count, tolerance)
    return r.ok && taughtBands(r.bands) ? { kind: 'bands', bands: r.bands } : null
  }
  return { kind: 'value', value: v }
}

/**
 * The four-band tolerance a student misreads the key's as: gold read as 10
 * percent, silver as 5. Five bands have none: the quiz teaches only brown
 * there, and crossing it with 5 percent made the key always one of the two
 * narrowest ranges.
 */
function wrongTolerance(tolerance: number): number {
  return tolerance === 5 ? 10 : 5
}

function shifted(v: Ohms, by: number): Ohms {
  return ohms(v.digits, v.exp + by)
}

/** The next value up (step 1) or down (step -1) in a standard value's own series, across a decade if need be. */
function seriesNeighbour(value: Ohms, tolerance: number, step: number): Ohms | null {
  const list = SERIES_VALUES[seriesFor(tolerance)].map(threeDigit)
  const n = digitCount(value.digits)
  const m = value.digits / 10 ** (n - 3)
  const e = value.exp + n - 3
  const i = list.indexOf(m)
  if (i === -1) return null
  const j = i + step
  const last = list[list.length - 1]
  const first = list[0]
  if (j < 0) return last === undefined ? null : ohms(last, e - 1)
  if (j >= list.length) return first === undefined ? null : ohms(first, e + 1)
  const c = list[j]
  return c === undefined ? null : ohms(c, e)
}

/**
 * Candidates for the square's second mistake, each with digits other than
 * the key's so it cannot sit on the key's own line. The key and its slip are
 * always standard values, and the lab's Decode tab names a standard value,
 * so a non-standard second mistake would let a student who knows the series
 * narrow four options to two. Standard values come first: the standard
 * entries of mistakeValues in its order, then of fallbackValues, then the
 * key's neighbour in its own series (a band misread as the colour that gives
 * the neighbouring standard value). The rest only when none of those fits.
 */
function secondMistakes(bands: readonly BandColour[], key: Decoded, step: number): Ohms[] {
  const own = (v: Ohms) => v.digits !== key.value.digits
  const standard = (v: Ohms) => standardInfo(v, key.tolerance).standard
  const mistakes = mistakeValues(bands).filter(own)
  const fallbacks = fallbackValues(bands).filter(own)
  const neighbours: Ohms[] = []
  for (const s of [step, -step]) {
    const v = seriesNeighbour(key.value, key.tolerance, s)
    if (v !== null && own(v)) neighbours.push(v)
  }
  const ordered = [
    ...mistakes.filter(standard), ...fallbacks.filter(standard), ...neighbours,
    ...mistakes.filter((v) => !standard(v)), ...fallbacks.filter((v) => !standard(v)),
  ]
  // As many significant digits as the key first, keeping the order within each
  // group. A five-band key is three digits, and a two-digit second mistake
  // (the third band read as the multiplier) left "the option with the most
  // digits" or "the one not in E24" a third of the time.
  const same = (v: Ohms) => digitCount(v.digits) === digitCount(key.value.digits)
  return [...ordered.filter(same), ...ordered.filter((v) => !same(v))]
}

/**
 * The three wrong options, as two mistakes crossed. If every wrong option
 * were one mistake away from the key, the key would be the one option that
 * shares something with all the others, and a student could find it without
 * reading a band. So the options are a square: the key, the key with the
 * multiplier one out, a second mistake, and that second mistake with the same
 * multiplier slip. Each option then shares exactly as much with the others as
 * the key does. The second mistake is a different set of digits (see
 * secondMistakes) or, for a four-band range, the wrong tolerance.
 */
function squareOptions(rand: () => number, kind: QuestionKind, bands: BandColour[], key: Decoded): QuizOption[] | null {
  const count: BandCount = bands.length === 5 ? 5 : 4
  const t = key.tolerance
  const up = rand() < 0.5 ? 1 : -1
  const step = rand() < 0.5 ? 1 : -1
  for (const by of [up, -up]) {
    const slip = shifted(key.value, by)
    const slipOption = asOption(kind, slip, count, t)
    if (slipOption === null) continue
    if (kind === 'range' && count === 4) {
      // four bands: the value slip crossed with the gold/silver misreading
      const t2 = wrongTolerance(t)
      return [slipOption, rangeOption(key.value, t2), rangeOption(slip, t2)]
    }
    // every other case, five-band ranges included: a value square, all at the key's tolerance
    for (const m of secondMistakes(bands, key, step)) {
      const a = asOption(kind, m, count, t)
      const b = asOption(kind, shifted(m, by), count, t)
      if (a !== null && b !== null) return [slipOption, a, b]
    }
  }
  return null
}

/** Only when the square cannot be built: the likeliest mistakes the quiz may show, in order. */
function listOptions(kind: QuestionKind, bands: BandColour[], key: Decoded): QuizOption[] {
  const count: BandCount = bands.length === 5 ? 5 : 4
  const out: QuizOption[] = []
  const used: Ohms[] = [key.value]
  if (kind === 'range' && count === 4) out.push(rangeOption(key.value, wrongTolerance(key.tolerance)))
  for (const v of [...mistakeValues(bands), ...fallbackValues(bands)]) {
    if (out.length >= 3) break
    if (used.some((u) => sameValue(u, v))) continue
    const o = asOption(kind, v, count, key.tolerance)
    if (o === null) continue
    out.push(o)
    used.push(v)
  }
  return out
}

function shuffle<T>(rand: () => number, list: T[]): T[] {
  const out = [...list]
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

/** The three wrong options, in an order of their own: no wrong option keeps a fixed place beside the key. */
function wrongOptions(seed: number, kind: QuestionKind, bands: BandColour[], key: Decoded): QuizOption[] {
  const rand = stream(seed, 0x2545f491, 0x4f6cdd1d)
  return shuffle(rand, squareOptions(rand, kind, bands, key) ?? listOptions(kind, bands, key))
}

/**
 * One practice question. Four seeded streams, each from its own constants:
 * the value and band count, the kind, the orientation and the key's
 * position, so neither the drawing's direction nor the key's place can
 * follow the value.
 */
export function makeQuestion(seed: number, count: QuizCount, kinds: readonly QuestionKind[]): Question {
  const { bands, key } = drawKey(seed, count)
  const kind = pick(stream(seed, 0x1b873593, 0x85ebca6b), kinds.length > 0 ? kinds : ALL_KINDS) ?? 'read-choose'
  const flipped = stream(seed, 0x68e31da4, 0xc2b2ae35)() < 0.5
  const position = Math.floor(stream(seed, 0x3c6ef372, 0x9e3779b1)() * 4)
  const q: Question = { kind, key, keyBands: bands }
  if (kind !== 'mark') q.resistor = { bands: [...bands], flipped }
  if (kind === 'read-type') return q
  const keyOption: QuizOption = kind === 'read-choose' ? { kind: 'value', value: key.value }
    : kind === 'mark' ? { kind: 'bands', bands: [...bands] }
      : rangeOption(key.value, key.tolerance)
  const options = wrongOptions(seed, kind, bands, key)
  options.splice(position, 0, keyOption)
  q.options = options
  q.answer = position
  return q
}

/**
 * What a student is told once a question is answered, never before: for a
 * resistor drawn with its tolerance band on the left, first how to turn it
 * round, in LO2's words, then the reading worked out. Shown before answering,
 * the first line would say which end to read from.
 */
export const TURN_ROUND = 'The tolerance band, set apart by the wider gap, is on the left here. Turn the resistor so it is on your right, then read from the left.'

export function feedbackLines(q: Question): string[] {
  return q.resistor?.flipped === true ? [TURN_ROUND, ...explain(q.keyBands)] : explain(q.keyBands)
}

export function checkChoice(q: Question, index: number): boolean {
  return q.answer !== undefined && index === q.answer
}

/** A typed reading, marked on value alone, so any correct way of writing it is right. */
export function checkTyped(q: Question, text: string): boolean {
  const v = parseValue(text)
  return v !== null && sameValue(v, q.key.value)
}

/** What the screen prints for an option, and what the length guard measures. */
export function optionText(o: QuizOption): string {
  if (o.kind === 'value') return formatValue(o.value).symbol
  if (o.kind === 'bands') return o.bands.join(', ')
  return `${formatValue(o.min).symbol} to ${formatValue(o.max).symbol}`
}

// ---- the speed round ----

export const SPEED_ROUND_MS = 60_000

/** What a finished speed round shows: right, tried, and the average time to one decimal (null when nothing was tried). */
export function speedSummary(results: readonly { correct: boolean; ms: number }[]): { right: number; tried: number; avgSeconds: number | null } {
  const tried = results.length
  const right = results.filter((r) => r.correct).length
  if (tried === 0) return { right, tried, avgSeconds: null }
  const total = results.reduce((sum, r) => sum + r.ms, 0)
  return { right, tried, avgSeconds: Math.round(total / tried / 100) / 10 }
}
