// The resistor colour code, as pure integer arithmetic. A value is never a
// float here: `{ digits, exp }` means digits x 10^exp, so 3.9 kilohms is
// { digits: 39, exp: 2 } and 0.47 ohms is { digits: 47, exp: -2 }.
import type { BandColour } from './samples'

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
  const list = SERIES_VALUES[series].map(threeDigit)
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
