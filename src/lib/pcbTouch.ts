/**
 * What a finger on the PCB layout screen means for the board: which copper or
 * part it is on, where a route starts, and what lifting it commits.
 *
 * Pure and total, in board millimetres. The screen converts pixels and owns
 * the reach (how far from copper a fat finger may land and still count); this
 * file never decides where copper should go. Every point it adds is one the
 * student dragged to, or the copper they lifted on. The only point it
 * invents is the single corner that joins a lift to an off-angle pad centre,
 * and that corner always lies on one of the two 0, 45 or 90 degree paths
 * between the two points, the one nearer the student's finger.
 */

import { CIRCUITS } from '../content/pcb/circuits'
import { FOOTPRINTS } from '../content/pcb/footprints'
import { applyEdit, boardPads, defaultWidth, pointSegDist2, rotPt, snapCorner, snapPart, traceCapsules } from './pcb'
import type { Board, Footprint, Pt, Rot } from './pcb'
import { checkBoard } from './pcbCheck'
import type { SimRecord } from './store'

export type CopperHit =
  | { kind: 'pad'; ref: string; pad: string; at: Pt }
  /** `at` is on the trace's centreline: a vertex when the finger was near one. `last` when that vertex ends the trace. */
  | { kind: 'trace'; id: string; at: Pt; last: boolean }

const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y)
const same = (a: Pt, b: Pt): boolean => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9

/** The nearest point to `p` on the segment a to b. */
function project(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return { x: a.x + t * dx, y: a.y + t * dy }
}

/**
 * The copper nearest `p` within `reach` mm of its edge, or null. Copper the
 * point is on counts as distance 0, and a pad beats a trace at the same
 * distance, as in `copperAt`. `exclude` leaves one trace out: the one being
 * drawn, which cannot be its own destination.
 */
export function nearestCopper(b: Board, p: Pt, reach: number, exclude?: string | null): CopperHit | null {
  let best: { d: number; hit: CopperHit } | null = null
  for (const pad of boardPads(b)) {
    const d = Math.max(0, Math.sqrt(pointSegDist2(p, pad.shape.a, pad.shape.b)) - pad.shape.r)
    if (d <= reach && (!best || d < best.d)) best = { d, hit: { kind: 'pad', ref: pad.ref, pad: pad.pad, at: pad.center } }
  }
  for (let i = b.traces.length - 1; i >= 0; i--) {
    const t = b.traces[i]
    if (!t || t.id === exclude) continue
    for (const c of traceCapsules(t)) {
      const d = Math.max(0, Math.sqrt(pointSegDist2(p, c.a, c.b)) - c.r)
      // Strictly nearer: a pad, or a later trace, keeps a tie.
      if (d > reach || (best && d >= best.d)) continue
      let at = project(p, c.a, c.b)
      // Near a corner, join the corner itself: a cleaner junction than a
      // point a hair along the segment.
      const snap = Math.max(t.width / 2, reach / 2)
      for (const v of [c.a, c.b]) if (dist(at, v) <= snap) at = { x: v.x, y: v.y }
      const last = t.points[t.points.length - 1]
      best = { d, hit: { kind: 'trace', id: t.id, at, last: !!last && same(at, last) } }
    }
  }
  return best ? best.hit : null
}

/** True when `pt` lies on the copper `hit` names. */
export function onCopper(b: Board, hit: CopperHit, pt: Pt): boolean {
  if (hit.kind === 'pad') {
    const pad = boardPads(b).find(x => x.ref === hit.ref && x.pad === hit.pad)
    return !!pad && pointSegDist2(pt, pad.shape.a, pad.shape.b) <= (pad.shape.r + 1e-9) ** 2
  }
  const t = b.traces.find(x => x.id === hit.id)
  return !!t && traceCapsules(t).some(c => pointSegDist2(pt, c.a, c.b) <= (c.r + 1e-9) ** 2)
}

const sameCopper = (p: CopperHit, q: CopperHit): boolean =>
  p.kind === 'pad' ? q.kind === 'pad' && p.ref === q.ref && p.pad === q.pad : q.kind === 'trace' && p.id === q.id

/** Whether a to b runs at 0, 45 or 90 degrees, to the board check's own tolerance. */
export function legalAngle(a: Pt, b: Pt): boolean {
  const dx = Math.abs(b.x - a.x)
  const dy = Math.abs(b.y - a.y)
  const eps = 1e-6
  return dx < eps || dy < eps || Math.abs(dx - dy) < eps
}

/**
 * The points to add after `a` to reach `end` with every segment at 0, 45 or
 * 90 degrees: none when they coincide, just `end` when the straight line is
 * already legal, else one corner and `end`. Of the two corners that work
 * (diagonal first, or straight first), the one nearer `toward` is used, so
 * the path follows the direction the student dragged.
 */
export function legalPath(a: Pt, end: Pt, toward: Pt): Pt[] {
  if (same(a, end)) return []
  if (legalAngle(a, end)) return [{ x: end.x, y: end.y }]
  const dx = end.x - a.x
  const dy = end.y - a.y
  const sx = Math.sign(dx)
  const sy = Math.sign(dy)
  const m = Math.min(Math.abs(dx), Math.abs(dy))
  // Diagonal first: the corner shares one coordinate with `end` exactly.
  const diagFirst: Pt = Math.abs(dx) <= Math.abs(dy) ? { x: end.x, y: a.y + sy * m } : { x: a.x + sx * m, y: end.y }
  // Straight first: the corner shares one coordinate with `a` exactly.
  const straightFirst: Pt = Math.abs(dx) <= Math.abs(dy) ? { x: a.x, y: end.y - sy * m } : { x: end.x - sx * m, y: a.y }
  const corner = dist(diagFirst, toward) <= dist(straightFirst, toward) ? diagFirst : straightFirst
  return [corner, { x: end.x, y: end.y }]
}

/** A route being drawn, corner by corner. */
export interface Route {
  /** The trace, once its first corner is down; null before that. */
  traceId: string | null
  /** Where the next segment starts: the start copper, or the last corner. */
  anchor: Pt
  width: number
  /** What the route started on, so a first lift back onto it ends nothing. */
  from: CopperHit
}

/**
 * Where a press at `p` starts a route, or null when it is not on copper. A
 * press near the corner of the route in progress, or near the free end of any
 * trace, carries that trace on; anything else starts a new trace from the pad
 * centre, or from the point on the trace that was touched. A new trace is as
 * wide as `defaultWidth` says from a pad, and as wide as its parent from a
 * trace.
 */
export function beginRoute(b: Board, p: Pt, reach: number, active: Route | null): Route | null {
  if (active && dist(p, active.anchor) <= reach) {
    const t = active.traceId ? b.traces.find(x => x.id === active.traceId) : null
    const last = t?.points[t.points.length - 1]
    if (!active.traceId || (last && same(last, active.anchor))) return active
  }
  const hit = nearestCopper(b, p, reach)
  if (!hit) return null
  if (hit.kind === 'pad') return { traceId: null, anchor: hit.at, width: defaultWidth(b, hit.at), from: hit }
  const t = b.traces.find(x => x.id === hit.id)
  if (!t) return null
  if (hit.last) return { traceId: t.id, anchor: hit.at, width: t.width, from: hit }
  return { traceId: null, anchor: hit.at, width: t.width, from: hit }
}

/** What a lift would lay: the points after the anchor, and the copper it ends on, if any. */
export interface Lift {
  points: Pt[]
  ends: CopperHit | null
}

/**
 * What lifting the finger at `finger` lays. The segment is the snapped one
 * (`snapCorner` from the anchor). Lifted on copper (within `reach` of the
 * finger, or under the snapped point), the route ends there: at the snapped
 * point when that is on the copper, otherwise at the pad centre or the
 * touched trace point through at most one extra corner, so every segment
 * stays at 0, 45 or 90 degrees. Lifted anywhere else, it sets a corner.
 */
export function planLift(b: Board, route: Route, finger: Pt, reach: number): Lift {
  const target = snapCorner(route.anchor, finger)
  let land = nearestCopper(b, finger, reach, route.traceId) ?? nearestCopper(b, target, 0, route.traceId)
  // Back onto the copper it started from, before anything is laid: not an end.
  if (land && route.traceId === null && sameCopper(land, route.from)) land = null
  if (!land) return { points: same(target, route.anchor) ? [] : [target], ends: null }
  if (!same(target, route.anchor) && onCopper(b, land, target)) return { points: [target], ends: land }
  return { points: legalPath(route.anchor, land.at, target), ends: land }
}

/**
 * Lays a lift on the board. The first lift of a route adds the trace (with
 * the caller's fresh `id`), later lifts extend it. Returns the route still in
 * progress, or null once it has ended on copper.
 */
export function commitLift(b: Board, route: Route, lift: Lift, id: string): { board: Board; route: Route | null } {
  if (lift.points.length === 0) return { board: b, route: lift.ends ? null : route }
  let board = b
  let traceId = route.traceId
  if (traceId === null) {
    traceId = id
    board = applyEdit(board, { kind: 'addTrace', trace: { id, width: route.width, points: [route.anchor, ...lift.points] } })
  } else {
    for (const to of lift.points) board = applyEdit(board, { kind: 'extendTrace', id: traceId, to })
  }
  const last = lift.points[lift.points.length - 1] ?? route.anchor
  return { board, route: lift.ends ? null : { ...route, traceId, anchor: last } }
}

// ---------------------------------------------------------------------------
// Parts
// ---------------------------------------------------------------------------

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export function footprintOf(b: Board, ref: string): Footprint | undefined {
  const part = CIRCUITS[b.circuit]?.parts.find(p => p.ref === ref)
  return part ? FOOTPRINTS[part.footprint] : undefined
}

/** A part's courtyard on the board, turned with the part. */
export function partBox(fp: Footprint, at: Pt, rot: Rot): Box {
  const c = fp.courtyard
  const corners = [
    { x: c.x, y: c.y },
    { x: c.x + c.w, y: c.y },
    { x: c.x, y: c.y + c.h },
    { x: c.x + c.w, y: c.y + c.h },
  ].map(p => rotPt(p, rot))
  const xs = corners.map(p => p.x + at.x)
  const ys = corners.map(p => p.y + at.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

const centre = (box: Box): Pt => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 })

/** Where a part's origin goes so its courtyard is centred on `c`, snapped to the part grid. */
export function originFor(fp: Footprint, rot: Rot, c: Pt): Pt {
  const box = partBox(fp, { x: 0, y: 0 }, rot)
  const mid = centre(box)
  return snapPart({ x: c.x - mid.x, y: c.y - mid.y })
}

/** The placed part under `p` (its courtyard grown by `reach`), the last placed winning, or null. */
export function partAt(b: Board, p: Pt, reach: number): string | null {
  let best: { ref: string; inside: boolean } | null = null
  for (const pl of b.placements) {
    const fp = footprintOf(b, pl.ref)
    if (!fp) continue
    const box = partBox(fp, pl.at, pl.rot)
    const inside = p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h
    const near = p.x >= box.x - reach && p.x <= box.x + box.w + reach && p.y >= box.y - reach && p.y <= box.y + box.h + reach
    if (!near) continue
    if (!best || inside || !best.inside) best = { ref: pl.ref, inside }
  }
  return best ? best.ref : null
}

/** Places a part, new or already on the board, with its courtyard centred near `c`. */
export function placeCentred(b: Board, ref: string, c: Pt): Board {
  const fp = footprintOf(b, ref)
  if (!fp) return b
  const rot = b.placements.find(p => p.ref === ref)?.rot ?? 0
  return applyEdit(b, { kind: 'place', ref, at: originFor(fp, rot, c) })
}

/**
 * Turns a part a quarter turn about the middle of its courtyard rather than
 * about pad 1, so it stays where the student put it. One undo step.
 */
export function rotateInPlace(b: Board, ref: string): Board {
  const pl = b.placements.find(p => p.ref === ref)
  const fp = footprintOf(b, ref)
  if (!pl || !fp) return b
  const before = centre(partBox(fp, pl.at, pl.rot))
  const turned = applyEdit(b, { kind: 'rotate', ref })
  const now = turned.placements.find(p => p.ref === ref)
  if (!now) return turned
  return applyEdit(turned, { kind: 'place', ref, at: originFor(fp, now.rot, before) })
}

/**
 * A board just loaded from the phone, with its pass worked out again. A
 * restored board never carries a pass (`restoreBoard`), so a student who
 * passed and came back would otherwise have to press Check again, adding a
 * record for a board already checked. The pass comes back only when `sims`
 * already holds a passed check of this circuit AND the board still passes the
 * same check, run silently here with nothing recorded. A board that was never
 * passed by a recorded Check stays unpassed, so Print is never reachable
 * without a Check on the record.
 */
export function settleLoaded(b: Board, sims: SimRecord[]): Board {
  const passedBefore = sims.some(
    s => s.simId === 'pcb' && s.evidence.circuit === b.circuit && s.evidence.passed === true,
  )
  return passedBefore && checkBoard(b).passed ? { ...b, passed: true } : { ...b, passed: false }
}

/** A board as Undo keeps it: never passed, so Undo cannot bring Print back without a new Check. */
export function forHistory(b: Board): Board {
  return b.passed ? { ...b, passed: false } : b
}
