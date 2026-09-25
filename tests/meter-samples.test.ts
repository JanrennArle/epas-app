import {
  CONDITIONS, FAMILY_OF, KINDS, VALUES, VARIANTS, ceramicCode, decodeBands, decodeCeramic, deviceOf,
  LEADS, POLAR, generateRun, isBalanced, leadOrder, lookOf, makeSample, resistorBands, variantAllowed,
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
      // Direct assertion on fault counts, independent of isBalanced: a
      // weakened isBalanced that always accepts the spread would otherwise
      // let this test pass on the strength of the call above alone.
      const faults = run.filter(x => x.fault !== 'good')
      const counts = new Map<Fault, number>()
      for (const x of faults) counts.set(x.fault, (counts.get(x.fault) ?? 0) + 1)
      for (const n of counts.values()) expect(n * 2, `seed ${s} size ${size}`).toBeLessThanOrEqual(faults.length)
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

describe('which way round a part lies', () => {
  const polar = KINDS.filter(k => POLAR[k])
  const firstSpec = (kind: (typeof KINDS)[number]) => {
    const variant = VARIANTS[kind][0]!
    return { kind, variant, nominal: VALUES[kind].find(v => variantAllowed(kind, v, variant))! }
  }

  it('names the polar kinds', () => {
    expect([...polar].sort()).toEqual(['electrolytic', 'led', 'rectifier', 'signal-diode'])
  })

  it('lies the same way for every condition from the same seed', () => {
    for (const kind of polar) for (const seed of SEEDS.slice(0, 500)) {
      const ways = CONDITIONS[kind].map(fault => lookOf(makeSample('S1', { ...firstSpec(kind), fault }, seed)).flipped)
      expect(new Set(ways).size, `${kind} seed ${seed}`).toBe(1)
    }
  })

  it('lies each way round for about half the samples of every polar kind and condition', () => {
    for (const kind of polar) for (const fault of CONDITIONS[kind]) {
      const flipped = SEEDS.filter(seed => lookOf(makeSample('S1', { ...firstSpec(kind), fault }, seed)).flipped).length
      expect(flipped / SEEDS.length, `${kind} ${fault}`).toBeGreaterThan(0.44)
      expect(flipped / SEEDS.length, `${kind} ${fault}`).toBeLessThan(0.56)
    }
  })

  it('lies each way round in generated runs, good and faulty alike', () => {
    const tally: Record<'good' | 'faulty', [number, number]> = { good: [0, 0], faulty: [0, 0] }
    for (const seed of SEEDS.slice(0, 1500)) for (const s of generateRun(seed, 8)) {
      if (!POLAR[s.kind]) { expect(lookOf(s).flipped).toBe(false); continue }
      tally[s.fault === 'good' ? 'good' : 'faulty'][lookOf(s).flipped ? 1 : 0] += 1
    }
    for (const [which, [plain, flipped]] of Object.entries(tally)) {
      expect(flipped / (plain + flipped), which).toBeGreaterThan(0.44)
      expect(flipped / (plain + flipped), which).toBeLessThan(0.56)
    }
  })

  it('lists the leads left to right as the part lies', () => {
    for (const kind of KINDS) {
      expect(leadOrder({ kind, flipped: false })).toEqual(LEADS[kind])
      expect(leadOrder({ kind, flipped: true })).toEqual([...LEADS[kind]].reverse())
    }
  })
})
