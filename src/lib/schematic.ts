/**
 * The circuit diagram, laid out once for both the screen and the print file.
 *
 * Everything here is a circuit diagram, drawn from `SchematicData`: where a
 * symbol sits is where it sits on the drawing, and says nothing about where
 * its part goes on the board. Nothing in this file reads a placement or a
 * trace, so the drawing can never lay out or route a board for the student.
 *
 * Positions come out in millimetres from the drawing's top left, y down. The
 * labels are placed by search: each part's label goes in the first spot clear
 * of every wire, symbol line, junction dot and earlier label, and further
 * still from a polarity mark, so a "+" never reads as part of a name ("+J1").
 */

import { rotPt } from './pcb'
import type { Circuit, Pt, SchematicSymbol } from './pcb'
import { CAP, DESCENT, PT, lead, textWidth, wrap } from './pdfText'

export interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}

export interface Stroke {
  pts: Pt[]
  closed: boolean
  /** Pen width, mm. */
  width: number
}

export interface SymbolDrawing {
  ref: string
  kind: SchematicSymbol['kind']
  strokes: Stroke[]
  /** Polarity marks (the + of a battery or an electrolytic), kept apart so labels can keep further off them. */
  marks: Stroke[]
  /** The symbol's own extent, marks included. */
  box: Box
  /**
   * Small pin names and numbers drawn on the symbol (a chip's pin numbers, a
   * relay's NC and NO), each at its anchor, vertically centred there.
   */
  pinText: Array<{ at: Pt; text: string; align: Align; box: Box }>
}

export type Align = 'left' | 'centre' | 'right'

export interface SchematicLabel {
  ref: string
  /** The ref first, then the value, wrapped. */
  lines: string[]
  /** The anchor x for `align`, and the first line's baseline. */
  x: number
  y: number
  align: Align
  /** The ink box of all its lines: cap height above each baseline, descender below. */
  box: Box
}

export interface SchematicLayout {
  /** Millimetres per schematic grid unit. */
  unit: number
  w: number
  h: number
  /** Label size in points, and line spacing in mm. */
  size: number
  lead: number
  wires: Stroke[]
  dots: Array<{ c: Pt; r: number }>
  symbols: SymbolDrawing[]
  labels: SchematicLabel[]
  /** Everything drawn, labels included, with a small margin: the screen's view box. */
  extent: Box
}

/** Pen width for wires and symbols, mm. */
const PEN = 0.3
/** Junction dot radius, mm. */
const DOT = 0.5
/** The least gap between a label and any ink, mm. */
export const LABEL_CLEAR = 0.4
/**
 * The least gap between two parts' labels, as a fraction of the label size in
 * points, in mm once divided by PT. A label's own lines sit 0.37 of the size
 * apart, so two labels kept 0.6 apart never read as one block ("5 mm" over "Q1").
 */
export const LABEL_SPACING = 0.6
/** The least gap between a label and a polarity mark, mm: wide enough that "+" and "J1" read apart. */
export const MARK_CLEAR = 1.0
/** Pin text size as a fraction of the label size. */
export const PIN_TEXT = 0.75

// ---------------------------------------------------------------------------
// Symbols, in their own grid units at rotation 0, matching circuits.ts's pins
// ---------------------------------------------------------------------------

interface Shape {
  lines: Pt[][]
  closed: Pt[][]
  circles: Array<{ c: Pt; r: number }>
  marks: Pt[][]
  /** Pin names, at their anchor in grid units. Only the free design symbols have any. */
  texts?: Array<{ at: Pt; text: string; align: Align }>
}

function symbolShape(kind: SchematicSymbol['kind']): Shape {
  const P = (x: number, y: number): Pt => ({ x, y })
  const leads = (a: number): Pt[][] => [[P(-2, 0), P(-a, 0)], [P(a, 0), P(2, 0)]]
  const plus = (x: number, y: number): Pt[][] => [[P(x - 0.3, y), P(x + 0.3, y)], [P(x, y - 0.3), P(x, y + 0.3)]]
  const arrow = (from: Pt, to: Pt): Pt[][] => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const l = Math.hypot(dx, dy)
    const ux = dx / l
    const uy = dy / l
    const h = 0.3
    return [
      [from, to],
      [to, P(to.x - h * (ux - uy * 0.6), to.y - h * (uy + ux * 0.6))],
      [to, P(to.x - h * (ux + uy * 0.6), to.y - h * (uy - ux * 0.6))],
    ]
  }
  const diode = { closed: [[P(-0.6, -0.6), P(-0.6, 0.6), P(0.6, 0)]], lines: [...leads(0.6), [P(0.6, -0.6), P(0.6, 0.6)]] }
  switch (kind) {
    case 'resistor':
      return { lines: leads(1), closed: [[P(-1, -0.4), P(1, -0.4), P(1, 0.4), P(-1, 0.4)]], circles: [], marks: [] }
    case 'capacitor':
      return { lines: [...leads(0.3), [P(-0.3, -0.8), P(-0.3, 0.8)], [P(0.3, -0.8), P(0.3, 0.8)]], closed: [], circles: [], marks: [] }
    case 'capacitor-polar':
      return {
        lines: [
          ...leads(0.3),
          [P(-0.3, -0.8), P(-0.3, 0.8)],
          [P(0.6, -0.8), P(0.38, -0.4), P(0.3, 0), P(0.38, 0.4), P(0.6, 0.8)],
        ],
        closed: [],
        circles: [],
        marks: plus(-0.9, -0.8),
      }
    case 'battery':
      return {
        lines: [...leads(0.3), [P(-0.3, -1), P(-0.3, 1)], [P(0.3, -0.5), P(0.3, 0.5)]],
        closed: [],
        circles: [],
        marks: plus(-0.9, -0.9),
      }
    case 'connector':
      return {
        lines: [[P(-2, 0), P(-1.35, 0)], [P(1.35, 0), P(2, 0)]],
        closed: [[P(-1.7, -0.7), P(1.7, -0.7), P(1.7, 0.7), P(-1.7, 0.7)]],
        circles: [{ c: P(-1, 0), r: 0.35 }, { c: P(1, 0), r: 0.35 }],
        marks: [],
      }
    case 'diode':
      return { ...diode, circles: [], marks: [] }
    case 'led':
      return {
        lines: [...diode.lines, ...arrow(P(0, -0.8), P(0.6, -1.5)), ...arrow(P(0.6, -0.7), P(1.2, -1.4))],
        closed: diode.closed,
        circles: [],
        marks: [],
      }
    case 'npn':
      return {
        lines: [
          [P(-2, 0), P(-0.3, 0)],
          [P(-0.3, -0.9), P(-0.3, 0.9)],
          [P(-0.3, -0.45), P(1.2, -1.4), P(2, -2)],
          [P(1.2, 1.4), P(2, 2)],
          ...arrow(P(-0.3, 0.45), P(1.2, 1.4)),
        ],
        closed: [],
        circles: [{ c: P(0.5, 0), r: 1.6 }],
        marks: [],
      }
    case 'regulator':
      return {
        lines: [[P(-3, -1), P(-2, -1)], [P(2, -1), P(3, -1)], [P(0, 1), P(0, 2)]],
        closed: [[P(-2, -2), P(2, -2), P(2, 1), P(-2, 1)]],
        circles: [],
        marks: [],
      }
    case 'pnp':
      return {
        lines: [
          [P(-2, 0), P(-0.3, 0)],
          [P(-0.3, -0.9), P(-0.3, 0.9)],
          [P(-0.3, -0.45), P(1.2, -1.4), P(2, -2)],
          [P(1.2, 1.4), P(2, 2)],
          ...arrow(P(1.2, 1.4), P(-0.15, 0.55)),
        ],
        closed: [],
        circles: [{ c: P(0.5, 0), r: 1.6 }],
        marks: [],
      }
    case 'connector3':
      return {
        lines: [[P(-2, 0.7), P(-2, 2)], [P(0, 0.7), P(0, 2)], [P(2, 0.7), P(2, 2)]],
        closed: [[P(-2.7, -0.7), P(2.7, -0.7), P(2.7, 0.7), P(-2.7, 0.7)]],
        circles: [{ c: P(-2, 0), r: 0.35 }, { c: P(0, 0), r: 0.35 }, { c: P(2, 0), r: 0.35 }],
        marks: [],
      }
    case 'dip8':
    case 'dip14': {
      const half = kind === 'dip8' ? 4 : 7
      const n = kind === 'dip8' ? 4 : 7
      const lines: Pt[][] = []
      const texts: Array<{ at: Pt; text: string; align: Align }> = []
      for (let i = 0; i < n; i++) {
        const y = -half + 1 + 2 * i
        lines.push([P(-3, y), P(-2, y)], [P(2, y), P(3, y)])
        texts.push({ at: P(-1.8, y), text: String(i + 1), align: 'left' })
        texts.push({ at: P(1.8, y), text: String(2 * n - i), align: 'right' })
      }
      const notch: Pt[] = []
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI - (Math.PI * i) / 8
        notch.push(P(0.5 * Math.cos(a), -half + 0.5 * Math.sin(a)))
      }
      lines.push(notch)
      return { lines, closed: [[P(-2, -half), P(2, -half), P(2, half), P(-2, half)]], circles: [], marks: [], texts }
    }
    case 'pushbutton':
      return {
        lines: [[P(-2, 0), P(-0.8, 0)], [P(0.8, 0), P(2, 0)], [P(-1, -0.7), P(1, -0.7)], [P(0, -0.7), P(0, -1.4)]],
        closed: [],
        circles: [{ c: P(-0.8, 0), r: 0.15 }, { c: P(0.8, 0), r: 0.15 }],
        marks: [],
      }
    case 'switch':
      return {
        lines: [[P(-2, 0), P(-0.6, 0)], [P(-0.6, 0), P(1.05, -0.8)], [P(1.2, -1), P(2, -1)], [P(1.2, 1), P(2, 1)]],
        closed: [],
        circles: [{ c: P(-0.6, 0), r: 0.15 }, { c: P(1.2, -1), r: 0.15 }, { c: P(1.2, 1), r: 0.15 }],
        marks: [],
        texts: [{ at: P(-1.5, -0.55), text: 'C', align: 'centre' }, { at: P(2.1, -1.55), text: '1', align: 'centre' }, { at: P(2.1, 1.55), text: '2', align: 'centre' }],
      }
    case 'pot':
      return {
        lines: [...leads(1), ...arrow(P(0, -2), P(0, -0.5))],
        closed: [[P(-1, -0.4), P(1, -0.4), P(1, 0.4), P(-1, 0.4)]],
        circles: [],
        marks: [],
        texts: [{ at: P(0.55, -1.6), text: 'W', align: 'left' }],
      }
    case 'relay': {
      const dashes: Pt[][] = []
      for (let x = -2.4; x < 1.3; x += 0.7) dashes.push([P(x, 0), P(Math.min(x + 0.4, 1.3), 0)])
      return {
        lines: [
          [P(-3, -2), P(-3, -1)], [P(-3, 1), P(-3, 2)],
          [P(2, 2), P(2, 0.6)], [P(2, 0.6), P(1.15, -0.85)],
          [P(1, -1), P(1, -2)], [P(0.6, -1), P(1.4, -1)],
          [P(3, -1), P(3, -2)], [P(2.6, -1), P(3.4, -1)],
          ...dashes,
        ],
        closed: [[P(-3.6, -1), P(-2.4, -1), P(-2.4, 1), P(-3.6, 1)]],
        circles: [],
        marks: [],
        texts: [
          { at: P(0.8, -2.35), text: 'NC', align: 'right' },
          { at: P(3.2, -2.35), text: 'NO', align: 'left' },
          { at: P(2.25, 1.6), text: 'COM', align: 'left' },
        ],
      }
    }
    case 'buzzer': {
      const dome: Pt[] = []
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (Math.PI * i) / 12
        dome.push(P(0.8 * Math.cos(a), 0.8 * Math.sin(a)))
      }
      return { lines: [...leads(0.8), dome], closed: [], circles: [], marks: plus(-1.3, -0.7) }
    }
    case 'speaker':
      return {
        lines: [[P(-2, 0), P(-0.8, 0)], [P(0.6, 0), P(2, 0)]],
        closed: [[P(-0.8, -0.5), P(-0.2, -0.5), P(-0.2, 0.5), P(-0.8, 0.5)], [P(-0.2, -0.5), P(0.6, -1.1), P(0.6, 1.1), P(-0.2, 0.5)]],
        circles: [],
        marks: plus(-1.4, -0.7),
      }
    case 'mic':
      return {
        lines: [...leads(0.8), [P(-0.8, -0.8), P(-0.8, 0.8)]],
        closed: [],
        circles: [{ c: P(0, 0), r: 0.8 }],
        marks: plus(-1.4, -0.7),
      }
    case 'fuse':
      return { lines: [[P(-2, 0), P(2, 0)]], closed: [[P(-1, -0.35), P(1, -0.35), P(1, 0.35), P(-1, 0.35)]], circles: [], marks: [] }
    case 'bridge':
      return {
        lines: [[P(0.3, -0.4), P(0.3, 0.4)]],
        closed: [[P(0, -2), P(2, 0), P(0, 2), P(-2, 0)], [P(-0.4, -0.4), P(-0.4, 0.4), P(0.3, 0)]],
        circles: [],
        marks: [],
        texts: [
          { at: P(0.45, -1.75), text: '~', align: 'left' },
          { at: P(0.45, 1.75), text: '~', align: 'left' },
          { at: P(1.75, -0.6), text: '+', align: 'left' },
          { at: P(-1.75, -0.6), text: '-', align: 'right' },
        ],
      }
    case 'jumper': {
      const arc: Pt[] = []
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI + (Math.PI * i) / 12
        arc.push(P(Math.cos(a), 0.7 * Math.sin(a)))
      }
      return { lines: [[P(-2, 0), P(-1, 0)], arc, [P(1, 0), P(2, 0)]], closed: [], circles: [{ c: P(-1, 0), r: 0.15 }, { c: P(1, 0), r: 0.15 }], marks: [] }
    }
  }
}

/** Points shared by three or more wire ends and pins, where a junction dot goes. */
function junctions(c: Circuit): Pt[] {
  const degree = new Map<string, { p: Pt; n: number }>()
  const add = (p: Pt, n: number): void => {
    const k = `${p.x},${p.y}`
    const d = degree.get(k) ?? { p, n: 0 }
    d.n += n
    degree.set(k, d)
  }
  for (const w of c.schematic.wires) {
    w.points.forEach((p, i) => add(p, i === 0 || i === w.points.length - 1 ? 1 : 2))
  }
  for (const s of c.schematic.symbols) for (const p of Object.values(s.pins)) add(p, 1)
  return [...degree.values()].filter(d => d.n >= 3).map(d => d.p)
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

export const grow = (b: Box, d: number): Box => ({ x0: b.x0 - d, x1: b.x1 + d, y0: b.y0 - d, y1: b.y1 + d })

export const boxesMeet = (p: Box, q: Box): boolean => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1

/** True when segment a-b reaches into the box (Liang and Barsky clipping). */
export function segHitsBox(a: Pt, b: Pt, box: Box): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const p = [-dx, dx, -dy, dy]
  const q = [a.x - box.x0, box.x1 - a.x, a.y - box.y0, box.y1 - a.y]
  let t0 = 0
  let t1 = 1
  for (let i = 0; i < 4; i++) {
    const pi = p[i] ?? 0
    const qi = q[i] ?? 0
    if (pi === 0) {
      if (qi < 0) return false
    } else {
      const r = qi / pi
      if (pi < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
    }
  }
  return true
}

/** True when a stroke's ink (its pen width included) comes within `clear` of the box. */
export function strokeHitsBox(s: Stroke, box: Box, clear: number): boolean {
  const b = grow(box, clear + s.width / 2)
  const pts = s.closed && s.pts[0] ? [...s.pts, s.pts[0]] : s.pts
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]
    const e = pts[i + 1]
    if (a && e && segHitsBox(a, e, b)) return true
  }
  return pts.length === 1 && !!pts[0] && segHitsBox(pts[0], pts[0], b)
}

function strokeBox(strokes: Stroke[]): Box {
  const ps = strokes.flatMap(s => s.pts)
  return {
    x0: Math.min(...ps.map(p => p.x)),
    x1: Math.max(...ps.map(p => p.x)),
    y0: Math.min(...ps.map(p => p.y)),
    y1: Math.max(...ps.map(p => p.y)),
  }
}

// ---------------------------------------------------------------------------
// The layout
// ---------------------------------------------------------------------------

export interface LayoutOptions {
  /** Label size, points. */
  size: number
  /** The most room the drawing may take, mm. One grid unit is at most 2.8 mm. */
  maxW: number
  maxH: number
  /** How a part's value is written: ASCII for the PDF, as authored for the screen. */
  text?: (s: string) => string
  /**
   * True on screen, where the view box grows to fit: a label may then sit past
   * the drawing's edge. In the PDF a label stays within `maxW` across and the
   * drawing's own height down, so it never runs into the note below.
   */
  spill?: boolean
}

/** Label size on screen, points (the drawing is scaled up to it on a phone). */
export const SCREEN_LABEL = 7

export function schematicLayout(c: Circuit, opts: LayoutOptions): SchematicLayout {
  const sch = c.schematic
  const unit = Math.min(2.8, opts.maxW / sch.bounds.w, opts.maxH / sch.bounds.h)
  const w = sch.bounds.w * unit
  const h = sch.bounds.h * unit
  const grid = (p: Pt): Pt => ({ x: (p.x - sch.bounds.x) * unit, y: (p.y - sch.bounds.y) * unit })
  const text = opts.text ?? ((s: string) => s)
  const size = opts.size
  const lh = lead(size)
  const cap = (size * CAP) / PT
  const desc = (size * DESCENT) / PT
  /** Pin text is smaller than a label. */
  const pinSize = size * PIN_TEXT
  const pinCap = (pinSize * CAP) / PT

  const wires: Stroke[] = sch.wires.map(wr => ({ pts: wr.points.map(grid), closed: false, width: PEN }))
  const dots = junctions(c).map(j => ({ c: grid(j), r: DOT }))

  const symbols: SymbolDrawing[] = sch.symbols.map(sym => {
    const place = (p: Pt): Pt => {
      const r = rotPt(p, sym.rot)
      return grid({ x: sym.at.x + r.x, y: sym.at.y + r.y })
    }
    const shape = symbolShape(sym.kind)
    const strokes: Stroke[] = [
      ...shape.lines.map(l => ({ pts: l.map(place), closed: false, width: PEN })),
      ...shape.closed.map(l => ({ pts: l.map(place), closed: true, width: PEN })),
      ...shape.circles.map(ci => {
        const ring: Pt[] = []
        for (let i = 0; i < 24; i++) {
          const a = (2 * Math.PI * i) / 24
          ring.push(place({ x: ci.c.x + ci.r * Math.cos(a), y: ci.c.y + ci.r * Math.sin(a) }))
        }
        return { pts: ring, closed: true, width: PEN }
      }),
    ]
    const marks = shape.marks.map(l => ({ pts: l.map(place), closed: false, width: PEN }))
    // Pin text stays upright whatever the turn: its anchor turns, its letters do not.
    const pinText = (shape.texts ?? []).map(t => {
      const a = place(t.at)
      const tw = textWidth(text(t.text), pinSize) / PT
      const align: Align = sym.rot === 180 ? (t.align === 'left' ? 'right' : t.align === 'right' ? 'left' : 'centre') : t.align
      const x0 = align === 'left' ? a.x : align === 'right' ? a.x - tw : a.x - tw / 2
      const box = { x0, x1: x0 + tw, y0: a.y - pinCap / 2, y1: a.y + pinCap / 2 }
      return { at: a, text: text(t.text), align, box }
    })
    return { ref: sym.ref, kind: sym.kind, strokes, marks, box: strokeBox([...strokes, ...marks]), pinText }
  })
  const pinBoxes = symbols.flatMap(sy => sy.pinText.map(t => t.box))

  const ink: Stroke[] = [...wires, ...symbols.flatMap(s => s.strokes)]
  const marks: Stroke[] = symbols.flatMap(s => s.marks)
  const dotBoxes = dots.map(d => ({ x0: d.c.x - d.r, x1: d.c.x + d.r, y0: d.c.y - d.r, y1: d.c.y + d.r }))
  const labels: SchematicLabel[] = []

  sch.symbols.forEach((sym, i) => {
    const drawn = symbols[i]
    if (!drawn) return
    const part = c.parts.find(p => p.ref === sym.ref)
    const upright = sym.rot === 90 || sym.rot === 270
    const wrapW = (upright || sym.kind === 'npn' ? 3.4 : 5) * unit * Math.max(1, size / 5)
    // The value wrapped to the usual width, then tighter, for a crowded spot.
    const variants = [wrapW, wrapW * 0.6].map(width => {
      const lines = [sym.ref, ...(part ? wrap(text(part.value), size, width) : [])]
      return { lines, bw: Math.max(...lines.map(l => textWidth(l, size))) / PT, bh: (lines.length - 1) * lh + cap + desc }
    })
    const B = drawn.box
    const at = grid(sym.at)

    type Side = 'right' | 'left' | 'above' | 'below' | 'right-top' | 'right-bottom' | 'left-top' | 'left-bottom'
    const order: Side[] = upright
      ? ['right', 'left', 'right-top', 'right-bottom', 'left-top', 'left-bottom', 'above', 'below']
      : sym.kind === 'npn'
        ? ['left-top', 'above', 'left-bottom', 'below', 'right', 'left']
        : ['above', 'below', 'right', 'left', 'right-top', 'left-top', 'right-bottom', 'left-bottom']
    const spot = (side: Side, g: number, bw: number, bh: number): { x0: number; y0: number; align: Align } => {
      switch (side) {
        case 'right': return { x0: B.x1 + g, y0: at.y - bh / 2, align: 'left' }
        case 'left': return { x0: B.x0 - g - bw, y0: at.y - bh / 2, align: 'right' }
        case 'right-top': return { x0: B.x1 + g, y0: B.y0, align: 'left' }
        case 'right-bottom': return { x0: B.x1 + g, y0: B.y1 - bh, align: 'left' }
        case 'left-top': return { x0: B.x0 - g - bw, y0: B.y0, align: 'right' }
        case 'left-bottom': return { x0: B.x0 - g - bw, y0: B.y1 - bh, align: 'right' }
        case 'above': return { x0: at.x - bw / 2, y0: B.y0 - g - bh, align: 'centre' }
        case 'below': return { x0: at.x - bw / 2, y0: B.y1 + g, align: 'centre' }
      }
    }
    const inRoom = (box: Box): boolean =>
      opts.spill === true ||
      (box.x0 >= LABEL_CLEAR && box.y0 >= LABEL_CLEAR && box.x1 <= opts.maxW - LABEL_CLEAR && box.y1 <= h - LABEL_CLEAR)
    const fits = (box: Box): boolean =>
      inRoom(box) &&
      !ink.some(s => strokeHitsBox(s, box, LABEL_CLEAR)) &&
      !marks.some(s => strokeHitsBox(s, box, MARK_CLEAR)) &&
      !dotBoxes.some(d => boxesMeet(grow(box, LABEL_CLEAR), d)) &&
      !pinBoxes.some(b => boxesMeet(grow(box, LABEL_CLEAR), b)) &&
      !labels.some(l => boxesMeet(grow(box, Math.max(LABEL_CLEAR, (LABEL_SPACING * size) / PT)), l.box))

    type Pick = { box: Box; align: Align; lines: string[] }
    let chosen: Pick | null = null
    let first: Pick | null = null
    search: for (const g of [0.8, 1.4, 2.2, 3.2, 4.5, 6.5]) {
      for (const v of variants) {
        for (const side of order) {
          const s = spot(side, g, v.bw, v.bh)
          const pick = { box: { x0: s.x0, x1: s.x0 + v.bw, y0: s.y0, y1: s.y0 + v.bh }, align: s.align, lines: v.lines }
          first ??= pick
          if (fits(pick.box)) {
            chosen = pick
            break search
          }
        }
      }
    }
    // Nowhere clear: the first spot, which the label tests in tests/pcb-pdf.test.ts then fail.
    const pick = chosen ?? first
    if (!pick) return
    const { box, align, lines } = pick
    const x = align === 'left' ? box.x0 : align === 'right' ? box.x1 : (box.x0 + box.x1) / 2
    labels.push({ ref: sym.ref, lines, x, y: box.y0 + cap, align, box })
  })

  const all = [{ x0: 0, x1: w, y0: 0, y1: h }, ...labels.map(l => grow(l.box, 1))]
  const extent = {
    x0: Math.min(...all.map(b => b.x0)),
    x1: Math.max(...all.map(b => b.x1)),
    y0: Math.min(...all.map(b => b.y0)),
    y1: Math.max(...all.map(b => b.y1)),
  }
  return { unit, w, h, size, lead: lh, wires, dots, symbols, labels, extent }
}
