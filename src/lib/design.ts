/**
 * A free design: a circuit the student draws themselves.
 *
 * The student adds parts from the library in src/content/pcb/library.ts, types
 * their values, and wires their pins on a schematic grid. The nets come from
 * the wires alone: two pins are joined when a chain of wires runs between
 * them, meeting only at shared points (an end, a corner, or a point where one
 * wire ends on another). Two wires that merely cross are not joined, as on any
 * schematic, and neither is a pin a wire merely runs over: a wire joins a pin
 * only by ending or turning on it, so a wire laid along a resistor can never
 * short it. `designCircuit` turns a design into an ordinary `Circuit`, so the
 * board, the check and the print file treat it exactly as a fixed circuit.
 *
 * Pure and total. Positions are whole schematic grid units, y down.
 */

import { FOOTPRINTS } from '../content/pcb/footprints'
import { PART_KINDS, partKind } from '../content/pcb/library'
import type { PartKindId } from '../content/pcb/library'
import type { Board, Circuit, PartDef, Pt, Rot, SchematicSymbol, SchematicWire } from './pcb'
import { placeSymbol } from './symbols'

/** The drawing area, grid units: every part centre and wire point stays inside. */
export const CANVAS = { w: 100, h: 64 } as const
/** The board sizes a student may pick, mm. Each sheet of the print file still fits a page. */
export const BOARD_LIMITS = { minW: 20, maxW: 160, minH: 20, maxH: 110 } as const
/** Held so the parts list always fits one printed page. */
export const MAX_PARTS = 40
export const MAX_WIRES = 300
export const MAX_WIRE_POINTS = 40
export const MAX_VALUE = 32
export const MAX_TITLE = 40

export interface DesignPart {
  ref: string
  kind: PartKindId
  value: string
  /** One of the kind's footprint choices. */
  footprint: string
  /** The symbol's centre on the schematic grid. */
  at: Pt
  rot: Rot
}

export interface DesignWire {
  id: string
  /** Two or more grid points, each step straight across or straight down. */
  points: Pt[]
}

export interface Design {
  title: string
  /** The copper board, mm. */
  board: { w: number; h: number }
  parts: DesignPart[]
  wires: DesignWire[]
}

export type DesignEdit =
  | { kind: 'add'; part: PartKindId; at: Pt }
  | { kind: 'move'; ref: string; at: Pt }
  | { kind: 'rotate'; ref: string }
  | { kind: 'value'; ref: string; value: string }
  | { kind: 'footprint'; ref: string; footprint: string }
  | { kind: 'delete'; ref: string }
  | { kind: 'wire'; points: Pt[] }
  | { kind: 'deleteWire'; id: string }
  | { kind: 'board'; w: number; h: number }
  | { kind: 'title'; title: string }

export function emptyDesign(): Design {
  return { title: '', board: { w: 60, h: 40 }, parts: [], wires: [] }
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const key = (p: Pt): string => `${p.x},${p.y}`
const same = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

/** A whole grid point inside the canvas. */
export function gridPoint(p: Pt): Pt {
  return { x: clamp(Math.round(p.x), 0, CANVAS.w) + 0, y: clamp(Math.round(p.y), 0, CANVAS.h) + 0 }
}

/** The symbol a part draws, with every pin's grid point. */
export function partSymbol(p: DesignPart): SchematicSymbol | null {
  const k = partKind(p.kind)
  return k ? placeSymbol(p.ref, k.symbol, p.at, p.rot, k.pins) : null
}

function pinPoints(p: DesignPart): Pt[] {
  const s = partSymbol(p)
  return s ? Object.values(s.pins) : []
}

/** The next free reference for a prefix: R1, R2, and so on, filling no gaps twice. */
export function nextRef(d: Design, prefix: string): string {
  const used = new Set(d.parts.map(p => p.ref))
  let n = 1
  while (used.has(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

/** True when `p` lies on segment a-b, strictly between its ends. Segments are straight across or down. */
function insideSeg(p: Pt, a: Pt, b: Pt): boolean {
  if (a.x === b.x && p.x === a.x) return p.y > Math.min(a.y, b.y) && p.y < Math.max(a.y, b.y)
  if (a.y === b.y && p.y === a.y) return p.x > Math.min(a.x, b.x) && p.x < Math.max(a.x, b.x)
  return false
}

/** Every step straight: a diagonal step gets a corner, across first. Repeats dropped. */
function orthogonal(points: Pt[]): Pt[] {
  const out: Pt[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (last && same(last, p)) continue
    if (last && last.x !== p.x && last.y !== p.y) out.push({ x: p.x, y: last.y })
    out.push({ x: p.x, y: p.y })
  }
  return out
}

/**
 * The corners between taps, chosen so the wire runs over no pin it was not
 * aimed at: from each point to the next, across then down, or down then
 * across when that way is clear and the first is not. A straight step needs
 * no corner. Used by the editor to lay what the student taps.
 */
export function squareRoute(points: Pt[], pins: Pt[]): Pt[] {
  const hits = (a: Pt, b: Pt): boolean => pins.some(p => insideSeg(p, a, b))
  const out: Pt[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (last && same(last, p)) continue
    if (last && last.x !== p.x && last.y !== p.y) {
      const across = { x: p.x, y: last.y }
      const down = { x: last.x, y: p.y }
      const pinAt = (c: Pt): boolean => pins.some(q => same(q, c))
      const bad = (c: Pt): boolean => pinAt(c) || hits(last, c) || hits(c, p)
      out.push(bad(across) && !bad(down) ? down : across)
    }
    out.push({ x: p.x, y: p.y })
  }
  return out
}

/** Adds a corner to a wire wherever `p` lies inside one of its segments, so a wire ending there joins it. */
function splitAt(points: Pt[], p: Pt): Pt[] {
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]
    const b = points[i + 1]
    if (a && b && insideSeg(p, a, b)) return [...points.slice(0, i + 1), { x: p.x, y: p.y }, ...points.slice(i + 1)]
  }
  return points
}

/**
 * Drops repeated points and straight-through corners, except a corner that is
 * also a pin or another wire's point: that is a joint and must stay.
 */
function tidy(points: Pt[], joints: Set<string>): Pt[] {
  const out: Pt[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (last && same(last, p)) continue
    out.push(p)
    while (out.length >= 3) {
      const a = out[out.length - 3]
      const m = out[out.length - 2]
      const c = out[out.length - 1]
      if (!a || !m || !c) break
      const straight = (a.x === m.x && m.x === c.x) || (a.y === m.y && m.y === c.y)
      // Only a corner that runs on in the same direction; a wire doubling back keeps it.
      const onward = straight && (Math.sign(m.x - a.x) === Math.sign(c.x - m.x)) && (Math.sign(m.y - a.y) === Math.sign(c.y - m.y))
      if (onward && !joints.has(key(m))) out.splice(out.length - 2, 1)
      else break
    }
  }
  return out
}

function nextWireId(wires: DesignWire[]): string {
  let n = 0
  for (const w of wires) {
    const m = /^w(\d+)$/.exec(w.id)
    if (m) n = Math.max(n, Number(m[1]))
  }
  return `w${n + 1}`
}

/** Every pin and every wire point of a design except one wire's, keyed. */
function jointsOf(d: Design, exceptWire?: string): Set<string> {
  const s = new Set<string>()
  for (const p of d.parts) for (const q of pinPoints(p)) s.add(key(q))
  for (const w of d.wires) if (w.id !== exceptWire) for (const q of w.points) s.add(key(q))
  return s
}

/**
 * Wires stay on a part's pins when it moves or turns. A wire end that sat on a
 * pin moves with it, and gets a corner so every step stays straight. The rest
 * of the wire stays put, so no other joint is pulled away.
 */
function follow(d: Design, wires: DesignWire[], from: Pt[], to: Pt[]): DesignWire[] {
  const moved = new Map<string, Pt>()
  from.forEach((p, i) => {
    const q = to[i]
    if (q) moved.set(key(p), q)
  })
  return wires.map(w => {
    let pts = w.points
    const first = pts[0]
    const last = pts[pts.length - 1]
    const newFirst = first ? moved.get(key(first)) : undefined
    const newLast = last ? moved.get(key(last)) : undefined
    if (!newFirst && !newLast) return w
    pts = pts.slice()
    if (newLast) pts = orthogonal([...pts.slice(0, -1), newLast])
    if (newFirst) pts = orthogonal([newFirst, ...pts.slice(1)].reverse()).reverse()
    pts = tidy(pts, jointsOf(d, w.id))
    return { ...w, points: pts.length >= 2 ? pts : w.points }
  })
}

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

/**
 * Where a new part goes: the nearest whole grid point to `hint` where none of
 * its pins lands on another part's pin or a wire, and its pins keep two grid
 * units from every other part's. Falls back to `hint` on a full canvas.
 */
export function freeSpot(d: Design, kindId: PartKindId, hint: Pt): Pt {
  const k = partKind(kindId)
  const start = gridPoint(hint)
  if (!k) return start
  const taken = new Set<string>()
  const near: Pt[] = []
  for (const p of d.parts) for (const q of pinPoints(p)) near.push(q)
  for (const w of d.wires) for (const q of w.points) taken.add(key(q))
  const fits = (at: Pt): boolean => {
    const pins = pinPoints({ ref: 'X1', kind: kindId, value: '', footprint: k.footprints[0]?.id ?? '', at, rot: 0 })
    return pins.every(p =>
      p.x >= 0 && p.x <= CANVAS.w && p.y >= 0 && p.y <= CANVAS.h &&
      !taken.has(key(p)) &&
      near.every(q => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) >= 3))
  }
  for (let r = 0; r <= 40; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
        const at = gridPoint({ x: start.x + dx, y: start.y + dy })
        if (fits(at)) return at
      }
    }
  }
  return start
}

const cleanText = (s: string, max: number): string =>
  // No control characters, and never longer than the field allows.
  [...s.replace(/[\u0000-\u001f\u007f]/g, '')].slice(0, max).join('')

/** Applies one edit. Pure: an edit that changes nothing returns the same design. */
export function applyDesignEdit(d: Design, e: DesignEdit): Design {
  switch (e.kind) {
    case 'add': {
      const k = partKind(e.part)
      const fp = k?.footprints[0]
      if (!k || !fp || d.parts.length >= MAX_PARTS) return d
      const part: DesignPart = { ref: nextRef(d, k.prefix), kind: k.id, value: k.value, footprint: fp.id, at: gridPoint(e.at), rot: 0 }
      return { ...d, parts: [...d.parts, part] }
    }
    case 'move':
    case 'rotate': {
      const part = d.parts.find(p => p.ref === e.ref)
      if (!part) return d
      const next: DesignPart = e.kind === 'move'
        ? { ...part, at: gridPoint(e.at) }
        : { ...part, rot: ((part.rot + 90) % 360) as Rot }
      if (same(next.at, part.at) && next.rot === part.rot) return d
      const parts = d.parts.map(p => (p.ref === e.ref ? next : p))
      return { ...d, parts, wires: follow({ ...d, parts }, d.wires, pinPoints(part), pinPoints(next)) }
    }
    case 'value': {
      const part = d.parts.find(p => p.ref === e.ref)
      const value = cleanText(e.value, MAX_VALUE)
      if (!part || part.value === value) return d
      return { ...d, parts: d.parts.map(p => (p.ref === e.ref ? { ...p, value } : p)) }
    }
    case 'footprint': {
      const part = d.parts.find(p => p.ref === e.ref)
      const ok = part && partKind(part.kind)?.footprints.some(f => f.id === e.footprint)
      if (!part || !ok || part.footprint === e.footprint) return d
      return { ...d, parts: d.parts.map(p => (p.ref === e.ref ? { ...p, footprint: e.footprint } : p)) }
    }
    case 'delete': {
      if (!d.parts.some(p => p.ref === e.ref)) return d
      return { ...d, parts: d.parts.filter(p => p.ref !== e.ref) }
    }
    case 'wire': {
      if (d.wires.length >= MAX_WIRES) return d
      let pts = orthogonal(e.points.map(gridPoint))
      if (pts.length < 2 || pts.length > MAX_WIRE_POINTS) return d
      // A new wire ending inside another wire joins it there, and a wire that
      // already ends inside the new one joins it too.
      const ends = [pts[0], pts[pts.length - 1]].filter((p): p is Pt => !!p)
      let wires = d.wires.map(w => {
        let wp = w.points
        for (const p of ends) wp = splitAt(wp, p)
        return wp === w.points ? w : { ...w, points: wp }
      })
      for (const w of wires) {
        for (const p of [w.points[0], w.points[w.points.length - 1]]) if (p) pts = splitAt(pts, p)
      }
      const joints = jointsOf({ ...d, wires })
      pts = tidy(pts, joints)
      if (pts.length < 2) return d
      wires = [...wires, { id: nextWireId(d.wires), points: pts }]
      return { ...d, wires }
    }
    case 'deleteWire': {
      if (!d.wires.some(w => w.id === e.id)) return d
      return { ...d, wires: d.wires.filter(w => w.id !== e.id) }
    }
    case 'board': {
      if (!Number.isFinite(e.w) || !Number.isFinite(e.h)) return d
      const w = clamp(Math.round(e.w), BOARD_LIMITS.minW, BOARD_LIMITS.maxW)
      const h = clamp(Math.round(e.h), BOARD_LIMITS.minH, BOARD_LIMITS.maxH)
      if (w === d.board.w && h === d.board.h) return d
      return { ...d, board: { w, h } }
    }
    case 'title': {
      const title = cleanText(e.title, MAX_TITLE)
      return title === d.title ? d : { ...d, title }
    }
  }
}

/**
 * A design edit on a free board. A part taken out of the design comes off the
 * board too; the copper stays, for the student to clear. Any change clears the
 * pass, as every board edit does.
 */
export function editDesign(b: Board, e: DesignEdit): Board {
  if (b.circuit !== 'free' || !b.design) return b
  const design = applyDesignEdit(b.design, e)
  if (design === b.design) return b
  const refs = new Set(design.parts.map(p => p.ref))
  return { ...b, design, placements: b.placements.filter(p => refs.has(p.ref)), passed: false }
}

// ---------------------------------------------------------------------------
// The circuit a design defines
// ---------------------------------------------------------------------------

/** Kinds whose every pin carries the supply, and the pins of others that do. */
const POWER_KINDS = new Set<PartKindId>(['battery', 'terminal-2', 'terminal-3', 'reg-78', 'reg-79', 'fuse'])
const POWER_PINS: Partial<Record<PartKindId, string[]>> = { bridge: ['+', '-'] }

const circuits = new WeakMap<Design, Circuit>()

/**
 * The design as a circuit. Nets are named N1, N2 and so on in the order their
 * first pin is drawn; a pin wired to nothing is on no net. A net that touches a
 * supply part's pin gets the wide default trace. Cached per design object, and
 * designs are never mutated, so a cached circuit is always current.
 */
export function designCircuit(d: Design): Circuit {
  const cached = circuits.get(d)
  if (cached) return cached

  const symbols: SchematicSymbol[] = []
  for (const p of d.parts) {
    const s = partSymbol(p)
    if (s) symbols.push(s)
  }

  // Union of every point a wire passes through as a vertex, and every pin.
  const parent = new Map<string, string>()
  const find = (k: string): string => {
    let r = k
    while ((parent.get(r) ?? r) !== r) r = parent.get(r) ?? r
    let c = k
    while ((parent.get(c) ?? c) !== r) {
      const nx = parent.get(c) ?? c
      parent.set(c, r)
      c = nx
    }
    return r
  }
  const union = (a: string, b: string): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(ra, rb)
  }
  for (const w of d.wires) {
    for (let i = 1; i < w.points.length; i++) {
      const a = w.points[i - 1]
      const b = w.points[i]
      if (a && b) union(key(a), key(b))
    }
  }

  // Pins grouped by what they are wired to, in drawing order.
  const groups = new Map<string, string[]>()
  const order: string[] = []
  const power = new Set<string>()
  for (const s of symbols) {
    const part = d.parts.find(p => p.ref === s.ref)
    for (const [pin, at] of Object.entries(s.pins)) {
      const root = find(key(at))
      if (!groups.has(root)) {
        groups.set(root, [])
        order.push(root)
      }
      groups.get(root)?.push(`${s.ref}.${pin}`)
      if (part && (POWER_KINDS.has(part.kind) || POWER_PINS[part.kind]?.includes(pin))) power.add(root)
    }
  }
  const nets: Record<string, string[]> = {}
  const netOfRoot = new Map<string, string>()
  const powerNets: string[] = []
  let n = 0
  for (const root of order) {
    const members = groups.get(root) ?? []
    if (members.length < 2) continue
    const name = `N${++n}`
    nets[name] = members
    netOfRoot.set(root, name)
    if (power.has(root)) powerNets.push(name)
  }

  const wires: SchematicWire[] = d.wires.map(w => {
    const first = w.points[0]
    return { net: first ? netOfRoot.get(find(key(first))) ?? '' : '', points: w.points.map(p => ({ x: p.x, y: p.y })) }
  })

  const parts: PartDef[] = d.parts.map(p => ({
    ref: p.ref,
    value: p.value,
    footprint: p.footprint,
    describe: partKind(p.kind)?.describe ?? '',
  }))

  const pts = [...symbols.flatMap(s => Object.values(s.pins)), ...wires.flatMap(w => w.points)]
  const margin = 3
  const bounds = pts.length === 0
    ? { x: 0, y: 0, w: 30, h: 20 }
    : (() => {
        const xs = pts.map(p => p.x)
        const ys = pts.map(p => p.y)
        const x = Math.min(...xs) - margin
        const y = Math.min(...ys) - margin
        return { x, y, w: Math.max(...xs) + margin - x, h: Math.max(...ys) + margin - y }
      })()

  const c: Circuit = {
    id: 'free',
    title: d.title.trim() || 'Free design',
    board: { w: d.board.w, h: d.board.h },
    parts,
    nets,
    powerNets,
    schematic: { bounds, symbols, wires },
  }
  circuits.set(d, c)
  return c
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function readGrid(v: unknown): Pt | null {
  if (!isRecord(v)) return null
  const { x, y } = v
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null
  return gridPoint({ x, y })
}

/**
 * Whatever came out of storage, made into a design that is safe to draw. Total:
 * it never throws. Unknown kinds, repeated or malformed refs and broken wires
 * are dropped; a footprint the kind does not offer falls back to its first.
 */
export function restoreDesign(raw: unknown): Design {
  const d = emptyDesign()
  try {
    if (!isRecord(raw)) return d
    if (typeof raw.title === 'string') d.title = cleanText(raw.title, MAX_TITLE)
    if (isRecord(raw.board)) {
      const { w, h } = raw.board
      if (typeof w === 'number' && typeof h === 'number') {
        d.board = applyDesignEdit(d, { kind: 'board', w, h }).board
      }
    }
    if (Array.isArray(raw.parts)) {
      const seen = new Set<string>()
      for (const item of raw.parts as unknown[]) {
        if (d.parts.length >= MAX_PARTS) break
        if (!isRecord(item)) continue
        const { ref, kind, value, footprint, rot } = item
        const k = typeof kind === 'string' ? PART_KINDS.find(x => x.id === kind) : undefined
        if (!k || typeof ref !== 'string' || !/^[A-Z]{1,3}\d{1,3}$/.test(ref) || seen.has(ref)) continue
        if (rot !== 0 && rot !== 90 && rot !== 180 && rot !== 270) continue
        const at = readGrid(item.at)
        if (!at) continue
        const fp = typeof footprint === 'string' && k.footprints.some(f => f.id === footprint) && FOOTPRINTS[footprint]
          ? footprint
          : k.footprints[0]?.id
        if (!fp) continue
        seen.add(ref)
        d.parts.push({ ref, kind: k.id, value: typeof value === 'string' ? cleanText(value, MAX_VALUE) : k.value, footprint: fp, at, rot })
      }
    }
    if (Array.isArray(raw.wires)) {
      const seen = new Set<string>()
      for (const item of raw.wires as unknown[]) {
        if (d.wires.length >= MAX_WIRES) break
        if (!isRecord(item) || typeof item.id !== 'string' || seen.has(item.id) || !Array.isArray(item.points)) continue
        const pts = (item.points as unknown[]).map(readGrid)
        if (!pts.every((p): p is Pt => p !== null)) continue
        const clean = orthogonal(pts)
        if (clean.length < 2 || clean.length > MAX_WIRE_POINTS) continue
        seen.add(item.id)
        d.wires.push({ id: item.id, points: clean })
      }
    }
    return d
  } catch {
    return emptyDesign()
  }
}
