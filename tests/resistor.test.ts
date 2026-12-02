import { describe, it, expect } from 'vitest'
import type { BandColour } from '../src/lib/samples'
import {
  COLOURS, DEFAULT_TOLERANCE, DECODE_START, ohms, sameValue, toNumber, tolerancesFor,
  allowedColours, decode, encode, convertBands, parseValue, formatValue, formatRange, explain,
  seriesFor, seriesValues, standardInfo, speedSummary,
} from '../src/lib/resistor'

const ALL: BandColour[] = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white', 'gold', 'silver']
const DIGIT_COLOURS: BandColour[] = ALL.slice(0, 10)

const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91]
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82]
const E96 = [
  100, 102, 105, 107, 110, 113, 115, 118, 121, 124, 127, 130, 133, 137, 140, 143, 147, 150, 154, 158, 162, 165, 169, 174,
  178, 182, 187, 191, 196, 200, 205, 210, 215, 221, 226, 232, 237, 243, 249, 255, 261, 267, 274, 280, 287, 294, 301, 309,
  316, 324, 332, 340, 348, 357, 365, 374, 383, 392, 402, 412, 422, 432, 442, 453, 464, 475, 487, 499, 511, 523, 536, 549,
  562, 576, 590, 604, 619, 634, 649, 665, 681, 698, 715, 732, 750, 768, 787, 806, 825, 845, 866, 887, 909, 931, 953, 976,
]

describe('COLOURS', () => {
  it('has the twelve rows of the table', () => {
    expect(COLOURS).toHaveLength(12)
    expect(COLOURS.map((r) => r.colour)).toEqual(ALL)
  })
  it('carries the multipliers and tolerances', () => {
    const row = (c: BandColour) => COLOURS.find((r) => r.colour === c)!
    expect(row('gold').multiplierExp).toBe(-1)
    expect(row('gold').tolerance).toBe(5)
    expect(row('silver').multiplierExp).toBe(-2)
    expect(row('silver').tolerance).toBe(10)
    expect(row('brown').tolerance).toBe(1)
    expect(row('red').tolerance).toBe(2)
    expect(row('green').tolerance).toBe(0.5)
    expect(row('blue').tolerance).toBe(0.25)
    expect(row('violet').tolerance).toBe(0.1)
    expect(row('grey').tolerance).toBe(0.05)
    for (const c of ['black', 'orange', 'yellow', 'white'] as BandColour[]) expect(row(c).tolerance).toBeUndefined()
  })
  it('exposes the defaults and the starting bands', () => {
    expect(DEFAULT_TOLERANCE).toEqual({ 4: 5, 5: 1 })
    expect(DECODE_START).toEqual(['orange', 'white', 'red', 'gold'])
    expect(tolerancesFor(4)).toEqual([5, 10, 1, 2])
    expect(tolerancesFor(5)).toEqual([1, 2, 0.5, 0.25, 0.1, 0.05, 5, 10])
  })
})

describe('values', () => {
  it('normalises digits and exponent', () => {
    expect(ohms(3900, 0)).toEqual({ digits: 39, exp: 2 })
    expect(sameValue(ohms(390, 1), ohms(39, 2))).toBe(true)
    expect(sameValue(ohms(39, 2), ohms(39, 3))).toBe(false)
    expect(toNumber(ohms(47, -2))).toBeCloseTo(0.47)
    expect(toNumber(ohms(47, 2))).toBe(4700)
  })
})

describe('allowedColours', () => {
  const set = (a: BandColour[]) => [...a].sort()
  it('four bands', () => {
    const first = allowedColours(0, 4)
    for (const c of ['black', 'gold', 'silver'] as BandColour[]) expect(first).not.toContain(c)
    expect(set(allowedColours(1, 4))).toEqual(set(DIGIT_COLOURS))
    expect(set(allowedColours(2, 4))).toEqual(set([...DIGIT_COLOURS, 'gold', 'silver']))
    expect(set(allowedColours(3, 4))).toEqual(set(['gold', 'silver', 'brown', 'red']))
  })
  it('five bands', () => {
    expect(set(allowedColours(4, 5))).toEqual(set(['brown', 'red', 'green', 'blue', 'violet', 'grey', 'gold', 'silver']))
    expect(set(allowedColours(3, 5))).toEqual(set([...DIGIT_COLOURS, 'gold', 'silver']))
    expect(set(allowedColours(2, 5))).toEqual(set(DIGIT_COLOURS))
  })
})

describe('decode', () => {
  it('reads the starting resistor', () => {
    const d = decode(DECODE_START)!
    expect(sameValue(d.value, ohms(39, 2))).toBe(true)
    expect(d.tolerance).toBe(5)
    expect(formatRange(d)).toBe('3.705 kΩ to 4.095 kΩ')
  })
  it('reads gold and silver multipliers', () => {
    expect(formatValue(decode(['green', 'blue', 'gold', 'gold'])!.value).symbol).toBe('5.6 Ω')
    expect(formatValue(decode(['yellow', 'violet', 'silver', 'silver'])!.value).symbol).toBe('0.47 Ω')
  })
  it('reads five bands', () => {
    const d = decode(['orange', 'white', 'black', 'brown', 'brown'])!
    expect(formatValue(d.value).symbol).toBe('3.9 kΩ')
    expect(d.tolerance).toBe(1)
  })
  it('returns null for the wrong shape', () => {
    expect(decode(['orange', 'white', 'red'])).toBeNull()
    expect(decode(['orange', 'white', 'red', 'gold', 'brown', 'brown'])).toBeNull()
    expect(decode(['black', 'white', 'red', 'gold'])).toBeNull()
    expect(decode(['gold', 'white', 'red', 'gold'])).toBeNull()
    expect(decode(['orange', 'white', 'red', 'orange'])).toBeNull()
  })
  it('is non-null exactly when every band is allowed (all 4-band combinations)', () => {
    let checked = 0
    for (const a of ALL) for (const b of ALL) for (const c of ALL) for (const d of ALL) {
      const bands = [a, b, c, d]
      const ok = bands.every((col, i) => allowedColours(i, 4).includes(col))
      expect(decode(bands) !== null).toBe(ok)
      checked++
    }
    expect(checked).toBe(12 ** 4)
  })
})

describe('encode', () => {
  it('round trips four-band E24 values at every multiplier', () => {
    for (const m of E24) for (let exp = -2; exp <= 9; exp++) for (const tol of [5, 10]) {
      const v = ohms(m, exp)
      const r = encode(v, 4, tol)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      const d = decode(r.bands)!
      expect(sameValue(d.value, v)).toBe(true)
      expect(d.tolerance).toBe(tol)
    }
  })
  it('round trips five-band E96 values at 1 percent', () => {
    for (const m of E96) for (let exp = -2; exp <= 9; exp++) {
      const v = ohms(m, exp)
      const r = encode(v, 5, 1)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      const d = decode(r.bands)!
      expect(sameValue(d.value, v)).toBe(true)
      expect(d.tolerance).toBe(1)
    }
  })
  it('refuses what the bands cannot carry', () => {
    expect(encode(ohms(475, 1), 4, 5)).toEqual({ ok: false, reason: 'needs-five-bands' })
    expect(encode(ohms(4753, 0), 5, 1)).toEqual({ ok: false, reason: 'too-many-digits' })
    expect(encode(ohms(1, -2), 4, 5)).toEqual({ ok: false, reason: 'out-of-range' })
    expect(encode(ohms(1, 11), 4, 5)).toEqual({ ok: false, reason: 'out-of-range' })
    expect(encode(ohms(47, 2), 4, 1).ok).toBe(true)
    expect(encode(ohms(47, 2), 4, 0.5)).toEqual({ ok: false, reason: 'bad-tolerance' })
  })
})

describe('convertBands', () => {
  it('moves between four and five bands', () => {
    expect(convertBands(['orange', 'white', 'red', 'gold'], 5)).toEqual(['orange', 'white', 'black', 'brown', 'brown'])
    expect(convertBands(['orange', 'white', 'black', 'brown', 'brown'], 4)).toEqual(['orange', 'white', 'red', 'gold'])
  })
  it('gives null when three digits cannot fit four bands', () => {
    expect(convertBands(['brown', 'green', 'red', 'black', 'brown'], 4)).toBeNull()
  })
})

describe('parseValue', () => {
  const same = (text: string, want: ReturnType<typeof ohms>) => {
    const got = parseValue(text)
    expect(got, text).not.toBeNull()
    expect(sameValue(got!, want), text).toBe(true)
  }
  it('accepts the ways a student writes 4.7 kilohms', () => {
    for (const t of ['4700', '4,700', '4.7k', '4k7', '4K7', ' 4.7 k ', '4.7kΩ', '4.7 kΩ', '4.7 kilohms', '4.7 kilohm', '4,7k', '0.0047M']) same(t, ohms(47, 2))
  })
  it('accepts megohms', () => {
    for (const t of ['2.2M', '2M2', '2.2 megohms']) same(t, ohms(22, 5))
  })
  it('accepts fractions of an ohm', () => {
    for (const t of ['0.47', 'R47', '0R47']) same(t, ohms(47, -2))
    same('4R7', ohms(47, -1))
  })
  it('rejects what is not a value', () => {
    for (const t of ['', 'abc', '0', '-470', '4.7x', '4k7k', '1.2.3']) expect(parseValue(t), t).toBeNull()
  })
  it('never throws on odd input', () => {
    for (const t of ['k', 'R', '.', ',', '4,,7', '9'.repeat(200), '4.7m', '4,70']) expect(() => parseValue(t)).not.toThrow()
    expect(parseValue('9'.repeat(200))).toBeNull()
  })
})

describe('formatValue', () => {
  it('writes symbols and words', () => {
    expect(formatValue(ohms(1, 3))).toEqual({ symbol: '1 kΩ', words: '1 kilohm' })
    expect(formatValue(ohms(15, 4))).toEqual({ symbol: '150 kΩ', words: '150 kilohms' })
    expect(formatValue(ohms(22, 5))).toEqual({ symbol: '2.2 MΩ', words: '2.2 megohms' })
    expect(formatValue(ohms(1, 0)).words).toBe('1 ohm')
  })
})

describe('explain', () => {
  it('walks the digits, the multiplier and the tolerance', () => {
    const text = explain(['orange', 'white', 'red', 'gold']).join(' ')
    expect(text).toContain('Orange is 3')
    expect(text).toContain('white is 9')
    expect(text).toContain('plus or minus 5 percent')
  })
  it('names the gold and silver multipliers', () => {
    expect(explain(['green', 'blue', 'gold', 'gold']).join(' ')).toContain('Gold divides the two digits by ten')
    expect(explain(['yellow', 'violet', 'silver', 'silver']).join(' ')).toContain('Silver divides the two digits by a hundred')
  })
  it('says three digits for five bands', () => {
    expect(explain(['orange', 'white', 'black', 'brown', 'brown']).join(' ')).toContain('three digits')
  })
  it('is empty for bands that do not decode', () => {
    expect(explain(['black', 'white', 'red', 'gold'])).toEqual([])
  })
})

describe('no dash in anything a student reads', () => {
  it('holds over every decodable four-band resistor with E12 digits', () => {
    let n = 0
    for (const m of E12) {
      const a = DIGIT_COLOURS[Math.floor(m / 10)]!
      const b = DIGIT_COLOURS[m % 10]!
      for (const mult of allowedColours(2, 4)) for (const tol of allowedColours(3, 4)) {
        const bands = [a, b, mult, tol]
        const d = decode(bands)!
        const strings = [formatValue(d.value).symbol, formatValue(d.value).words, formatRange(d), ...explain(bands)]
        for (const s of strings) expect(/[–—]/.test(s), s).toBe(false)
        n++
      }
    }
    expect(n).toBe(12 * 12 * 4)
  })
})

describe('standard values', () => {
  it('picks the series from the tolerance', () => {
    expect(seriesFor(10)).toBe('E12')
    expect(seriesFor(5)).toBe('E24')
    expect(seriesFor(2)).toBe('E48')
    expect(seriesFor(1)).toBe('E96')
    expect(seriesFor(0.5)).toBe('E192')
    expect(seriesFor(0.1)).toBe('E192')
  })

  it('lists the series mantissas', () => {
    expect(seriesValues('E12')).toEqual(E12)
    expect(seriesValues('E24')).toEqual(E24)
    const e48 = seriesValues('E48')
    expect(e48).toHaveLength(48)
    expect(e48).toContain(681)
    expect(e48).toContain(953)
    const e96 = seriesValues('E96')
    expect(e96).toHaveLength(96)
    expect(e96.slice(0, 3)).toEqual([100, 102, 105])
    expect(e96[95]).toBe(976)
    const e192 = seriesValues('E192')
    expect(e192).toHaveLength(192)
    expect(e192).toContain(920)
    expect(e192).not.toContain(919)
  })

  it('knows a standard value from one that is not', () => {
    expect(standardInfo(ohms(39, 2), 5)).toEqual({ series: 'E24', standard: true })
    const off = standardInfo(ohms(65, 2), 5)
    expect(off.standard).toBe(false)
    expect(off.below).toEqual(ohms(62, 2))
    expect(off.above).toEqual(ohms(68, 2))
    // at 1 percent an E24 value is standard too (1 percent parts are sold in E24 values)
    expect(standardInfo(ohms(39, 2), 1)).toEqual({ series: 'E96', standard: true })
    expect(standardInfo(ohms(392, 1), 1)).toEqual({ series: 'E96', standard: true })
    const e96 = standardInfo(ohms(395, 1), 1)
    expect(e96.series).toBe('E96')
    expect(e96.standard).toBe(false)
    expect(e96.below).toEqual(ohms(392, 1))
    expect(e96.above).toEqual(ohms(402, 1))
    expect(standardInfo(ohms(68, 2), 2)).toMatchObject({ series: 'E48', standard: false })
  })

  it('crosses a decade for the neighbours', () => {
    const r = standardInfo(ohms(95, 0), 10)
    expect(r.below).toEqual(ohms(82, 0))
    expect(r.above).toEqual(ohms(100, 0))
    const low = standardInfo(ohms(11, 0), 10)
    expect(low.below).toEqual(ohms(10, 0))
    expect(low.above).toEqual(ohms(12, 0))
    const wrapDown = standardInfo(ohms(1, 0), 10)
    expect(wrapDown.standard).toBe(true)
  })

  it('treats a value with more than three digits as not standard', () => {
    const r = standardInfo(ohms(1001, 0), 1)
    expect(r.standard).toBe(false)
    expect(r.below).toEqual(ohms(100, 1))
    expect(r.above).toEqual(ohms(102, 1))
  })
})

describe('speedSummary', () => {
  it('is empty for no results', () => {
    expect(speedSummary([])).toEqual({ right: 0, tried: 0, avgSeconds: null })
  })
  it('counts the right ones and averages the time to one decimal', () => {
    expect(speedSummary([
      { correct: true, ms: 2000 }, { correct: false, ms: 3000 }, { correct: true, ms: 4000 },
    ])).toEqual({ right: 2, tried: 3, avgSeconds: 3 })
    expect(speedSummary([{ correct: true, ms: 1000 }, { correct: true, ms: 1200 }, { correct: true, ms: 1300 }]).avgSeconds).toBe(1.2)
  })
})
