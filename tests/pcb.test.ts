import { describe, expect, it } from 'vitest'
import { circuitOf } from '../src/lib/pcb'
import { FOOTPRINTS } from '../src/content/pcb/footprints'
import { CIRCUITS } from '../src/content/pcb/circuits'
import {
  applyEdit,
  copperAt,
  defaultWidth,
  emptyBoard,
  islands,
  netOf,
  padWorld,
  ratLines,
  remaining,
  connectionsToMake,
  snapCorner,
  snapPart,
} from '../src/lib/pcb'
import type { Board, CircuitId, Edit, Pt, Trace } from '../src/lib/pcb'
import { starterBoard } from './fixtures/pcb/starter'
import { psuBoard } from './fixtures/pcb/psu'
import { flasherBoard } from './fixtures/pcb/flasher'

/** Applies a list of edits in order. */
function build(id: CircuitId, ...edits: Edit[]): Board {
  return edits.reduce(applyEdit, emptyBoard(id))
}

const place = (ref: string, x: number, y: number): Edit => ({ kind: 'place', ref, at: { x, y } })
const rotate = (ref: string): Edit => ({ kind: 'rotate', ref })
const trace = (id: string, width: number, ...pts: Array<[number, number]>): Edit => ({
  kind: 'addTrace',
  trace: { id, width, points: pts.map(([x, y]) => ({ x, y })) },
})

/** Where one pad of a placed part sits on the board. */
function padAt(b: Board, ref: string, padId: string): Pt {
  const pl = b.placements.find(p => p.ref === ref)
  const part = circuitOf(b)?.parts.find(p => p.ref === ref)
  const f = part && FOOTPRINTS[part.footprint]
  const pad = f?.pads.find(p => p.id === padId)
  if (!pl || !f || !pad) throw new Error(`no pad ${ref}.${padId}`)
  return padWorld(f, pad, pl.at, pl.rot).center
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    Object.freeze(o)
    for (const v of Object.values(o)) deepFreeze(v)
  }
  return o
}

/** The starter board with every part placed well apart. */
function starterAll(): Board {
  return build(
    'starter',
    place('J1', 2.54, 7.62),
    place('R1', 2.54, 17.78),
    place('LED1', 20.32, 17.78),
  )
}

describe('snapCorner', () => {
  it('keeps 0, 45 and 90 degree angles on the 1.27 grid', () => {
    const o = { x: 0, y: 0 }
    expect(snapCorner(o, { x: 3.0, y: 1.0 })).toEqual({ x: 2.54, y: 0 })
    expect(snapCorner(o, { x: 2.6, y: 2.4 })).toEqual({ x: 2.54, y: 2.54 })
    expect(snapCorner(o, { x: 0.2, y: 5.0 })).toEqual({ x: 0, y: 5.08 })
  })

  it('works in every direction and from an origin that is not zero', () => {
    const o = { x: 10.16, y: 10.16 }
    expect(snapCorner(o, { x: 5.0, y: 10.5 })).toEqual({ x: 5.08, y: 10.16 })
    expect(snapCorner(o, { x: 7.5, y: 7.5 })).toEqual({ x: 7.62, y: 7.62 })
    expect(snapCorner(o, { x: 12.7, y: 7.4 })).toEqual({ x: 12.7, y: 7.62 })
    expect(snapCorner(o, { x: 10.0, y: 14.0 })).toEqual({ x: 10.16, y: 13.97 })
  })

  it('returns the start when the target is on it, and never a negative zero', () => {
    const o = { x: 2.54, y: 2.54 }
    expect(snapCorner(o, o)).toEqual(o)
    expect(snapCorner(o, { x: 2.6, y: 2.5 })).toEqual(o)
    const down = snapCorner({ x: 0, y: 0 }, { x: -0.1, y: 4 })
    expect(Object.is(down.x, 0)).toBe(true)
  })
})

describe('snapPart', () => {
  it('snaps to the 2.54 grid', () => {
    expect(snapPart({ x: 3.0, y: 6.0 })).toEqual({ x: 2.54, y: 5.08 })
    expect(snapPart({ x: -0.3, y: 0.2 })).toEqual({ x: 0, y: 0 })
    expect(Object.is(snapPart({ x: -0.3, y: 0 }).x, 0)).toBe(true)
  })
})

describe('placing and rotating', () => {
  it('placing and rotating a part moves its pads', () => {
    let b = build('starter', place('R1', 2.54, 2.54))
    expect(padAt(b, 'R1', '1')).toEqual({ x: 2.54, y: 2.54 })
    expect(padAt(b, 'R1', '2')).toEqual({ x: 12.7, y: 2.54 })
    b = applyEdit(b, rotate('R1'))
    expect(b.placements[0]?.rot).toBe(90)
    expect(padAt(b, 'R1', '2')).toEqual({ x: 2.54, y: 12.7 })
    b = applyEdit(applyEdit(b, rotate('R1')), rotate('R1'))
    expect(b.placements[0]?.rot).toBe(270)
    b = applyEdit(b, rotate('R1'))
    expect(b.placements[0]?.rot).toBe(0)
    b = applyEdit(b, place('R1', 5.08, 7.62))
    expect(b.placements).toHaveLength(1)
    expect(padAt(b, 'R1', '1')).toEqual({ x: 5.08, y: 7.62 })
  })

  it('unplace removes the part and its pads, and leaves the traces', () => {
    let b = build('starter', place('R1', 2.54, 2.54), trace('t1', 1.5, [0, 0], [5, 0]))
    b = applyEdit(b, { kind: 'unplace', ref: 'R1' })
    expect(b.placements).toEqual([])
    expect(b.traces).toHaveLength(1)
    expect(islands(b).every(i => i.pads.length === 0)).toBe(true)
  })

  it('ignores a part the circuit does not have', () => {
    const b = build('starter', place('Z9', 0, 0))
    expect(b.placements).toEqual([])
  })
})

describe('edits', () => {
  const edits: Edit[] = [
    place('R1', 5.08, 5.08),
    { kind: 'rotate', ref: 'LED1' },
    { kind: 'unplace', ref: 'LED1' },
    trace('t9', 1.5, [0, 0], [3, 0]),
    { kind: 'extendTrace', id: 't1', to: { x: 9, y: 9 } },
    { kind: 'deleteTrace', id: 't1' },
  ]

  function passedBoard(): Board {
    const b = build(
      'starter',
      place('R1', 2.54, 2.54),
      place('LED1', 12.7, 12.7),
      trace('t1', 1.5, [20, 20], [25, 20]),
    )
    return { ...b, passed: true }
  }

  it('any change clears passed', () => {
    for (const e of edits) {
      const next = applyEdit(passedBoard(), e)
      expect(next.passed, e.kind).toBe(false)
    }
  })

  it('an edit that changes nothing keeps passed', () => {
    const same: Edit[] = [
      { kind: 'deleteTrace', id: 'nope' },
      { kind: 'rotate', ref: 'J1' },
      { kind: 'unplace', ref: 'J1' },
      { kind: 'extendTrace', id: 'nope', to: { x: 1, y: 1 } },
      { kind: 'extendTrace', id: 't1', to: { x: 25, y: 20 } },
      place('R1', 2.54, 2.54),
      place('Z9', 1, 1),
      trace('t1', 1.5, [0, 0], [1, 1]),
      trace('short', 1.5, [0, 0]),
    ]
    for (const e of same) {
      const next = applyEdit(passedBoard(), e)
      expect(next.passed, e.kind).toBe(true)
      expect(next).toEqual(passedBoard())
    }
  })

  it('is pure: the input board is never mutated', () => {
    const frozen = deepFreeze(passedBoard())
    const before = JSON.stringify(frozen)
    for (const e of edits) {
      expect(() => applyEdit(frozen, e), e.kind).not.toThrow()
    }
    expect(JSON.stringify(frozen)).toBe(before)
  })

  it('addTrace copies the trace, so a later change to the argument does not reach the board', () => {
    const t: Trace = { id: 'a', width: 1.5, points: [{ x: 0, y: 0 }, { x: 5, y: 0 }] }
    const b = applyEdit(emptyBoard('starter'), { kind: 'addTrace', trace: t })
    t.points[1] = { x: 99, y: 99 }
    t.points.push({ x: 1, y: 1 })
    expect(b.traces[0]?.points).toEqual([{ x: 0, y: 0 }, { x: 5, y: 0 }])
  })

  it('extendTrace appends a corner and deleteTrace removes the trace', () => {
    let b = build('starter', trace('a', 1.5, [0, 0], [5, 0]))
    b = applyEdit(b, { kind: 'extendTrace', id: 'a', to: { x: 5, y: 5 } })
    expect(b.traces[0]?.points).toEqual([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }])
    b = applyEdit(b, { kind: 'deleteTrace', id: 'a' })
    expect(b.traces).toEqual([])
  })
})

describe('copper islands', () => {
  it('a trace touching two pads of one net joins them into one island and removes that rat line', () => {
    const b0 = starterAll()
    expect(remaining(b0)).toBe(3)
    const from = padAt(b0, 'R1', '2')
    const to = padAt(b0, 'LED1', 'A')
    expect(netOf(CIRCUITS.starter, 'R1', '2')).toBe(netOf(CIRCUITS.starter, 'LED1', 'A'))
    const b1 = applyEdit(b0, trace('t1', 1.5, [from.x, from.y], [to.x, to.y]))
    const joined = islands(b1).filter(i => i.pads.includes('R1.2'))
    expect(joined).toHaveLength(1)
    expect(joined[0]?.pads).toContain('LED1.A')
    expect(joined[0]?.traces).toEqual(['t1'])
    expect(remaining(b1)).toBe(2)
    expect(ratLines(b1).some(l => l.net === 'N1')).toBe(false)
  })

  it('a trace may start or end on the middle of another trace of the same net (T junction)', () => {
    // GND on the power supply: D3.A, D4.A and C1.- . The second trace starts
    // part way along the first, at a point that is not a vertex.
    const b0 = build(
      'psu',
      place('D3', 2.54, 30.48),
      place('D4', 2.54, 35.56),
      place('C1', 15.24, 33.02),
      rotate('C1'),
      rotate('C1'),
    )
    expect(padAt(b0, 'C1', '-')).toEqual({ x: 10.24, y: 33.02 })
    const a1 = padAt(b0, 'D3', 'A')
    const a2 = padAt(b0, 'D4', 'A')
    const cm = padAt(b0, 'C1', '-')
    const b1 = applyEdit(b0, trace('t1', 2.0, [a1.x, a1.y], [a2.x, a2.y]))
    expect(remaining(b1)).toBe(1)
    const b2 = applyEdit(b1, trace('t2', 2.0, [2.54, 33.02], [cm.x, cm.y]))
    expect(remaining(b2)).toBe(0)
    const isl = islands(b2).find(i => i.pads.includes('C1.-'))
    expect(isl?.pads.sort()).toEqual(['C1.-', 'D3.A', 'D4.A'])
    expect(isl?.traces.sort()).toEqual(['t1', 't2'])
  })

  it('a trace touching pads of two nets makes one island holding both', () => {
    const b0 = starterAll()
    const plus = padAt(b0, 'J1', '+')
    const minus = padAt(b0, 'J1', '-')
    expect(netOf(CIRCUITS.starter, 'J1', '+')).not.toBe(netOf(CIRCUITS.starter, 'J1', '-'))
    const b1 = applyEdit(b0, trace('t1', 1.5, [plus.x, plus.y], [minus.x, minus.y]))
    const isl = islands(b1).filter(i => i.pads.includes('J1.+'))
    expect(isl).toHaveLength(1)
    expect(isl[0]?.pads).toContain('J1.-')
  })

  it('a trace that ends in empty space is kept with its last corner', () => {
    const b0 = starterAll()
    const start = padAt(b0, 'R1', '1')
    let b = applyEdit(b0, trace('t1', 1.5, [start.x, start.y], [start.x + 5.08, start.y]))
    b = applyEdit(b, { kind: 'extendTrace', id: 't1', to: { x: start.x + 5.08, y: start.y - 3.81 } })
    const t = b.traces[0]
    expect(t?.points).toHaveLength(3)
    expect(t?.points[2]).toEqual({ x: start.x + 5.08, y: start.y - 3.81 })
    expect(copperAt(b, { x: start.x + 5.08, y: start.y - 3.81 })).toEqual({ kind: 'trace', id: 't1' })
    // Still joined to R1.1 at the near end, and nothing else.
    const isl = islands(b).find(i => i.traces.includes('t1'))
    expect(isl?.pads).toEqual(['R1.1'])
    expect(remaining(b)).toBe(3)
  })

  it('a trace in empty space is an island of its own', () => {
    const b = applyEdit(starterAll(), trace('loose', 1.5, [30, 2], [33, 2]))
    const isl = islands(b).find(i => i.traces.includes('loose'))
    expect(isl).toEqual({ pads: [], traces: ['loose'] })
  })

  it('a lone pad is an island, and every placed pad is in exactly one', () => {
    const all = islands(starterAll())
    const pads = all.flatMap(i => i.pads).sort()
    expect(pads).toEqual(['J1.+', 'J1.-', 'LED1.A', 'LED1.K', 'R1.1', 'R1.2'])
    expect(all).toHaveLength(6)
  })

  it('traces only meet where their copper overlaps', () => {
    // Two parallel traces 1.5 wide, centres 2.0 apart: 0.5 clear, no contact.
    const apart = build('starter', trace('a', 1.5, [0, 0], [10, 0]), trace('b', 1.5, [0, 2], [10, 2]))
    expect(islands(apart)).toHaveLength(2)
    // Centres 1.4 apart: the copper overlaps by only 0.1, a graze, not a joint.
    const graze = build('starter', trace('a', 1.5, [0, 0], [10, 0]), trace('b', 1.5, [0, 1.4], [10, 1.4]))
    expect(islands(graze)).toHaveLength(2)
    // Centres 1.0 apart: 0.5 of overlap, JOIN_DEPTH, joins them.
    const near = build('starter', trace('a', 1.5, [0, 0], [10, 0]), trace('b', 1.5, [0, 1.0], [10, 1.0]))
    expect(islands(near)).toHaveLength(1)
    // Two traces that cross with no shared point.
    const cross = build('starter', trace('a', 1.5, [0, 5], [10, 5]), trace('b', 1.5, [5, 0], [5, 10]))
    expect(islands(cross)).toHaveLength(1)
  })

  it('an oval pad touches along its long axis, not as a disc', () => {
    // LED pads are 1.7 wide along the row and 2.4 across it. At rotation 0 the
    // long axis is vertical, its tip 1.2 from the centre. A 1.0 mm trace joins
    // once it overlaps by JOIN_DEPTH: 1.2 + 0.5 - 0.5 = 1.2 from the centre.
    const b0 = build('starter', place('LED1', 10.16, 10.16))
    const c = padAt(b0, 'LED1', 'A')
    const miss = applyEdit(b0, trace('t', 1.0, [c.x, c.y + 1.75], [c.x, c.y + 6]))
    const graze = applyEdit(b0, trace('t', 1.0, [c.x, c.y + 1.3], [c.x, c.y + 6]))
    const hit = applyEdit(b0, trace('t', 1.0, [c.x, c.y + 1.15], [c.x, c.y + 6]))
    expect(islands(miss).find(i => i.pads.includes('LED1.A'))?.traces).toEqual([])
    expect(islands(graze).find(i => i.pads.includes('LED1.A'))?.traces).toEqual([])
    expect(islands(hit).find(i => i.pads.includes('LED1.A'))?.traces).toEqual(['t'])
    // Sideways the pad is only 0.85 wide each side, so 1.15 off is not joined.
    const side = applyEdit(b0, trace('t', 1.0, [c.x + 1.15, c.y], [c.x + 6, c.y]))
    expect(islands(side).find(i => i.pads.includes('LED1.A'))?.traces).toEqual([])
    // Turned a quarter, the long axis lies along x.
    const b1 = applyEdit(b0, rotate('LED1'))
    const c1 = padAt(b1, 'LED1', 'A')
    const turned = applyEdit(b1, trace('t', 1.0, [c1.x + 1.15, c1.y], [c1.x + 6, c1.y]))
    expect(islands(turned).find(i => i.pads.includes('LED1.A'))?.traces).toEqual(['t'])
  })

  it('a round pad is a disc', () => {
    const b0 = build('starter', place('R1', 10.16, 10.16))
    const c = padAt(b0, 'R1', '1')
    // Radius 1.1 plus half a 1.0 trace, less JOIN_DEPTH, is 1.1 in every direction.
    const near = applyEdit(b0, trace('t', 1.0, [c.x + 1.05, c.y], [c.x + 6, c.y]))
    const diag = applyEdit(b0, trace('t', 1.0, [c.x + 0.74, c.y + 0.74], [c.x + 6, c.y + 6]))
    const graze = applyEdit(b0, trace('t', 1.0, [c.x + 1.55, c.y], [c.x + 6, c.y]))
    const far = applyEdit(b0, trace('t', 1.0, [c.x + 1.65, c.y], [c.x + 6, c.y]))
    expect(islands(near).find(i => i.pads.includes('R1.1'))?.traces).toEqual(['t'])
    expect(islands(diag).find(i => i.pads.includes('R1.1'))?.traces).toEqual(['t'])
    expect(islands(graze).find(i => i.pads.includes('R1.1'))?.traces).toEqual([])
    expect(islands(far).find(i => i.pads.includes('R1.1'))?.traces).toEqual([])
  })
})

describe('rat lines', () => {
  it('count the connections left', () => {
    const b = starterAll()
    expect(remaining(b)).toBe(3)
    const lines = ratLines(b)
    expect(lines.map(l => l.net).sort()).toEqual(['GND', 'N1', 'VBAT'])
    const n1 = lines.find(l => l.net === 'N1')
    expect(n1?.from).toEqual(padAt(b, 'R1', '2'))
    expect(n1?.to).toEqual(padAt(b, 'LED1', 'A'))
  })

  it('an empty board and a board with one part have none', () => {
    expect(remaining(emptyBoard('psu'))).toBe(0)
    expect(remaining(build('starter', place('R1', 2.54, 2.54)))).toBe(0)
  })

  it('join islands as a spanning tree by nearest pads', () => {
    // GND pads D3.A, D4.A and C1.- : three islands, so two lines.
    const b = build(
      'psu',
      place('D3', 0, 0),
      place('D4', 0, 5.08),
      place('C1', 30, 0),
      rotate('C1'),
      rotate('C1'),
    )
    const gnd = ratLines(b).filter(l => l.net === 'GND')
    expect(remaining(b)).toBe(2)
    expect(gnd).toHaveLength(2)
    const near = gnd.find(l => l.from.y === 0 && l.to.y === 5.08) ?? gnd.find(l => l.from.y === 5.08 && l.to.y === 0)
    expect(near).toBeDefined()
    // The far pad hangs off the nearer of the two, D3.A at (0, 0).
    const far = gnd.find(l => l !== near)
    const ends = [far?.from, far?.to].filter((p): p is Pt => !!p)
    expect(ends).toContainEqual({ x: 25, y: 0 })
    expect(ends).toContainEqual({ x: 0, y: 0 })
  })

  it('a short does not hide the nets it joins', () => {
    // J1.+ (VBAT) wired to J1.- (GND) leaves both nets still unjoined to the rest.
    const b0 = starterAll()
    const plus = padAt(b0, 'J1', '+')
    const minus = padAt(b0, 'J1', '-')
    const b1 = applyEdit(b0, trace('t', 1.5, [plus.x, plus.y], [minus.x, minus.y]))
    expect(remaining(b1)).toBe(3)
  })
})

describe('copperAt', () => {
  it('finds a pad, a trace, and nothing', () => {
    const b0 = starterAll()
    const c = padAt(b0, 'R1', '1')
    const b = applyEdit(b0, trace('t1', 1.5, [30, 2], [34, 2]))
    expect(copperAt(b, c)).toEqual({ kind: 'pad', ref: 'R1', pad: '1' })
    expect(copperAt(b, { x: c.x + 1.0, y: c.y })).toEqual({ kind: 'pad', ref: 'R1', pad: '1' })
    expect(copperAt(b, { x: c.x + 1.2, y: c.y })).toBeNull()
    expect(copperAt(b, { x: 32, y: 2.7 })).toEqual({ kind: 'trace', id: 't1' })
    expect(copperAt(b, { x: 32, y: 3.0 })).toBeNull()
    expect(copperAt(b, { x: 35, y: 2 })).toBeNull()
  })

  it('uses the extent of an oval pad, which differs by direction', () => {
    const b = build('starter', place('LED1', 10.16, 10.16))
    const c = padAt(b, 'LED1', 'A')
    expect(copperAt(b, { x: c.x, y: c.y + 1.1 })?.kind).toBe('pad')
    expect(copperAt(b, { x: c.x + 1.1, y: c.y })).toBeNull()
  })

  it('prefers a pad over a trace laid across it', () => {
    const b0 = build('starter', place('R1', 10.16, 10.16))
    const c = padAt(b0, 'R1', '1')
    const b = applyEdit(b0, trace('t1', 1.5, [c.x - 3, c.y], [c.x + 3, c.y]))
    expect(copperAt(b, c)).toEqual({ kind: 'pad', ref: 'R1', pad: '1' })
    expect(copperAt(b, { x: c.x - 2.5, y: c.y })).toEqual({ kind: 'trace', id: 't1' })
  })

  it('picks the topmost trace where two cross', () => {
    const b = build('starter', trace('a', 1.5, [0, 5], [10, 5]), trace('b', 1.5, [5, 0], [5, 10]))
    expect(copperAt(b, { x: 5, y: 5 })).toEqual({ kind: 'trace', id: 'b' })
  })
})

describe('defaultWidth', () => {
  it('is 2.0 on psu power nets and 1.5 elsewhere', () => {
    const b = build('psu', place('D3', 2.54, 2.54), place('R1', 2.54, 17.78), place('U1', 20.32, 10.16))
    // D3.A is GND, a power net.
    expect(netOf(CIRCUITS.psu, 'D3', 'A')).toBe('GND')
    expect(defaultWidth(b, padAt(b, 'D3', 'A'))).toBe(2.0)
    // U1.IN is VRAW and U1.OUT is V5: both power nets, at an oval pad's edge too.
    expect(defaultWidth(b, padAt(b, 'U1', 'IN'))).toBe(2.0)
    const out = padAt(b, 'U1', 'OUT')
    expect(defaultWidth(b, { x: out.x, y: out.y + 1.3 })).toBe(2.0)
    // D3.K is AC1 and R1.2 is NLED: not power nets.
    expect(defaultWidth(b, padAt(b, 'D3', 'K'))).toBe(1.5)
    expect(defaultWidth(b, padAt(b, 'R1', '2'))).toBe(1.5)
    // Empty space, and a power pad's neighbour just out of reach.
    expect(defaultWidth(b, { x: 40, y: 30 })).toBe(1.5)
    expect(defaultWidth(b, { x: 2.54, y: 2.54 + 1.5 })).toBe(1.5)
  })

  it('is 1.5 everywhere on circuits with no power nets', () => {
    const b = starterAll()
    for (const [ref, pad] of [['J1', '+'], ['J1', '-'], ['R1', '1'], ['LED1', 'K']] as const) {
      expect(defaultWidth(b, padAt(b, ref, pad))).toBe(1.5)
    }
    const f = build('flasher', place('J1', 2.54, 2.54))
    expect(defaultWidth(f, padAt(f, 'J1', '+'))).toBe(1.5)
  })
})

describe('connections still to make (the top bar count)', () => {
  // Spec 4: "the count of connections still to make". A part still in the
  // tray has every one of its connections still to make, so an empty board
  // must never read as finished.
  const total = (id: CircuitId): number => Object.values(CIRCUITS[id].nets).reduce((n, m) => n + m.length - 1, 0)

  it('an empty board counts every connection of its circuit', () => {
    expect(connectionsToMake(emptyBoard('starter'))).toBe(3)
    expect(connectionsToMake(emptyBoard('psu'))).toBe(total('psu'))
    expect(connectionsToMake(emptyBoard('flasher'))).toBe(total('flasher'))
    expect(total('psu')).toBe(21)
  })

  it('placing a part without routing it leaves the count where it was', () => {
    expect(connectionsToMake(build('starter', place('R1', 2.54, 2.54)))).toBe(3)
    expect(connectionsToMake(starterAll())).toBe(3)
  })

  it('once every part is placed it is the rat line count, and a routed board has none left', () => {
    for (const b of [starterBoard, psuBoard, flasherBoard]) {
      expect(connectionsToMake(b), b.circuit).toBe(0)
      for (const t of b.traces) {
        const cut = { ...b, traces: b.traces.filter(x => x.id !== t.id) }
        expect(connectionsToMake(cut), `${b.circuit} without ${t.id}`).toBe(remaining(cut))
        expect(connectionsToMake(cut), `${b.circuit} without ${t.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('taking a routed part back to the tray brings its connections back', () => {
    const b = { ...starterBoard, placements: starterBoard.placements.filter(p => p.ref !== 'R1') }
    // R1 sits on VBAT and N1; both are now still to make.
    expect(connectionsToMake(b)).toBe(2)
  })
})
