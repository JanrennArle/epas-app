/**
 * Everything printed or lit on the meter, drawn on canvases in code: the LCD, the
 * dial legend and the face printing. No fonts are fetched; text uses the system
 * sans, and the digits are drawn as seven-segment bars the way the real LCD is.
 */
import { DIAL } from '../../lib/meter'
import type { Display, MeterFn } from '../../lib/meter'
import { FACE, FACE_PRINT, LCD, LEGEND, dialAngle } from './model'
import type { PrintArt } from './parts'

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D | null } {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, g: c.getContext('2d') }
}

const SANS = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif'

// ---------- the LCD ----------

const LCD_BG = '#B9C4A8'
const INK = '#1C211E'
const GHOST = 'rgba(28, 33, 30, 0.035)'
export const LCD_PX: [number, number] = [768, Math.round((768 * LCD.height) / LCD.width)]

type Seg = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g'
const SEGMENTS: Record<string, Seg[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'], '1': ['b', 'c'], '2': ['a', 'b', 'g', 'e', 'd'], '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'], '5': ['a', 'f', 'g', 'c', 'd'], '6': ['a', 'f', 'g', 'e', 'd', 'c'], '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'], '9': ['a', 'b', 'c', 'd', 'f', 'g'], '-': ['g'],
}
const ALL: Seg[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

/** One segment as a pointed bar, drawn in a digit box w x h at (x, y), leaning like a real LCD. */
function segment(g: CanvasRenderingContext2D, s: Seg, x: number, y: number, w: number, h: number, t: number) {
  const gap = t * 0.14
  const half = t / 2
  const mid = h / 2
  // Bar ends: horizontal bars run between the verticals, vertical bars between the horizontals.
  const hor = (yy: number): [number, number][] => [
    [gap + half, yy], [gap + t, yy - half], [w - gap - t, yy - half], [w - gap - half, yy], [w - gap - t, yy + half], [gap + t, yy + half],
  ]
  const ver = (xx: number, y0: number, y1: number): [number, number][] => [
    [xx, y0 + gap + half], [xx + half, y0 + gap + t], [xx + half, y1 - gap - t], [xx, y1 - gap - half], [xx - half, y1 - gap - t], [xx - half, y0 + gap + t],
  ]
  const pts = s === 'a' ? hor(half) : s === 'g' ? hor(mid) : s === 'd' ? hor(h - half)
    : s === 'b' ? ver(w - half, half, mid) : s === 'c' ? ver(w - half, mid, h - half)
      : s === 'f' ? ver(half, half, mid) : ver(half, mid, h - half)
  const lean = 0.09
  g.beginPath()
  pts.forEach(([px, py], i) => {
    const X = x + px + (h - py) * lean
    const Y = y + py
    if (i === 0) g.moveTo(X, Y)
    else g.lineTo(X, Y)
  })
  g.closePath()
  g.fill()
}

function speaker(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.beginPath()
  g.moveTo(x, y - s * 0.22)
  g.lineTo(x + s * 0.22, y - s * 0.22)
  g.lineTo(x + s * 0.5, y - s * 0.48)
  g.lineTo(x + s * 0.5, y + s * 0.48)
  g.lineTo(x + s * 0.22, y + s * 0.22)
  g.lineTo(x, y + s * 0.22)
  g.closePath()
  g.fill()
  g.lineWidth = s * 0.08
  g.lineCap = 'round'
  for (const r of [0.34, 0.6]) {
    g.beginPath()
    g.arc(x + s * 0.5, y, s * r, -Math.PI / 4, Math.PI / 4)
    g.stroke()
  }
}

/**
 * Draws the LCD: up to four seven-segment digits, right-aligned, with the decimal point
 * and a minus sign where the text has them; a lone over-range 1 at the left, as on the
 * real meter; the unit annunciator small at the right, and a speaker when it beeps.
 * Blank when the text is empty. Redraws into `into` when given, so the scene keeps one texture.
 */
export function displayTexture(shown: Display, into?: HTMLCanvasElement): HTMLCanvasElement {
  const [W, H] = LCD_PX
  const target = into ?? canvas(W, H).c
  const g = target.getContext('2d')
  if (!g) return target
  g.fillStyle = LCD_BG
  g.fillRect(0, 0, W, H)
  // A faint inner shade at the top edge, where the bezel overhangs the glass.
  const shade = g.createLinearGradient(0, 0, 0, H * 0.18)
  shade.addColorStop(0, 'rgba(0,0,0,0.16)')
  shade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = shade
  g.fillRect(0, 0, W, H * 0.18)
  if (shown.text === '') return target

  // Proportions of a real LCD digit: about half as wide as it is tall, bars a tenth of its height.
  const cellW = W * 0.18
  const digitW = cellW * 0.72
  const digitH = H * 0.56
  const t = digitH * 0.1
  const top = H * 0.22
  const left = W * 0.1
  const cells: { ch: string; dp: boolean }[] = []
  const neg = shown.text.startsWith('-')
  for (const ch of neg ? shown.text.slice(1) : shown.text) {
    if (ch === '.') {
      const last = cells[cells.length - 1]
      if (last) last.dp = true
    } else cells.push({ ch, dp: false })
  }
  // Over range: the lone 1 stands in the leftmost place. Anything else is right-aligned.
  const start = shown.overload ? 0 : Math.max(0, 4 - cells.length)
  for (let i = 0; i < 4; i++) {
    const x = left + i * cellW
    g.fillStyle = GHOST
    for (const s of ALL) segment(g, s, x, top, digitW, digitH, t)
    const cell = cells[i - start]
    if (!cell) continue
    g.fillStyle = INK
    for (const s of SEGMENTS[cell.ch] ?? []) segment(g, s, x, top, digitW, digitH, t)
    if (cell.dp) {
      g.beginPath()
      g.arc(x + digitW + (cellW - digitW) * 0.45, top + digitH - t * 0.5, t * 0.6, 0, Math.PI * 2)
      g.fill()
    }
  }
  g.fillStyle = INK
  if (neg) {
    const y = top + digitH / 2
    g.fillRect(W * 0.02, y - t / 2, W * 0.065, t)
  }
  if (shown.unit) {
    g.font = `700 ${Math.round(H * 0.19)}px ${SANS}`
    g.textAlign = 'right'
    g.textBaseline = 'alphabetic'
    g.fillText(shown.unit, W * 0.965, top + digitH)
  }
  if (shown.beep) {
    g.strokeStyle = INK
    speaker(g, W * 0.86, top + digitH * 0.2, H * 0.16)
  }
  return target
}

// ---------- the dial legend ----------

export const LEGEND_PX = 1024
const LEGEND_WHITE = '#EEEEE6'
const LEGEND_YELLOW = '#F0C43A'

const SECTION_NAME: Partial<Record<MeterFn, string>> = { dcv: 'DCV', acv: 'ACV', ohm: 'Ω', cap: 'F', dca: 'DCA' }

function diodeSymbol(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  // A triangle pointing right into a bar, then a small speaker: the diode and buzzer position.
  g.beginPath()
  g.moveTo(x - s * 0.55, y - s * 0.32)
  g.lineTo(x - s * 0.55, y + s * 0.32)
  g.lineTo(x - s * 0.08, y)
  g.closePath()
  g.fill()
  g.fillRect(x - s * 0.08, y - s * 0.34, s * 0.09, s * 0.68)
  g.fillRect(x - s * 0.8, y - s * 0.035, s * 0.25, s * 0.07)
  g.fillRect(x, y - s * 0.035, s * 0.16, s * 0.07)
  speaker(g, x + s * 0.24, y, s * 0.62)
}

/** The ring of position labels round the dial, grouped by section, with section names. */
export function dialLegend(): HTMLCanvasElement {
  const { c, g } = canvas(LEGEND_PX, LEGEND_PX)
  if (!g) return c
  const s = LEGEND_PX / (LEGEND.half * 2)
  const cx = LEGEND_PX / 2
  const at = (a: number, r: number): [number, number] => [cx + Math.sin(a) * r * s, cx - Math.cos(a) * r * s]
  g.strokeStyle = LEGEND_WHITE
  g.fillStyle = LEGEND_WHITE
  g.lineCap = 'round'
  const labelPx = Math.round(0.27 * s / 0.72)
  for (const d of DIAL) {
    const a = dialAngle(d.id)
    const [x0, y0] = at(a, LEGEND.tickIn)
    const [x1, y1] = at(a, LEGEND.tickOut)
    g.lineWidth = d.fn === 'off' ? 6 : 3.5
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
    // Horizontal labels crowd where the ring runs across the page (top and bottom), so
    // those sit a little further out, and every label is held to the space between ticks.
    const [x, y] = at(a, LEGEND.label + 0.16 * Math.cos(a) ** 2)
    if (d.fn === 'diode') {
      diodeSymbol(g, x, y, labelPx * 0.95)
      continue
    }
    g.font = `700 ${d.fn === 'off' || d.fn === 'hfe' ? Math.round(labelPx * 0.92) : labelPx}px ${SANS}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(d.label, x, y, 0.54 * s)
  }
  // Section arcs and names: a thin bracket round each group of ranges.
  const groups: { fn: MeterFn; from: number; to: number }[] = []
  for (const d of DIAL) {
    const a = dialAngle(d.id)
    const last = groups[groups.length - 1]
    if (last && last.fn === d.fn) last.to = a
    else groups.push({ fn: d.fn, from: a, to: a })
  }
  g.strokeStyle = LEGEND_YELLOW
  g.fillStyle = LEGEND_YELLOW
  g.lineWidth = 4
  const pad = (4 * Math.PI) / 180
  for (const grp of groups) {
    const name = SECTION_NAME[grp.fn]
    if (!name) continue
    g.beginPath()
    g.arc(cx, cx, LEGEND.arc * s, grp.from - pad - Math.PI / 2, grp.to + pad - Math.PI / 2)
    g.stroke()
    for (const a of [grp.from - pad, grp.to + pad]) {
      const [xa, ya] = at(a, LEGEND.arc)
      const [xb, yb] = at(a, LEGEND.arc - 0.14)
      g.beginPath()
      g.moveTo(xa, ya)
      g.lineTo(xb, yb)
      g.stroke()
    }
    const [x, y] = at((grp.from + grp.to) / 2, LEGEND.name)
    g.font = `800 ${Math.round(labelPx * 1.02)}px ${SANS}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(name, x, y)
  }
  return c
}

// ---------- the face printing ----------

export const FACE_PX_PER_CM = 80
const TONE = { white: '#EEEEE6', grey: '#A7ADAF', yellow: LEGEND_YELLOW }

/** The jack labels, Cx, hFE, POWER, HOLD and the model number, as printed on the face plate. */
export function faceLabels(): HTMLCanvasElement {
  const s = FACE_PX_PER_CM
  const { c, g } = canvas(Math.round(FACE.width * s), Math.round(FACE.height * s))
  if (!g) return c
  const top = FACE.centreV + FACE.height / 2
  for (const p of FACE_PRINT) {
    g.font = `${p.bold ? 800 : 600} ${Math.round((p.size * s) / 0.72)}px ${SANS}`
    g.fillStyle = TONE[p.tone ?? 'white']
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(p.text, (p.at[0] + FACE.width / 2) * s, (top - p.at[1]) * s)
  }
  return c
}

/** A part's printed marking: dark text on a light print, sized for a small plane. */
/**
 * A part's printing, drawn to the print's own proportions so nothing stretches.
 * Text fills the height it is given; vertical text runs up the long side, as the
 * value does along an electrolytic's can. The stripe is an electrolytic's minus
 * stripe: a lighter band printed with minus signs down its length.
 */
export function printTexture(art: PrintArt, size: [number, number]): HTMLCanvasElement {
  const [w, h] = size
  const scale = 1024 / Math.max(w, h, 1e-6)
  const cw = Math.max(16, Math.round(w * scale))
  const ch = Math.max(16, Math.round(h * scale))
  const { c, g } = canvas(cw, ch)
  if (!g) return c
  if (art.kind === 'stripe') {
    g.fillStyle = art.ground
    g.fillRect(0, 0, cw, ch)
    g.fillStyle = art.ink
    const bar = cw * 0.6
    const thick = Math.max(2, cw * 0.1)
    const n = Math.max(2, Math.floor(ch / (cw * 0.62)))
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) / n) * ch
      g.fillRect(cw / 2 - bar / 2, y - thick / 2, bar, thick)
    }
    return c
  }
  g.fillStyle = art.ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if (art.vertical) {
    // Reads from the bottom of the canvas to the top, the glyphs' tops toward its left edge.
    g.translate(cw / 2, ch / 2)
    g.rotate(-Math.PI / 2)
    g.font = `700 ${Math.round(cw * 0.72)}px ${SANS}`
    g.fillText(art.text, 0, cw * 0.04, ch * 0.94)
  } else {
    g.font = `700 ${Math.round(ch * 0.72)}px ${SANS}`
    g.fillText(art.text, cw / 2, ch * 0.54, cw * 0.94)
  }
  return c
}
