/**
 * The board check: every rule a home-etched board needs before it is printed.
 *
 * Units are millimetres. The check reads only the board and the circuit data;
 * it never says where copper should go, only what is wrong and where. A board
 * passes when every part is on it and nothing but warnings remain.
 */

import { CIRCUITS } from '../content/pcb/circuits'
import { FOOTPRINTS } from '../content/pcb/footprints'
import {
  boardPads,
  capsulesJoin,
  islands,
  pointSegDist2,
  ratLines,
  rotPt,
  segmentsCross,
  traceCapsules,
} from './pcb'
import type { Board, Capsule, Circuit, CircuitId, PadItem, Pt } from './pcb'
import type { SimRecord } from './store'
import { GLYPH } from './strokeFont'

export type CheckKind =
  | 'unrouted'
  | 'short'
  | 'clearance'
  | 'width'
  | 'ring'
  | 'edge'
  | 'off-board'
  | 'overlap'
  | 'angle'
  | 'text-zone'
  | 'dangling'

/** Every kind, in the order the errors are listed. */
export const CHECK_KINDS: CheckKind[] = [
  'unrouted',
  'short',
  'clearance',
  'width',
  'ring',
  'edge',
  'off-board',
  'overlap',
  'angle',
  'text-zone',
  'dangling',
]

export interface CheckError {
  kind: CheckKind
  /** Where on the board the problem is, for the marker and the jump. */
  at: Pt
  /** Plain words for the student. Says what is wrong and where, never how to fix it. */
  message: string
  /** A warning is shown but does not fail the board. */
  warning?: boolean
}

export interface CheckResult {
  passed: boolean
  errors: CheckError[]
  /** Connections still missing, counting those of parts not yet on the board. */
  unrouted: number
}

/** Least gap between copper of different islands. */
export const CLEARANCE = 0.5
/** Narrowest trace that survives etching. */
export const MIN_WIDTH = 1.0
/** Least distance from any copper to the board edge. */
export const EDGE = 1.0
/** Least copper left around a drill hole. */
export const MIN_RING = 0.4

/**
 * The copper text that carries the participant code: six characters, 2.5 mm
 * high, drawn with 0.6 mm strokes. Each glyph's centreline is `glyphWidth`
 * wide and the next starts `advance` along, both taken from the stroke font,
 * so a 2.0 mm wide letter leaves 0.5 mm of clear board before the next one.
 * `margin` is clear copper kept round the text inside the zone, so copper just
 * outside the zone is still a clearance away.
 */
const TEXT_HEIGHT = 2.5
export const CODE_TEXT = {
  chars: 6,
  height: TEXT_HEIGHT,
  stroke: 0.6,
  glyphWidth: TEXT_HEIGHT * GLYPH.width,
  advance: TEXT_HEIGHT * GLYPH.advance,
  margin: 0.5,
} as const

/**
 * The corner kept clear for the code text: bottom right, its outer edges 1.0 mm
 * in from both board edges. The text sits `CODE_TEXT.margin` inside it.
 */
export function TEXT_ZONE(c: Circuit): { x: number; y: number; w: number; h: number } {
  const t = CODE_TEXT
  const w = (t.chars - 1) * t.advance + t.glyphWidth + t.stroke + 2 * t.margin
  const h = t.height + t.stroke + 2 * t.margin
  return { x: c.board.w - EDGE - w, y: c.board.h - EDGE - h, w, h }
}

const EPS = 1e-9
/** Angles are compared on the segment's run and rise, to this much. */
const ANGLE_EPS = 1e-6

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

function projectOnSeg(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return { x: a.x + t * dx, y: a.y + t * dy }
}

/** The shortest distance between two segments, and the midpoint of where it is. */
function segGap(a: Pt, b: Pt, c: Pt, d: Pt): { d: number; at: Pt } {
  if (segmentsCross(a, b, c, d)) {
    // They cross: the meeting point is where the lines meet.
    const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den
    return { d: 0, at: { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) } }
  }
  const pairs: Array<[Pt, Pt]> = [
    [a, projectOnSeg(a, c, d)],
    [b, projectOnSeg(b, c, d)],
    [projectOnSeg(c, a, b), c],
    [projectOnSeg(d, a, b), d],
  ]
  let best = { d: Infinity, at: a }
  for (const [p, q] of pairs) {
    const dist = Math.hypot(p.x - q.x, p.y - q.y)
    if (dist < best.d) best = { d: dist, at: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 } }
  }
  return best
}

/** The gap between two pieces of copper, edge to edge. Negative when they overlap. */
function copperGap(p: Capsule, q: Capsule): { d: number; at: Pt } {
  const g = segGap(p.a, p.b, q.a, q.b)
  return { d: g.d - p.r - q.r, at: g.at }
}

function pointRectDist(p: Pt, r: Rect): number {
  const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w))
  const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h))
  return Math.hypot(dx, dy)
}

/** The distance from a segment to a rectangle, 0 when it reaches inside. */
function segRectDist(a: Pt, b: Pt, r: Rect): number {
  if (pointRectDist(a, r) === 0 || pointRectDist(b, r) === 0) return 0
  const c = [
    { x: r.x, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ] as const
  let best = Infinity
  for (let i = 0; i < 4; i++) {
    const p = c[i]
    const q = c[(i + 1) % 4]
    if (!p || !q) continue
    if (segmentsCross(a, b, p, q)) return 0
    best = Math.min(best, Math.sqrt(pointSegDist2(p, a, b)))
  }
  return Math.min(best, pointRectDist(a, r), pointRectDist(b, r))
}

function capsuleBox(c: Capsule): Rect {
  const x = Math.min(c.a.x, c.b.x) - c.r
  const y = Math.min(c.a.y, c.b.y) - c.r
  return { x, y, w: Math.max(c.a.x, c.b.x) + c.r - x, h: Math.max(c.a.y, c.b.y) + c.r - y }
}

/** A footprint's courtyard and pads as they lie on the board, as one box. */
function partBox(fp: (typeof FOOTPRINTS)[string], at: Pt, rot: Board['placements'][number]['rot']): Rect {
  const c = fp.courtyard
  const pts: Pt[] = [
    { x: c.x, y: c.y },
    { x: c.x + c.w, y: c.y },
    { x: c.x + c.w, y: c.y + c.h },
    { x: c.x, y: c.y + c.h },
  ]
  for (const pad of fp.pads) {
    const r = Math.max(pad.w, pad.h) / 2
    pts.push({ x: pad.x - r, y: pad.y - r }, { x: pad.x + r, y: pad.y + r })
  }
  const turned = pts.map(p => rotPt(p, rot))
  const xs = turned.map(p => p.x + at.x)
  const ys = turned.map(p => p.y + at.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

const mid = (c: Capsule): Pt => ({ x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 })

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** "R1 pin 1", "C1 pin plus". Pad ids "+" and "-" are spelt out. */
function pinName(ref: string, pad: string): string {
  const id = pad === '+' ? 'plus' : pad === '-' ? 'minus' : pad
  return `${ref} pin ${id}`
}

const mm = (n: number): string => `${Math.round(n * 100) / 100} mm`

// ---------------------------------------------------------------------------
// The check
// ---------------------------------------------------------------------------

interface Item {
  cap: Capsule
  island: number
  /** Index into the pad list, for a pad. */
  pad?: number
  /** The trace's id, for a trace segment. */
  trace?: string
}

export function checkBoard(b: Board): CheckResult {
  const circuit = CIRCUITS[b.circuit]
  if (!circuit) return { passed: false, errors: [], unrouted: 0 }
  const W = circuit.board.w
  const H = circuit.board.h
  const errors: CheckError[] = []
  const pads = boardPads(b)
  const groups = islands(b)

  const padIsland = new Map<string, number>()
  const traceIsland = new Map<string, number>()
  groups.forEach((g, i) => {
    for (const k of g.pads) padIsland.set(k, i)
    for (const t of g.traces) traceIsland.set(t, i)
  })

  const items: Item[] = []
  pads.forEach((p, i) => items.push({ cap: p.shape, island: padIsland.get(p.key) ?? -1, pad: i }))
  for (const t of b.traces) {
    for (const cap of traceCapsules(t)) {
      items.push({ cap, island: traceIsland.get(t.id) ?? -1, trace: t.id })
    }
  }

  const label = (p: PadItem): string => pinName(p.ref, p.pad)
  /** " near R1 pin 1", naming the pad closest to a point, or nothing on a bare board. */
  const near = (at: Pt): string => {
    let best: PadItem | null = null
    let bestD = Infinity
    for (const p of pads) {
      const d = Math.hypot(p.center.x - at.x, p.center.y - at.y)
      if (d < bestD) {
        bestD = d
        best = p
      }
    }
    return best ? ` near ${label(best)}` : ''
  }

  // Parts still in the tray.
  const placed = new Set(b.placements.map(p => p.ref))
  const unplaced = circuit.parts.filter(p => !placed.has(p.ref))
  for (const part of unplaced) {
    errors.push({
      kind: 'unrouted',
      at: { x: W / 2, y: H / 2 },
      message: `${part.ref} is not on the board yet.`,
    })
  }

  // Parts: inside the outline, not on top of each other, rings wide enough.
  const boxes: Array<{ ref: string; box: Rect }> = []
  for (const pl of b.placements) {
    const part = circuit.parts.find(p => p.ref === pl.ref)
    const fp = part ? FOOTPRINTS[part.footprint] : undefined
    if (!fp) continue
    const box = partBox(fp, pl.at, pl.rot)
    boxes.push({ ref: pl.ref, box })
    if (box.x < -EPS || box.y < -EPS || box.x + box.w > W + EPS || box.y + box.h > H + EPS) {
      errors.push({
        kind: 'off-board',
        at: { x: box.x + box.w / 2, y: box.y + box.h / 2 },
        message: `${pl.ref} sticks out past the edge of the board.`,
      })
    }
    for (const pad of fp.pads) {
      const ring = (Math.min(pad.w, pad.h) - pad.drill) / 2
      if (ring < MIN_RING - EPS) {
        const at = rotPt({ x: pad.x, y: pad.y }, pl.rot)
        errors.push({
          kind: 'ring',
          at: { x: pl.at.x + at.x, y: pl.at.y + at.y },
          message: `${pinName(pl.ref, pad.id)} has less than ${mm(MIN_RING)} of copper round its hole.`,
        })
      }
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const p = boxes[i]
      const q = boxes[j]
      if (!p || !q) continue
      const x0 = Math.max(p.box.x, q.box.x)
      const x1 = Math.min(p.box.x + p.box.w, q.box.x + q.box.w)
      const y0 = Math.max(p.box.y, q.box.y)
      const y1 = Math.min(p.box.y + p.box.h, q.box.y + q.box.h)
      if (x1 - x0 > EPS && y1 - y0 > EPS) {
        errors.push({
          kind: 'overlap',
          at: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 },
          message: `${p.ref} and ${q.ref} overlap.`,
        })
      }
    }
  }

  // Copper near the edge, or in the code text's corner.
  const zone = TEXT_ZONE(circuit)
  pads.forEach(p => {
    const box = capsuleBox(p.shape)
    if (box.x < EDGE - EPS || box.y < EDGE - EPS || box.x + box.w > W - EDGE + EPS || box.y + box.h > H - EDGE + EPS) {
      errors.push({
        kind: 'edge',
        at: p.center,
        message: `${label(p)} is closer than ${mm(EDGE)} to the board edge.`,
      })
    }
    if (segRectDist(p.shape.a, p.shape.b, zone) < p.shape.r - EPS) {
      errors.push({
        kind: 'text-zone',
        at: p.center,
        message: `${label(p)} is inside the corner kept clear for your code.`,
      })
    }
  })
  for (const t of b.traces) {
    const caps = traceCapsules(t)
    const out = caps.find(c => {
      const box = capsuleBox(c)
      return box.x < EDGE - EPS || box.y < EDGE - EPS || box.x + box.w > W - EDGE + EPS || box.y + box.h > H - EDGE + EPS
    })
    if (out) {
      const at = mid(out)
      errors.push({
        kind: 'edge',
        at,
        message: `A trace${near(at)} is closer than ${mm(EDGE)} to the board edge.`,
      })
    }
    const inZone = caps.find(c => segRectDist(c.a, c.b, zone) < c.r - EPS)
    if (inZone) {
      const at = mid(inZone)
      errors.push({
        kind: 'text-zone',
        at,
        message: `A trace${near(at)} runs into the corner kept clear for your code.`,
      })
    }
    const first = caps[0]
    if (first && t.width < MIN_WIDTH - EPS) {
      const at = mid(first)
      errors.push({
        kind: 'width',
        at,
        message: `A trace${near(at)} is ${mm(t.width)} wide. A trace must be at least ${mm(MIN_WIDTH)} wide.`,
      })
    }
    for (const c of caps) {
      const dx = Math.abs(c.b.x - c.a.x)
      const dy = Math.abs(c.b.y - c.a.y)
      if (dx < ANGLE_EPS && dy < ANGLE_EPS) continue
      if (dx < ANGLE_EPS || dy < ANGLE_EPS || Math.abs(dx - dy) < ANGLE_EPS) continue
      const at = mid(c)
      errors.push({
        kind: 'angle',
        at,
        message: `A piece of trace${near(at)} is not at 0, 45 or 90 degrees.`,
      })
    }
  }

  // Shorts: one island holding pads of two nets.
  errors.push(...shorts(groups.length, items, pads, label))

  // Clearance: the closest approach of copper from two different islands.
  // Copper that overlaps by less than JOIN_DEPTH is not joined (`capsulesJoin`),
  // so a graze lands here as a clearance error rather than passing or a short.
  const tight = new Map<string, { d: number; at: Pt }>()
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const p = items[i]
      const q = items[j]
      if (!p || !q || p.island === q.island) continue
      const reach = p.cap.r + q.cap.r + CLEARANCE
      const bp = capsuleBox(p.cap)
      const bq = capsuleBox(q.cap)
      if (bp.x - CLEARANCE > bq.x + bq.w || bq.x - CLEARANCE > bp.x + bp.w) continue
      if (bp.y - CLEARANCE > bq.y + bq.h || bq.y - CLEARANCE > bp.y + bp.h) continue
      const g = copperGap(p.cap, q.cap)
      if (g.d + p.cap.r + q.cap.r >= reach - EPS) continue
      const key = p.island < q.island ? `${p.island}:${q.island}` : `${q.island}:${p.island}`
      const seen = tight.get(key)
      if (!seen || g.d < seen.d) tight.set(key, g)
    }
  }
  for (const g of tight.values()) {
    errors.push({
      kind: 'clearance',
      at: g.at,
      message: `Copper${near(g.at)} is closer than ${mm(CLEARANCE)} to other copper.`,
    })
  }

  // Connections still to make.
  for (const line of ratLines(b)) {
    const end = pads.find(
      p => p.net === line.net && Math.abs(p.center.x - line.to.x) < EPS && Math.abs(p.center.y - line.to.y) < EPS,
    )
    errors.push({
      kind: 'unrouted',
      at: line.to,
      message: end ? `${label(end)} is not connected yet.` : `A connection${near(line.to)} is not made yet.`,
    })
  }

  // Trace ends that touch nothing: a warning only.
  for (const t of b.traces) {
    const ends = [t.points[0], t.points[t.points.length - 1]]
    for (const end of ends) {
      if (!end) continue
      const disc: Capsule = { a: end, b: end, r: t.width / 2 }
      const joined = items.some(it => it.trace !== t.id && capsulesJoin(disc, it.cap))
      if (!joined) {
        errors.push({
          kind: 'dangling',
          at: end,
          message: `A trace end${near(end)} is not connected to anything.`,
          warning: true,
        })
      }
    }
  }

  const order = (k: CheckKind): number => CHECK_KINDS.indexOf(k)
  const sorted = errors
    .map((e, i) => ({ e, i }))
    .sort((p, q) => order(p.e.kind) - order(q.e.kind) || p.i - q.i)
    .map(x => x.e)

  return {
    // An unplaced part is already an `unrouted` error, so it fails here too.
    passed: sorted.every(e => e.warning === true),
    errors: sorted,
    unrouted: unroutedCount(circuit, pads, padIsland, placed),
  }
}

/**
 * For every net: the islands holding its pads on the board, plus each of its
 * pads still in the tray, need one join fewer than there are of them.
 */
function unroutedCount(
  circuit: Circuit,
  pads: PadItem[],
  padIsland: Map<string, number>,
  placed: Set<string>,
): number {
  let total = 0
  for (const [net, members] of Object.entries(circuit.nets)) {
    const seen = new Set<number>()
    for (const p of pads) {
      if (p.net === net) seen.add(padIsland.get(p.key) ?? -1)
    }
    const waiting = members.filter(m => !placed.has(m.slice(0, m.lastIndexOf('.')))).length
    total += Math.max(0, seen.size + waiting - 1)
  }
  return total
}

/**
 * One error for each pair of nets that copper joins. Each pad floods its own
 * net through the copper it touches; where two floods meet is where the short
 * is marked.
 */
function shorts(
  count: number,
  items: Item[],
  pads: PadItem[],
  label: (p: PadItem) => string,
): CheckError[] {
  const out: CheckError[] = []
  for (let isl = 0; isl < count; isl++) {
    const members = items.map((it, i) => ({ it, i })).filter(x => x.it.island === isl)
    const netKey = (p: PadItem): string => p.net ?? `pad ${p.key}`
    const nets = new Set(
      members.flatMap(x => {
        const p = x.it.pad === undefined ? undefined : pads[x.it.pad]
        return p ? [netKey(p)] : []
      }),
    )
    if (nets.size < 2) continue
    // Flood from every pad at once, breadth first.
    const owner = new Map<number, PadItem>()
    let frontier: number[] = []
    for (const x of members) {
      const p = x.it.pad === undefined ? undefined : pads[x.it.pad]
      if (p) {
        owner.set(x.i, p)
        frontier.push(x.i)
      }
    }
    const found = new Map<string, CheckError>()
    const meet = (u: number, v: number): void => {
      const a = owner.get(u)
      const c = owner.get(v)
      const iu = items[u]
      const iv = items[v]
      if (!a || !c || !iu || !iv || netKey(a) === netKey(c)) return
      const [first, second] = netKey(a) < netKey(c) ? [a, c] : [c, a]
      const key = `${netKey(first)}|${netKey(second)}`
      if (found.has(key)) return
      found.set(key, {
        kind: 'short',
        at: copperGap(iu.cap, iv.cap).at,
        message: `Copper joins ${label(first)} to ${label(second)}. They must not be connected.`,
      })
    }
    while (frontier.length > 0) {
      const next: number[] = []
      for (const u of frontier) {
        const iu = items[u]
        if (!iu) continue
        for (const x of members) {
          if (x.i === u || !capsulesJoin(iu.cap, x.it.cap)) continue
          if (owner.has(x.i)) meet(u, x.i)
          else {
            const o = owner.get(u)
            if (o) owner.set(x.i, o)
            next.push(x.i)
          }
        }
      }
      frontier = next
    }
    out.push(...found.values())
  }
  return out
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/** The evidence one Check press records (spec section 8). */
export function pcbEvidence(circuit: CircuitId, r: CheckResult, attempt: number): Record<string, unknown> {
  const counts = new Map<CheckKind, number>()
  for (const e of r.errors) counts.set(e.kind, (counts.get(e.kind) ?? 0) + 1)
  return {
    version: 1,
    circuit,
    passed: r.passed,
    attempt,
    errors: CHECK_KINDS.filter(k => counts.has(k)).map(k => ({ kind: k, count: counts.get(k) ?? 0 })),
    unrouted: r.unrouted,
  }
}

/** The number the next Check of this circuit gets: one more than those already recorded. */
export function nextAttempt(sims: SimRecord[], circuit: CircuitId): number {
  return 1 + sims.filter(s => s.simId === 'pcb' && s.evidence.circuit === circuit).length
}
