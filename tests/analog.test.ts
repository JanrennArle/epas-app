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
