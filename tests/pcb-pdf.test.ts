import { describe, expect, it } from 'vitest'
import { CIRCUITS, CIRCUIT_ORDER } from '../src/content/pcb/circuits'
import { applyEdit, boardPads } from '../src/lib/pcb'
import type { Board, CircuitId } from '../src/lib/pcb'
import { CODE_TEXT, TEXT_ZONE } from '../src/lib/pcbCheck'
import { boardPdf, copperText, placementLabels, polarityMarks, textWidth } from '../src/lib/pcbPdf'
import type { PlacedLabel } from '../src/lib/pcbPdf'
import { SCREEN_LABEL, schematicLayout, strokeHitsBox } from '../src/lib/schematic'
import { FONT_CHARS, GLYPH, textStrokes } from '../src/lib/strokeFont'
import { starterBoard } from './fixtures/pcb/starter'
import { psuBoard } from './fixtures/pcb/psu'
import { psu12Board } from './fixtures/pcb/psu12'
import { flasherBoard } from './fixtures/pcb/flasher'

/**
 * The print file is etched for real: a sheet at the wrong scale or the wrong
 * way round wastes a copper board and its etchant. These tests read the PDF
 * back the way a viewer would, from its own bytes, and use their own
 * millimetre to point factor rather than the writer's.
 */

const PT_PER_MM = 72 / 25.4
const CODE = 'EPAS-ABC234'
const DATE = '2026-11-04'

const FIXTURES: Record<CircuitId, Board> = {
  starter: { ...starterBoard, passed: true },
  psu: { ...psuBoard, passed: true },
  psu12: { ...psu12Board, passed: true },
  flasher: { ...flasherBoard, passed: true },
}

const pdfOf = (id: CircuitId): string => boardPdf(FIXTURES[id], { code: CODE, date: DATE })

// ---------------------------------------------------------------------------
// A small reader: objects, pages, and the operators of each content stream.
// ---------------------------------------------------------------------------

interface Op {
  op: string
  args: Array<number | string>
}

interface Page {
  box: number[]
  ops: Op[]
}

function objects(pdf: string): Map<number, string> {
  const out = new Map<number, string>()
  const re = /(\d+) 0 obj\s*([\s\S]*?)endobj/g
  let m: RegExpExecArray | null
  while ((m = re.exec(pdf)) !== null) out.set(Number(m[1]), m[2] ?? '')
  return out
}

function unescape(s: string): string {
  return s.slice(1, -1).replace(/\\([()\\])/g, '$1')
}

function parseOps(stream: string): Op[] {
  const tokens = stream.match(/\((?:\\.|[^\\)])*\)|\/[A-Za-z0-9]+|-?\d*\.?\d+|[A-Za-z*'"]+/g) ?? []
  const ops: Op[] = []
  let args: Array<number | string> = []
  for (const t of tokens) {
    if (t.startsWith('(') || t.startsWith('/')) args.push(t)
    else if (/^-?\d*\.?\d+$/.test(t)) args.push(Number(t))
    else {
      ops.push({ op: t, args })
      args = []
    }
  }
  return ops
}

function pages(pdf: string): Page[] {
  const objs = objects(pdf)
  const root = /\/Root (\d+) 0 R/.exec(pdf)
  const catalog = objs.get(Number(root?.[1]))
  const pagesRef = /\/Pages (\d+) 0 R/.exec(catalog ?? '')
  const tree = objs.get(Number(pagesRef?.[1])) ?? ''
  const kids = [...(/\/Kids \[([^\]]*)\]/.exec(tree)?.[1] ?? '').matchAll(/(\d+) 0 R/g)].map(k => Number(k[1]))
  return kids.map(k => {
    const page = objs.get(k) ?? ''
    const box = (/\/MediaBox \[([^\]]*)\]/.exec(page)?.[1] ?? '').trim().split(/\s+/).map(Number)
    const contents = Number(/\/Contents (\d+) 0 R/.exec(page)?.[1])
    const body = objs.get(contents) ?? ''
    const stream = /stream\n([\s\S]*?)\nendstream/.exec(body)?.[1] ?? ''
    return { box, ops: parseOps(stream) }
  })
}

/** The operators between `/tag BMC` and its matching EMC. */
function section(ops: Op[], tag: string): Op[] | null {
  const start = ops.findIndex(o => o.op === 'BMC' && o.args[0] === `/${tag}`)
  if (start < 0) return null
  let depth = 0
  for (let i = start; i < ops.length; i++) {
    const o = ops[i]
    if (!o) continue
    if (o.op === 'BMC') depth++
    if (o.op === 'EMC') depth--
    if (depth === 0) return ops.slice(start + 1, i)
  }
  return null
}

/** Every path coordinate, in order, with the line width in force. */
function points(ops: Op[]): Array<{ x: number; y: number; w: number }> {
  const out: Array<{ x: number; y: number; w: number }> = []
  let w = 1
  for (const o of ops) {
    const n = o.args.filter((a): a is number => typeof a === 'number')
    if (o.op === 'w') w = n[0] ?? w
    if (o.op === 'm' || o.op === 'l' || o.op === 'c') {
      for (let i = 0; i + 1 < n.length; i += 2) out.push({ x: n[i] ?? NaN, y: n[i + 1] ?? NaN, w })
    }
    if (o.op === 're') {
      const [x = NaN, y = NaN, rw = NaN, rh = NaN] = n
      out.push({ x, y, w }, { x: x + rw, y: y + rh, w })
    }
  }
  return out
}

interface Text {
  s: string
  x: number
  y: number
  size: number
}

function texts(ops: Op[]): Text[] {
  const out: Text[] = []
  let size = 0
  let x = 0
  let y = 0
  for (const o of ops) {
    if (o.op === 'Tf') size = Number(o.args[1])
    if (o.op === 'Tm') {
      x = Number(o.args[4])
      y = Number(o.args[5])
    }
    if (o.op === 'Tj') out.push({ s: unescape(String(o.args[0])), x, y, size })
  }
  return out
}

const allText = (ops: Op[]): string => texts(ops).map(t => t.s).join(' ').replace(/\s+/g, ' ')

function bounds(ps: Array<{ x: number; y: number }>): { x0: number; x1: number; y0: number; y1: number } {
  return {
    x0: Math.min(...ps.map(p => p.x)),
    x1: Math.max(...ps.map(p => p.x)),
    y0: Math.min(...ps.map(p => p.y)),
    y1: Math.max(...ps.map(p => p.y)),
  }
}

function sheet(id: CircuitId, tag: string): Op[] {
  for (const p of pages(pdfOf(id))) {
    const s = section(p.ops, tag)
    if (s) return s
  }
  throw new Error(`${id} has no ${tag} section`)
}

// ---------------------------------------------------------------------------

describe('the stroke font', () => {
  it('draws every letter and digit, each inside its own box', () => {
    const want = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']
    expect([...FONT_CHARS].sort()).toEqual(want.sort())
    const h = 2.5
    for (const ch of want) {
      const strokes = textStrokes(ch, { x: 0, y: 0 }, h)
      expect(strokes.length, ch).toBeGreaterThan(0)
      for (const s of strokes) {
        expect(s.length, ch).toBeGreaterThanOrEqual(2)
        for (const p of s) {
          expect(p.x, ch).toBeGreaterThanOrEqual(-1e-9)
          expect(p.x, ch).toBeLessThanOrEqual(h * GLYPH.width + 1e-9)
          expect(p.y, ch).toBeGreaterThanOrEqual(-1e-9)
          expect(p.y, ch).toBeLessThanOrEqual(h + 1e-9)
        }
      }
    }
    // No two characters share a drawing.
    const drawings = want.map(ch => JSON.stringify(textStrokes(ch, { x: 0, y: 0 }, 1)))
    expect(new Set(drawings).size).toBe(want.length)
  })

  it('steps one advance per glyph and skips unknown characters without a gap', () => {
    const at = { x: 3, y: 4 }
    const two = textStrokes('AB', at, 2.5)
    const b = textStrokes('B', { x: 3 + 2.5 * GLYPH.advance, y: 4 }, 2.5)
    expect(two.slice(textStrokes('A', at, 2.5).length)).toEqual(b)
    expect(textStrokes('A-?b B', at, 2.5)).toEqual(two)
    expect(textStrokes('', at, 2.5)).toEqual([])
  })

  it('uses the board check metrics for the code text', () => {
    expect(CODE_TEXT.glyphWidth).toBeCloseTo(CODE_TEXT.height * GLYPH.width, 9)
    expect(CODE_TEXT.advance).toBeCloseTo(CODE_TEXT.height * GLYPH.advance, 9)
  })
})

describe('copper text', () => {
  it('copper text is the last six characters of the code and is mirrored on the toner sheet', () => {
    for (const id of CIRCUIT_ORDER) {
      const b = FIXTURES[id]
      const z = TEXT_ZONE(CIRCUITS[id])
      const t = CODE_TEXT
      const inset = t.margin + t.stroke / 2
      const plain = textStrokes('ABC234', { x: z.x + inset, y: z.y + inset }, t.height)
      const cx = z.x + z.w / 2
      const mirrored = plain.map(s => s.map(p => ({ x: 2 * cx - p.x, y: p.y })))
      const got = copperText(b, CODE)
      expect(got.length).toBe(mirrored.length)
      got.forEach((s, i) =>
        s.forEach((p, j) => {
          expect(p.x).toBeCloseTo(mirrored[i]?.[j]?.x ?? NaN, 9)
          expect(p.y).toBeCloseTo(mirrored[i]?.[j]?.y ?? NaN, 9)
        }),
      )
      // The first letter sits at the right: it reads backwards from the component side.
      const first = textStrokes('A', { x: 0, y: 0 }, t.height).length
      const firstXs = got.slice(0, first).flat().map(p => p.x)
      const lastXs = got.slice(-1).flat().map(p => p.x)
      expect(Math.min(...firstXs)).toBeGreaterThan(Math.max(...lastXs))
      // The pen stays inside the zone, a margin in from its edges.
      for (const p of got.flat()) {
        expect(p.x - t.stroke / 2).toBeGreaterThanOrEqual(z.x + t.margin - 1e-9)
        expect(p.x + t.stroke / 2).toBeLessThanOrEqual(z.x + z.w - t.margin + 1e-9)
        expect(p.y - t.stroke / 2).toBeGreaterThanOrEqual(z.y + t.margin - 1e-9)
        expect(p.y + t.stroke / 2).toBeLessThanOrEqual(z.y + z.h - t.margin + 1e-9)
      }
    }
  })

  it('the code text in the PDF is the copper text, backwards on the toner sheet and readable on the marker sheet', () => {
    for (const id of CIRCUIT_ORDER) {
      const toner = sheet(id, 'Toner')
      const marker = sheet(id, 'Marker')
      const tb = bounds(points(toner))
      const mb = bounds(points(marker))
      // Toner: the editor view, so board (x, y) sits at (left + x, top - y) in points.
      const tText = points(section(toner, 'CodeText') ?? [])
      const want = copperText(FIXTURES[id], CODE).flat()
      expect(tText.length).toBe(want.length)
      tText.forEach((p, i) => {
        expect(p.x).toBeCloseTo(tb.x0 + (want[i]?.x ?? NaN) * PT_PER_MM, 2)
        expect(p.y).toBeCloseTo(tb.y1 - (want[i]?.y ?? NaN) * PT_PER_MM, 2)
      })
      // Marker: the mirror, so the first letter is now at the left.
      const mText = points(section(marker, 'CodeText') ?? [])
      const firstN = textStrokes('A', { x: 0, y: 0 }, 1).flat().length
      const lastN = textStrokes('4', { x: 0, y: 0 }, 1).flat().length
      const mFirst = mText.slice(0, firstN).map(p => p.x - mb.x0)
      const mLast = mText.slice(-lastN).map(p => p.x - mb.x0)
      expect(Math.max(...mFirst)).toBeLessThan(Math.min(...mLast))
    }
  })
})

describe('the PDF', () => {
  it('the PDF is pure ASCII and starts with %PDF-1.4', () => {
    for (const id of CIRCUIT_ORDER) {
      const pdf = pdfOf(id)
      expect(pdf.startsWith('%PDF-1.4\n')).toBe(true)
      expect(/^[\x09\x0a\x0d\x20-\x7e]*$/.test(pdf)).toBe(true)
      expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
      // The cross reference table points at each object's first byte.
      const start = Number(/startxref\s+(\d+)/.exec(pdf)?.[1])
      expect(pdf.slice(start, start + 4)).toBe('xref')
      const head = /xref\n0 (\d+)\n/.exec(pdf.slice(start))
      const count = Number(head?.[1])
      const rows = pdf.slice(start + (head?.[0].length ?? 0)).split('\n').slice(0, count)
      expect(rows[0]).toBe('0000000000 65535 f ')
      for (let n = 1; n < count; n++) {
        const off = Number(rows[n]?.slice(0, 10))
        expect(rows[n]).toMatch(/^\d{10} 00000 n $/)
        expect(pdf.slice(off, off + `${n} 0 obj`.length)).toBe(`${n} 0 obj`)
      }
      // Each stream's /Length is its byte count.
      for (const body of objects(pdf).values()) {
        const m = /\/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/.exec(body)
        if (m) expect(m[2]?.length).toBe(Number(m[1]))
      }
      expect(pdf).toContain('/BaseFont /Helvetica')
      expect(pdf).toContain('/Encoding /WinAnsiEncoding')
    }
  })

  it('every page is 612 by 792 points and all drawing stays inside the 200 x 270 mm safe area', () => {
    const left = ((215.9 - 200) / 2) * PT_PER_MM
    const right = left + 200 * PT_PER_MM
    const bottom = ((279.4 - 270) / 2) * PT_PER_MM
    const top = bottom + 270 * PT_PER_MM
    const counts: Record<string, number> = {}
    for (const id of CIRCUIT_ORDER) {
      const ps = pages(pdfOf(id))
      counts[id] = ps.length
      expect(ps.length).toBeGreaterThanOrEqual(1)
      expect(ps.length).toBeLessThanOrEqual(2)
      for (const p of ps) {
        expect(p.box).toEqual([0, 0, 612, 792])
        const pts = points(p.ops)
        expect(pts.length).toBeGreaterThan(50)
        for (const q of pts) {
          expect(q.x - q.w / 2, id).toBeGreaterThanOrEqual(left)
          expect(q.x + q.w / 2, id).toBeLessThanOrEqual(right)
          expect(q.y - q.w / 2, id).toBeGreaterThanOrEqual(bottom)
          expect(q.y + q.w / 2, id).toBeLessThanOrEqual(top)
        }
        for (const t of texts(p.ops)) {
          expect(t.x, t.s).toBeGreaterThanOrEqual(left)
          expect(t.x + textWidth(t.s, t.size), t.s).toBeLessThanOrEqual(right)
          expect(t.y - 0.25 * t.size, t.s).toBeGreaterThanOrEqual(bottom)
          expect(t.y + 0.75 * t.size, t.s).toBeLessThanOrEqual(top)
        }
      }
    }
    // The page count per circuit, so a layout change that spills is seen.
    expect(counts).toEqual({ starter: 1, psu: 2, psu12: 2, flasher: 2 })
  })

  it('the 50 mm bar is exactly 141.73 points long, on every page with its caption', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const p of pages(pdfOf(id))) {
        const bar = section(p.ops, 'Bar')
        expect(bar, id).not.toBeNull()
        const rects = (bar ?? []).filter(o => o.op === 're')
        expect(rects.length).toBe(1)
        expect(Number(rects[0]?.args[2])).toBeCloseTo(141.73, 2)
        expect(Math.abs(Number(rects[0]?.args[2]) - (50 / 25.4) * 72)).toBeLessThan(0.01)
        expect(allText(p.ops)).toContain(
          'Print at 100% (actual size). Measure this bar: it must be exactly 50 mm.',
        )
      }
    }
  })

  it('the header names the circuit, the code and "board check passed"', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const p of pages(pdfOf(id))) {
        const head = allText(section(p.ops, 'Header') ?? [])
        expect(head).toContain('EPAS PCB layout')
        expect(head).toContain(CIRCUITS[id].title)
        expect(head).toContain(CODE)
        expect(head).toContain(DATE)
        expect(head).toContain('board check passed')
      }
    }
  })

  it('the sheets come in the order of the spec', () => {
    const order = ['Toner', 'Marker', 'Placement', 'Parts', 'Schematic', 'Safety']
    for (const id of CIRCUIT_ORDER) {
      const seen = pages(pdfOf(id)).flatMap(p =>
        p.ops.filter(o => o.op === 'BMC').map(o => String(o.args[0]).slice(1)).filter(t => order.includes(t)),
      )
      expect(seen).toEqual(order)
    }
  })

  it('the marker copper is the mirror of the toner copper, and the toner copper is the editor view', () => {
    for (const id of CIRCUIT_ORDER) {
      const toner = points(sheet(id, 'Toner'))
      const marker = points(sheet(id, 'Marker'))
      expect(marker.length).toBe(toner.length)
      const tb = bounds(toner)
      const mb = bounds(marker)
      const tc = (tb.x0 + tb.x1) / 2
      const mc = (mb.x0 + mb.x1) / 2
      // The sheets' outlines are the board, at true size.
      const c = CIRCUITS[id]
      expect(tb.x1 - tb.x0).toBeCloseTo(c.board.w * PT_PER_MM, 2)
      expect(tb.y1 - tb.y0).toBeCloseTo(c.board.h * PT_PER_MM, 2)
      toner.forEach((p, i) => {
        const q = marker[i]
        expect(q?.x ?? NaN).toBeCloseTo(mc - (p.x - tc), 2)
        expect(q?.y ?? NaN).toBeCloseTo(p.y, 2)
        expect(q?.w).toBe(p.w)
      })
      // Toner copper is the board as the editor holds it: every trace corner
      // appears at (left + x, top - y).
      const b = FIXTURES[id]
      for (const t of b.traces) {
        for (const v of t.points) {
          const x = tb.x0 + v.x * PT_PER_MM
          const y = tb.y1 - v.y * PT_PER_MM
          const hit = toner.some(p => Math.abs(p.x - x) < 0.01 && Math.abs(p.y - y) < 0.01)
          expect(hit, `${id} ${t.id} ${v.x},${v.y}`).toBe(true)
        }
      }
      const all = allText(pages(pdfOf(id)).flatMap(p => p.ops))
      expect(all).toContain(
        'For toner transfer: laser print on glossy paper, iron this side down. The code in the corner reads backwards here; that is correct.',
      )
      expect(all).toContain('For marker: lay this on the copper side and trace it. The code in the corner reads normally here.')
    }
  })

  it('text uses "ohm" and contains no character above 127 and no dash', () => {
    const text = (id: CircuitId): string => allText(pages(pdfOf(id)).flatMap(p => p.ops))
    const starter = text('starter')
    const psu = text('psu')
    const psu12 = text('psu12')
    const flasher = text('flasher')
    expect(starter).toContain('470 ohm')
    expect(starter).toContain('yellow, violet, brown, gold')
    expect(psu).toContain('1 kohm')
    expect(psu).toContain('brown, black, red, gold')
    expect(psu).toContain('1000 uF 25 V')
    expect(flasher).toContain('47 kohm')
    expect(flasher).toContain('yellow, violet, orange, gold')
    // A power rating rides along after the value and leaves the bands alone.
    expect(psu12).toContain('10 ohm 1 W')
    expect(psu12).toContain('brown, black, black, gold')
    expect(psu12).toContain('1 kohm 1/4 W')
    expect(psu12).toContain('Resistor, 1 W')
    for (const id of CIRCUIT_ORDER) {
      const pdf = pdfOf(id)
      expect([...pdf].every(ch => ch.charCodeAt(0) <= 127)).toBe(true)
      // No en or em dash, whether typed or escaped into a WinAnsi string.
      expect(new RegExp('[\\u2013\\u2014]').test(pdf)).toBe(false)
      expect(/\\(226|227|x96|x97)/.test(pdf)).toBe(false)
      const t = allText(pages(pdf).flatMap(p => p.ops))
      // Nor a hyphen standing in for one.
      expect(/ - |--/.test(t), t).toBe(false)
      expect(t).toContain('Drill')
      expect(t).toContain(`Board size: ${CIRCUITS[id].board.w} x ${CIRCUITS[id].board.h} mm`)
    }
  })

  it('the psu PDF carries the off-board mains note and the etching safety note', () => {
    const safety =
      'Wear gloves and eye protection and work where the air moves. Ferric chloride stains and corrodes. The iron for toner transfer is hot enough to burn. Give the used etchant back to your teacher; never pour it down the drain.'
    for (const id of CIRCUIT_ORDER) {
      const t = allText(pages(pdfOf(id)).flatMap(p => p.ops))
      expect(t).toContain(safety)
      expect(allText(sheet(id, 'Safety'))).toContain(safety)
      expect(allText(sheet(id, 'Placement'))).toContain('Wear eye protection when drilling.')
    }
    const note = CIRCUITS.psu.offBoard ?? ''
    expect(note.length).toBeGreaterThan(20)
    expect(allText(sheet('psu', 'Schematic'))).toContain(note)
  })

  it('a board that has not passed cannot be turned into a PDF', () => {
    expect(() => boardPdf(psuBoard, { code: CODE, date: DATE })).toThrow()
    // A pass flag left on a board that no longer passes is not enough either.
    const broken = { ...applyEdit(FIXTURES.starter, { kind: 'deleteTrace', id: 'n1' }), passed: true }
    expect(() => boardPdf(broken, { code: CODE, date: DATE })).toThrow()
    expect(() => boardPdf(FIXTURES.starter, { code: CODE, date: DATE })).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// Labels. A label touching a polarity mark misreads ("+J1"), and one sitting
// on an outline or a pad hides which part it names. These read the drawn ink
// back from the PDF's own operators, sorted by the marked-content tags the
// writer puts round the polarity marks (/Mark) and the labels (/Label).
// ---------------------------------------------------------------------------

interface InkPath {
  pts: Array<{ x: number; y: number }>
  w: number
  fill: boolean
  tags: string[]
}

interface InkText extends Text {
  tags: string[]
  /** Which /Label section the text is in, counted from 1; 0 outside any. */
  group: number
}

/** Every painted path and every line of text in `ops`, with the tags open round it. */
function inked(ops: Op[]): { paths: InkPath[]; texts: InkText[] } {
  const paths: InkPath[] = []
  const textsOut: InkText[] = []
  const tags: string[] = []
  const groups: number[] = []
  let opened = 0
  let w = 1
  let cur: Array<{ x: number; y: number }> = []
  let size = 0
  let tx = 0
  let ty = 0
  for (const o of ops) {
    const n = o.args.filter((a): a is number => typeof a === 'number')
    if (o.op === 'BMC') {
      tags.push(String(o.args[0]).slice(1))
      groups.push(tags[tags.length - 1] === 'Label' ? ++opened : (groups[groups.length - 1] ?? 0))
    } else if (o.op === 'EMC') {
      tags.pop()
      groups.pop()
    }
    else if (o.op === 'w') w = n[0] ?? w
    else if (o.op === 'm' || o.op === 'l' || o.op === 'c') {
      for (let i = 0; i + 1 < n.length; i += 2) cur.push({ x: n[i] ?? NaN, y: n[i + 1] ?? NaN })
    } else if (o.op === 're') {
      const [x = NaN, y = NaN, rw = NaN, rh = NaN] = n
      cur.push({ x, y }, { x: x + rw, y: y + rh })
    } else if (o.op === 'S' || o.op === 'f') {
      paths.push({ pts: cur, w, fill: o.op === 'f', tags: [...tags] })
      cur = []
    } else if (o.op === 'Tf') size = Number(o.args[1])
    else if (o.op === 'Tm') {
      tx = Number(o.args[4])
      ty = Number(o.args[5])
    } else if (o.op === 'Tj') {
      textsOut.push({ s: unescape(String(o.args[0])), x: tx, y: ty, size, tags: [...tags], group: groups[groups.length - 1] ?? 0 })
    }
  }
  return { paths, texts: textsOut }
}

interface PBox {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** A line of Helvetica's ink, in points: cap height above the baseline, descender below. */
const textBox = (t: Text): PBox => ({ x0: t.x, x1: t.x + textWidth(t.s, t.size), y0: t.y - 0.21 * t.size, y1: t.y + 0.72 * t.size })
const growBox = (b: PBox, d: number): PBox => ({ x0: b.x0 - d, x1: b.x1 + d, y0: b.y0 - d, y1: b.y1 + d })
const meet = (p: PBox, q: PBox): boolean => p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1
const inBox = (p: { x: number; y: number }, b: PBox): boolean => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1

/** True when a stroked path's ink comes within `clear` points of the box, walked in steps of a twentieth of a point. */
function strokeNear(path: InkPath, b: PBox, clear: number): boolean {
  const g = growBox(b, clear + path.w / 2)
  for (let i = 0; i + 1 < path.pts.length; i++) {
    const a = path.pts[i]
    const e = path.pts[i + 1]
    if (!a || !e) continue
    const steps = Math.max(1, Math.ceil(Math.hypot(e.x - a.x, e.y - a.y) / 0.05))
    for (let k = 0; k <= steps; k++) {
      if (inBox({ x: a.x + ((e.x - a.x) * k) / steps, y: a.y + ((e.y - a.y) * k) / steps }, g)) return true
    }
  }
  return path.pts.length === 1 && !!path.pts[0] && inBox(path.pts[0], g)
}

function pathNear(path: InkPath, b: PBox, clear: number): boolean {
  if (!path.fill) return strokeNear(path, b, clear)
  const xs = path.pts.map(p => p.x)
  const ys = path.pts.map(p => p.y)
  return meet(growBox(b, clear), { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) })
}

/**
 * The gaps the tests insist on, in mm: wide to a polarity mark, narrower to
 * other ink. Two parts' labels must sit further apart than one label's own
 * lines (0.37 of the size), or they read as one block: half the size, in points.
 */
const MARK_GAP = 0.8
const INK_GAP = 0.2
const LABEL_SPACE = 0.5

function labelClashes(ops: Op[]): string[] {
  const { paths, texts: all } = inked(ops)
  const labels = all.filter(t => t.tags.includes('Label'))
  const marks = paths.filter(p => p.tags.includes('Mark'))
  const ink = paths.filter(p => !p.tags.includes('Mark'))
  const out: string[] = []
  labels.forEach((l, i) => {
    const b = textBox(l)
    for (const m of marks) if (strokeNear(m, b, MARK_GAP * PT_PER_MM)) out.push(`"${l.s}" touches a polarity mark`)
    for (const p of ink) if (pathNear(p, b, INK_GAP * PT_PER_MM)) out.push(`"${l.s}" touches a line, a pin or a hole`)
    labels.forEach((o, j) => {
      if (j > i && o.group !== l.group && meet(growBox(b, LABEL_SPACE * l.size), textBox(o))) out.push(`"${l.s}" runs into "${o.s}"`)
    })
  })
  return [...new Set(out)]
}

describe('labels on the placement and schematic sheets', () => {
  it('no label touches a polarity mark, another label, an outline, a pin or a wire', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const tag of ['Placement', 'Schematic']) {
        const ops = sheet(id, tag)
        const labelText = inked(ops).texts.filter(t => t.tags.includes('Label')).map(t => t.s)
        // Every part is labelled, so a label cannot pass by not being drawn.
        for (const p of CIRCUITS[id].parts) expect(labelText, `${id} ${tag}`).toContain(p.ref)
        expect(inked(ops).paths.filter(p => p.tags.includes('Mark')).length, `${id} ${tag}`).toBeGreaterThan(0)
        expect(labelClashes(ops), `${id} ${tag}`).toEqual([])
      }
    }
  })

  it('the clash reader sees a label set on a polarity mark, on an outline and on another label', () => {
    const ops = sheet('starter', 'Placement')
    const { paths, texts: all } = inked(ops)
    const mark = paths.find(p => p.tags.includes('Mark'))
    const outline = paths.find(p => !p.tags.includes('Mark') && !p.fill && p.w < 1)
    const [a, b] = all.filter(t => t.tags.includes('Label'))
    expect(mark && outline && a && b).toBeTruthy()
    if (!mark?.pts[0] || !outline?.pts[1] || !a || !b) return
    // Re-set a label onto each, as a defective layout would.
    const moved = (t: Text, x: number, y: number): Op[] => [
      { op: 'BMC', args: ['/Label'] }, { op: 'Tf', args: ['/F1', t.size] },
      { op: 'Tm', args: [1, 0, 0, 1, x, y] }, { op: 'Tj', args: [`(${t.s})`] }, { op: 'EMC', args: [] },
    ]
    const labelled = new Set(all.filter(t => t.tags.includes('Label')).map(t => `(${t.s})`))
    const strip = ops.filter(o => o.op !== 'Tj' || !labelled.has(String(o.args[0])))
    expect(labelClashes(strip)).toEqual([])
    expect(labelClashes([...strip, ...moved(a, mark.pts[0].x + 1, mark.pts[0].y - 1)])).not.toEqual([])
    expect(labelClashes([...strip, ...moved(a, outline.pts[1].x - 1, outline.pts[1].y - 1)])).not.toEqual([])
    // Two labels a hair apart, nowhere near other ink: the board's own middle.
    const mid = { x: 300, y: 600 }
    expect(labelClashes([...strip, ...moved(a, mid.x, mid.y)])).toEqual([])
    expect(labelClashes([...strip, ...moved(a, mid.x, mid.y), ...moved(b, mid.x + 2, mid.y + 1)])).not.toEqual([])
  })

  it('on screen too, schematic labels keep clear of marks, ink and each other', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const size of [5, SCREEN_LABEL]) {
        const l = schematicLayout(CIRCUITS[id], { size, maxW: 199, maxH: 95, spill: size !== 5 })
        expect(l.labels.map(x => x.ref).sort()).toEqual(CIRCUITS[id].parts.map(p => p.ref).sort())
        const ink = [...l.wires, ...l.symbols.flatMap(s => s.strokes)]
        const marks = l.symbols.flatMap(s => s.marks)
        l.labels.forEach((lab, i) => {
          const where = `${id} at ${size} pt: ${lab.ref}`
          // In the PDF a label stays in the sheet's room; on screen the view box takes it in.
          const room = size === 5 ? { x0: 0, x1: 199, y0: 0, y1: l.h } : l.extent
          expect(lab.box.x0, where).toBeGreaterThanOrEqual(room.x0)
          expect(lab.box.x1, where).toBeLessThanOrEqual(room.x1)
          expect(lab.box.y0, where).toBeGreaterThanOrEqual(room.y0)
          expect(lab.box.y1, where).toBeLessThanOrEqual(room.y1)
          for (const m of marks) expect(strokeHitsBox(m, lab.box, MARK_GAP), `${where} on a mark`).toBe(false)
          for (const s of ink) expect(strokeHitsBox(s, lab.box, INK_GAP), `${where} on a line`).toBe(false)
          for (const d of l.dots) {
            expect(meet(growBox(lab.box, INK_GAP), { x0: d.c.x - d.r, x1: d.c.x + d.r, y0: d.c.y - d.r, y1: d.c.y + d.r }), `${where} on a dot`).toBe(false)
          }
          l.labels.forEach((o, j) => {
            if (j > i) expect(meet(growBox(lab.box, (LABEL_SPACE * size) / PT_PER_MM), o.box), `${where} on ${o.ref}`).toBe(false)
          })
        })
      }
    }
  })
})

describe('the page count', () => {
  it('a layout that needs more than two pages is refused, not printed on a third', () => {
    // A long off-board note makes the schematic sheet tall enough that the
    // safety note no longer fits on page 2. Each sheet still fits a page, so
    // the refusal is about the page count and nothing else.
    const c = CIRCUITS.starter
    const before = c.offBoard
    const note = (n: number): string => Array.from({ length: n }, (_, i) => `Line ${i + 1} of a long note about the board.`).join(' ')
    try {
      c.offBoard = note(195)
      expect(() => pdfOf('starter')).toThrow(/more than two pages/)
      c.offBoard = note(100)
      expect(pages(pdfOf('starter')).length).toBe(2)
    } finally {
      c.offBoard = before
    }
    expect(pages(pdfOf('starter')).length).toBe(1)
  })
})

describe('placement labels on a crowded board', () => {
  // The placement sheet is drawn from the student's own board, not only from
  // the fixtures, and a real board can crowd its labels. These drive
  // `placementLabels` directly with boards no fixture has.
  const labelsMeet = (ls: PlacedLabel[], clear: number): string[] => {
    const out: string[] = []
    const boxed = ls.filter((l): l is PlacedLabel & { box: NonNullable<PlacedLabel['box']> } => l.box !== null)
    boxed.forEach((l, i) =>
      boxed.forEach((o, j) => {
        if (j > i && meet(growBox(l.box, clear), o.box)) out.push(`${l.ref} meets ${o.ref}`)
      }),
    )
    return out
  }
  const board = (circuit: CircuitId, placements: Board['placements']): Board => ({ circuit, placements, traces: [], passed: false })

  it('two parts whose best spots coincide get two separate labels', () => {
    // D1 hugs the top edge, so its own best spot is the gap below it. D2 is
    // one gap lower, with D3 tight under it, so its own best spot is that
    // same gap above it. Each part's first choice is the one spot.
    const b = board('psu', [
      { ref: 'D1', at: { x: 5, y: 2 }, rot: 0 },
      { ref: 'D2', at: { x: 5, y: 7.62 }, rot: 0 },
      { ref: 'D3', at: { x: 5, y: 10.16 }, rot: 0 },
    ])
    const ls = placementLabels(b)
    expect(ls.map(l => l.ref)).toEqual(['D1', 'D2', 'D3'])
    for (const l of ls) expect(l.at, l.ref).not.toBeNull()
    // Both labels would sit between the two bodies if each took its own best spot.
    const gap = (l: PlacedLabel): boolean => !!l.at && l.at.y > 3.2 && l.at.y < 6.42 && Math.abs(l.at.x - 10.08) < 3
    expect(ls.filter(gap).length).toBeGreaterThanOrEqual(1)
    expect(labelsMeet(ls, 0.25)).toEqual([])
  })

  it('no two labels meet on 300 random crowded boards, at the print size and larger', () => {
    let seed = 7
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const rots = [0, 90, 180, 270] as const
    for (let n = 0; n < 300; n++) {
      const id = (['starter', 'psu', 'flasher'] as const)[n % 3] ?? 'psu'
      const c = CIRCUITS[id]
      const placements = c.parts.map(p => ({
        ref: p.ref,
        at: { x: Math.round(rnd() * c.board.w * 2) / 2, y: Math.round(rnd() * c.board.h * 2) / 2 },
        rot: rots[Math.floor(rnd() * 4)] ?? 0,
      }))
      const size = n % 5 === 0 ? 12 : 5
      const ls = placementLabels(board(id, placements), size)
      expect(ls.length).toBe(placements.length)
      expect(labelsMeet(ls, 0.25), `${id} board ${n} at ${size} pt`).toEqual([])
    }
  })

  it('with no room anywhere a label is left off the drawing, never set on another', () => {
    // Labels far too big for the board: the first that fits takes the room,
    // the rest have none.
    const ls = placementLabels(FIXTURES.flasher, 40)
    expect(ls.some(l => l.at === null)).toBe(true)
    for (const l of ls) expect(l.at === null, l.ref).toBe(l.box === null)
    expect(labelsMeet(ls, 0.25)).toEqual([])
    // Somewhat too big: some labels must fall back to sitting over a line,
    // and still never meet. That fallback looks anywhere on the board, and
    // there is still room on the board, so every label stays on the drawing.
    const mid = placementLabels(FIXTURES.psu, 16)
    expect(labelsMeet(mid, 0.25)).toEqual([])
    expect(mid.filter(l => l.at === null).map(l => l.ref)).toEqual([])
  })

  it('every fixture prints every label on the drawing, so the legend fallback is not in use', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const l of placementLabels(FIXTURES[id])) expect(l.at, `${id} ${l.ref}`).not.toBeNull()
      expect(allText(sheet(id, 'Placement'))).not.toContain('No room to label')
    }
  })
})

describe('placement labels stay off what the student drills and reads', () => {
  // Students drill and solder from the placement sheet. A label on a drill
  // dot or on a "+" or band hides the very thing they need, which is worse
  // than leaving the label off, so no fallback may put one there.
  const PAD_GAP = 0.25
  const MARK_LABEL_GAP = 0.8

  function onPadsOrMarks(b: Board, ls: PlacedLabel[]): string[] {
    const pads = boardPads(b).map(p => {
      const { a, b: e, r } = p.shape
      return { id: p.key, box: { x0: Math.min(a.x, e.x) - r, x1: Math.max(a.x, e.x) + r, y0: Math.min(a.y, e.y) - r, y1: Math.max(a.y, e.y) + r } }
    })
    const marks = polarityMarks(b)
    const out: string[] = []
    for (const l of ls) {
      if (!l.box) continue
      for (const p of pads) if (meet(growBox(l.box, PAD_GAP), p.box)) out.push(`${l.ref} on pad ${p.id}`)
      for (const m of marks) if (strokeHitsBox(m, l.box, MARK_LABEL_GAP)) out.push(`${l.ref} on a polarity mark`)
    }
    return out
  }

  it('the reader sees a label set on a pad and on a mark', () => {
    const b = FIXTURES.starter
    const pad = boardPads(b)[0]
    const mark = polarityMarks(b)[0]
    expect(pad && mark).toBeTruthy()
    if (!pad || !mark?.pts[0]) return
    const at = (c: { x: number; y: number }): PlacedLabel => ({ ref: 'X', at: c, box: { x0: c.x - 1, x1: c.x + 1, y0: c.y - 0.6, y1: c.y + 0.6 } })
    expect(onPadsOrMarks(b, [at(pad.center)])).not.toEqual([])
    expect(onPadsOrMarks(b, [at(mark.pts[0])])).not.toEqual([])
    expect(polarityMarks(FIXTURES.psu).length).toBeGreaterThan(5)
  })

  it('no label box meets a pad or a polarity mark, on the fixtures at the print size and larger', () => {
    for (const id of CIRCUIT_ORDER) {
      for (const size of [5, 12, 16, 24, 40]) {
        expect(onPadsOrMarks(FIXTURES[id], placementLabels(FIXTURES[id], size)), `${id} at ${size} pt`).toEqual([])
      }
    }
  })

  it('no label box meets a pad or a polarity mark on 300 random crowded boards', () => {
    let seed = 11
    const rnd = (): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const rots = [0, 90, 180, 270] as const
    for (let n = 0; n < 300; n++) {
      const id = (['starter', 'psu', 'flasher'] as const)[n % 3] ?? 'psu'
      const c = CIRCUITS[id]
      const b: Board = {
        circuit: id,
        traces: [],
        passed: false,
        placements: c.parts.map(p => ({
          ref: p.ref,
          at: { x: Math.round(rnd() * c.board.w * 2) / 2, y: Math.round(rnd() * c.board.h * 2) / 2 },
          rot: rots[Math.floor(rnd() * 4)] ?? 0,
        })),
      }
      const size = n % 5 === 0 ? 12 : 5
      expect(onPadsOrMarks(b, placementLabels(b, size)), `${id} board ${n} at ${size} pt`).toEqual([])
    }
  })
})
