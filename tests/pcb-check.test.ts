import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CIRCUITS, CIRCUIT_ORDER } from '../src/content/pcb/circuits'
import { FOOTPRINTS } from '../src/content/pcb/footprints'
import { JOIN_DEPTH, applyEdit, connectionsToMake, emptyBoard, islands, netOf, ratLines } from '../src/lib/pcb'
import type { Board, CircuitId, Edit } from '../src/lib/pcb'
import {
  CHECK_KINDS,
  CODE_TEXT,
  MIN_WIDTH,
  TEXT_ZONE,
  checkBoard,
  nextAttempt,
  pcbEvidence,
} from '../src/lib/pcbCheck'
import type { CheckKind, CheckResult } from '../src/lib/pcbCheck'
import type { SimRecord } from '../src/lib/store'
import { starterBoard } from './fixtures/pcb/starter'
import { psuBoard } from './fixtures/pcb/psu'
import { psu12Board } from './fixtures/pcb/psu12'
import { flasherBoard } from './fixtures/pcb/flasher'

const FIXTURES: Record<CircuitId, Board> = {
  starter: starterBoard,
  psu: psuBoard,
  psu12: psu12Board,
  flasher: flasherBoard,
}

const place = (ref: string, x: number, y: number): Edit => ({ kind: 'place', ref, at: { x, y } })
const rotate = (ref: string): Edit => ({ kind: 'rotate', ref })
const trace = (id: string, width: number, ...pts: Array<[number, number]>): Edit => ({
  kind: 'addTrace',
  trace: { id, width, points: pts.map(([x, y]) => ({ x, y })) },
})

function build(b: Board, ...edits: Edit[]): Board {
  return edits.reduce(applyEdit, b)
}

/** The passing starter board, with one trace swapped for another. */
function withTrace(id: string, width: number, ...pts: Array<[number, number]>): Board {
  return build(starterBoard, { kind: 'deleteTrace', id }, trace(id, width, ...pts))
}

const kinds = (r: CheckResult): CheckKind[] => r.errors.map(e => e.kind)
const hard = (r: CheckResult): CheckKind[] => r.errors.filter(e => !e.warning).map(e => e.kind)

/** A hyphen, an en dash or an em dash. */
const DASHES = new RegExp('[-\\u2013\\u2014]')

describe('the starter fixture is the base every rule test starts from', () => {
  it('passes with no errors and no warnings', () => {
    const r = checkBoard(starterBoard)
    expect(r.errors).toEqual([])
    expect(r.passed).toBe(true)
    expect(r.unrouted).toBe(0)
  })
})

describe('board check rules', () => {
  it('unrouted: a missing connection fails and is counted', () => {
    const r = checkBoard(build(starterBoard, { kind: 'deleteTrace', id: 'n1' }))
    expect(r.passed).toBe(false)
    expect(r.unrouted).toBe(1)
    expect(hard(r)).toEqual(['unrouted'])
    const msg = r.errors[0]?.message ?? ''
    expect(['R1 pin 2 is not connected yet.', 'LED1 pin A is not connected yet.']).toContain(msg)
  })

  it('short: one island holding pads of two nets fails, marked where the copper meets', () => {
    // A trace from the N1 trace up onto the GND trace.
    const r = checkBoard(build(starterBoard, trace('bridge', 1.5, [19.05, 12.7], [19.05, 5.08])))
    expect(r.passed).toBe(false)
    const shorts = r.errors.filter(e => e.kind === 'short')
    expect(shorts).toHaveLength(1)
    expect(shorts[0]?.message).toMatch(/LED1 pin K|J1 pin minus/)
    expect(shorts[0]?.message).toMatch(/R1 pin 2|LED1 pin A/)
    // Marked on the bridging trace, not at a pad far away.
    expect(shorts[0]?.at.x).toBeCloseTo(19.05, 1)
  })

  it('clearance: 0.45 mm between islands fails and 0.55 mm passes', () => {
    // A loose stub beside the VBAT trace, whose copper edge is at x = 5.83.
    const near = checkBoard(build(starterBoard, trace('stub', 1.5, [5.83 + 0.45 + 0.75, 8], [5.83 + 0.45 + 0.75, 10])))
    expect(kinds(near)).toContain('clearance')
    expect(near.passed).toBe(false)
    const clear = checkBoard(build(starterBoard, trace('stub', 1.5, [5.83 + 0.55 + 0.75, 8], [5.83 + 0.55 + 0.75, 10])))
    expect(kinds(clear)).not.toContain('clearance')
    expect(hard(clear)).toEqual([])
    expect(clear.passed).toBe(true)
    // A diagonal stub off R1 pin 2: the two shapes' boxes come within 0.5 mm,
    // but the copper itself stays about 1 mm apart, so it passes.
    const diagonal = checkBoard(build(starterBoard, trace('stub', 1.5, [17.3, 14.8], [19.3, 16.8])))
    expect(kinds(diagonal)).not.toContain('clearance')
    expect(diagonal.passed).toBe(true)
  })

  it('clearance: copper too close to a pad of another island fails as well', () => {
    // A loose stub under J1 minus, whose copper edge is at y = 6.18.
    const near = checkBoard(build(starterBoard, trace('stub', 1.5, [10.16, 6.18 + 0.45 + 0.75], [10.16, 9])))
    expect(near.errors.filter(e => e.kind === 'clearance').map(e => e.message)).toEqual([
      'Copper near J1 pin minus is closer than 0.5 mm to other copper.',
    ])
    const clear = checkBoard(build(starterBoard, trace('stub', 1.5, [10.16, 6.18 + 0.55 + 0.75], [10.16, 9])))
    expect(kinds(clear)).not.toContain('clearance')
  })

  describe('a graze is not a joint', () => {
    // LED1 pin A is an oval pad at (22.86, 12.7), 0.85 mm from its centreline
    // to its side. The N1 trace (1.5 mm, half width 0.75) runs in from R1 pin 2.
    // Ending it 0.85 + 0.75 - g short of the pad centre overlaps the pad by g.
    const A = 22.86
    const endAt = (overlap: number): number => A - (0.85 + 0.75 - overlap)
    const grazed = (overlap: number): Board => withTrace('n1', 1.5, [15.24, 12.7], [endAt(overlap), 12.7])

    it.each([0.05, 0.01, 0.000001])('a %s mm overlap fails the check with a clearance error, not a short', g => {
      const b = grazed(g)
      const r = checkBoard(b)
      expect(r.passed).toBe(false)
      expect(kinds(r)).toContain('clearance')
      expect(kinds(r)).not.toContain('short')
      // Not joined: N1 still needs its connection, on the rat lines and the top bar.
      expect(hard(r)).toContain('unrouted')
      expect(r.unrouted).toBe(1)
      expect(ratLines(b).filter(l => l.net === 'N1')).toHaveLength(1)
      expect(connectionsToMake(b)).toBe(1)
      expect(islands(b).find(i => i.pads.includes('LED1.A'))?.traces).toEqual([])
    })

    it('a graze of a pad on another net is a clearance error too, never a short', () => {
      // N1 run on through pin A to graze the cathode, LED1 pin K at 25.4, by 0.05 mm.
      const r = checkBoard(withTrace('n1', 1.5, [15.24, 12.7], [25.4 - (0.85 + 0.75 - 0.05), 12.7]))
      expect(r.passed).toBe(false)
      expect(kinds(r)).toContain('clearance')
      expect(kinds(r)).not.toContain('short')
    })

    it.each([JOIN_DEPTH, 0.75, 1.6])('a real overlap of %s mm joins and the board passes', g => {
      const b = grazed(g)
      const r = checkBoard(b)
      expect(r.errors).toEqual([])
      expect(r.passed).toBe(true)
      expect(ratLines(b)).toEqual([])
      expect(connectionsToMake(b)).toBe(0)
    })

    it('the join depth is half the narrowest trace the check allows', () => {
      expect(JOIN_DEPTH).toBe(MIN_WIDTH / 2)
    })
  })

  it('width: 0.9 mm fails and 1.0 mm passes', () => {
    const thin = checkBoard(withTrace('n1', 0.9, [15.24, 12.7], [22.86, 12.7]))
    expect(hard(thin)).toEqual(['width'])
    const ok = checkBoard(withTrace('n1', 1.0, [15.24, 12.7], [22.86, 12.7]))
    expect(ok.errors).toEqual([])
    expect(ok.passed).toBe(true)
  })

  it('edge: copper closer than 1.0 mm to the board edge fails', () => {
    const r = checkBoard(withTrace('vbat', 1.5, [5.08, 5.08], [0.9, 9.26], [0.9, 12.7], [5.08, 12.7]))
    expect(hard(r)).toContain('edge')
    expect(r.passed).toBe(false)
    // 1.0 mm exactly is allowed.
    const ok = checkBoard(withTrace('vbat', 1.5, [5.08, 5.08], [1.75, 8.41], [1.75, 12.7], [5.08, 12.7]))
    expect(kinds(ok)).not.toContain('edge')
  })

  it('off-board: rotating a part beside the edge so its pads leave the board is caught', () => {
    const before = checkBoard(build(emptyBoard('starter'), place('R1', 2.54, 20.32)))
    expect(kinds(before)).not.toContain('off-board')
    expect(kinds(before)).not.toContain('edge')
    const after = checkBoard(build(emptyBoard('starter'), place('R1', 2.54, 20.32), rotate('R1')))
    expect(kinds(after)).toContain('off-board')
    expect(after.errors.filter(e => e.kind === 'edge').map(e => e.message)).toContain(
      'R1 pin 2 is closer than 1 mm to the board edge.',
    )
    expect(after.passed).toBe(false)
  })

  it('overlap: two parts on top of each other fail', () => {
    const r = checkBoard(build(starterBoard, place('LED1', 10.16, 12.7)))
    expect(r.errors.filter(e => e.kind === 'overlap').map(e => e.message)).toEqual(['R1 and LED1 overlap.'])
    expect(r.passed).toBe(false)
  })

  it('angle: a segment that is not at a multiple of 45 degrees fails', () => {
    const r = checkBoard(withTrace('n1', 1.5, [15.24, 12.7], [19.05, 10.5], [22.86, 12.7]))
    expect(hard(r)).toEqual(['angle', 'angle'])
    // 0, 45 and 90 degrees in every direction pass.
    const ok = checkBoard(withTrace('n1', 1.5, [15.24, 12.7], [17.78, 10.16], [20.32, 10.16], [22.86, 12.7]))
    expect(ok.errors).toEqual([])
  })

  it('text-zone: copper in the corner kept for the code text fails', () => {
    const z = TEXT_ZONE(CIRCUITS.starter)
    const y = z.y + z.h / 2
    const r = checkBoard(build(starterBoard, trace('stub', 1.5, [z.x + 2, y], [z.x + 8, y])))
    expect(hard(r)).toEqual(['text-zone'])
    expect(r.passed).toBe(false)
  })

  it('the text zone is the bottom right corner, 1 mm in from both edges', () => {
    for (const id of CIRCUIT_ORDER) {
      const c = CIRCUITS[id]
      const z = TEXT_ZONE(c)
      expect(z.x + z.w).toBeCloseTo(c.board.w - 1, 9)
      expect(z.y + z.h).toBeCloseTo(c.board.h - 1, 9)
      // Room for six glyphs 2.5 mm high with their strokes.
      expect(z.h).toBeGreaterThanOrEqual(2.5 + 0.6)
      expect(z.w).toBeGreaterThanOrEqual(6 * 1.5)
      expect(z.x).toBeGreaterThan(c.board.w / 2)
      // Exactly the six letters, their pen and the clear margin round them.
      const t = CODE_TEXT
      expect(z.w).toBeCloseTo((t.chars - 1) * t.advance + t.glyphWidth + t.stroke + 2 * t.margin, 9)
    }
  })

  it('neighbouring letters of the code text leave clear board between them', () => {
    const t = CODE_TEXT
    expect(t.glyphWidth).toBeCloseTo(1.4, 9)
    // The letter's outer width is its centreline plus the pen; what is left of
    // the advance is bare board, which keeps the letters apart after etching.
    expect(t.advance - (t.glyphWidth + t.stroke)).toBeGreaterThanOrEqual(0.5 - 1e-9)
  })

  it('dangling: a trace end on nothing is a warning only, and the board still passes', () => {
    const r = checkBoard(build(starterBoard, trace('stub', 1.5, [5.08, 12.7], [2.54, 15.24])))
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]?.kind).toBe('dangling')
    expect(r.errors[0]?.warning).toBe(true)
    expect(r.errors[0]?.at).toEqual({ x: 2.54, y: 15.24 })
    expect(r.passed).toBe(true)
  })

  it('a trace lifted in empty space is reported as dangling, never a crash', () => {
    const r = checkBoard(build(starterBoard, trace('loose', 1.5, [15.24, 20.32], [17.78, 17.78])))
    expect(r.errors.map(e => e.kind)).toEqual(['dangling', 'dangling'])
    expect(r.passed).toBe(true)
  })

  it('ring: a pad with less than 0.4 mm of copper round its hole fails', () => {
    const saved = FOOTPRINTS['led-5mm']
    if (!saved) throw new Error('no led-5mm')
    try {
      FOOTPRINTS['led-5mm'] = { ...saved, pads: saved.pads.map(p => ({ ...p, drill: 1.0 })) }
      const r = checkBoard(starterBoard)
      expect(r.errors.filter(e => e.kind === 'ring').map(e => e.message)).toEqual([
        'LED1 pin A has less than 0.4 mm of copper round its hole.',
        'LED1 pin K has less than 0.4 mm of copper round its hole.',
      ])
      expect(r.passed).toBe(false)
    } finally {
      FOOTPRINTS['led-5mm'] = saved
    }
    expect(checkBoard(starterBoard).passed).toBe(true)
  })

  it('an unplaced part fails the check', () => {
    const r = checkBoard(build(starterBoard, { kind: 'unplace', ref: 'LED1' }))
    expect(r.passed).toBe(false)
    expect(r.errors.map(e => e.message)).toContain('LED1 is not on the board yet.')
    // Both of LED1's connections are still to make.
    expect(r.unrouted).toBe(2)
    const none = checkBoard(emptyBoard('psu'))
    expect(none.passed).toBe(false)
    expect(none.errors.filter(e => e.kind === 'unrouted')).toHaveLength(CIRCUITS.psu.parts.length)
  })

  it('an empty board counts every connection of the circuit as unrouted', () => {
    for (const id of CIRCUIT_ORDER) {
      const c = CIRCUITS[id]
      const joins = Object.values(c.nets).reduce((n, m) => n + m.length - 1, 0)
      expect(checkBoard(emptyBoard(id)).unrouted).toBe(joins)
    }
  })
})

describe('check messages', () => {
  it('messages never contain "route", "go via" or "try" and have no dashes', () => {
    // The guard builds its own rule-breaking boards, one or more per kind, so
    // it holds when run on its own as well as after the rule tests above.
    const z = TEXT_ZONE(CIRCUITS.starter)
    const zy = z.y + z.h / 2
    const boards: Board[] = [
      build(starterBoard, { kind: 'deleteTrace', id: 'n1' }),
      build(starterBoard, trace('bridge', 1.5, [19.05, 12.7], [19.05, 5.08])),
      build(starterBoard, trace('stub', 1.5, [5.83 + 0.45 + 0.75, 8], [5.83 + 0.45 + 0.75, 10])),
      build(starterBoard, trace('stub', 1.5, [10.16, 6.18 + 0.45 + 0.75], [10.16, 9])),
      withTrace('n1', 0.9, [15.24, 12.7], [22.86, 12.7]),
      withTrace('vbat', 1.5, [5.08, 5.08], [0.9, 9.26], [0.9, 12.7], [5.08, 12.7]),
      build(emptyBoard('starter'), place('R1', 2.54, 20.32), rotate('R1')),
      build(starterBoard, place('LED1', 10.16, 12.7)),
      withTrace('n1', 1.5, [15.24, 12.7], [19.05, 10.5], [22.86, 12.7]),
      build(starterBoard, trace('stub', 1.5, [z.x + 2, zy], [z.x + 8, zy])),
      build(starterBoard, trace('stub', 1.5, [5.08, 12.7], [2.54, 15.24])),
      build(starterBoard, { kind: 'unplace', ref: 'LED1' }),
      emptyBoard('psu'),
      // One board that breaks most rules at once.
      build(
        emptyBoard('starter'),
        place('J1', 5.08, 5.08),
        place('R1', 5.08, 12.7),
        place('LED1', 10.16, 12.7),
        trace('a', 0.8, [0.5, 1], [3, 2.2]),
        trace('b', 1.5, [z.x + 1, z.y + 1], [z.x + 5, z.y + 1]),
        trace('c', 1.5, [5.08, 5.08], [10.16, 5.08]),
      ),
    ]
    const errors = boards.flatMap(b => checkBoard(b).errors)
    // A pad with too thin a ring, which no real footprint has.
    const saved = FOOTPRINTS['led-5mm']
    if (!saved) throw new Error('no led-5mm')
    try {
      FOOTPRINTS['led-5mm'] = { ...saved, pads: saved.pads.map(p => ({ ...p, drill: 1.0 })) }
      errors.push(...checkBoard(starterBoard).errors)
    } finally {
      FOOTPRINTS['led-5mm'] = saved
    }
    // Every kind of message is looked at, not only the ones some board happened to produce.
    expect(new Set(errors.map(e => e.kind))).toEqual(new Set(CHECK_KINDS))
    const messages = errors.map(e => e.message)
    expect(messages.length).toBeGreaterThan(20)
    const seen = new Set(messages)
    for (const m of seen) {
      expect(/\brout/i.test(m), m).toBe(false)
      expect(/go via/i.test(m), m).toBe(false)
      expect(/\btry/i.test(m), m).toBe(false)
      expect(DASHES.test(m), m).toBe(false)
      // Nothing that points the way.
      expect(/\b(left|right|up|down|above|below|move|instead|should)\b/i.test(m), m).toBe(false)
      expect(m.endsWith('.'), m).toBe(true)
    }
  })

  it('the wording guard itself catches what it looks for', () => {
    expect(/\brout/i.test('Route it round R1.')).toBe(true)
    expect(/\btry/i.test('Try again.')).toBe(true)
    expect(DASHES.test('pin -')).toBe(true)
    expect(DASHES.test('a – b')).toBe(true)
    expect(DASHES.test('a — b')).toBe(true)
    expect(DASHES.test('R1 pin 2014')).toBe(false)
  })
})

describe('every circuit can be routed on one layer', () => {
  it.each(CIRCUIT_ORDER)('every circuit can be routed on one layer: the %s fixture passes the check', id => {
    const b = FIXTURES[id]
    expect(b.circuit).toBe(id)
    const r = checkBoard(b)
    expect(r.errors).toEqual([])
    expect(r.passed).toBe(true)
    expect(r.unrouted).toBe(0)
    // Every part is on the board, on the 2.54 mm part grid.
    expect(b.placements.map(p => p.ref).sort()).toEqual(CIRCUITS[id].parts.map(p => p.ref).sort())
    for (const p of b.placements) {
      expect(Math.abs(p.at.x / 2.54 - Math.round(p.at.x / 2.54))).toBeLessThan(1e-6)
      expect(Math.abs(p.at.y / 2.54 - Math.round(p.at.y / 2.54))).toBeLessThan(1e-6)
    }
  })

  it.each(CIRCUIT_ORDER)('the %s fixture uses at least the default width on every trace', id => {
    const b = FIXTURES[id]
    const c = CIRCUITS[id]
    for (const isl of islands(b)) {
      const nets = new Set(isl.pads.map(k => netOf(c, k.slice(0, k.lastIndexOf('.')), k.slice(k.lastIndexOf('.') + 1))))
      const power = [...nets].some(n => n !== null && c.powerNets.includes(n))
      for (const id2 of isl.traces) {
        const t = b.traces.find(x => x.id === id2)
        expect(t?.width, `${id} ${id2}`).toBeGreaterThanOrEqual(power ? 2.0 : 1.5)
      }
    }
  })

  it.each(CIRCUIT_ORDER)('removing any one trace from the %s fixture fails the check', id => {
    const b = FIXTURES[id]
    for (const t of b.traces) {
      const r = checkBoard(applyEdit(b, { kind: 'deleteTrace', id: t.id }))
      expect(r.passed, t.id).toBe(false)
      expect(r.unrouted, t.id).toBeGreaterThan(0)
    }
  })

  it('no file under src imports from tests', () => {
    const files: string[] = []
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name)
        if (statSync(p).isDirectory()) walk(p)
        else if (/\.(ts|tsx|js|jsx|mjs|css|html|json)$/.test(name)) files.push(p)
      }
    }
    walk(join(__dirname, '..', 'src'))
    expect(files.length).toBeGreaterThan(50)
    // Any import, re-export, dynamic import or require whose path reaches tests/.
    const reaches = /(?:\bfrom|\bimport|\brequire)\s*\(?\s*['"`][^'"`]*\btests\/[^'"`]*['"`]/
    expect(reaches.test("import { starterBoard } from '../../tests/fixtures/pcb/starter'")).toBe(true)
    expect(reaches.test("const m = await import('../tests/fixtures/pcb/psu')")).toBe(true)
    expect(reaches.test('// a finished layout belongs under tests/fixtures/pcb/')).toBe(false)
    const offenders = files.filter(f => reaches.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})

describe('records', () => {
  it('pcbEvidence is spec section 8 exactly, with errors grouped by kind', () => {
    const r = checkBoard(build(starterBoard, { kind: 'deleteTrace', id: 'n1' }, trace('stub', 1.5, [5.08, 12.7], [2.54, 15.24])))
    const ev = pcbEvidence('starter', r, 3)
    expect(ev).toEqual({
      version: 1,
      circuit: 'starter',
      passed: false,
      attempt: 3,
      errors: [
        { kind: 'unrouted', count: 1 },
        { kind: 'dangling', count: 1 },
      ],
      unrouted: 1,
    })
    expect(Object.keys(ev).sort()).toEqual(['attempt', 'circuit', 'errors', 'passed', 'unrouted', 'version'])
    const pass = pcbEvidence('psu', checkBoard(psuBoard), 1)
    expect(pass).toEqual({ version: 1, circuit: 'psu', passed: true, attempt: 1, errors: [], unrouted: 0 })
  })

  it('error kinds are grouped in one fixed order', () => {
    expect(new Set(CHECK_KINDS).size).toBe(11)
  })

  it('nextAttempt is one more than the pcb records for that circuit', () => {
    const rec = (simId: string, circuit: string): SimRecord => ({
      simId,
      moduleId: 'labs',
      score: 0,
      at: '2026-11-04T00:00:00Z',
      evidence: { version: 1, circuit },
    })
    expect(nextAttempt([], 'psu')).toBe(1)
    const sims = [rec('pcb', 'psu'), rec('pcb', 'starter'), rec('pcb', 'psu'), rec('meter', 'psu')]
    expect(nextAttempt(sims, 'psu')).toBe(3)
    expect(nextAttempt(sims, 'starter')).toBe(2)
    expect(nextAttempt(sims, 'flasher')).toBe(1)
  })
})
