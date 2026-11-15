import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SCHEMA_VERSION, STORAGE_KEY, itemsDone, loadState, markItemDone, markOutcomeComplete,
} from '../src/lib/store'

// data.md section 5: `itemsDone` is an optional, additive field on a module's progress. It holds the
// student's own check marks on readings, labs and bench tasks, keyed by course item key. It is a
// convenience, not a record, so a damaged one costs the check marks and never the store, and it never
// needs a schema bump.

beforeEach(() => {
  localStorage.clear()
  vi.useRealTimers()
})

function salvaged(): string[] {
  const out: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k !== null && k.includes('unreadable')) out.push(k)
  }
  return out
}

function storeWith(modules: Record<string, unknown>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    schemaVersion: 1,
    participant: { code: 'EPAS-ITEM11' },
    modules,
    attempts: [],
    sims: [],
  }))
}

describe('itemsDone and markItemDone', () => {
  it('SCHEMA_VERSION is still 1 and the key is still epas.v1', () => {
    expect(SCHEMA_VERSION).toBe(1)
    expect(STORAGE_KEY).toBe('epas.v1')
  })

  it('round trips a marked item through localStorage', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-15T01:00:00.000Z'))
    markItemDone('m1', 'm1/lo1/r1')
    expect(itemsDone('m1')).toEqual({ 'm1/lo1/r1': '2026-11-15T01:00:00.000Z' })
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { modules: Record<string, { itemsDone?: unknown }> }
    expect(raw.modules.m1?.itemsDone).toEqual({ 'm1/lo1/r1': '2026-11-15T01:00:00.000Z' })
  })

  it('is idempotent and keeps the first timestamp', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-15T01:00:00.000Z'))
    markItemDone('m1', 'm1/lo1/r1')
    vi.setSystemTime(new Date('2026-11-16T09:30:00.000Z'))
    markItemDone('m1', 'm1/lo1/r1')
    markItemDone('m1', 'm1/lo1/r1')
    expect(itemsDone('m1')).toEqual({ 'm1/lo1/r1': '2026-11-15T01:00:00.000Z' })
  })

  it('keeps items apart by key and by module', () => {
    markItemDone('m1', 'm1/lo1/r1')
    markItemDone('m1', 'm1/lo1/lab1')
    markItemDone('m2', 'm2/lo1/r1')
    expect(Object.keys(itemsDone('m1')).sort()).toEqual(['m1/lo1/lab1', 'm1/lo1/r1'])
    expect(Object.keys(itemsDone('m2'))).toEqual(['m2/lo1/r1'])
    expect(itemsDone('m3')).toEqual({})
  })

  it('a store written without the field loads unchanged and reads as no items', () => {
    const old = {
      schemaVersion: 1,
      participant: { code: 'EPAS-OLD111', consentedAt: '2026-09-06T00:00:00Z', research: true },
      modules: { m1: { started: '2026-09-06T01:00:00Z', completedOutcomes: ['lo1', 'lo2'] } },
      attempts: [],
      sims: [],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old))
    expect(loadState()).toEqual(old)
    expect(itemsDone('m1')).toEqual({})
    expect(itemsDone('m9')).toEqual({})
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(old))
    expect(salvaged()).toEqual([])
  })

  const damaged: [string, unknown][] = [
    ['null', null],
    ['an array', ['m1/lo1/r1']],
    ['a number', 7],
    ['a string', 'm1/lo1/r1'],
    ['a boolean', true],
    ['an object holding a number', { 'm1/lo1/r1': 5 }],
    ['an object holding null', { 'm1/lo1/r1': null }],
    ['an object holding an object', { 'm1/lo1/r1': { at: '2026-11-15T01:00:00.000Z' } }],
    ['a mix of a string and a non-string', { 'm1/lo1/r1': '2026-11-15T01:00:00.000Z', 'm1/lo1/r2': 3 }],
  ]

  for (const [label, value] of damaged) {
    it(`a damaged field (${label}) reads as {}, does not throw and costs nothing else`, () => {
      storeWith({ m1: { started: '2026-09-06T01:00:00Z', completedOutcomes: ['lo1'], itemsDone: value } })
      expect(() => itemsDone('m1')).not.toThrow()
      expect(itemsDone('m1')).toEqual({})
      const s = loadState()
      expect(s.participant.code).toBe('EPAS-ITEM11')
      expect(s.modules.m1?.completedOutcomes).toEqual(['lo1'])
      expect(salvaged()).toEqual([])
    })

    it(`marking over a damaged field (${label}) replaces it with a clean map`, () => {
      storeWith({ m1: { started: '2026-09-06T01:00:00Z', completedOutcomes: ['lo1'], itemsDone: value } })
      expect(() => markItemDone('m1', 'm1/lo2/r1')).not.toThrow()
      expect(Object.keys(itemsDone('m1'))).toEqual(['m1/lo2/r1'])
      expect(loadState().modules.m1?.completedOutcomes).toEqual(['lo1'])
    })
  }

  it('reads a module entry that is itself damaged as {} without throwing', () => {
    storeWith({ m1: null, m2: 'lo1', m3: [] })
    for (const id of ['m1', 'm2', 'm3']) {
      expect(() => itemsDone(id)).not.toThrow()
      expect(itemsDone(id)).toEqual({})
    }
  })

  it('marking over a damaged modules map or module entry writes nothing and does not throw', () => {
    // Phase 2 review: a map or entry that is not an object was not written by store.ts. A check mark
    // is not worth overwriting it (and assigning onto a string entry would throw in strict mode).
    const cases: [string, () => void][] = [
      ['a null map', () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, participant: { code: 'EPAS-ITEM11' }, modules: null, attempts: [], sims: [] }))],
      ['an array map', () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, participant: { code: 'EPAS-ITEM11' }, modules: [], attempts: [], sims: [] }))],
      ['a null entry', () => storeWith({ m1: null })],
      ['a string entry', () => storeWith({ m1: 'lo1' })],
      ['an array entry', () => storeWith({ m1: ['lo1'] })],
    ]
    for (const [label, seed] of cases) {
      localStorage.clear()
      seed()
      const before = localStorage.getItem(STORAGE_KEY)
      expect(() => markItemDone('m1', 'lo1/r1'), label).not.toThrow()
      expect(localStorage.getItem(STORAGE_KEY), label).toBe(before)
      expect(itemsDone('m1'), label).toEqual({})
      expect(salvaged(), label).toEqual([])
    }
  })

  it('never reports an inherited key as done', () => {
    expect(itemsDone('m1')).toEqual({})
    expect(Object.keys(itemsDone('m1'))).toEqual([])
    expect('toString' in itemsDone('m1') && Object.prototype.hasOwnProperty.call(itemsDone('m1'), 'toString')).toBe(false)
  })

  it('returns a copy, so a caller cannot change the store by editing the result', () => {
    markItemDone('m1', 'm1/lo1/r1')
    const got = itemsDone('m1')
    got['m1/lo1/r2'] = 'x'
    delete got['m1/lo1/r1']
    expect(Object.keys(itemsDone('m1'))).toEqual(['m1/lo1/r1'])
  })

  it('marking an item creates the module progress when absent, without touching completedOutcomes', () => {
    markItemDone('m4', 'm4/lo1/r1')
    const m = loadState().modules.m4
    expect(m).toBeDefined()
    expect(m!.completedOutcomes).toEqual([])
    expect(Object.keys(m!.itemsDone ?? {})).toEqual(['m4/lo1/r1'])
  })

  it('marking an item on an existing module leaves its outcomes and started alone', () => {
    markOutcomeComplete('m1', 'lo1')
    const before = loadState().modules.m1!
    markItemDone('m1', 'm1/lo2/r1')
    const after = loadState().modules.m1!
    expect(after.completedOutcomes).toEqual(['lo1'])
    expect(after.started).toBe(before.started)
  })

  it('a check mark does not give started a new meaning: it is still when the first outcome was completed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-15T01:00:00.000Z'))
    markItemDone('m1', 'm1/lo1/r1')
    expect(loadState().modules.m1?.started).toBeUndefined()
    vi.setSystemTime(new Date('2026-11-15T03:00:00.000Z'))
    markOutcomeComplete('m1', 'lo1')
    expect(loadState().modules.m1?.started).toBe('2026-11-15T03:00:00.000Z')
    vi.setSystemTime(new Date('2026-11-15T05:00:00.000Z'))
    markOutcomeComplete('m1', 'lo2')
    expect(loadState().modules.m1?.started).toBe('2026-11-15T03:00:00.000Z')
    expect(itemsDone('m1')).toEqual({ 'm1/lo1/r1': '2026-11-15T01:00:00.000Z' })
  })

  it('completing an outcome keeps the check marks', () => {
    markItemDone('m1', 'm1/lo1/r1')
    markOutcomeComplete('m1', 'lo1')
    expect(Object.keys(itemsDone('m1'))).toEqual(['m1/lo1/r1'])
  })

  it('marking an item writes no attempt, sim, task or consent', () => {
    markItemDone('m1', 'm1/lo1/r1')
    const s = loadState()
    expect(s.attempts).toEqual([])
    expect(s.sims).toEqual([])
    expect(s.tasks).toBeUndefined()
    expect(s.participant.consentedAt).toBeUndefined()
    expect(s.schemaVersion).toBe(1)
  })

  it('a key named like an Object prototype member is stored as an own entry', () => {
    markItemDone('m1', '__proto__')
    markItemDone('m1', 'constructor')
    expect(Object.keys(itemsDone('m1')).sort()).toEqual(['__proto__', 'constructor'])
    expect(Object.getPrototypeOf(itemsDone('m1'))).toBe(Object.prototype)
  })
})
