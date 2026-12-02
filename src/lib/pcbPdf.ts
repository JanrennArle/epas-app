/**
 * The print file: a true-scale, pure ASCII PDF of a board that passed the check.
 *
 * Students print this and etch it, so two things are load-bearing. The scale:
 * one millimetre is exactly 72 / 25.4 points, and a 50 mm bar on every page
 * lets the student catch a printer that scaled the page. And the direction,
 * spec 6.2: the toner sheet is the copper exactly as the editor shows it (the
 * component side), the marker sheet is its mirror image, and the placement
 * sheet is the component side unmirrored. The copper code text is drawn
 * mirrored on the board, so it reads backwards on the toner sheet and normally
 * on the marker sheet and on the finished copper.
 *
 * The file is built here with no library and no fetched asset: one standard
 * Helvetica font, uncompressed content streams, and only ASCII bytes, so the
 * APK can hand it to its text-based `saveNative` unchanged. Each sheet is
 * wrapped in a marked-content section (`/Toner BMC` ... `EMC`) so the tests can
 * read it back.
 */

import { circuitOf } from './pcb'
import { FOOTPRINTS } from '../content/pcb/footprints'
import { boardPads, rotPt } from './pcb'
import type { Board, Circuit, Footprint, Pt } from './pcb'
import { CODE_TEXT, TEXT_ZONE, checkBoard } from './pcbCheck'
import { CAP, DESCENT, PT, ascii, asciiLoose, fitText, lead, textWidth, wrap } from './pdfText'
import { PIN_TEXT, boxesMeet, grow, schematicLayout, strokeHitsBox } from './schematic'
import type { Align, Box, Stroke } from './schematic'
import { resistorBands } from './samples'
import { textStrokes } from './strokeFont'

// ---------------------------------------------------------------------------
// Page geometry
// ---------------------------------------------------------------------------

const PAGE_W = 612
const PAGE_H = 792
/** Everything is drawn inside this, in millimetres, centred on the page. */
const SAFE_W = 200
const SAFE_H = 270
/**
 * Drawing starts half a millimetre inside the safe area, so a stroke along the
 * edge of the drawing area keeps its whole width inside the safe area.
 */
const INSET = 0.5
const AREA_W = SAFE_W - 2 * INSET
const AREA_H = SAFE_H - 2 * INSET
const AREA_X = (PAGE_W / PT - SAFE_W) / 2 + INSET
const AREA_Y = (PAGE_H / PT - SAFE_H) / 2 + INSET
/** Spec correction 3: the print file is one page or two, never more. */
const MAX_PAGES = 2
/** A free design can be far bigger than any fixed circuit, so it may take up to four pages. */
export const FREE_MAX_PAGES = 4

/** The white centre mark on every copper pad, which guides the drill bit. */
const DRILL_DOT = 0.6
/** Where the first sheet starts on each page, below the header and the bar. */
const BODY_TOP = 30
const BLOCK_GAP = 6

export { textWidth }

function pdfString(s: string): string {
  return `(${s.replace(/[\\()]/g, m => `\\${m}`)})`
}

// ---------------------------------------------------------------------------
// The content stream of one page. Coordinates are millimetres from the top
// left of the drawing area, y down; `pt` turns them into PDF points.
// ---------------------------------------------------------------------------

const num = (n: number): string => String(Math.round(n * 1000) / 1000 + 0)

function pt(p: Pt): string {
  return `${num((AREA_X + p.x) * PT)} ${num(PAGE_H - (AREA_Y + p.y) * PT)}`
}

/** A circle as four Bezier arcs: the start point and twelve control and end points. */
function circlePts(c: Pt, r: number): Pt[] {
  const k = 0.5522847498 * r
  return [
    { x: c.x + r, y: c.y },
    { x: c.x + r, y: c.y + k }, { x: c.x + k, y: c.y + r }, { x: c.x, y: c.y + r },
    { x: c.x - k, y: c.y + r }, { x: c.x - r, y: c.y + k }, { x: c.x - r, y: c.y },
    { x: c.x - r, y: c.y - k }, { x: c.x - k, y: c.y - r }, { x: c.x, y: c.y - r },
    { x: c.x + k, y: c.y - r }, { x: c.x + r, y: c.y - k }, { x: c.x + r, y: c.y },
  ]
}

class Sheet {
  readonly ops: string[] = ['1 J 1 j 0 g 0 G']

  begin(tag: string): void {
    this.ops.push(`/${tag} BMC`)
  }

  end(): void {
    this.ops.push('EMC')
  }

  width(mm: number): void {
    this.ops.push(`${num(mm * PT)} w`)
  }

  /** Fill grey level: 0 black, 1 white. */
  fillGrey(g: number): void {
    this.ops.push(`${num(g)} g`)
  }

  line(pts: Pt[], closed = false): void {
    const [first, ...rest] = pts
    if (!first) return
    const parts = [`${pt(first)} m`, ...rest.map(p => `${pt(p)} l`)]
    if (closed) parts.push('h')
    this.ops.push(`${parts.join(' ')} S`)
  }

  /** A filled circle, its points first passed through `map` (so a mirror maps them too). */
  disc(c: Pt, r: number, map: (p: Pt) => Pt = p => p): void {
    const ps = circlePts(c, r).map(map)
    const [first, ...rest] = ps
    if (!first) return
    const curves: string[] = []
    for (let i = 0; i + 2 < rest.length; i += 3) {
      const a = rest[i]
      const b = rest[i + 1]
      const e = rest[i + 2]
      if (a && b && e) curves.push(`${pt(a)} ${pt(b)} ${pt(e)} c`)
    }
    this.ops.push(`${pt(first)} m ${curves.join(' ')} h f`)
  }

  /** A filled rectangle, top left corner `at`. */
  rect(at: Pt, w: number, h: number): void {
    this.ops.push(`${pt({ x: at.x, y: at.y + h })} ${num(w * PT)} ${num(h * PT)} re f`)
  }

  /** One line of text. `y` is the baseline. */
  text(x: number, y: number, size: number, s: string, align: Align = 'left'): void {
    const w = textWidth(s, size) / PT
    const x0 = align === 'left' ? x : align === 'centre' ? x - w / 2 : x - w
    this.ops.push(`BT /F1 ${num(size)} Tf 1 0 0 1 ${pt({ x: x0, y })} Tm ${pdfString(s)} Tj ET`)
  }

  /** Wrapped lines starting with the first baseline at `y`. Returns the height used. */
  para(x: number, y: number, size: number, lines: string[]): number {
    lines.forEach((l, i) => this.text(x, y + i * lead(size), size, l))
    return lines.length * lead(size)
  }
}

// ---------------------------------------------------------------------------
// Copper
// ---------------------------------------------------------------------------

/**
 * The code text on the copper: the last six characters of `code`, in the
 * corner the check keeps clear, drawn as the editor sees the board from the
 * component side. That is mirrored, so it reads correctly on the copper.
 */
export function copperText(b: Board, code: string): Pt[][] {
  const circuit = circuitOf(b)
  if (!circuit) return []
  const z = TEXT_ZONE(circuit)
  const t = CODE_TEXT
  const inset = t.margin + t.stroke / 2
  const plain = textStrokes(code.slice(-t.chars), { x: z.x + inset, y: z.y + inset }, t.height)
  const cx = z.x + z.w / 2
  return plain.map(s => s.map(p => ({ x: 2 * cx - p.x, y: p.y })))
}

/**
 * The copper layer, black on white, with a white centre mark on each pad.
 * `map` takes a board point to the sheet: the identity plus an offset for the
 * toner sheet, a mirror for the marker sheet. Every point, Bezier control
 * points included, goes through it, so the two sheets are exact mirrors.
 */
function drawCopper(s: Sheet, b: Board, c: Circuit, code: string, map: (p: Pt) => Pt): void {
  const { w: W, h: H } = c.board
  s.width(0.2)
  s.line([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }].map(map), true)
  for (const t of b.traces) {
    s.width(t.width)
    s.line(t.points.map(map))
  }
  const pads = boardPads(b)
  for (const p of pads) {
    const { a, b: e, r } = p.shape
    if (a.x === e.x && a.y === e.y) {
      s.disc(a, r, map)
    } else {
      // An oval pad is a round-capped stroke along its long axis.
      s.width(2 * r)
      s.line([a, e].map(map))
    }
  }
  s.begin('CodeText')
  s.width(CODE_TEXT.stroke)
  for (const stroke of copperText(b, code)) s.line(stroke.map(map))
  s.end()
  s.fillGrey(1)
  for (const p of pads) s.disc(p.center, DRILL_DOT / 2, map)
  s.fillGrey(0)
}

// ---------------------------------------------------------------------------
// Parts: what each one is, its colour code and its drill
// ---------------------------------------------------------------------------

const PART_TYPE: Record<string, string> = {
  'axial-400': 'Resistor',
  'axial-600': 'Resistor, 1 W',
  'jumper-400': 'Wire link',
  'jumper-600': 'Wire link',
  'jumper-800': 'Wire link',
  'terminal-3': 'Screw terminal',
  'to220-gio': 'Voltage regulator',
  'dip-8': 'Chip, DIP-8',
  'dip-14': 'Chip, DIP-14',
  'tact-2': 'Push button',
  'spdt-3': 'Slide switch',
  'pot-3': 'Potentiometer',
  'relay-5': 'Relay',
  'buzzer-12': 'Buzzer',
  'fuse-5x20': 'Fuse holder',
  'bridge-4': 'Bridge rectifier',
  'diode-400': 'Rectifier diode',
  'radial-5.0': 'Electrolytic capacitor',
  'radial-2.54': 'Electrolytic capacitor',
  'disc-5.08': 'Ceramic capacitor',
  'led-5mm': 'LED',
  'to92-ebc': 'NPN transistor',
  'to220-igo': 'Voltage regulator',
  'terminal-2': 'Screw terminal',
  'wire-pads-2': 'Wire pads',
}

/**
 * "yellow, violet, brown, gold" for a resistor's value, or "" for any other
 * part. A power rating after the value ("10 Ω 1 W", "1 kΩ ¼ W") is allowed and
 * does not change the bands.
 */
function colourCode(footprint: string, value: string, typed = false): string {
  if (footprint !== 'axial-400' && footprint !== 'axial-600') return ''
  if (typed) {
    // A free design's value is whatever the student typed: read it if it can
    // be read, and leave the bands blank rather than refuse the print.
    const ohms = readOhms(value)
    if (ohms === null) return ''
    try {
      return resistorBands(ohms, 0.05).join(', ')
    } catch {
      return ''
    }
  }
  const m = /^(\d+(?:\.\d+)?)\s*(k|M)?Ω(?:\s+(?:¼|½|\d+)\s*W)?$/.exec(value.trim())
  if (!m) throw new Error(`Cannot read a resistor value: ${value}`)
  const ohms = Number(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'M' ? 1e6 : 1)
  return resistorBands(ohms, 0.05).join(', ')
}

/**
 * A resistance typed the usual ways: "4.7k", "4k7", "4.7 kΩ", "470R", "470 ohm",
 * "2M2", with or without a power rating after it. Null for anything else.
 */
export function readOhms(value: string): number | null {
  const v = value.trim().replace(/\s+(?:\d+(?:\.\d+)?|¼|½|1\/4|1\/2)\s*W$/i, '').replace(/\s+/g, '').replace(/(ohms?|Ω)$/i, '')
  const mult = (u: string | undefined): number => (u === undefined || /r/i.test(u) ? 1 : /k/i.test(u) ? 1e3 : 1e6)
  let m = /^(\d+(?:\.\d+)?)([RkKM])?$/.exec(v)
  if (m) return Number(m[1]) * mult(m[2])
  m = /^(\d+)([RkKM])(\d+)$/.exec(v)
  if (m) return Number(`${m[1]}.${m[3]}`) * mult(m[2])
  return null
}

const mmText = (n: number): string => `${n.toFixed(1)} mm`

function drillsOf(fp: Footprint): number[] {
  return [...new Set(fp.pads.map(p => p.drill))].sort((p, q) => p - q)
}

interface DrillGroup {
  size: number
  refs: string[]
  holes: number
}

function drillGroups(c: Circuit): DrillGroup[] {
  const groups = new Map<number, DrillGroup>()
  for (const part of c.parts) {
    const fp = FOOTPRINTS[part.footprint]
    if (!fp) continue
    for (const pad of fp.pads) {
      const g = groups.get(pad.drill) ?? { size: pad.drill, refs: [], holes: 0 }
      if (!g.refs.includes(part.ref)) g.refs.push(part.ref)
      g.holes++
      groups.set(pad.drill, g)
    }
  }
  return [...groups.values()].sort((p, q) => p.size - q.size)
}

// ---------------------------------------------------------------------------
// Sheets as blocks: each knows its height, so the pages can be filled in order
// ---------------------------------------------------------------------------

interface Block {
  height: number
  draw: (s: Sheet, y: number) => void
}

const TITLE = 10
const BODY = 8

function title(s: Sheet, y: number, text: string): void {
  s.text(0, y + 3.6, TITLE, text)
}

function copperBlock(b: Board, c: Circuit, code: string): Block {
  const colW = (AREA_W - BLOCK_GAP) / 2
  const { w: W, h: H } = c.board
  const captions = {
    toner: wrap(
      'For toner transfer: laser print on glossy paper, iron this side down. The code in the corner reads backwards here; that is correct.',
      BODY, colW,
    ),
    marker: wrap('For marker: lay this on the copper side and trace it. The code in the corner reads normally here.', BODY, colW),
  }
  const capH = Math.max(captions.toner.length, captions.marker.length) * lead(BODY)
  const top = 7
  return {
    height: top + H + 4 + capH,
    draw: (s, y) => {
      const columns = [
        { x: 0, tag: 'Toner', name: 'Sheet 1: toner transfer', lines: captions.toner, mirror: false },
        { x: colW + BLOCK_GAP, tag: 'Marker', name: 'Sheet 2: marker', lines: captions.marker, mirror: true },
      ]
      for (const col of columns) {
        s.text(col.x, y + 3.6, TITLE, col.name)
        const left = col.x + (colW - W) / 2
        const map = col.mirror
          ? (p: Pt): Pt => ({ x: left + W - p.x, y: y + top + p.y })
          : (p: Pt): Pt => ({ x: left + p.x, y: y + top + p.y })
        s.begin(col.tag)
        drawCopper(s, b, c, code, map)
        s.end()
        s.para(col.x, y + top + H + 4 + 2.8, BODY, col.lines)
      }
    },
  }
}

/** A placed part: where it is and how it turns its own coordinates onto the board. */
interface Placed {
  ref: string
  fp: Footprint
  world: (p: Pt) => Pt
}

/** The polarity mark's strokes in the footprint's own coordinates, with their pen width. */
function polarityStrokes(fp: Footprint): Array<{ pts: Pt[]; width: number }> {
  const pol = fp.polarity
  if (!pol) return []
  const at = pol.at
  if (pol.kind === 'plus') {
    return [
      { pts: [{ x: at.x - 0.6, y: at.y }, { x: at.x + 0.6, y: at.y }], width: 0.25 },
      { pts: [{ x: at.x, y: at.y - 0.6 }, { x: at.x, y: at.y + 0.6 }], width: 0.25 },
    ]
  }
  if (pol.kind === 'band') return [{ pts: [{ x: at.x, y: at.y - 1.2 }, { x: at.x, y: at.y + 1.2 }], width: 0.6 }]
  if (pol.kind === 'dot') {
    // A small filled ring: a closed octagon drawn with a pen as wide as its radius.
    const ring: Pt[] = []
    for (let i = 0; i <= 8; i++) ring.push({ x: at.x + 0.25 * Math.cos((Math.PI * i) / 4), y: at.y + 0.25 * Math.sin((Math.PI * i) / 4) })
    return [{ pts: ring, width: 0.5 }]
  }
  // A flat face or the tab: a thick line through the mark, across the line
  // from the pads' centre to it.
  const n = fp.pads.length
  const cx = fp.pads.reduce((t, p) => t + p.x, 0) / n
  const cy = fp.pads.reduce((t, p) => t + p.y, 0) / n
  const dx = at.x - cx
  const dy = at.y - cy
  const len = Math.hypot(dx, dy) || 1
  const half = pol.kind === 'tab' ? 4 : 1.2
  const ux = (-dy / len) * half
  const uy = (dx / len) * half
  return [{ pts: [{ x: at.x - ux, y: at.y - uy }, { x: at.x + ux, y: at.y + uy }], width: 0.6 }]
}

/** Placement labels' gap to outlines, pads and each other, and the wider gap to a polarity mark, mm. */
const PLACE_CLEAR = 0.3
const PLACE_MARK_CLEAR = 1.0

/** A part's label on the placement sheet: the point it is centred on and its ink box, or null when it had no room. */
export interface PlacedLabel {
  ref: string
  at: Pt | null
  box: Box | null
}

/** The placement sheet's label size, points. */
const PLACE_LABEL = 5

/** The parts of a board as the placement sheet draws them. */
function placedParts(b: Board, c: Circuit): Placed[] {
  return b.placements.flatMap(pl => {
    const part = c.parts.find(p => p.ref === pl.ref)
    const fp = part ? FOOTPRINTS[part.footprint] : undefined
    if (!fp) return []
    const world = (p: Pt): Pt => {
      const r = rotPt(p, pl.rot)
      return { x: pl.at.x + r.x, y: pl.at.y + r.y }
    }
    return [{ ref: pl.ref, fp, world }]
  })
}

/** Every polarity mark on the placement sheet, on the board, with its pen width. */
export function polarityMarks(b: Board): Stroke[] {
  const c = circuitOf(b)
  if (!c) return []
  return placedParts(b, c).flatMap(p => polarityStrokes(p.fp).map(m => ({ pts: m.pts.map(p.world), closed: false, width: m.width })))
}

/**
 * Where each part's label goes on the placement sheet, in board millimetres.
 * The sheet is drawn from the student's own board, so a crowded board must
 * still never print one label over another. In order of preference:
 *
 * 1. the spot nearest the middle of its pins, inside the board and clear of
 *    every pad, outline, other label and, by a wider gap, every polarity mark
 *    (so a "+" never reads as part of a name), and outside every other part's
 *    outline;
 * 2. the same, but allowed inside another part's body, still clear of its lines;
 * 3. anywhere on the board clear of every other label, pad and polarity
 *    mark, even over an outline;
 * 4. no room at all: `at` is null, the label is left off the drawing, and the
 *    sheet's legend names the part and where its first pin is instead.
 *
 * No rule ever lets a label meet another label, a pad or a polarity mark.
 */
export function placementLabels(b: Board, size = PLACE_LABEL): PlacedLabel[] {
  const c = circuitOf(b)
  if (!c) return []
  const parts = placedParts(b, c)
  const pads = boardPads(b)
  const ink: Stroke[] = []
  const marks: Stroke[] = []
  const bodies: Array<{ ref: string; box: Box }> = []
  for (const p of parts) {
    const outline = p.fp.outline.map(poly => ({ pts: poly.map(p.world), closed: false, width: 0.2 }))
    ink.push(...outline)
    for (const m of polarityStrokes(p.fp)) marks.push({ pts: m.pts.map(p.world), closed: false, width: m.width })
    const ps = outline.flatMap(o => o.pts)
    bodies.push({
      ref: p.ref,
      box: { x0: Math.min(...ps.map(q => q.x)), x1: Math.max(...ps.map(q => q.x)), y0: Math.min(...ps.map(q => q.y)), y1: Math.max(...ps.map(q => q.y)) },
    })
  }
  const padBoxes: Box[] = pads.map(p => {
    const { a, b: e, r } = p.shape
    return { x0: Math.min(a.x, e.x) - r, x1: Math.max(a.x, e.x) + r, y0: Math.min(a.y, e.y) - r, y1: Math.max(a.y, e.y) + r }
  })
  const taken: Box[] = []
  const out: PlacedLabel[] = []
  const cap = (size * CAP) / PT
  const desc = (size * DESCENT) / PT
  const near: Pt[] = []
  for (let dy = -12; dy <= 12; dy += 0.5) for (let dx = -12; dx <= 12; dx += 0.5) near.push({ x: dx, y: dy })
  near.sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y))
  for (const p of parts) {
    const w = textWidth(p.ref, size) / PT
    const n = p.fp.pads.length
    const centre = p.world({ x: p.fp.pads.reduce((t, q) => t + q.x, 0) / n, y: p.fp.pads.reduce((t, q) => t + q.y, 0) / n })
    // The ink of the label: the baseline sits cap / 2 below the spot.
    const boxAt = (q: Pt): Box => ({ x0: q.x - w / 2, x1: q.x + w / 2, y0: q.y - cap / 2, y1: q.y + cap / 2 + desc })
    const fits = (box: Box, level: 1 | 2 | 3): boolean => {
      const around = grow(box, PLACE_CLEAR)
      if (around.x0 < 0.5 || around.y0 < 0.5 || around.x1 > c.board.w - 0.5 || around.y1 > c.board.h - 0.5) return false
      if (taken.some(q => boxesMeet(around, q))) return false
      // Never on a drill dot or a polarity mark, at any level: students drill
      // and solder from this sheet, and a label there hides what they need.
      if (padBoxes.some(q => boxesMeet(around, q))) return false
      if (marks.some(s => strokeHitsBox(s, box, PLACE_MARK_CLEAR))) return false
      if (level === 3) return true
      return !ink.some(s => strokeHitsBox(s, box, PLACE_CLEAR)) &&
        (level === 2 || !bodies.some(o => o.ref !== p.ref && boxesMeet(box, o.box)))
    }
    // Level 3 may look anywhere on the board, nearest first.
    const anywhere = (): Pt[] => {
      const pts: Pt[] = []
      for (let y = 0; y <= c.board.h; y += 0.5) for (let x = 0; x <= c.board.w; x += 0.5) pts.push({ x: x - centre.x, y: y - centre.y })
      return pts.sort((q, r) => Math.hypot(q.x, q.y) - Math.hypot(r.x, r.y))
    }
    let spot: Pt | null = null
    for (const level of [1, 2, 3] as const) {
      for (const t of level === 3 ? anywhere() : near) {
        const q = { x: centre.x + t.x, y: centre.y + t.y }
        if (fits(boxAt(q), level)) {
          spot = q
          break
        }
      }
      if (spot) break
    }
    const box = spot ? boxAt(spot) : null
    if (box) taken.push(box)
    out.push({ ref: p.ref, at: spot, box })
  }
  return out
}

function placementBlock(b: Board, c: Circuit): Block {
  const { w: W, h: H } = c.board
  const legendX = W + BLOCK_GAP
  const legendW = AREA_W - legendX
  const placed = placedParts(b, c)
  const labels = placementLabels(b, PLACE_LABEL)
  const kinds = new Set(placed.flatMap(p => (p.fp.polarity ? [`${p.fp.polarity.kind}:${p.fp.id}`] : [])))
  const notes: string[] = [
    'Seen from the component side, actual size. Every black dot is a hole to drill.',
    ...drillGroups(c).map(g => `${mmText(g.size)} drill: ${g.refs.join(', ')} (${g.holes} holes).`),
  ]
  if ([...kinds].some(k => k.startsWith('plus:'))) notes.push('A + marks the positive leg.')
  if ([...kinds].some(k => k.startsWith('band:'))) notes.push("The thick band marks a diode's cathode (K).")
  if (kinds.has('flat:led-5mm')) notes.push("The thick line on the flat side marks an LED's cathode (K).")
  if (kinds.has('flat:to92-ebc')) notes.push("The thick line marks the transistor's flat face.")
  if ([...kinds].some(k => k.startsWith('tab:'))) {
    notes.push(c.id === 'free' ? "The thick line marks a regulator's metal tab." : "The thick line marks the 7805's metal tab.")
  }
  if ([...kinds].some(k => k.startsWith('dot:'))) notes.push('The dot marks pin 1 of a chip.')
  // A label with no room anywhere is named here instead of being printed over another.
  for (const l of labels) {
    if (l.at) continue
    const p = placed.find(q => q.ref === l.ref)
    const pin = p?.fp.pads[0]
    const at = p && pin ? p.world({ x: pin.x, y: pin.y }) : null
    notes.push(at && pin
      ? `No room to label ${l.ref} on the drawing: its pin ${pin.id} is ${at.x.toFixed(1)} mm from the left edge and ${at.y.toFixed(1)} mm from the top.`
      : `No room to label ${l.ref} on the drawing.`)
  }
  notes.push('Wear eye protection when drilling.')
  const lines = notes.flatMap(n => wrap(n, BODY, legendW))
  const top = 7
  const legendH = lines.length * lead(BODY)
  return {
    height: top + Math.max(H, legendH),
    draw: (s, y) => {
      s.begin('Placement')
      title(s, y, 'Sheet 3: parts placement and drilling')
      const map = (p: Pt): Pt => ({ x: p.x, y: y + top + p.y })
      s.width(0.25)
      s.line([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }].map(map), true)
      for (const p of placed) {
        const onSheet = (q: Pt): Pt => map(p.world(q))
        s.width(0.2)
        for (const poly of p.fp.outline) s.line(poly.map(onSheet))
        s.begin('Mark')
        for (const st of polarityStrokes(p.fp)) {
          s.width(st.width)
          s.line(st.pts.map(onSheet))
        }
        s.end()
        for (const pad of p.fp.pads) s.disc(onSheet({ x: pad.x, y: pad.y }), pad.drill / 2)
      }
      // One /Label section per part, so a reader can tell one label's lines from another's.
      for (const l of labels) {
        if (!l.at) continue
        const spot = map(l.at)
        s.begin('Label')
        s.text(spot.x, spot.y + (PLACE_LABEL * CAP) / PT / 2, PLACE_LABEL, l.ref, 'centre')
        s.end()
      }
      s.para(legendX, y + top + 2.8, BODY, lines)
      s.end()
    },
  }
}

function partsBlock(c: Circuit): Block {
  const cols = [
    { x: 0, head: 'Ref' },
    { x: 14, head: 'Value' },
    { x: 52, head: 'Part' },
    { x: 98, head: 'Colour code' },
    { x: 160, head: 'Drill' },
  ]
  const typed = c.id === 'free'
  const rows = c.parts.map(p => {
    const fp = FOOTPRINTS[p.footprint]
    return [
      p.ref,
      typed ? fitText(asciiLoose(p.value), BODY, 36) : ascii(p.value),
      PART_TYPE[p.footprint] ?? '',
      colourCode(p.footprint, p.value, typed),
      fp ? drillsOf(fp).map(mmText).join(', ') : '',
    ]
  })
  const groups = drillGroups(c)
  const foot = wrap(
    `Board size: ${c.board.w} x ${c.board.h} mm. Drill sizes: ${groups.map(g => `${mmText(g.size)} (${g.holes} holes)`).join(', ')}.` +
      (rows.some(r => r[3]) ? ' Colour codes are for 4 band resistors, the last band gold for 5 percent.' : ''),
    BODY, AREA_W,
  )
  const rowH = lead(BODY) + 0.6
  const top = 7
  return {
    height: top + rowH * (rows.length + 1) + 2 + foot.length * lead(BODY),
    draw: (s, y) => {
      s.begin('Parts')
      title(s, y, 'Sheet 4: parts list')
      const base = y + top + 2.8
      cols.forEach(col => s.text(col.x, base, BODY, col.head))
      s.width(0.2)
      s.line([{ x: 0, y: base + 1.2 }, { x: AREA_W, y: base + 1.2 }])
      rows.forEach((r, i) => cols.forEach((col, j) => s.text(col.x, base + rowH * (i + 1), BODY, r[j] ?? '')))
      s.para(0, base + rowH * (rows.length + 1) + 2, BODY, foot)
      s.end()
    },
  }
}

// ----- the schematic ---------------------------------------------------------

function schematicBlock(c: Circuit): Block {
  const LABEL = 5
  const sch = schematicLayout(c, { size: LABEL, maxW: AREA_W, maxH: 95, text: c.id === 'free' ? asciiLoose : ascii })
  const note = c.offBoard ? wrap(ascii(c.offBoard), BODY, AREA_W) : []
  const top = 7
  return {
    height: top + sch.h + (note.length ? 2 + note.length * lead(BODY) : 0),
    draw: (s, y) => {
      s.begin('Schematic')
      title(s, y, 'Sheet 5: schematic')
      const at = (p: Pt): Pt => ({ x: p.x, y: y + top + p.y })
      const stroke = (st: Stroke): void => {
        s.width(st.width)
        s.line(st.pts.map(at), st.closed)
      }
      sch.wires.forEach(stroke)
      for (const d of sch.dots) s.disc(at(d.c), d.r)
      for (const sym of sch.symbols) sym.strokes.forEach(stroke)
      s.begin('Mark')
      for (const sym of sch.symbols) sym.marks.forEach(stroke)
      s.end()
      const pinSize = LABEL * PIN_TEXT
      for (const sym of sch.symbols) {
        if (sym.pinText.length === 0) continue
        s.begin('PinText')
        for (const t of sym.pinText) {
          const p = at(t.at)
          s.text(p.x, p.y + (pinSize * CAP) / PT / 2, pinSize, t.text, t.align)
        }
        s.end()
      }
      for (const l of sch.labels) {
        const p = at({ x: l.x, y: l.y })
        s.begin('Label')
        l.lines.forEach((line, i) => s.text(p.x, p.y + i * sch.lead, LABEL, line, l.align))
        s.end()
      }
      if (note.length) s.para(0, y + top + sch.h + 2 + 2.8, BODY, note)
      s.end()
    },
  }
}

const SAFETY =
  'Wear gloves and eye protection and work where the air moves. Ferric chloride stains and corrodes. The iron for toner transfer is hot enough to burn. Give the used etchant back to your teacher; never pour it down the drain.'

function safetyBlock(): Block {
  const lines = wrap(SAFETY, 9, AREA_W)
  return {
    height: 7 + lines.length * lead(9),
    draw: (s, y) => {
      s.begin('Safety')
      title(s, y, 'Safety when etching')
      s.para(0, y + 7 + 2.8, 9, lines)
      s.end()
    },
  }
}

// ----- the header and the bar, on every page ---------------------------------

function header(s: Sheet, c: Circuit, code: string, date: string, page: number, pages: number): void {
  s.begin('Header')
  s.text(0, 5, 14, 'EPAS PCB layout')
  s.text(AREA_W, 5, 9, `Page ${page} of ${pages}`, 'right')
  s.text(0, 11, 9, `${c.id === 'free' ? fitText(asciiLoose(c.title), 9, 80) : ascii(c.title)}    Participant code ${ascii(code)}    ${ascii(date)}    board check passed`)
  s.end()
  s.width(0.2)
  s.line([{ x: 0, y: 13.5 }, { x: AREA_W, y: 13.5 }])

  // The check bar: a filled 50 mm bar, its ends and every 10 mm ticked below it.
  const x0 = 1
  const top = 17
  s.begin('Bar')
  s.rect({ x: x0, y: top }, 50, 2.5)
  s.end()
  s.width(0.2)
  for (let i = 0; i <= 5; i++) s.line([{ x: x0 + i * 10, y: top + 2.5 }, { x: x0 + i * 10, y: top + 4 }])
  s.text(x0, top + 7, 7, '0', 'centre')
  s.text(x0 + 50, top + 7, 7, '50 mm', 'centre')
  const caption = wrap(
    'Print at 100% (actual size). Measure this bar: it must be exactly 50 mm. If it is not, the parts will not fit the holes.',
    BODY, AREA_W - 60,
  )
  s.para(60, top + 1.2, BODY, caption)
}

// ---------------------------------------------------------------------------
// The file
// ---------------------------------------------------------------------------

/**
 * The print file for a board that passed the check, as an ASCII string. One
 * or two short bond pages (up to four for a free design); the sheets run in the spec's order and move onto
 * page 2 only when page 1 is full. Throws for a board that has not passed:
 * the flag alone is not trusted, the board is checked again here.
 */
export function boardPdf(b: Board, opts: { code: string; date: string }): string {
  const c = circuitOf(b)
  if (!c) throw new Error(`Unknown circuit: ${b.circuit}`)
  if (!b.passed || !checkBoard(b).passed) throw new Error('Only a board that passed the check can be printed.')

  const blocks = [
    copperBlock(b, c, opts.code),
    placementBlock(b, c),
    partsBlock(c),
    schematicBlock(c),
    safetyBlock(),
  ]
  const layout: Array<Array<{ block: Block; y: number }>> = [[]]
  let y = BODY_TOP
  for (const block of blocks) {
    if (block.height > AREA_H - BODY_TOP) throw new Error('A sheet is taller than a page.')
    if (y + block.height > AREA_H) {
      layout.push([])
      y = BODY_TOP
    }
    if (c.id === 'free' ? layout.length > FREE_MAX_PAGES : layout.length > MAX_PAGES) {
      throw new Error(c.id === 'free' ? 'This board needs more than four pages to print.' : 'This board needs more than two pages to print.')
    }
    layout[layout.length - 1]?.push({ block, y })
    y += block.height + BLOCK_GAP
  }

  const streams = layout.map((items, i) => {
    const s = new Sheet()
    header(s, c, opts.code, opts.date, i + 1, layout.length)
    for (const it of items) it.block.draw(s, it.y)
    return s.ops.join('\n')
  })
  return writePdf(streams)
}

/** Catalog, page tree, one font, and a page plus its content stream per page. */
function writePdf(streams: string[]): string {
  const bodies: string[] = []
  const pageObj = (i: number): number => 4 + 2 * i
  bodies.push('<< /Type /Catalog /Pages 2 0 R >>')
  bodies.push(`<< /Type /Pages /Kids [${streams.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] /Count ${streams.length} >>`)
  bodies.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  streams.forEach((content, i) => {
    bodies.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageObj(i) + 1} 0 R >>`,
    )
    bodies.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })
  let out = '%PDF-1.4\n%EPAS\n'
  const offsets: number[] = []
  bodies.forEach((body, i) => {
    offsets.push(out.length)
    out += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = out.length
  out += `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`
  out += `trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return out
}
