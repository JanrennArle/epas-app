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

import { CIRCUITS } from '../content/pcb/circuits'
import { FOOTPRINTS } from '../content/pcb/footprints'
import { boardPads, rotPt } from './pcb'
import type { Board, Circuit, Footprint, Pt, SchematicSymbol } from './pcb'
import { CODE_TEXT, TEXT_ZONE, checkBoard } from './pcbCheck'
import { resistorBands } from './samples'
import { textStrokes } from './strokeFont'

// ---------------------------------------------------------------------------
// Page geometry
// ---------------------------------------------------------------------------

/** Points per millimetre. The whole file's scale rests on this one number. */
const PT = 72 / 25.4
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

/** The white centre mark on every copper pad, which guides the drill bit. */
const DRILL_DOT = 0.6
/** Where the first sheet starts on each page, below the header and the bar. */
const BODY_TOP = 30
const BLOCK_GAP = 6

// ---------------------------------------------------------------------------
// Text: Helvetica widths and ASCII-only strings
// ---------------------------------------------------------------------------

/** Helvetica advance widths for characters 32 to 126, in thousandths of an em. */
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]

/** The width of `s` set in Helvetica at `size` points, in points. */
export function textWidth(s: string, size: number): number {
  let w = 0
  for (const ch of s) w += HELVETICA[ch.charCodeAt(0) - 32] ?? 1000
  return (w * size) / 1000
}

/**
 * The part values are written for the screen ("470 Ω", "10 µF"). The PDF's
 * standard font has no Ω, so it says "ohm", and µ becomes "u". Anything else
 * outside printable ASCII is a content mistake, and printing a wrong value is
 * worse than not printing, so it throws.
 */
function ascii(s: string): string {
  const out = s.replace(/Ω/g, 'ohm').replace(/[µμ]/g, 'u')
  if (/[^\x20-\x7e]/.test(out)) throw new Error(`Not printable in the PDF: ${JSON.stringify(s)}`)
  return out
}

function pdfString(s: string): string {
  return `(${s.replace(/[\\()]/g, m => `\\${m}`)})`
}

/**
 * Splits `s` into lines no wider than `width` mm at `size` points, breaking
 * only at spaces and never between a number and its unit ("25 V" stays whole).
 */
function wrap(s: string, size: number, width: number): string[] {
  // A no-break space, held only while wrapping and never written to the file.
  const KEEP = String.fromCharCode(0xa0)
  const words = s
    .replace(/(\d) (?=(?:V|mm|uF|ohm|kohm)\b)/g, `$1${KEEP}`)
    .split(' ')
    .filter(w => w.length > 0)
  const plain = (t: string): string => t.split(KEEP).join(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && textWidth(plain(next), size) / PT > width) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines.map(plain)
}

/** Line height in mm for text set at `size` points. */
const lead = (size: number): number => (size * 1.3) / PT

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

type Align = 'left' | 'centre' | 'right'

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
  const circuit = CIRCUITS[b.circuit]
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

/** "yellow, violet, brown, gold" for a resistor's value, or "" for any other part. */
function colourCode(footprint: string, value: string): string {
  if (footprint !== 'axial-400') return ''
  const m = /^(\d+(?:\.\d+)?)\s*(k|M)?Ω$/.exec(value.trim())
  if (!m) throw new Error(`Cannot read a resistor value: ${value}`)
  const ohms = Number(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'M' ? 1e6 : 1)
  return resistorBands(ohms, 0.05).join(', ')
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
      'For toner transfer: laser print on glossy paper, iron this side down. The board name reads backwards here; that is correct.',
      BODY, colW,
    ),
    marker: wrap('For marker: lay this on the copper side and trace it. The board name reads normally here.', BODY, colW),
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

interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** True when segment a-b reaches into the box (Liang and Barsky clipping). */
function segHitsBox(a: Pt, b: Pt, box: Box): boolean {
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

const boxesMeet = (p: Box, q: Box): boolean => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1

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

/**
 * Where each part's label goes, in board millimetres: near the middle of its
 * pins, clear of every pad and of the labels already placed, and if it can be
 * found, clear of every outline and polarity mark too, all inside the board.
 */
function labelSpots(parts: Placed[], pads: ReturnType<typeof boardPads>, c: Circuit, size: number): Map<string, Pt> {
  const ink: Array<[Pt, Pt]> = []
  for (const p of parts) {
    const strokes = [...p.fp.outline, ...polarityStrokes(p.fp).map(s => s.pts)]
    for (const poly of strokes) {
      for (let i = 0; i + 1 < poly.length; i++) {
        const a = poly[i]
        const b = poly[i + 1]
        if (a && b) ink.push([p.world(a), p.world(b)])
      }
    }
  }
  const padBoxes: Box[] = pads.map(p => {
    const { a, b, r } = p.shape
    return { x0: Math.min(a.x, b.x) - r, x1: Math.max(a.x, b.x) + r, y0: Math.min(a.y, b.y) - r, y1: Math.max(a.y, b.y) + r }
  })
  const taken: Box[] = []
  const out = new Map<string, Pt>()
  const h = (size * 0.72) / PT
  const tries: Array<{ d: number; a: number }> = []
  for (let d = -7; d <= 7; d += 0.5) for (let a = -4; a <= 4; a += 1) tries.push({ d, a })
  tries.sort((p, q) => Math.hypot(p.d, p.a) - Math.hypot(q.d, q.a))
  for (const p of parts) {
    const w = textWidth(p.ref, size) / PT
    const n = p.fp.pads.length
    const centre = { x: p.fp.pads.reduce((t, q) => t + q.x, 0) / n, y: p.fp.pads.reduce((t, q) => t + q.y, 0) / n }
    const boxAt = (q: Pt): Box => ({ x0: q.x - w / 2 - 0.3, x1: q.x + w / 2 + 0.3, y0: q.y - h / 2 - 0.3, y1: q.y + h / 2 + 0.3 })
    const fits = (box: Box, strict: boolean): boolean =>
      box.x0 >= 0 && box.y0 >= 0 && box.x1 <= c.board.w && box.y1 <= c.board.h &&
      !padBoxes.some(q => boxesMeet(box, q)) && !taken.some(q => boxesMeet(box, q)) &&
      (!strict || !ink.some(([a, b]) => segHitsBox(a, b, box)))
    let spot: Pt | null = null
    for (const strict of [true, false]) {
      for (const t of tries) {
        const q = p.world({ x: centre.x + t.a, y: centre.y + t.d })
        if (fits(boxAt(q), strict)) {
          spot = q
          break
        }
      }
      if (spot) break
    }
    const at = spot ?? p.world(centre)
    taken.push(boxAt(at))
    out.set(p.ref, at)
  }
  return out
}

function placementBlock(b: Board, c: Circuit): Block {
  const { w: W, h: H } = c.board
  const legendX = W + BLOCK_GAP
  const legendW = AREA_W - legendX
  const placed: Placed[] = b.placements.flatMap(pl => {
    const part = c.parts.find(p => p.ref === pl.ref)
    const fp = part ? FOOTPRINTS[part.footprint] : undefined
    if (!fp) return []
    const world = (p: Pt): Pt => {
      const r = rotPt(p, pl.rot)
      return { x: pl.at.x + r.x, y: pl.at.y + r.y }
    }
    return [{ ref: pl.ref, fp, world }]
  })
  const kinds = new Set(placed.flatMap(p => (p.fp.polarity ? [`${p.fp.polarity.kind}:${p.fp.id}`] : [])))
  const notes: string[] = [
    'Seen from the component side, actual size. Every black dot is a hole to drill.',
    ...drillGroups(c).map(g => `${mmText(g.size)} drill: ${g.refs.join(', ')} (${g.holes} holes).`),
  ]
  if ([...kinds].some(k => k.startsWith('plus:'))) notes.push('A + marks the positive leg.')
  if ([...kinds].some(k => k.startsWith('band:'))) notes.push("The thick band marks a diode's cathode (K).")
  if (kinds.has('flat:led-5mm')) notes.push("The thick line on the flat side marks an LED's cathode (K).")
  if (kinds.has('flat:to92-ebc')) notes.push("The thick line marks the transistor's flat face.")
  if ([...kinds].some(k => k.startsWith('tab:'))) notes.push("The thick line marks the 7805's metal tab.")
  notes.push('Wear eye protection when drilling.')
  const lines = notes.flatMap(n => wrap(n, BODY, legendW))
  const top = 7
  const legendH = lines.length * lead(BODY)
  const LABEL = 5
  const spots = labelSpots(placed, boardPads(b), c, LABEL)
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
        for (const st of polarityStrokes(p.fp)) {
          s.width(st.width)
          s.line(st.pts.map(onSheet))
        }
        for (const pad of p.fp.pads) s.disc(onSheet({ x: pad.x, y: pad.y }), pad.drill / 2)
        const spot = map(spots.get(p.ref) ?? p.world({ x: 0, y: 0 }))
        s.text(spot.x, spot.y + (LABEL * 0.72) / PT / 2, LABEL, p.ref, 'centre')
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
  const rows = c.parts.map(p => {
    const fp = FOOTPRINTS[p.footprint]
    return [
      p.ref,
      ascii(p.value),
      PART_TYPE[p.footprint] ?? '',
      colourCode(p.footprint, p.value),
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

/** Each symbol's lines in its own grid units at rotation 0, matching circuits.ts's pins. */
function symbolLines(kind: SchematicSymbol['kind']): { lines: Pt[][]; closed: Pt[][]; circles: Array<{ c: Pt; r: number }> } {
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
      return { lines: leads(1), closed: [[P(-1, -0.4), P(1, -0.4), P(1, 0.4), P(-1, 0.4)]], circles: [] }
    case 'capacitor':
      return { lines: [...leads(0.3), [P(-0.3, -0.8), P(-0.3, 0.8)], [P(0.3, -0.8), P(0.3, 0.8)]], closed: [], circles: [] }
    case 'capacitor-polar':
      return {
        lines: [
          ...leads(0.3),
          [P(-0.3, -0.8), P(-0.3, 0.8)],
          [P(0.6, -0.8), P(0.38, -0.4), P(0.3, 0), P(0.38, 0.4), P(0.6, 0.8)],
          ...plus(-0.9, -0.8),
        ],
        closed: [],
        circles: [],
      }
    case 'battery':
      return {
        lines: [...leads(0.3), [P(-0.3, -1), P(-0.3, 1)], [P(0.3, -0.5), P(0.3, 0.5)], ...plus(-0.9, -0.9)],
        closed: [],
        circles: [],
      }
    case 'connector':
      return {
        lines: [[P(-2, 0), P(-1.35, 0)], [P(1.35, 0), P(2, 0)]],
        closed: [[P(-1.7, -0.7), P(1.7, -0.7), P(1.7, 0.7), P(-1.7, 0.7)]],
        circles: [{ c: P(-1, 0), r: 0.35 }, { c: P(1, 0), r: 0.35 }],
      }
    case 'diode':
      return { ...diode, circles: [] }
    case 'led':
      return {
        lines: [...diode.lines, ...arrow(P(0, -0.8), P(0.6, -1.5)), ...arrow(P(0.6, -0.7), P(1.2, -1.4))],
        closed: diode.closed,
        circles: [],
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
      }
    case 'regulator':
      return {
        lines: [[P(-3, -1), P(-2, -1)], [P(2, -1), P(3, -1)], [P(0, 1), P(0, 2)]],
        closed: [[P(-2, -2), P(2, -2), P(2, 1), P(-2, 1)]],
        circles: [],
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

function schematicBlock(c: Circuit): Block {
  const sch = c.schematic
  const unit = Math.min(2.8, AREA_W / sch.bounds.w, 95 / sch.bounds.h)
  const note = c.offBoard ? wrap(ascii(c.offBoard), BODY, AREA_W) : []
  const top = 7
  const drawH = sch.bounds.h * unit
  const LABEL = 5
  return {
    height: top + drawH + (note.length ? 2 + note.length * lead(BODY) : 0),
    draw: (s, y) => {
      s.begin('Schematic')
      title(s, y, 'Sheet 5: schematic')
      const grid = (p: Pt): Pt => ({ x: (p.x - sch.bounds.x) * unit, y: y + top + (p.y - sch.bounds.y) * unit })
      s.width(0.3)
      for (const w of sch.wires) s.line(w.points.map(grid))
      for (const j of junctions(c)) s.disc(grid(j), 0.5)
      for (const sym of sch.symbols) {
        const place = (p: Pt): Pt => {
          const r = rotPt(p, sym.rot)
          return grid({ x: sym.at.x + r.x, y: sym.at.y + r.y })
        }
        const shape = symbolLines(sym.kind)
        s.width(0.3)
        for (const l of shape.lines) s.line(l.map(place))
        for (const l of shape.closed) s.line(l.map(place), true)
        for (const ci of shape.circles) {
          const steps = 24
          const ring: Pt[] = []
          for (let i = 0; i < steps; i++) {
            const a = (2 * Math.PI * i) / steps
            ring.push(place({ x: ci.c.x + ci.r * Math.cos(a), y: ci.c.y + ci.r * Math.sin(a) }))
          }
          s.line(ring, true)
        }
        const part = c.parts.find(p => p.ref === sym.ref)
        const value = part ? ascii(part.value) : ''
        const at = grid(sym.at)
        const lh = lead(LABEL)
        const cap = (LABEL * 0.72) / PT
        if (sym.kind === 'regulator') {
          s.text(at.x, at.y - 2.2 * unit - 0.6, LABEL, sym.ref, 'centre')
          s.text(at.x, at.y - 0.5 * unit + cap / 2, LABEL, value, 'centre')
        } else if (sym.kind === 'npn') {
          const lines = [sym.ref, ...wrap(value, LABEL, 3.4 * unit)]
          const y0 = at.y - 1.3 * unit - (lines.length - 1) * lh
          lines.forEach((l, i) => s.text(at.x - 0.8 * unit, y0 + i * lh, LABEL, l, 'right'))
        } else if (sym.rot === 0 || sym.rot === 180) {
          s.text(at.x, at.y - 1.1 * unit - 0.4, LABEL, sym.ref, 'centre')
          wrap(value, LABEL, 5 * unit).forEach((l, i) => s.text(at.x, at.y + 1.1 * unit + cap + 0.4 + i * lh, LABEL, l, 'centre'))
        } else {
          // Beside the symbol, past an LED's arrows, and on the left when the
          // right would run off the page. Long values wrap so they stay in the
          // gap between neighbouring symbols.
          const lines = [sym.ref, ...wrap(value, LABEL, 3.4 * unit)]
          const gap = (sym.kind === 'led' ? 1.9 : 1.2) * unit
          const wide = Math.max(...lines.map(l => textWidth(l, LABEL))) / PT
          const right = at.x + gap + wide <= AREA_W
          const x = right ? at.x + gap : at.x - gap
          const align: Align = right ? 'left' : 'right'
          const y0 = at.y - ((lines.length - 1) * lh) / 2 + cap / 2
          lines.forEach((l, i) => s.text(x, y0 + i * lh, LABEL, l, align))
        }
      }
      if (note.length) s.para(0, y + top + drawH + 2 + 2.8, BODY, note)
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
  s.text(0, 11, 9, `${ascii(c.title)}    Participant code ${ascii(code)}    ${ascii(date)}    board check passed`)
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
 * or two short bond pages; the sheets run in the spec's order and move onto
 * page 2 only when page 1 is full. Throws for a board that has not passed:
 * the flag alone is not trusted, the board is checked again here.
 */
export function boardPdf(b: Board, opts: { code: string; date: string }): string {
  const c = CIRCUITS[b.circuit]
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
