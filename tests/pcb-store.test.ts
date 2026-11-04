import { beforeEach, describe, expect, it } from 'vitest'
import { emptyBoard, restoreBoard } from '../src/lib/pcb'
import type { Board } from '../src/lib/pcb'
import { nextAttempt } from '../src/lib/pcbCheck'
import {
  SCHEMA_VERSION, STORAGE_KEY, clearBoard, loadBoard, loadState, recordSim, saveBoard,
} from '../src/lib/store'
import { starterBoard } from './fixtures/pcb/starter'
import { psuBoard } from './fixtures/pcb/psu'

beforeEach(() => localStorage.clear())

describe('saved boards', () => {
  it('a board saves and loads back', () => {
    saveBoard(starterBoard)
    const back = loadBoard('starter')
    expect(back).not.toBeNull()
    expect(back!.placements).toEqual(starterBoard.placements)
    expect(back!.traces).toEqual(starterBoard.traces)
    expect(back!.circuit).toBe('starter')
  })

  it('loads null for a circuit nothing was saved for', () => {
    expect(loadBoard('psu')).toBeNull()
    saveBoard(starterBoard)
    expect(loadBoard('psu')).toBeNull()
  })

  it('a saved pass is not restored as a pass', () => {
    saveBoard({ ...starterBoard, passed: true })
    expect(loadBoard('starter')!.passed).toBe(false)
  })

  it('SCHEMA_VERSION is still 1 and an old store with no pcb field loads unchanged', () => {
    expect(SCHEMA_VERSION).toBe(1)
    const old = {
      schemaVersion: 1,
      participant: { code: 'EPAS-OLD111' },
      modules: {},
      attempts: [],
      sims: [{ simId: 'multimeter', moduleId: 'm1', score: 0.5, at: '2026-09-06T00:00:00Z', evidence: {} }],
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old))
    const s = loadState()
    expect(s).toEqual(old)
    expect('pcb' in s).toBe(false)
    expect(loadBoard('starter')).toBeNull()
    // Nothing was salvaged: the store was read, not replaced.
    for (let i = 0; i < localStorage.length; i++) {
      expect(localStorage.key(i)).not.toMatch(/unreadable/)
    }
  })

  it('saving a board keeps the rest of the store', () => {
    recordSim({ simId: 'pcb', moduleId: 'labs', score: 0, at: '2026-11-04T00:00:00Z', evidence: { circuit: 'starter' } })
    saveBoard(starterBoard)
    const s = loadState()
    expect(s.sims).toHaveLength(1)
    expect(s.schemaVersion).toBe(1)
  })

  it('clearBoard removes only that circuit', () => {
    saveBoard(starterBoard)
    saveBoard(psuBoard)
    clearBoard('starter')
    expect(loadBoard('starter')).toBeNull()
    expect(loadBoard('psu')).not.toBeNull()
  })

  it('clearBoard on a circuit with nothing saved does nothing', () => {
    clearBoard('flasher')
    expect(loadBoard('flasher')).toBeNull()
  })

  it('survives a pcb field that is not an object', () => {
    for (const bad of [null, 5, 'x', [1, 2]]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schemaVersion: 1, participant: { code: 'EPAS-BAD111' }, modules: {}, attempts: [], sims: [], pcb: bad,
      }))
      expect(loadBoard('starter')).toBeNull()
      saveBoard(starterBoard)
      expect(loadBoard('starter')).not.toBeNull()
    }
  })

  it('nextAttempt does not reset when a board is cleared', () => {
    const rec = (n: number) => recordSim({
      simId: 'pcb', moduleId: 'labs', score: 0, at: `2026-11-04T00:0${n}:00Z`,
      evidence: { version: 1, circuit: 'starter', passed: false, attempt: n },
    })
    rec(1)
    rec(2)
    saveBoard(starterBoard)
    expect(nextAttempt(loadState().sims, 'starter')).toBe(3)
    clearBoard('starter')
    expect(nextAttempt(loadState().sims, 'starter')).toBe(3)
    expect(loadState().sims).toHaveLength(2)
  })
})

describe('restoreBoard', () => {
  it('keeps known parts, drops an unknown ref and a one-point trace, and clears passed', () => {
    const p0 = starterBoard.placements[0]!
    const raw = {
      circuit: 'starter',
      passed: true,
      placements: [
        { ref: p0.ref, at: p0.at, rot: p0.rot },
        { ref: 'ZZ99', at: { x: 5, y: 5 }, rot: 0 },
      ],
      traces: [
        { id: 'ok', width: 1.5, points: [{ x: 5, y: 5 }, { x: 10, y: 5 }] },
        { id: 'short', width: 1.5, points: [{ x: 5, y: 5 }] },
        { id: 'empty', width: 1.5, points: [] },
        { id: 'bad', width: 1.5, points: [{ x: 5, y: 5 }, { x: 'a', y: 5 }] },
        { id: 'nowidth', width: 0, points: [{ x: 5, y: 5 }, { x: 10, y: 5 }] },
        null,
        'trace',
      ],
    }
    const b = restoreBoard(raw, 'starter')
    expect(b.passed).toBe(false)
    expect(b.placements).toEqual([{ ref: p0.ref, at: p0.at, rot: p0.rot }])
    expect(b.traces.map(t => t.id)).toEqual(['ok'])
  })

  it('drops a part with a rotation that is not a quarter turn or a position that is not finite', () => {
    const p0 = starterBoard.placements[0]!
    const p1 = starterBoard.placements[1]!
    const b = restoreBoard({
      circuit: 'starter',
      placements: [
        { ref: p0.ref, at: p0.at, rot: 45 },
        { ref: p1.ref, at: { x: null, y: 3 }, rot: 0 },
      ],
      traces: [],
    }, 'starter')
    expect(b.placements).toEqual([])
  })

  it('keeps one placement per ref and one trace per id', () => {
    const p0 = starterBoard.placements[0]!
    const t = { id: 'a', width: 1.5, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }
    const b = restoreBoard({
      circuit: 'starter',
      placements: [p0, { ...p0, at: { x: 40, y: 40 } }],
      traces: [t, { ...t, width: 3 }],
    }, 'starter')
    expect(b.placements).toHaveLength(1)
    expect(b.placements[0]!.at).toEqual(p0.at)
    expect(b.traces).toHaveLength(1)
    expect(b.traces[0]!.width).toBe(1.5)
  })

  it('returns an empty board for garbage', () => {
    const empty: Board = emptyBoard('psu')
    for (const raw of [undefined, null, 0, 'x', true, [], [1], {}, { circuit: 'starter' }, { circuit: 'nope', placements: [] }]) {
      expect(restoreBoard(raw, 'psu')).toEqual(empty)
    }
  })

  it('never throws on awkward fields', () => {
    const awkward = [
      { circuit: 'starter', placements: 'x', traces: 7 },
      { circuit: 'starter', placements: [null, undefined, 3, 'a', []], traces: [null, undefined, 3, [], { points: 'x' }] },
      { circuit: 'starter', placements: [{ ref: 5, at: null, rot: {} }], traces: [{ id: 1, width: 'a', points: [null, null] }] },
      { circuit: 'starter', placements: [{ ref: 'R1', at: { x: Infinity, y: NaN }, rot: 0 }] },
    ]
    for (const raw of awkward) {
      expect(() => restoreBoard(raw, 'starter')).not.toThrow()
      const b = restoreBoard(raw, 'starter')
      expect(b.passed).toBe(false)
      expect(b.circuit).toBe('starter')
    }
  })

  it('does not alias its input', () => {
    const raw = JSON.parse(JSON.stringify(starterBoard)) as Board
    const b = restoreBoard(raw, 'starter')
    b.placements[0]!.at.x = 999
    expect(raw.placements[0]!.at.x).toBe(starterBoard.placements[0]!.at.x)
  })
})
