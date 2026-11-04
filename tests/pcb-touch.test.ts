import { applyEdit, boardPads, emptyBoard, islands } from '../src/lib/pcb'
import type { Board, Pt } from '../src/lib/pcb'
import { checkBoard } from '../src/lib/pcbCheck'
import type { SimRecord } from '../src/lib/store'
import {
  beginRoute, commitLift, forHistory, legalAngle, legalPath, nearestCopper, partAt, partBox, planLift, rotateInPlace, settleLoaded,
} from '../src/lib/pcbTouch'
import type { Route } from '../src/lib/pcbTouch'
import { FOOTPRINTS } from '../src/content/pcb/footprints'
import { starterBoard } from './fixtures/pcb/starter'
import { psuBoard } from './fixtures/pcb/psu'

/** Every segment of every trace, at 0, 45 or 90 degrees. */
function allLegal(b: Board): boolean {
  return b.traces.every(t => t.points.every((p, i) => i === 0 || legalAngle(t.points[i - 1] as Pt, p)))
}

function place(b: Board, ref: string, x: number, y: number): Board {
  return applyEdit(b, { kind: 'place', ref, at: { x, y } })
}

const pad = (b: Board, key: string): Pt => {
  const p = boardPads(b).find(x => x.key === key)
  if (!p) throw new Error(key)
  return p.center
}

/** One drag: press at `from`, lift at `to`, as the screen does it. */
function drag(b: Board, active: Route | null, from: Pt, to: Pt, id: string, reach = 1): { board: Board; route: Route | null } {
  const r = beginRoute(b, from, reach, active)
  if (!r) return { board: b, route: active }
  return commitLift(b, r, planLift(b, r, to, 0.3), id)
}

describe('legalPath', () => {
  it('keeps every segment at 0, 45 or 90 degrees, for any two points', () => {
    let seed = 7
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31
      return (seed / 2 ** 31) * 60 - 10
    }
    for (let i = 0; i < 3000; i++) {
      const a = { x: rnd(), y: rnd() }
      const end = { x: rnd(), y: rnd() }
      const pts = [a, ...legalPath(a, end, { x: rnd(), y: rnd() })]
      expect(pts.length).toBeLessThanOrEqual(3)
      expect(pts.at(-1)).toEqual(end)
      for (let k = 1; k < pts.length; k++) expect(legalAngle(pts[k - 1] as Pt, pts[k] as Pt)).toBe(true)
    }
  })

  it('adds no corner when the straight line is already legal', () => {
    expect(legalPath({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 9, y: 9 })).toEqual([{ x: 5, y: 0 }])
    expect(legalPath({ x: 0, y: 0 }, { x: 3, y: -3 }, { x: 9, y: 9 })).toEqual([{ x: 3, y: -3 }])
    expect(legalPath({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 9, y: 9 })).toEqual([])
  })

  it('takes the corner on the side the finger went', () => {
    // From (0,0) to (2,6): diagonal first turns at (2,2), straight first at (0,4).
    expect(legalPath({ x: 0, y: 0 }, { x: 2, y: 6 }, { x: 2, y: 1 })[0]).toEqual({ x: 2, y: 2 })
    expect(legalPath({ x: 0, y: 0 }, { x: 2, y: 6 }, { x: 0, y: 3 })[0]).toEqual({ x: 0, y: 4 })
  })
})

describe('starting a route', () => {
  const b = place(place(emptyBoard('psu'), 'C1', 10.16, 10.16), 'LED1', 10.16, 30.48)

  it('starts nowhere off copper', () => {
    expect(beginRoute(b, { x: 40, y: 20 }, 1, null)).toBeNull()
  })

  it('starts from the pad centre when a finger lands near the pad', () => {
    const r = beginRoute(b, { x: 10.16 - 1.8, y: 10.16 + 0.4 }, 1, null)
    expect(r?.anchor).toEqual({ x: 10.16, y: 10.16 })
    // C1 + is on VRAW, a power net.
    expect(r?.width).toBe(2.0)
    // LED1 anode is on NLED, which is not.
    expect(beginRoute(b, { x: 10.16, y: 30.48 }, 1, null)?.width).toBe(1.5)
  })

  it('picks the nearer of two pads within reach', () => {
    const q = place(emptyBoard('flasher'), 'Q1', 10.16, 10.16)
    // E, B, C at 2.54 mm pitch; a finger just right of B's centre.
    const r = beginRoute(q, { x: 12.7 + 0.5, y: 10.16 + 1.5 }, 2.5, null)
    expect(r?.anchor).toEqual(pad(q, 'Q1.B'))
  })
})

describe('lifting the finger', () => {
  // C1's minus pad is 5.0 mm from its plus pad, so it is off the 1.27 mm grid.
  const base = place(place(emptyBoard('psu'), 'C1', 10.16, 10.16), 'C2', 20.32, 20.32)
  const minus = pad(base, 'C1.-')

  it('ends on an off-grid pad at a legal angle', () => {
    expect(minus.x).toBeCloseTo(15.16)
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    // Lifted on the middle of C2 pin 1, which no 45 degree line from C1 minus reaches.
    const lift = planLift(base, r, pad(base, 'C2.1'), 0.3)
    expect(lift.ends).toMatchObject({ kind: 'pad', ref: 'C2', pad: '1' })
    expect(lift.points).toHaveLength(2)
    const { board, route } = commitLift(base, r, lift, 't1')
    expect(route).toBeNull()
    expect(board.traces[0]?.points.at(-1)).toEqual(pad(base, 'C2.1'))
    expect(allLegal(board)).toBe(true)
    expect(checkBoard(board).errors.filter(e => e.kind === 'angle')).toHaveLength(0)
  })

  it('starts from an off-grid pad and ends on the snapped point when that is on the copper', () => {
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    const lift = planLift(base, r, pad(base, 'C2.2'), 0.3)
    expect(lift.points).toHaveLength(1)
    expect(lift.ends).toMatchObject({ kind: 'pad', ref: 'C2', pad: '2' })
    const { board } = commitLift(base, r, lift, 't1')
    expect(allLegal(board)).toBe(true)
    // C1 minus and C2 pin 2 are both GND: one island now.
    expect(islands(board).some(i => i.pads.includes('C1.-') && i.pads.includes('C2.2'))).toBe(true)
  })

  it('a lift in empty space keeps the corner and carries the route on', () => {
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    const lift = planLift(base, r, { x: minus.x + 6.3, y: minus.y }, 0.3)
    expect(lift.ends).toBeNull()
    const { board, route } = commitLift(base, r, lift, 't1')
    expect(board.traces).toHaveLength(1)
    expect(board.traces[0]?.points).toHaveLength(2)
    expect(route?.traceId).toBe('t1')
    expect(route?.anchor).toEqual(board.traces[0]?.points[1])
    // The next lift extends the same trace rather than adding one.
    const next = commitLift(board, route as Route, planLift(board, route as Route, { x: minus.x + 6.3, y: minus.y + 5 }, 0.3), 't2')
    expect(next.board.traces).toHaveLength(1)
    expect(next.board.traces[0]?.points).toHaveLength(3)
  })

  it('a first lift back onto the start pad ends nothing', () => {
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    const lift = planLift(base, r, { x: minus.x + 0.4, y: minus.y }, 0.3)
    expect(lift.ends).toBeNull()
  })

  it('a lift that snaps back to the anchor lays nothing', () => {
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    const lift = planLift(base, r, { x: minus.x + 0.5, y: minus.y + 0.2 }, 0)
    expect(lift.points).toEqual([])
    expect(commitLift(base, r, lift, 't1').board).toBe(base)
  })

  it('never invents more than one corner, and never one off the two legal paths', () => {
    const r = beginRoute(base, minus, 1, null)
    if (!r) throw new Error('no route')
    for (let x = 0; x <= 60; x += 1.7) {
      for (let y = 0; y <= 40; y += 1.9) {
        const lift = planLift(base, r, { x, y }, 0.3)
        expect(lift.points.length).toBeLessThanOrEqual(2)
        const pts = [r.anchor, ...lift.points]
        for (let k = 1; k < pts.length; k++) expect(legalAngle(pts[k - 1] as Pt, pts[k] as Pt)).toBe(true)
      }
    }
  })
})

describe('branching', () => {
  it('a trace started from the middle of another makes a T junction with the parent width', () => {
    let b = place(place(place(emptyBoard('starter'), 'J1', 5.08, 5.08), 'R1', 5.08, 12.7), 'LED1', 22.86, 12.7)
    // LED cathode up to y 5.08 and left a little, ending in empty space.
    b = commitLift(b, beginRoute(b, pad(b, 'LED1.K'), 1, null) as Route, { points: [{ x: 25.4, y: 7.62 }], ends: null }, 'a').board
    b = commitLift(b, { traceId: 'a', anchor: { x: 25.4, y: 7.62 }, width: 1.5, from: { kind: 'pad', ref: 'LED1', pad: 'K', at: pad(b, 'LED1.K') } }, { points: [{ x: 16.51, y: 7.62 }], ends: null }, 'x').board
    // From J1 minus, along to the middle of that trace.
    const r = beginRoute(b, pad(b, 'J1.-'), 1, null)
    if (!r) throw new Error('no route')
    const lift = planLift(b, r, { x: 20.32, y: 5.9 }, 1)
    expect(lift.ends).toMatchObject({ kind: 'trace', id: 'a' })
    const done = commitLift(b, r, lift, 'b').board
    expect(allLegal(done)).toBe(true)
    expect(islands(done).some(i => i.pads.includes('LED1.K') && i.pads.includes('J1.-'))).toBe(true)
    // And a branch off the middle of a trace starts a new trace as wide as it.
    const mid = beginRoute(done, { x: 23, y: 7.62 }, 0.5, null)
    expect(mid).toMatchObject({ traceId: null, width: 1.5 })
  })

  it('a press near the free end of a trace carries that trace on', () => {
    let b = place(emptyBoard('starter'), 'R1', 5.08, 12.7)
    b = commitLift(b, beginRoute(b, pad(b, 'R1.1'), 1, null) as Route, { points: [{ x: 5.08, y: 6.35 }], ends: null }, 'a').board
    const r = beginRoute(b, { x: 5.3, y: 6.5 }, 1, null)
    expect(r).toMatchObject({ traceId: 'a', anchor: { x: 5.08, y: 6.35 } })
  })
})

describe('routing the starter by finger alone', () => {
  it('reaches a passing board through the same calls the screen makes', () => {
    let b = emptyBoard('starter')
    for (const pl of starterBoard.placements) b = place(b, pl.ref, pl.at.x, pl.at.y)
    expect(nearestCopper(b, { x: 30, y: 22 }, 1)).toBeNull()
    // VBAT straight down, N1 straight across.
    b = drag(b, null, pad(b, 'J1.+'), pad(b, 'R1.1'), 'v').board
    b = drag(b, null, pad(b, 'R1.2'), pad(b, 'LED1.A'), 'n').board
    // GND in two lifts: up from the cathode to a corner, then across to J1 minus.
    const first = drag(b, null, pad(b, 'LED1.K'), { x: 25.4, y: 5.2 }, 'g')
    expect(first.route).not.toBeNull()
    b = drag(first.board, first.route, { x: 25.4, y: 5.08 }, pad(first.board, 'J1.-'), 'unused').board
    expect(b.traces).toHaveLength(3)
    const r = checkBoard(b)
    expect(r.errors.filter(e => !e.warning)).toEqual([])
    expect(r.passed).toBe(true)
  })
})

describe('every ending the editor lays is a joint, never a graze', () => {
  // A finger lifted anywhere round the target, from a route that starts at a
  // pad, on every path snapCorner allows. Whatever copper planLift says the
  // route ends on, the committed trace must be in that copper's island.
  const fingers = (x0: number, x1: number, y0: number, y1: number): Pt[] => {
    const out: Pt[] = []
    for (let x = x0; x <= x1 + 1e-9; x += 0.13) for (let y = y0; y <= y1 + 1e-9; y += 0.13) out.push({ x, y })
    return out
  }

  const lastPoint = (b: Board, id: string): Pt => {
    const t = b.traces.find(x => x.id === id)
    const end = t?.points[t.points.length - 1]
    if (!end) throw new Error(id)
    return end
  }

  it('ending on a pad, at its centre or at a snapped point inside it', () => {
    // The power supply's parts as the fixture places them, with no copper.
    // C1's 5.0 mm pitch puts one of its pads off the 2.54 grid, and the 7805's
    // long pads hold a snapped point 1.27 mm from their centre.
    let b = emptyBoard('psu')
    for (const pl of psuBoard.placements) b = { ...b, placements: [...b.placements, pl] }
    let ended = 0
    let offCentre = 0
    for (const start of ['C1.+', 'C1.-', 'R1.1', 'D2.K']) {
      const u = pad(b, 'U1.GND')
      for (const f of fingers(u.x - 5, u.x + 5, u.y - 3, u.y + 3)) {
        const r = beginRoute(b, pad(b, start), 1, null)
        if (!r) throw new Error('no route')
        const lift = planLift(b, r, f, 1)
        if (lift.ends?.kind !== 'pad') continue
        const key = `${lift.ends.ref}.${lift.ends.pad}`
        if (key === start) continue
        ended++
        const done = commitLift(b, r, lift, 'n').board
        const end = lastPoint(done, 'n')
        const c = pad(b, key)
        if (Math.hypot(end.x - c.x, end.y - c.y) > 1e-6) offCentre++
        expect(islands(done).some(i => i.pads.includes(start) && i.pads.includes(key)), `${start} to ${key} at ${f.x},${f.y}`).toBe(true)
      }
    }
    expect(ended).toBeGreaterThan(1000)
    expect(offCentre).toBeGreaterThan(0)
  })

  it('ending on a trace, on its centreline or at a snapped point beside it', () => {
    let ended = 0
    let offCentre = 0
    for (const width of [1.0, 1.5, 2.0]) {
      // The target trace sits off the routing grid by `off`, so some snapped
      // ends land inside its copper but off its centreline.
      for (const off of [0, 0.4, 0.6, 0.9]) {
        const y = 5.08 + off
        let b = place(emptyBoard('starter'), 'R1', 5.08, 17.78)
        b = { ...b, traces: [{ id: 'a', width, points: [{ x: 12.7, y }, { x: 30.48, y }] }] }
        for (const f of fingers(13, 30, 2.5, 8)) {
          const r = beginRoute(b, pad(b, 'R1.2'), 1, null)
          if (!r) throw new Error('no route')
          const lift = planLift(b, r, f, 1)
          if (lift.ends?.kind !== 'trace' || lift.ends.id !== 'a') continue
          ended++
          const done = commitLift(b, r, lift, 'n').board
          if (Math.abs(lastPoint(done, 'n').y - y) > 1e-6) offCentre++
          expect(islands(done).some(i => i.traces.includes('a') && i.pads.includes('R1.2')), `${width} ${off} at ${f.x},${f.y}`).toBe(true)
        }
      }
    }
    expect(ended).toBeGreaterThan(5000)
    expect(offCentre).toBeGreaterThan(100)
  })
})

describe('parts', () => {
  it('rotating a part keeps it where it was', () => {
    const b = place(emptyBoard('starter'), 'R1', 7.62, 12.7)
    const fp = FOOTPRINTS['axial-400']
    if (!fp) throw new Error('fp')
    const before = partBox(fp, { x: 7.62, y: 12.7 }, 0)
    const turned = rotateInPlace(b, 'R1')
    const pl = turned.placements[0]
    if (!pl) throw new Error('placed')
    expect(pl.rot).toBe(90)
    const after = partBox(fp, pl.at, pl.rot)
    expect(Math.abs(after.x + after.w / 2 - (before.x + before.w / 2))).toBeLessThanOrEqual(1.27 + 1e-9)
    expect(Math.abs(after.y + after.h / 2 - (before.y + before.h / 2))).toBeLessThanOrEqual(1.27 + 1e-9)
    expect(turned.passed).toBe(false)
  })

  it('finds the part under a finger', () => {
    const b = place(emptyBoard('starter'), 'R1', 7.62, 12.7)
    expect(partAt(b, { x: 12, y: 12.7 }, 0)).toBe('R1')
    expect(partAt(b, { x: 12, y: 20 }, 0)).toBeNull()
    expect(partAt(b, { x: 12, y: 15.5 }, 1.5)).toBe('R1')
  })
})

describe('passes on load and in the undo history', () => {
  const rec = (circuit: string, passed: boolean): SimRecord => ({
    simId: 'pcb', moduleId: 'labs', score: passed ? 1 : 0, at: '2026-11-05T00:00:00.000Z',
    evidence: { version: 1, circuit, passed, attempt: 1, errors: [], unrouted: 0 },
  })

  it('with no passed check on record, a loaded board stays unpassed even if it would pass', () => {
    const b = { ...starterBoard, passed: false }
    expect(settleLoaded(b, []).passed).toBe(false)
    // A failed check, a pass of another circuit, or another lab's success is not a pass of this one.
    expect(settleLoaded(b, [rec('starter', false), rec('psu', true)]).passed).toBe(false)
    expect(settleLoaded(b, [{ ...rec('starter', true), simId: 'multimeter' }]).passed).toBe(false)
  })

  it('with a passed check on record, an unchanged board is passed again, with nothing recorded', () => {
    expect(settleLoaded({ ...starterBoard, passed: false }, [rec('starter', false), rec('starter', true)]).passed).toBe(true)
    expect(JSON.parse(localStorage.getItem('epas.v1') ?? '{"sims":[]}').sims).toEqual([])
  })

  it('with a passed check on record, a board that no longer passes is not passed', () => {
    const broken = applyEdit(starterBoard, { kind: 'deleteTrace', id: 'n1' })
    expect(settleLoaded({ ...broken, passed: true }, [rec('starter', true)]).passed).toBe(false)
    expect(settleLoaded(emptyBoard('psu'), [rec('psu', true)]).passed).toBe(false)
  })

  it('undo history never holds a pass', () => {
    expect(forHistory({ ...starterBoard, passed: true }).passed).toBe(false)
    const plain = { ...starterBoard, passed: false }
    expect(forHistory(plain)).toBe(plain)
  })
})
