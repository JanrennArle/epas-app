/**
 * PCB layout lab: shared types, the basic transforms, and the board model.
 *
 * Units are millimetres. Footprint coordinates have the origin at pad 1 and y
 * pointing down, as on screen. The footprints and circuits live under
 * src/content/pcb/ and import their types from here. This file reads them back
 * only at call time, never while it loads, because circuits.ts needs `rotPt`
 * from here while it loads.
 */

import { CIRCUITS } from '../content/pcb/circuits'
import { FOOTPRINTS } from '../content/pcb/footprints'
import { designCircuit, emptyDesign, restoreDesign } from './design'
import type { Design } from './design'

export interface Pt {
  x: number
  y: number
}

/** A part is turned in quarter turns, clockwise on screen (y down). */
export type Rot = 0 | 90 | 180 | 270

export type PadShape = 'round' | 'oval'

/**
 * One drilled pad. For `oval`, `w` runs along the footprint's x axis, which is
 * the pin row, and `h` across it. `drill` is the hole diameter.
 */
export interface PadDef {
  id: string
  x: number
  y: number
  shape: PadShape
  w: number
  h: number
  drill: number
}

/** `dot` marks pin 1 of a chip. */
export type PolarityKind = 'plus' | 'band' | 'flat' | 'tab' | 'dot'

export interface Footprint {
  id: string
  pads: PadDef[]
  /** The keep-out box a part claims on the board. Includes the 7805 heatsink space. */
  courtyard: { x: number; y: number; w: number; h: number }
  /** Silkscreen polylines, drawn in the part's own coordinates. */
  outline: Pt[][]
  /** Where the part is marked so it can be fitted the right way round. */
  polarity?: { kind: PolarityKind; at: Pt }
}

export type CircuitId = 'starter' | 'psu' | 'psu12' | 'flasher'

/**
 * What a board is for: one of the fixed circuits, or `free`, a circuit the
 * student drew themselves. A free board carries its own `design`.
 */
export type BoardCircuitId = CircuitId | 'free'

export interface PartDef {
  ref: string
  /** What the part is worth, as printed on a parts list: "470 Ω", "10 µF 16 V". */
  value: string
  /** A key of FOOTPRINTS. */
  footprint: string
  /** One plain sentence on what the part does here. Student facing. */
  describe: string
}

/** The symbols the schematic view knows how to draw. */
export type SymbolKind =
  | 'battery'
  | 'connector'
  | 'resistor'
  | 'capacitor'
  | 'capacitor-polar'
  | 'diode'
  | 'led'
  | 'npn'
  | 'regulator'
  | 'pnp'
  | 'connector3'
  | 'dip8'
  | 'dip14'
  | 'pushbutton'
  | 'switch'
  | 'pot'
  | 'relay'
  | 'buzzer'
  | 'speaker'
  | 'mic'
  | 'fuse'
  | 'bridge'
  | 'jumper'

/**
 * One drawn symbol. `at` is the symbol's centre and `rot` its orientation as
 * for a footprint. `pins` holds every pin's absolute position in schematic
 * grid units, keyed by the footprint pad id, so a drawer never has to know a
 * symbol's pin layout to join a wire to it.
 */
export interface SchematicSymbol {
  ref: string
  kind: SymbolKind
  at: Pt
  rot: Rot
  pins: Record<string, Pt>
}

/** An orthogonal polyline of one net. A junction is a shared vertex. */
export interface SchematicWire {
  net: string
  points: Pt[]
}

export interface SchematicData {
  /** The drawing's extent in schematic grid units, margin included. */
  bounds: { x: number; y: number; w: number; h: number }
  symbols: SchematicSymbol[]
  wires: SchematicWire[]
}

export interface Circuit {
  id: BoardCircuitId
  title: string
  board: { w: number; h: number }
  parts: PartDef[]
  /** Net name to its members. A member is written "R1.1": part ref, dot, pad id. */
  nets: Record<string, string[]>
  /** Nets that carry the supply and so default to the wide trace. */
  powerNets: string[]
  schematic: SchematicData
  /** What is deliberately not on the board, shown to the student. */
  offBoard?: string
}

/** Turns a point about the origin, clockwise on screen. Never returns -0. */
export function rotPt(p: Pt, rot: Rot): Pt {
  switch (rot) {
    case 0:
      return { x: p.x, y: p.y }
    case 90:
      return { x: 0 - p.y, y: p.x }
    case 180:
      return { x: 0 - p.x, y: 0 - p.y }
    case 270:
      return { x: p.y, y: 0 - p.x }
  }
}

/**
 * A pad as it lies on the board: its centre, and its width and height on the
 * board's axes. `at` is where the part's origin (pad 1) sits. A quarter turn
 * swaps an oval pad's width and height.
 */
export function padWorld(
  _fp: Footprint,
  pad: PadDef,
  at: Pt,
  rot: Rot,
): { center: Pt; w: number; h: number } {
  const r = rotPt({ x: pad.x, y: pad.y }, rot)
  const turned = rot === 90 || rot === 270
  return {
    center: { x: at.x + r.x, y: at.y + r.y },
    w: turned ? pad.h : pad.w,
    h: turned ? pad.w : pad.h,
  }
}

/** The net a pad belongs to, or null when no net lists it. */
export function netOf(circuit: Circuit, ref: string, padId: string): string | null {
  const member = `${ref}.${padId}`
  for (const [name, members] of Object.entries(circuit.nets)) {
    if (members.includes(member)) return name
  }
  return null
}

// ---------------------------------------------------------------------------
// The board: placements, traces, pure edits
// ---------------------------------------------------------------------------

export interface Placement {
  ref: string
  /** Where the part's origin (pad 1) sits. */
  at: Pt
  rot: Rot
}

/**
 * Copper laid by the student. Two or more points, joined by straight segments,
 * each as wide as `width`. A trace stores no net: what it connects is whatever
 * copper it touches, which is the point of the exercise.
 */
export interface Trace {
  id: string
  width: number
  points: Pt[]
}

export interface Board {
  circuit: BoardCircuitId
  placements: Placement[]
  traces: Trace[]
  /** True only for the exact board a check passed. Any edit clears it. */
  passed: boolean
  /** A free board's own circuit: the student's schematic, parts and board size. Only on `free`. */
  design?: Design
}

export function emptyBoard(id: BoardCircuitId): Board {
  if (id === 'free') return { circuit: id, placements: [], traces: [], passed: false, design: emptyDesign() }
  return { circuit: id, placements: [], traces: [], passed: false }
}

/**
 * The circuit a board is laid out for: a fixed circuit, or the one a free
 * board's schematic defines. Every reader of a board's parts, nets and size
 * goes through here.
 */
export function circuitOf(b: Board): Circuit | undefined {
  if (b.circuit === 'free') return b.design ? designCircuit(b.design) : undefined
  return CIRCUITS[b.circuit]
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const readPt = (v: unknown): Pt | null => {
  if (!isRecord(v)) return null
  const { x, y } = v
  if (typeof x !== 'number' || typeof y !== 'number') return null
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

/**
 * Turns whatever came out of storage back into a board for circuit `id`. Total:
 * it never throws and never trusts its input. It keeps each placement of a
 * part the circuit has, once, at a finite position and a quarter turn, and each
 * trace with a fresh id, a positive width and two or more finite points, and
 * drops everything else. `passed` is always false, because a pass belongs to a
 * check run on this exact board, and nothing has been checked since it was
 * loaded. Anything that is not a board for this circuit comes back empty.
 */
export function restoreBoard(raw: unknown, id: BoardCircuitId): Board {
  try {
    if (!isRecord(raw) || raw.circuit !== id) return emptyBoard(id)
    const board = emptyBoard(id)
    // A free board's design first: its parts say which placements may stay.
    if (id === 'free') board.design = restoreDesign(raw.design)
    const refs = new Set((circuitOf(board)?.parts ?? []).map(p => p.ref))

    if (Array.isArray(raw.placements)) {
      const seen = new Set<string>()
      for (const item of raw.placements as unknown[]) {
        if (!isRecord(item)) continue
        const { ref, rot } = item
        if (typeof ref !== 'string' || !refs.has(ref) || seen.has(ref)) continue
        if (rot !== 0 && rot !== 90 && rot !== 180 && rot !== 270) continue
        const at = readPt(item.at)
        if (!at) continue
        seen.add(ref)
        board.placements.push({ ref, at, rot })
      }
    }

    if (Array.isArray(raw.traces)) {
      const seen = new Set<string>()
      for (const item of raw.traces as unknown[]) {
        if (!isRecord(item)) continue
        const { id: tid, width, points } = item
        if (typeof tid !== 'string' || seen.has(tid)) continue
        if (typeof width !== 'number' || !Number.isFinite(width) || !(width > 0)) continue
        if (!Array.isArray(points) || points.length < 2) continue
        const pts = (points as unknown[]).map(readPt)
        if (!pts.every((p): p is Pt => p !== null)) continue
        seen.add(tid)
        board.traces.push({ id: tid, width, points: pts })
      }
    }
    return board
  } catch {
    return emptyBoard(id)
  }
}

const PART_GRID = 2.54
const ROUTE_GRID = 1.27

/** Tidies float noise from grid arithmetic, and never returns -0. */
function tidy(n: number): number {
  return Math.round(n * 1e6) / 1e6 + 0
}

export function snapPart(p: Pt): Pt {
  return {
    x: tidy(Math.round(p.x / PART_GRID) * PART_GRID),
    y: tidy(Math.round(p.y / PART_GRID) * PART_GRID),
  }
}

/**
 * Snaps `to` onto the routing grid along whichever of the eight directions
 * (0, 45, 90 degrees and so on) from `from` it lies nearest. On a diagonal
 * each axis moves by the same whole number of grid steps.
 */
export function snapCorner(from: Pt, to: Pt): Pt {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return { x: tidy(from.x), y: tidy(from.y) }
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  const dir = ((sector % 8) + 8) % 8
  const ux = [1, 1, 0, -1, -1, -1, 0, 1][dir] ?? 0
  const uy = [0, 1, 1, 1, 0, -1, -1, -1][dir] ?? 0
  // How far along the chosen direction the target reaches. A diagonal step is
  // one grid unit on each axis, so its reach is the mean of the two distances.
  const reach =
    ux !== 0 && uy !== 0 ? (Math.abs(dx) + Math.abs(dy)) / 2 : Math.abs(ux !== 0 ? dx : dy)
  const k = Math.round(reach / ROUTE_GRID)
  return { x: tidy(from.x + ux * k * ROUTE_GRID), y: tidy(from.y + uy * k * ROUTE_GRID) }
}

export type Edit =
  | { kind: 'place'; ref: string; at: Pt }
  | { kind: 'rotate'; ref: string }
  | { kind: 'unplace'; ref: string }
  | { kind: 'addTrace'; trace: Trace }
  | { kind: 'extendTrace'; id: string; to: Pt }
  | { kind: 'deleteTrace'; id: string }

const samePt = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y
const finitePt = (p: Pt): boolean => Number.isFinite(p.x) && Number.isFinite(p.y)

/**
 * Applies one edit and returns the new board. Pure: the input is never
 * mutated. An edit that changes nothing (an unknown ref, a missing trace, a
 * part dropped where it already is) returns the board as it was, so a pass is
 * kept; any real change clears `passed`.
 */
export function applyEdit(b: Board, e: Edit): Board {
  const changed = (next: Partial<Board>): Board => ({ ...b, ...next, passed: false })
  switch (e.kind) {
    case 'place': {
      const known = circuitOf(b)?.parts.some(p => p.ref === e.ref)
      if (!known || !finitePt(e.at)) return b
      const at = { x: e.at.x, y: e.at.y }
      const found = b.placements.find(p => p.ref === e.ref)
      if (!found) return changed({ placements: [...b.placements, { ref: e.ref, at, rot: 0 }] })
      if (samePt(found.at, at)) return b
      return changed({ placements: b.placements.map(p => (p.ref === e.ref ? { ...p, at } : p)) })
    }
    case 'rotate': {
      if (!b.placements.some(p => p.ref === e.ref)) return b
      return changed({
        placements: b.placements.map(p =>
          p.ref === e.ref ? { ...p, rot: ((p.rot + 90) % 360) as Rot } : p,
        ),
      })
    }
    case 'unplace': {
      if (!b.placements.some(p => p.ref === e.ref)) return b
      return changed({ placements: b.placements.filter(p => p.ref !== e.ref) })
    }
    case 'addTrace': {
      const t = e.trace
      if (t.points.length < 2 || !t.points.every(finitePt) || !(t.width > 0)) return b
      if (b.traces.some(x => x.id === t.id)) return b
      const copy: Trace = {
        id: t.id,
        width: t.width,
        points: t.points.map(p => ({ x: p.x, y: p.y })),
      }
      return changed({ traces: [...b.traces, copy] })
    }
    case 'extendTrace': {
      const t = b.traces.find(x => x.id === e.id)
      if (!t || !finitePt(e.to)) return b
      const last = t.points[t.points.length - 1]
      if (last && samePt(last, e.to)) return b
      const to = { x: e.to.x, y: e.to.y }
      return changed({
        traces: b.traces.map(x => (x.id === e.id ? { ...x, points: [...x.points, to] } : x)),
      })
    }
    case 'deleteTrace': {
      if (!b.traces.some(x => x.id === e.id)) return b
      return changed({ traces: b.traces.filter(x => x.id !== e.id) })
    }
  }
}

// ---------------------------------------------------------------------------
// Contact geometry and copper islands
// ---------------------------------------------------------------------------
// The capsule helpers are exported so the board check (pcbCheck.ts) measures
// copper with exactly the shapes the islands are built from.

/**
 * Every piece of copper is a capsule: a centre segment swept by a radius. A
 * trace segment is one of radius width / 2; a round pad is a disc (a segment of
 * no length); an oval pad is a capsule along its long axis. No footprint has a
 * rectangular pad, so none is modelled.
 */
export interface Capsule {
  a: Pt
  b: Pt
  r: number
}

export interface PadItem {
  key: string
  ref: string
  pad: string
  net: string | null
  center: Pt
  shape: Capsule
}

/** Rounding allowance on "is this point on the copper". */
const TOUCH_EPS = 1e-9

/**
 * How far two pieces of copper must overlap, edge into edge, to count as
 * joined: half the narrowest trace the check allows (`MIN_WIDTH / 2` in
 * pcbCheck.ts). A shallower touch would etch as a hairline neck or not at
 * all, so it is not a joint; the check reports it as a clearance error
 * between the two pieces instead. Every ending the editor lays (a pad centre,
 * a point on a trace's centreline, or a snapped point inside the copper)
 * overlaps by at least the new trace's half width, 0.75 mm at the default.
 */
export const JOIN_DEPTH = 0.5

function padCapsule(center: Pt, w: number, h: number): Capsule {
  if (w >= h) {
    const half = (w - h) / 2
    return {
      a: { x: center.x - half, y: center.y },
      b: { x: center.x + half, y: center.y },
      r: h / 2,
    }
  }
  const half = (h - w) / 2
  return {
    a: { x: center.x, y: center.y - half },
    b: { x: center.x, y: center.y + half },
    r: w / 2,
  }
}

export function boardPads(b: Board): PadItem[] {
  const circuit = circuitOf(b)
  if (!circuit) return []
  const out: PadItem[] = []
  for (const pl of b.placements) {
    const part = circuit.parts.find(p => p.ref === pl.ref)
    const f = part ? FOOTPRINTS[part.footprint] : undefined
    if (!f) continue
    for (const pad of f.pads) {
      const w = padWorld(f, pad, pl.at, pl.rot)
      out.push({
        key: `${pl.ref}.${pad.id}`,
        ref: pl.ref,
        pad: pad.id,
        net: netOf(circuit, pl.ref, pad.id),
        center: w.center,
        shape: padCapsule(w.center, w.w, w.h),
      })
    }
  }
  return out
}

export function traceCapsules(t: Trace): Capsule[] {
  const out: Capsule[] = []
  for (let i = 0; i + 1 < t.points.length; i++) {
    const a = t.points[i]
    const c = t.points[i + 1]
    if (a && c) out.push({ a, b: c, r: t.width / 2 })
  }
  return out
}

export function pointSegDist2(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  const ex = a.x + t * dx - p.x
  const ey = a.y + t * dy - p.y
  return ex * ex + ey * ey
}

function cross(o: Pt, a: Pt, c: Pt): number {
  return (a.x - o.x) * (c.y - o.y) - (a.y - o.y) * (c.x - o.x)
}

export function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

/**
 * Whether two pieces of copper are joined: their capsules overlap by at least
 * `JOIN_DEPTH`, that is, their centrelines come within the sum of their radii
 * less `JOIN_DEPTH`. Copper that only grazes or just meets is not joined.
 */
export function capsulesJoin(p: Capsule, q: Capsule): boolean {
  const reach = p.r + q.r - JOIN_DEPTH + TOUCH_EPS
  if (reach < 0) return false
  // Quick reject on the bounding boxes.
  if (Math.min(p.a.x, p.b.x) - reach > Math.max(q.a.x, q.b.x)) return false
  if (Math.max(p.a.x, p.b.x) + reach < Math.min(q.a.x, q.b.x)) return false
  if (Math.min(p.a.y, p.b.y) - reach > Math.max(q.a.y, q.b.y)) return false
  if (Math.max(p.a.y, p.b.y) + reach < Math.min(q.a.y, q.b.y)) return false
  if (segmentsCross(p.a, p.b, q.a, q.b)) return true
  const d2 = Math.min(
    pointSegDist2(p.a, q.a, q.b),
    pointSegDist2(p.b, q.a, q.b),
    pointSegDist2(q.a, p.a, p.b),
    pointSegDist2(q.b, p.a, p.b),
  )
  return d2 <= reach * reach
}

function covers(c: Capsule, p: Pt): boolean {
  const reach = c.r + TOUCH_EPS
  return pointSegDist2(p, c.a, c.b) <= reach * reach
}

/** What copper lies under a point: a pad first, else the topmost trace. */
export function copperAt(
  b: Board,
  p: Pt,
): { kind: 'pad'; ref: string; pad: string } | { kind: 'trace'; id: string } | null {
  for (const pad of boardPads(b)) {
    if (covers(pad.shape, p)) return { kind: 'pad', ref: pad.ref, pad: pad.pad }
  }
  // A later trace is drawn on top, so it is the one a finger lands on.
  for (let i = b.traces.length - 1; i >= 0; i--) {
    const t = b.traces[i]
    if (t && traceCapsules(t).some(c => covers(c, p))) return { kind: 'trace', id: t.id }
  }
  return null
}

/** 2.0 mm when `start` touches a pad of a power net, else 1.5 mm. */
export function defaultWidth(b: Board, start: Pt): number {
  const circuit = circuitOf(b)
  if (circuit) {
    for (const pad of boardPads(b)) {
      if (pad.net && circuit.powerNets.includes(pad.net) && covers(pad.shape, start)) return 2.0
    }
  }
  return 1.5
}

interface Island {
  pads: string[]
  traces: string[]
  /** Indexes into the board's pad list, kept for the rat lines. */
  padIdx: number[]
}

function buildIslands(b: Board, pads: PadItem[]): Island[] {
  const items: Capsule[] = pads.map(p => p.shape)
  const owner: Array<string | null> = pads.map(() => null)
  for (const t of b.traces) {
    for (const c of traceCapsules(t)) {
      items.push(c)
      owner.push(t.id)
    }
  }
  const parent = items.map((_, i) => i)
  const find = (start: number): number => {
    let root = start
    while ((parent[root] ?? root) !== root) root = parent[root] ?? root
    let i = start
    while ((parent[i] ?? i) !== root) {
      const next = parent[i] ?? root
      parent[i] = root
      i = next
    }
    return root
  }
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (find(i) === find(j)) continue
      const p = items[i]
      const q = items[j]
      if (p && q && capsulesJoin(p, q)) parent[find(i)] = find(j)
    }
  }
  const byRoot = new Map<number, Island>()
  items.forEach((_, i) => {
    const root = find(i)
    let isl = byRoot.get(root)
    if (!isl) {
      isl = { pads: [], traces: [], padIdx: [] }
      byRoot.set(root, isl)
    }
    const o = owner[i]
    if (o === null || o === undefined) {
      const pad = pads[i]
      if (pad) {
        isl.pads.push(pad.key)
        isl.padIdx.push(i)
      }
    } else if (!isl.traces.includes(o)) {
      isl.traces.push(o)
    }
  })
  return [...byRoot.values()]
}

/**
 * Copper islands by geometric contact: two pieces of copper join when their
 * shapes overlap, whatever net the netlist gives them. A lone pad is an island.
 */
export function islands(b: Board): { pads: string[]; traces: string[] }[] {
  return buildIslands(b, boardPads(b)).map(i => ({ pads: i.pads, traces: i.traces }))
}

/**
 * One line for each join still missing: for every net, a spanning tree over the
 * islands that hold its pads, built from the nearest pair of that net's pads.
 */
export function ratLines(b: Board): { from: Pt; to: Pt; net: string }[] {
  const circuit = circuitOf(b)
  if (!circuit) return []
  const pads = boardPads(b)
  const all = buildIslands(b, pads)
  const lines: { from: Pt; to: Pt; net: string }[] = []
  for (const net of Object.keys(circuit.nets)) {
    // Each island's pads on this net.
    const groups = all
      .map(i => i.padIdx.map(k => pads[k]).filter((p): p is PadItem => !!p && p.net === net))
      .filter(g => g.length > 0)
    if (groups.length < 2) continue
    const joined = new Set<number>([0])
    while (joined.size < groups.length) {
      let best: { d: number; from: Pt; to: Pt; idx: number } | null = null
      for (const i of joined) {
        for (let j = 0; j < groups.length; j++) {
          if (joined.has(j)) continue
          for (const p of groups[i] ?? []) {
            for (const q of groups[j] ?? []) {
              const d = Math.hypot(p.center.x - q.center.x, p.center.y - q.center.y)
              if (!best || d < best.d) best = { d, from: p.center, to: q.center, idx: j }
            }
          }
        }
      }
      if (!best) break
      joined.add(best.idx)
      lines.push({ from: best.from, to: best.to, net })
    }
  }
  return lines
}

/** How many joins are still missing between parts on the board: one per rat line. */
export function remaining(b: Board): number {
  return ratLines(b).length
}

/**
 * How many connections are still to make, counting the pins of parts still in
 * the tray: the count the top bar shows (spec 4). Each net needs one join
 * fewer than the pieces it is in, where a piece is a copper island holding
 * its placed pads or one pin not yet on the board. An empty board therefore
 * shows every connection of the circuit, never "0 left"; once every part is
 * placed this equals `remaining`.
 */
export function connectionsToMake(b: Board): number {
  const circuit = circuitOf(b)
  if (!circuit) return 0
  const pads = boardPads(b)
  const all = buildIslands(b, pads)
  const onBoard = new Set(b.placements.map(p => p.ref))
  let n = 0
  for (const [net, members] of Object.entries(circuit.nets)) {
    const islandsOnNet = all.filter(i => i.padIdx.some(k => pads[k]?.net === net)).length
    const inTray = members.filter(m => !onBoard.has(m.slice(0, m.lastIndexOf('.')))).length
    n += Math.max(0, islandsOnNet + inTray - 1)
  }
  return n
}
