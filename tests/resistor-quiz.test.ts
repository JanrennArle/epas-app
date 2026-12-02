// Guards for the resistor lab's practice quiz. The quiz is practice only and
// records nothing, but it sits beside a pre-test and a post-test that ask a
// student to read resistors, so two things are load-bearing: it must never
// show one of those tests' resistors (or a lesson's worked example), and it
// must not be passable by a surface pattern instead of by reading the bands.
import { describe, it, expect } from 'vitest'
import type { BandColour } from '../src/lib/samples'
import { mulberry32 } from '../src/lib/samples'
import { MODULES } from '../src/content/index'
import { BANK } from '../src/content/bank/index'
import {
  DECODE_START, EXCLUDED_VALUES, TURN_ROUND, decode, explain, feedbackLines, formatValue, isExcluded, makeQuestion,
  mistakeValues, checkChoice, checkTyped, ohms, optionText, parseValue, sameValue, standardInfo, toNumber,
} from '../src/lib/resistor'
import type { Ohms, Question, QuestionKind, QuizCount, QuizOption } from '../src/lib/resistor'

const SEEDS = Array.from({ length: 2000 }, (_, i) => i)
const ALL_KINDS: QuestionKind[] = ['read-choose', 'read-type', 'mark', 'range']
const CHOICE_KINDS: QuestionKind[] = ['read-choose', 'mark', 'range']
const COUNTS: QuizCount[] = [4, 5, 'both']

function run(count: QuizCount = 'both', kinds: readonly QuestionKind[] = ALL_KINDS): Question[] {
  return SEEDS.map((s) => makeQuestion(s, count, kinds))
}

function optionsOf(q: Question): QuizOption[] {
  return q.options ?? []
}

function answerOf(q: Question): number {
  if (q.answer === undefined) throw new Error(`a ${q.kind} question has no answer`)
  return q.answer
}

function rate(n: number, of: number): number {
  return of === 0 ? 0 : n / of
}

/** The value a range option stands for, if it is the range of an excluded value at its own tolerance. */
function rangeHitsExcluded(o: Extract<QuizOption, { kind: 'range' }>): boolean {
  const h = Math.round(o.tolerance * 100)
  return EXCLUDED_VALUES.some((v) =>
    sameValue(ohms(v.digits * (10000 - h), v.exp - 4), o.min) || sameValue(ohms(v.digits * (10000 + h), v.exp - 4), o.max))
}

function optionKey(o: QuizOption): string {
  if (o.kind === 'value') return `v:${o.value.digits}e${o.value.exp}`
  if (o.kind === 'bands') {
    const d = decode(o.bands)
    return d === null ? `b:${o.bands.join(',')}` : `b:${d.value.digits}e${d.value.exp}`
  }
  return `r:${o.min.digits}e${o.min.exp}-${o.max.digits}e${o.max.exp}`
}

/** The value an option stands for: a range by its centre. */
function optionValue(o: QuizOption): Ohms | null {
  if (o.kind === 'value') return o.value
  if (o.kind === 'bands') return decode(o.bands)?.value ?? null
  const mid = (toNumber(o.min) + toNumber(o.max)) / 2
  return parseValue(String(Number(mid.toPrecision(12))))
}

/** A seeded pick from a pool, standing for a student who guesses among the options a rule leaves. Every option when the rule leaves none or all. */
function guessAmong(pool: number[], n: number, salt: number): number {
  const p = pool.length === 0 || pool.length === 4 ? [0, 1, 2, 3] : pool
  return p[Math.floor(mulberry32(Math.imul(n ^ salt, 0x94d049bb))() * p.length)] ?? 0
}

function keyOption(q: Question): QuizOption {
  if (q.kind === 'read-choose') return { kind: 'value', value: q.key.value }
  if (q.kind === 'mark') return { kind: 'bands', bands: q.keyBands }
  return { kind: 'range', min: q.key.min, max: q.key.max, tolerance: q.key.tolerance }
}

describe('makeQuestion: shape', () => {
  it('is deterministic per seed', () => {
    for (const s of [0, 1, 7, 1999]) expect(makeQuestion(s, 'both', ALL_KINDS)).toEqual(makeQuestion(s, 'both', ALL_KINDS))
  })

  it('gives every choice question four options with the key at its answer, and a type question none', () => {
    for (const count of COUNTS) {
      for (const q of run(count)) {
        expect(decode(q.keyBands)).toEqual(q.key)
        if (q.kind === 'read-type') {
          expect(q.options).toBeUndefined()
          expect(q.answer).toBeUndefined()
          expect(q.resistor).toBeDefined()
          continue
        }
        expect(q.options).toHaveLength(4)
        const opts = optionsOf(q)
        const key = opts[answerOf(q)]
        expect(key).toBeDefined()
        if (key !== undefined) expect(optionKey(key)).toBe(optionKey(keyOption(q)))
        if (q.kind === 'mark') expect(q.resistor).toBeUndefined()
        else expect(q.resistor?.bands).toEqual(q.keyBands)
      }
    }
  })

  it('only asks the kinds it is given', () => {
    for (const kind of ALL_KINDS) for (const q of run('both', [kind])) expect(q.kind).toBe(kind)
    const kinds = new Set(run().map((q) => q.kind))
    expect([...kinds].sort()).toEqual([...ALL_KINDS].sort())
  })
})

describe('makeQuestion: guards', () => {
  // Guard 1. Defect held: the key bunched on one position, so "always pick B"
  // scores without reading (43 of 45 keys on B was the first exploit found).
  it('spreads the key evenly over the four positions, for each choice kind', () => {
    for (const kind of CHOICE_KINDS) {
      const qs = run('both', [kind])
      for (let pos = 0; pos < 4; pos++) {
        const r = rate(qs.filter((q) => q.answer === pos).length, qs.length)
        expect(r, `${kind} position ${pos}`).toBeGreaterThanOrEqual(0.2)
        expect(r, `${kind} position ${pos}`).toBeLessThanOrEqual(0.3)
      }
    }
  })

  // Guard 2. Defect held: the key being the longest option (48 of 56 bank
  // items once), or the shortest, so length alone picks it. Never widen the bound.
  it('does not make the key the strictly longest or strictly shortest option', () => {
    for (const count of COUNTS) {
      for (const kind of CHOICE_KINDS) {
        const qs = run(count, [kind])
        let longest = 0
        let shortest = 0
        for (const q of qs) {
          const lens = optionsOf(q).map((o) => optionText(o).length)
          const k = lens[answerOf(q)] ?? 0
          const others = lens.filter((_, i) => i !== q.answer)
          if (others.every((l) => k > l)) longest++
          if (others.every((l) => k < l)) shortest++
        }
        expect(rate(longest, qs.length), `${kind} count ${count}: key strictly longest`).toBeLessThan(0.35)
        expect(rate(shortest, qs.length), `${kind} count ${count}: key strictly shortest`).toBeLessThan(0.35)
      }
    }
  })

  // Guard 3. Defect held: a wrong option that is also right (two keys), or
  // the same option twice, which tells a student both copies are wrong.
  it('never offers the key twice or any option twice', () => {
    for (const count of COUNTS) {
      for (const q of run(count)) {
        if (q.kind === 'read-type') continue
        const opts = optionsOf(q)
        opts.forEach((o, i) => {
          if (i === q.answer) return
          if (o.kind === 'value') expect(sameValue(o.value, q.key.value)).toBe(false)
          if (o.kind === 'bands') {
            const d = decode(o.bands)
            expect(d).not.toBeNull()
            if (d !== null) expect(sameValue(d.value, q.key.value)).toBe(false)
          }
          if (o.kind === 'range') {
            expect(sameValue(o.min, q.key.min) && sameValue(o.max, q.key.max)).toBe(false)
          }
        })
        expect(new Set(opts.map(optionKey)).size).toBe(4)
        expect(new Set(opts.map(optionText)).size).toBe(4)
      }
    }
  })

  // Guard 4. Defect held: orientation correlated with the answer. If the
  // tolerance band's side followed the value, the kind or the key's position,
  // a student could read the drawing's direction instead of its bands.
  it('draws the tolerance band on the left about half the time, independent of everything else', () => {
    const qs = run('both').filter((q) => q.resistor !== undefined)
    const flipped = (list: Question[]) => rate(list.filter((q) => q.resistor?.flipped === true).length, list.length)
    expect(flipped(qs)).toBeGreaterThanOrEqual(0.45)
    expect(flipped(qs)).toBeLessThanOrEqual(0.55)
    const groups: Array<[string, Question[]]> = [
      ...(['read-choose', 'read-type', 'range'] as const).map((k): [string, Question[]] => [`kind ${k}`, qs.filter((q) => q.kind === k)]),
      ...[0, 1, 2, 3].map((p): [string, Question[]] => [`position ${p}`, qs.filter((q) => q.answer === p)]),
      // the value stream: band count and tolerance are its first draws
      ...[4, 5].map((n): [string, Question[]] => [`${n} bands`, qs.filter((q) => q.keyBands.length === n)]),
      ...[5, 10, 1].map((t): [string, Question[]] => [`tolerance ${t}`, qs.filter((q) => q.key.tolerance === t)]),
    ]
    for (const [name, list] of groups) {
      expect(list.length, name).toBeGreaterThan(100)
      expect(flipped(list), name).toBeGreaterThanOrEqual(0.4)
      expect(flipped(list), name).toBeLessThanOrEqual(0.6)
    }
    for (const count of [4, 5] as const) {
      const one = run(count).filter((q) => q.resistor !== undefined)
      for (const t of count === 4 ? [5, 10] : [1]) {
        const list = one.filter((q) => q.key.tolerance === t)
        expect(flipped(list), `count ${count} tolerance ${t}`).toBeGreaterThanOrEqual(0.4)
        expect(flipped(list), `count ${count} tolerance ${t}`).toBeLessThanOrEqual(0.6)
      }
    }
  })

  // Guard 5. Defect held: a quiz marking a student wrong on a colour no lesson
  // taught (a silver multiplier, a five-band red tolerance). LO2 teaches
  // multipliers black to blue and gold, gold or silver on four bands, brown on five.
  it('uses only the colours LO2 teaches, in every key and every band option', () => {
    const DIGITS: BandColour[] = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white']
    const MULTIPLIERS: BandColour[] = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'gold']
    const taught = (bands: readonly BandColour[]): boolean => {
      const n = bands.length
      if (n !== 4 && n !== 5) return false
      const digits = bands.slice(0, n - 2)
      if (digits[0] === 'black') return false
      if (!digits.every((c) => DIGITS.includes(c))) return false
      const mult = bands[n - 2]
      const tol = bands[n - 1]
      if (mult === undefined || !MULTIPLIERS.includes(mult)) return false
      return n === 4 ? tol === 'gold' || tol === 'silver' : tol === 'brown'
    }
    let bandOptions = 0
    for (const count of COUNTS) {
      for (const q of run(count)) {
        expect(taught(q.keyBands), q.keyBands.join(', ')).toBe(true)
        for (const o of optionsOf(q)) {
          if (o.kind !== 'bands') continue
          bandOptions++
          expect(taught(o.bands), o.bands.join(', ')).toBe(true)
        }
      }
    }
    expect(bandOptions).toBeGreaterThan(1000)
  })

  // Guard 6. Defect held: the band count setting ignored, so a student who
  // asked for five-band practice is drilled on four bands, or a drawing whose
  // band count gives away which options cannot be right.
  it('honours the band count setting', () => {
    for (const count of [4, 5] as const) {
      for (const q of run(count)) {
        expect(q.keyBands).toHaveLength(count)
        for (const o of optionsOf(q)) if (o.kind === 'bands') expect(o.bands).toHaveLength(count)
      }
    }
    const both = run('both')
    for (const q of both) for (const o of optionsOf(q)) if (o.kind === 'bands') expect(o.bands).toHaveLength(q.keyBands.length)
    const fours = rate(both.filter((q) => q.keyBands.length === 4).length, both.length)
    expect(fours).toBeGreaterThanOrEqual(0.4)
    expect(fours).toBeLessThanOrEqual(0.6)
  })

  // Guard 7. Defect held: any blind strategy that scores. A student who always
  // taps the first option, the shortest or the longest must stay near chance.
  // Measured over all choice questions together, as the brief asks, and also
  // for each kind alone, since a student can keep one strategy per kind.
  it('keeps every blind strategy under 0.4', () => {
    for (const count of COUNTS) {
      const groups: Array<[string, Question[]]> = [
        ['all choice kinds', run(count).filter((q) => q.kind !== 'read-type')],
        ...CHOICE_KINDS.map((k): [string, Question[]] => [k, run(count, [k])]),
      ]
      for (const [name, qs] of groups) {
        const pick = (choose: (lens: number[]) => number) =>
          rate(qs.filter((q) => checkChoice(q, choose(optionsOf(q).map((o) => optionText(o).length)))).length, qs.length)
        expect(pick(() => 0), `${name}, count ${count}: always option 0`).toBeLessThan(0.4)
        expect(pick((lens) => lens.indexOf(Math.min(...lens))), `${name}, count ${count}: always the shortest`).toBeLessThan(0.4)
        expect(pick((lens) => lens.indexOf(Math.max(...lens))), `${name}, count ${count}: always the longest`).toBeLessThan(0.4)
      }
    }
  })

  // Guard 11. Defect held, found while building this quiz: the key as the
  // centre of its own wrong options. When every wrong option is one mistake
  // away from the key, the key is the one option that shares something with
  // all the others: 3.9 kΩ among 39 kΩ, 390 Ω and 2.9 kΩ is the only value
  // with both a ten times bigger and a ten times smaller neighbour, and a
  // range that shares its value with one option and its tolerance with
  // another is the key. Measured before the fix at 93% (bracket) and 100%
  // (most in common) on some kinds. Blind strategies that read the options'
  // relations to each other, never the bands, must stay near chance.
  // Found in review: on five bands the key (1 percent) was crossed with a
  // 5 percent misreading, so the key was always one of the two narrowest
  // ranges and "pick the narrowest" scored 0.51. A range's relative width
  // (max minus min over max plus min) must not point at the key either way.
  // Found in the whole-branch review: a five-band key is always three
  // significant digits (E96), while the second mistake was sometimes a
  // two-digit E24 value (the third band read as the multiplier). Over 4000
  // seeds "pick the option with the most significant digits" scored 0.334 on
  // read-choose, 0.315 on mark and 0.334 on range, and "pick an option not
  // standard at 5 percent" 0.345 on read-choose. The second mistake now
  // prefers the key's own number of significant digits, and both choosers sit
  // at chance (0.24 to 0.25). They are held under 0.28, not 0.4: the defect
  // itself measured 0.32 to 0.35, and still 0.29 to 0.30 once guard 13's key
  // range removed some of its options, so a looser bound would pass against it.
  it('does not make the key the centre of its wrong options', () => {
    const magnitude = (o: QuizOption): number => {
      if (o.kind === 'value') return toNumber(o.value)
      if (o.kind === 'bands') { const d = decode(o.bands); return d === null ? 0 : toNumber(d.value) }
      return toNumber(o.min) + toNumber(o.max)
    }
    const features = (o: QuizOption): string[] => {
      if (o.kind === 'value') return [`digits ${o.value.digits}`, `exp ${o.value.exp}`]
      if (o.kind === 'bands') return o.bands.map((b, i) => `${i} ${b}`)
      // the value a range is centred on, and its tolerance
      return [`centre ${((toNumber(o.min) + toNumber(o.max)) / 2).toPrecision(9)}`, `tolerance ${o.tolerance}`]
    }
    const mostInCommon = (opts: QuizOption[]): number => {
      const f = opts.map(features)
      const score = f.map((a, i) => f.reduce((s, b, j) => s + (i === j ? 0 : a.filter((x) => b.includes(x)).length), 0))
      return score.indexOf(Math.max(...score))
    }
    const bracketed = (opts: QuizOption[]): number => {
      const m = opts.map(magnitude)
      const has = (x: number) => m.some((y) => Math.abs(y - x) <= 1e-9 * Math.max(y, x))
      const i = m.findIndex((x) => has(x * 10) && has(x / 10))
      return i === -1 ? 0 : i
    }
    // a range's relative width; every other kind has none, so the chooser falls to option 0
    const byWidth = (which: (w: number[]) => number) => (opts: QuizOption[]): number => {
      const w = opts.map((o) => (o.kind === 'range' ? (toNumber(o.max) - toNumber(o.min)) / (toNumber(o.max) + toNumber(o.min)) : 0))
      const target = which(w)
      const i = w.findIndex((x) => Math.abs(x - target) <= 1e-9)
      return i === -1 ? 0 : i
    }
    const byRank = (r: number) => (opts: QuizOption[]): number => {
      const m = opts.map(magnitude)
      const sorted = [...m].sort((a, b) => a - b)
      return m.indexOf(sorted[r] ?? 0)
    }
    const significant = (o: QuizOption): number => {
      const v = optionValue(o)
      return v === null ? 0 : String(v.digits).length
    }
    const mostDigits = (opts: QuizOption[], n: number): number => {
      const d = opts.map(significant)
      const top = Math.max(...d)
      return guessAmong(d.flatMap((x, i) => (x === top ? [i] : [])), n, 0x3b9aca07)
    }
    const notStandardAtFive = (opts: QuizOption[], n: number): number => {
      const off = opts.map((o) => {
        const v = optionValue(o)
        return v !== null && !standardInfo(v, 5).standard
      })
      return guessAmong(off.flatMap((x, i) => (x ? [i] : [])), n, 0x2c1b3c6d)
    }
    const strategies: Array<[string, (opts: QuizOption[], n: number) => number, number]> = [
      ['the option most in common with the others', mostInCommon, 0.4],
      ['the option ten times above and below another', bracketed, 0.4],
      ['the narrowest range', byWidth((w) => Math.min(...w)), 0.4],
      ['the widest range', byWidth((w) => Math.max(...w)), 0.4],
      ...[0, 1, 2, 3].map((r): [string, (opts: QuizOption[]) => number, number] => [`the option ranked ${r + 1} by size`, byRank(r), 0.4]),
      ['the option with the most significant digits', mostDigits, 0.28],
      ['an option not standard at 5 percent', notStandardAtFive, 0.28],
    ]
    for (const count of COUNTS) {
      for (const kind of CHOICE_KINDS) {
        const qs = run(count, [kind])
        for (const [name, choose, bound] of strategies) {
          const r = rate(qs.filter((q, n) => checkChoice(q, choose(optionsOf(q), n))).length, qs.length)
          expect(r, `${kind}, count ${count}: ${name}`).toBeLessThan(bound)
        }
      }
    }
  })

  // Guard 12. Defect held: a standard-value tell. The key and its multiplier
  // slip are always standard series values, while a neighbouring colour
  // mistake usually is not (29 is not E24), and the lab's own Decode tab says
  // "A standard value" or "Not a standard value". A student who only knows the
  // series could then narrow four options to two without reading the bands.
  it('does not let standard values narrow the options', () => {
    for (const count of COUNTS) {
      for (const kind of CHOICE_KINDS) {
        const qs = run(count, [kind])
        let right = 0
        let onlyPair = 0
        qs.forEach((q, n) => {
          const opts = optionsOf(q)
          const values = opts.map(optionValue)
          const standard = values.map((v) => v !== null && standardInfo(v, q.key.tolerance).standard)
          const idx = standard.flatMap((s, i) => (s ? [i] : []))
          const pool = idx.length === 0 || idx.length === opts.length ? [0, 1, 2, 3] : idx
          const choice = pool[Math.floor(mulberry32(Math.imul(n ^ 0x7f4a7c15, 0x94d049bb))() * pool.length)] ?? 0
          if (checkChoice(q, choice)) right++
          // the key's pair: the key and the option with its digits, the only standard ones
          const key = values[answerOf(q)]
          if (idx.length === 2 && key !== null && key !== undefined && idx.includes(answerOf(q))) {
            const other = values[idx.find((i) => i !== q.answer) ?? -1]
            if (other !== null && other !== undefined && other.digits === key.digits) onlyPair++
          }
        })
        expect(rate(right, qs.length), `${kind}, count ${count}: a random standard option`).toBeLessThan(0.4)
        expect(rate(onlyPair, qs.length), `${kind}, count ${count}: only the key's pair standard`).toBeLessThan(0.35)
      }
    }
  })

  // Guard 13. Ruling R12: a quiz key stays under 10 megohms, the largest
  // value a part in this course carries: four bands up to a green multiplier
  // (9.1 megohms), five up to yellow (9.76 megohms), and down to gold as
  // before. Every wrong option is held to the same range, because once keys
  // stopped at 10 megohms an option above it was never right, and guessing
  // among the options inside the key range scored 0.30 to 0.32 (measured
  // over 2000 seeds before the options were held to it).
  it('keeps every key and every option inside the key range', () => {
    const floor: Record<4 | 5, number> = { 4: 1, 5: 10 }
    const keyMultipliers: Record<4 | 5, BandColour[]> = {
      4: ['gold', 'black', 'brown', 'red', 'orange', 'yellow', 'green'],
      5: ['gold', 'black', 'brown', 'red', 'orange', 'yellow'],
    }
    let top = 0
    for (const count of COUNTS) {
      for (const q of run(count)) {
        const n = q.keyBands.length === 5 ? 5 : 4
        expect(keyMultipliers[n]).toContain(q.keyBands[n - 2])
        top = Math.max(top, toNumber(q.key.value))
        for (const o of [keyOption(q), ...optionsOf(q)]) {
          const v = optionValue(o)
          expect(v).not.toBeNull()
          if (v === null) continue
          expect(toNumber(v), optionText(o)).toBeGreaterThanOrEqual(floor[n] * (1 - 1e-9))
          expect(toNumber(v), optionText(o)).toBeLessThan(10_000_000)
        }
      }
    }
    // the cap is reached, so the guard is not passing on a range that shrank by accident
    expect(top).toBeGreaterThanOrEqual(1_000_000)
  })

  // Guard 8. Defect held: a test resistor shown in practice. A bank item's or
  // a worked example's value anywhere the quiz draws or lists, as a key, a
  // wrong option, a wrong drawing, a wrong range or the starting resistor,
  // turns the post-test into recall.
  it('never shows an excluded value anywhere', () => {
    expect(decode(DECODE_START)).not.toBeNull()
    const start = decode(DECODE_START)
    if (start !== null) expect(isExcluded(start.value)).toBe(false)
    let seen = 0
    for (const count of COUNTS) {
      for (const q of run(count)) {
        expect(isExcluded(q.key.value), formatValue(q.key.value).symbol).toBe(false)
        for (const o of optionsOf(q)) {
          seen++
          if (o.kind === 'value') expect(isExcluded(o.value), formatValue(o.value).symbol).toBe(false)
          if (o.kind === 'bands') {
            const d = decode(o.bands)
            expect(d).not.toBeNull()
            if (d !== null) expect(isExcluded(d.value), o.bands.join(', ')).toBe(false)
          }
          if (o.kind === 'range') expect(rangeHitsExcluded(o), optionText(o)).toBe(false)
        }
      }
    }
    expect(seen).toBeGreaterThan(10000)
  })
})

// Guard 9. Defect held: an exclusion list that is trusted rather than derived.
// A new bank item or worked example that names a resistor would otherwise ship
// into the quiz silently. The list is rebuilt from the content itself.
describe('EXCLUDED_VALUES is derived from the content', () => {
  const COLOUR_WORD = '(?:black|brown|red|orange|yellow|green|blue|violet|grey|gray|white|gold|silver)'
  const COLOUR_RUN = new RegExp(`${COLOUR_WORD}(?:, ${COLOUR_WORD})+`, 'gi')
  const MARKED = /marked (\d+(?:\.\d+)?) (ohms?|kilohms?)\b/gi

  /**
   * Hits that match a scan but are not a resistor colour code case (ruling
   * R2). Each one names the item it comes from and why it is not a case.
   */
  const NOT_A_CASE: ReadonlyArray<{ source: string; text: string; why: string }> = [
    { source: 'b-m8-c2-b', text: 'marked 8 ohms', why: "a loudspeaker's impedance in Module 8's post-test, not a resistor" },
  ]

  function sources(): Array<{ source: string; text: string }> {
    return [
      ...MODULES.map((m) => ({ source: m.id, text: JSON.stringify(m) })),
      ...BANK.map((b) => ({ source: b.id, text: JSON.stringify(b) })),
    ]
  }

  function allowed(source: string, text: string): boolean {
    return NOT_A_CASE.some((a) => a.source === source && a.text.toLowerCase() === text.toLowerCase())
  }

  function scan(): { values: Ohms[]; hits: Array<{ value: Ohms; where: string }> } {
    const values: Ohms[] = []
    const hits: Array<{ value: Ohms; where: string }> = []
    const add = (v: Ohms, where: string) => {
      if (!values.some((x) => sameValue(x, v))) values.push(v)
      hits.push({ value: v, where })
    }
    for (const { source, text } of sources()) {
      for (const m of text.matchAll(COLOUR_RUN)) {
        const words = m[0].toLowerCase().split(', ').map((w) => (w === 'gray' ? 'grey' : w)) as BandColour[]
        if (words.length !== 4 && words.length !== 5) continue
        const d = decode(words)
        if (d === null || allowed(source, m[0])) continue
        add(d.value, `${source}: ${m[0]}`)
      }
      for (const m of text.matchAll(MARKED)) {
        if (allowed(source, m[0])) continue
        const v = parseValue(`${m[1] ?? ''} ${m[2] ?? ''}`)
        if (v === null) continue
        add(v, `${source}: ${m[0]}`)
      }
    }
    return { values, hits }
  }

  it('finds enough cases that a broken scan cannot pass empty', () => {
    expect(scan().values.length).toBeGreaterThanOrEqual(7)
  })

  it('holds every case the content names', () => {
    const { values, hits } = scan()
    const pinned: Ohms[] = [
      ohms(47, 2), // LO3's formative item: a 4.7 kilohm resistor, which says the value before 'marked'
    ]
    for (const v of [...values, ...pinned]) {
      const where = hits.filter((h) => sameValue(h.value, v)).map((h) => h.where)
      expect(isExcluded(v), `${formatValue(v).symbol} (${where.length > 0 ? where.join('; ') : 'pinned'})`).toBe(true)
    }
  })

  it('keeps every allowlisted hit real, so a stale entry cannot hide a case', () => {
    for (const a of NOT_A_CASE) {
      const src = sources().find((s) => s.source === a.source)
      expect(src, a.source).toBeDefined()
      expect(src?.text.toLowerCase().includes(a.text.toLowerCase()), a.source).toBe(true)
    }
  })
})

describe('mistakeValues, checkTyped, checkChoice, optionText', () => {
  // Guard 10, and the reason 270 ohms is filtered in makeQuestion rather than
  // here: the first two mistakes for 2.7 kilohms are 27 kilohms and 270 ohms.
  it('lists real mistakes in preference order', () => {
    const m = mistakeValues(['red', 'violet', 'red', 'gold'])
    expect(m[0]).toEqual(ohms(27, 3))
    expect(m[1]).toEqual(ohms(27, 1))
    expect(mistakeValues(['gold', 'gold', 'gold', 'gold'])).toEqual([])
  })

  it('reads a five-band part as four and a gold multiplier as a zero', () => {
    // 152 ohms on five bands; read as four, red is taken as two zeros: 1.5 kilohms
    expect(mistakeValues(['brown', 'green', 'red', 'black', 'brown'])).toContainEqual(ohms(15, 2))
    // 3.3 ohms with gold read as one zero is 330 ohms
    expect(mistakeValues(['orange', 'orange', 'gold', 'gold'])).toContainEqual(ohms(33, 1))
  })

  it('accepts any correct way of typing the value', () => {
    const keyBands: BandColour[] = ['yellow', 'violet', 'red', 'gold']
    const key = decode(keyBands)
    expect(key).not.toBeNull()
    if (key === null) return
    const q: Question = { kind: 'read-type', key, keyBands, resistor: { bands: keyBands, flipped: false } }
    for (const t of ['4k7', '4700', '4.7 kΩ', '4,700', '4.7 kilohms']) expect(checkTyped(q, t), t).toBe(true)
    for (const t of ['47k', '470', '', 'four point seven']) expect(checkTyped(q, t), t).toBe(false)
  })

  it('checks a choice against the answer only', () => {
    const q = makeQuestion(3, 'both', ['read-choose'])
    for (let i = 0; i < 4; i++) expect(checkChoice(q, i)).toBe(i === q.answer)
    expect(checkChoice(q, -1)).toBe(false)
    expect(checkChoice(q, 4)).toBe(false)
  })

  it('writes each option the way the screen prints it', () => {
    expect(optionText({ kind: 'value', value: ohms(39, 2) })).toBe('3.9 kΩ')
    expect(optionText({ kind: 'bands', bands: ['orange', 'white', 'red', 'gold'] })).toBe('orange, white, red, gold')
    const d = decode(['brown', 'black', 'red', 'gold'])
    expect(d).not.toBeNull()
    if (d !== null) expect(optionText({ kind: 'range', min: d.min, max: d.max, tolerance: d.tolerance })).toBe('950 Ω to 1.05 kΩ')
  })

  it('leads the feedback with the turn-round line exactly when the drawing is flipped', () => {
    let flipped = 0
    for (const q of run()) {
      const lines = feedbackLines(q)
      if (q.resistor?.flipped === true) {
        flipped++
        expect(lines).toEqual([TURN_ROUND, ...explain(q.keyBands)])
      } else {
        expect(lines).toEqual(explain(q.keyBands))
      }
    }
    expect(flipped).toBeGreaterThan(500)
  })

  it('has the eight excluded values and no others', () => {
    expect(EXCLUDED_VALUES).toHaveLength(8)
  })
})
