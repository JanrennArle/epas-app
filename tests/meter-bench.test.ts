import {
  UNIT_SCALE, bestDisplay, checkReading, complete, creditedFn, dischargeSample, evidenceOf, logOf, newRun, observe, parseReading,
  runStarted, scoreRun, setAnswer, suitableFns,
} from '../src/lib/bench'
import type { Run, TypedReading, Unit } from '../src/lib/bench'
import { DIAL, dialPosition } from '../src/lib/meter'
import type { MeterState } from '../src/lib/meter'
import { LEADS, generateRun, makeSample } from '../src/lib/samples'
import type { Sample } from '../src/lib/samples'

const SEEDS = Array.from({ length: 1500 }, (_, i) => i * 104729 + 3)

function meter(dial: string, red: string | null, black: string | null, cx = false): MeterState {
  return { power: true, dial, red: { jack: 'VOhm', clip: red }, black: { jack: 'COM', clip: black }, cx }
}

/** A thorough student: discharges, then tries every position both ways round and the Cx slot. */
function measureEverything(run: Run, s: Sample): Run {
  let r = dischargeSample(run, s.id)
  const [a, b] = LEADS[s.kind]
  for (const pos of DIAL) {
    r = observe(r, s.id, meter(pos.id, a!, b!), 60)
    r = observe(r, s.id, meter(pos.id, b!, a!), 60)
    r = observe(r, s.id, meter(pos.id, null, null, true), 60)
  }
  return r
}

/** What the thorough student types: the best display of the first suitable function. */
function honestReading(s: Sample): TypedReading {
  const best = bestDisplay(s, suitableFns(s)[0]!)
  return best.overload ? { overRange: true } : { overRange: false, value: Number(best.text), unit: dialPosition(best.dial)!.unit as Unit }
}

describe('reading check', () => {
  const r4k7 = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 5)
  it('accepts the best range display the student saw', () => {
    let run = newRun([r4k7])
    run = observe(run, 'S1', meter('ohm-20k', 'a', 'b'), 0)
    const best = bestDisplay(r4k7, 'ohm')
    expect(best.dial).toBe('ohm-20k')
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text), unit: 'kΩ' })).toBe(true)
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text) * 1000, unit: 'Ω' })).toBe(true)
  })
  it('refuses a reading the student never took on the best range', () => {
    let run = newRun([r4k7])
    run = observe(run, 'S1', meter('ohm-200k', 'a', 'b'), 0)
    const best = bestDisplay(r4k7, 'ohm')
    expect(checkReading(r4k7, run.logs.S1!, { overRange: false, value: Number(best.text), unit: 'kΩ' })).toBe(false)
  })
  it('accepts over range for an open part only after seeing it', () => {
    const open = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'open' }, 5)
    expect(checkReading(open, newRun([open]).logs.S1!, { overRange: true })).toBe(false)
    const run = observe(newRun([open]), 'S1', meter('ohm-20M', 'a', 'b'), 0)
    expect(checkReading(open, run.logs.S1!, { overRange: true })).toBe(true)
  })
  it('does not log through the wrong jack, and records the mistake', () => {
    const m: MeterState = { ...meter('ohm-20k', 'a', 'b'), red: { jack: 'mA', clip: 'a' } }
    const run = observe(newRun([r4k7]), 'S1', m, 0)
    expect(run.logs.S1!.shown).toEqual([])
    expect(run.logs.S1!.mistakes).toEqual(['wrong-jack'])
  })
  it('records no mistake when the student clips onto the part before plugging the leads in', () => {
    const clippedOnly: MeterState = { power: true, dial: 'ohm-20k', red: { jack: null, clip: 'a' }, black: { jack: null, clip: 'b' }, cx: false }
    let run = observe(newRun([r4k7]), 'S1', clippedOnly, 0)
    expect(run.logs.S1!.mistakes).toEqual([])
    run = observe(run, 'S1', meter('ohm-20k', 'a', 'b'), 0)
    expect(run.logs.S1!.mistakes).toEqual([])
  })
  it('does not log a charged capacitor until it is discharged', () => {
    const c = SEEDS.map(s => makeSample('S1', { kind: 'electrolytic', nominal: 100e-6, variant: '25V', fault: 'good' }, s)).find(x => x.charge > 0)!
    let run = observe(newRun([c]), 'S1', meter('cap-200u', null, null, true), 60)
    expect(run.logs.S1!.shown).toEqual([])
    expect(run.logs.S1!.mistakes).toEqual(['charged-measure'])
    run = observe(dischargeSample(run, 'S1'), 'S1', meter('cap-200u', null, null, true), 60)
    expect(run.logs.S1!.shown.length).toBe(1)
  })
})

describe('run progress', () => {
  const r4k7 = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 5)
  it('is false for a freshly started run', () => {
    expect(runStarted(newRun([r4k7]))).toBe(false)
  })
  it('is true once a display has been logged', () => {
    const run = observe(newRun([r4k7]), 'S1', meter('ohm-20k', 'a', 'b'), 0)
    expect(runStarted(run)).toBe(true)
  })
  it('is true once any part of an answer has been entered', () => {
    const run = setAnswer(newRun([r4k7]), 'S1', { verdict: 'good' })
    expect(runStarted(run)).toBe(true)
  })
})

describe('reading credit', () => {
  const c = SEEDS.map(s => makeSample('S1', { kind: 'electrolytic', nominal: 100e-6, variant: '25V', fault: 'good' }, s)).find(x => x.charge === 0)!
  it('falls back to the first suitable function when nothing was measured', () => {
    const run = newRun([c])
    expect(creditedFn(c, logOf(run, 'S1'), null)).toBe(suitableFns(c)[0])
  })
  it('credits capacitance when the typed reading matches the cap display', () => {
    let run = dischargeSample(newRun([c]), 'S1')
    run = observe(run, 'S1', meter('cap-200u', null, null, true), 60)
    const best = bestDisplay(c, 'cap')
    const typed: TypedReading = { overRange: false, value: Number(best.text), unit: dialPosition(best.dial)!.unit as Unit }
    const log = logOf(run, 'S1')
    expect(checkReading(c, log, typed)).toBe(true)
    expect(creditedFn(c, log, typed)).toBe('cap')
  })
  it('credits ohms, not capacitance, when only the (open) ohm reading was taken and matches', () => {
    let run = dischargeSample(newRun([c]), 'S1')
    const [a, b] = LEADS[c.kind]
    // A good capacitor never settles a finite value on ohms; a discharged one still
    // shows over range there, which is the reading a student can honestly credit.
    run = observe(run, 'S1', meter('ohm-20M', a!, b!), 60)
    const typed = { overRange: true } as const
    const log = logOf(run, 'S1')
    expect(checkReading(c, log, typed)).toBe(true)
    expect(creditedFn(c, log, typed)).toBe('ohm')
  })
})

describe('scoring', () => {
  it('gives a thorough, correct student full marks on every run', () => {
    for (const seed of SEEDS.slice(0, 400)) {
      let run = newRun(generateRun(seed, 8))
      for (const s of run.samples) {
        run = measureEverything(run, s)
        run = setAnswer(run, s.id, { reading: honestReading(s), verdict: s.fault === 'good' ? 'good' : 'faulty', fault: s.fault === 'good' ? null : s.fault })
      }
      expect(complete(run)).toBe(true)
      const result = scoreRun(run)
      expect(result.score, `seed ${seed}`).toBe(1)
      expect(result.wrong).toEqual([])
    }
  })
  it('records judging without a suitable reading as a mistake', () => {
    const r = makeSample('S1', { kind: 'resistor', nominal: 220, variant: '4-band', fault: 'good' }, 1)
    const run = setAnswer(newRun([r]), 'S1', { verdict: 'good', reading: { overRange: true } })
    expect(scoreRun(run).samples[0]!.mistakes).toContain('no-suitable-reading')
  })
  it('writes evidence with version 2 and the wrong list', () => {
    const run = newRun(generateRun(7, 5))
    const ev = evidenceOf(run, scoreRun(run), 7)
    expect(ev).toMatchObject({ version: 2, mode: 'test', size: 5, seed: 7 })
    expect((ev.wrong as string[]).length).toBe(5)
  })
})

describe('blind strategies score badly', () => {
  type Strategy = (run: Run, s: Sample) => Run
  const answerAll = (seed: number, size: 5 | 8, f: Strategy) => {
    let run = newRun(generateRun(seed, size))
    for (const s of run.samples) run = f(run, s)
    return scoreRun(run).score
  }
  const strategies: Record<string, Strategy> = {
    'always good': (run, s) => setAnswer(run, s.id, { verdict: 'good', reading: { overRange: true } }),
    'always open': (run, s) => setAnswer(run, s.id, { verdict: 'faulty', fault: 'open', reading: { overRange: true } }),
    'fixed reading': (run, s) => setAnswer(run, s.id, { verdict: 'good', reading: { overRange: false, value: 1, unit: 'kΩ' } }),
  }
  for (const [name, f] of Object.entries(strategies)) {
    it(`${name}: never full marks, mean well under half`, () => {
      for (const size of [5, 8] as const) {
        const scores = SEEDS.map(seed => answerAll(seed, size, f))
        expect(Math.max(...scores)).toBeLessThan(0.5)
        expect(scores.reduce((a, b) => a + b, 0) / scores.length).toBeLessThan(0.4)
      }
    })
  }
  it('always open never earns the fault point on a non-open faulty sample', () => {
    const alwaysOpen = strategies['always open']!
    for (const seed of SEEDS.slice(0, 300)) {
      let run = newRun(generateRun(seed, 8))
      for (const s of run.samples) run = alwaysOpen(run, s)
      const result = scoreRun(run)
      for (const r of result.samples) {
        if (r.fault !== 'good' && r.fault !== 'open') expect(r.faultOk, `seed ${seed} sample ${r.id} fault ${r.fault}`).toBe(false)
      }
    }
  })
  it('typing the marked value never earns the reading point on a good resistor or capacitor', () => {
    for (const seed of SEEDS.slice(0, 300)) {
      let run = newRun(generateRun(seed, 8))
      for (const s of run.samples) run = measureEverything(run, s)
      for (const s of run.samples) {
        if (s.fault !== 'good') continue
        const typed: TypedReading | null =
          s.kind === 'resistor' ? { overRange: false, value: s.nominal, unit: 'Ω' }
          : s.kind === 'electrolytic' || s.kind === 'ceramic' ? { overRange: false, value: s.nominal / UNIT_SCALE['nF'], unit: 'nF' }
          : null
        if (typed) expect(checkReading(s, run.logs[s.id]!, typed), `${s.kind} ${s.nominal}`).toBe(false)
      }
    }
  })
})

describe('parsing a typed reading', () => {
  const ok = (text: string, unit: Unit) => parseReading(text, unit).reading
  it('takes a point or a comma as the decimal separator', () => {
    expect(ok('4.63', 'kΩ')).toEqual({ overRange: false, value: 4.63, unit: 'kΩ' })
    expect(ok('4,63', 'kΩ')).toEqual({ overRange: false, value: 4.63, unit: 'kΩ' })
    expect(ok(' 0.568 ', 'V')).toEqual({ overRange: false, value: 0.568, unit: 'V' })
    expect(ok('.5', 'µF')).toEqual({ overRange: false, value: 0.5, unit: 'µF' })
    expect(ok('4.', 'kΩ')).toEqual({ overRange: false, value: 4, unit: 'kΩ' })
    expect(ok('12', 'Ω')).toEqual({ overRange: false, value: 12, unit: 'Ω' })
  })
  it('rejects anything but a plain decimal', () => {
    for (const text of ['0x1F', '1e3', '1E3', '4.63k', '4.63 k', '4.6.3', '4,6,3', '+4.6', 'Infinity', 'NaN', '1_000', '-', '.', '4 63', '０.5']) {
      expect(parseReading(text, 'kΩ'), text).toEqual({ reading: null, issue: 'format' })
    }
  })
  it('allows a minus sign only on a volts reading', () => {
    expect(ok('-12.4', 'V')).toEqual({ overRange: false, value: -12.4, unit: 'V' })
    expect(ok('-150', 'mV')).toEqual({ overRange: false, value: -150, unit: 'mV' })
    for (const unit of ['Ω', 'kΩ', 'MΩ', 'pF', 'nF', 'µF'] as const) {
      expect(parseReading('-4.7', unit), unit).toEqual({ reading: null, issue: 'negative' })
    }
  })
  it('needs a number and a unit', () => {
    expect(parseReading('', 'kΩ')).toEqual({ reading: null, issue: 'empty' })
    expect(parseReading('   ', 'kΩ')).toEqual({ reading: null, issue: 'empty' })
    expect(parseReading('4.7', null)).toEqual({ reading: null, issue: 'no-unit' })
    expect(parseReading('-4.7', null)).toEqual({ reading: null, issue: 'no-unit' })
  })
})
