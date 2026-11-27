import type { Footprint, PadDef, PadShape, Pt } from '../../lib/pcb'

/**
 * The footprints, all millimetres, origin at pad 1, y down. Pads sit in a row
 * along x. For an oval pad `w` is the extent along that row and `h` across it.
 * Pad sizes are the plan's: round 2.2 mm on a 1.0 mm drill, oval 1.7 x 2.4 mm
 * on 0.8 mm at 2.54 mm pitch, and 1.8 x 2.8 mm on 1.0 mm for the 7805, so a
 * 0.4 mm ring and a clear gap between neighbouring pins survive on every part.
 */

const r2 = (n: number): number => Math.round(n * 100) / 100

function pt(x: number, y: number): Pt {
  return { x: r2(x), y: r2(y) }
}

/** A closed rectangle as a polyline. */
function rect(x: number, y: number, w: number, h: number): Pt[] {
  return [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h), pt(x, y)]
}

/** Points on an arc, angles in degrees, y down, so 90 degrees points down. */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, steps: number): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180
    out.push(pt(cx + r * Math.cos(a), cy + r * Math.sin(a)))
  }
  return out
}

function circle(cx: number, cy: number, r: number): Pt[] {
  return arc(cx, cy, r, 0, 360, 32)
}

/**
 * A round body with one flat side, closed. `flatDir` is the side the flat is on:
 * 'right' or 'down'. `cut` is how far the flat sits from the centre.
 */
function flatBody(cx: number, cy: number, r: number, cut: number, flatDir: 'right' | 'down'): Pt[] {
  const half = (Math.acos(cut / r) * 180) / Math.PI
  // The kept arc runs the long way round, away from the flat's side.
  const centreAngle = flatDir === 'right' ? 0 : 90
  const pts = arc(cx, cy, r, centreAngle + half, centreAngle + 360 - half, 30)
  const first = pts[0]
  if (first) pts.push(first)
  return pts
}

function row(ids: string[], pitch: number, shape: PadShape, w: number, h: number, drill: number): PadDef[] {
  return ids.map((id, i) => ({ id, x: r2(i * pitch), y: 0, shape, w, h, drill }))
}

const axialPads = (ids: string[]): PadDef[] => row(ids, 10.16, 'round', 2.2, 2.2, 1.0)
const axialCourtyard = { x: -1.5, y: -1.8, w: 13.16, h: 3.6 }
const axialOutline: Pt[][] = [
  rect(2.4, -1.2, 5.36, 2.4),
  [pt(0, 0), pt(2.4, 0)],
  [pt(7.76, 0), pt(10.16, 0)],
]

export const FOOTPRINTS: Record<string, Footprint> = {
  // Resistors. Pads are named 1 and 2.
  'axial-400': {
    id: 'axial-400',
    pads: axialPads(['1', '2']),
    courtyard: axialCourtyard,
    outline: axialOutline,
  },

  // A 1 W resistor: a longer, fatter body than a quarter watt one, so its
  // pads sit 15.24 mm apart. Pads are named 1 and 2.
  'axial-600': {
    id: 'axial-600',
    pads: row(['1', '2'], 15.24, 'round', 2.2, 2.2, 1.0),
    courtyard: { x: -1.5, y: -2.6, w: 18.24, h: 5.2 },
    outline: [rect(2.62, -2.2, 10, 4.4), [pt(0, 0), pt(2.62, 0)], [pt(12.62, 0), pt(15.24, 0)]],
  },

  // The 1N4007 on the same 10.16 mm pitch. A diode has a direction, so its
  // pads are A and K and the cathode end carries a band.
  'diode-400': {
    id: 'diode-400',
    pads: axialPads(['A', 'K']),
    courtyard: axialCourtyard,
    outline: axialOutline,
    polarity: { kind: 'band', at: pt(7.2, 0) },
  },

  // 1000 uF, 10 mm can.
  'radial-5.0': {
    id: 'radial-5.0',
    pads: row(['+', '-'], 5.0, 'round', 2.2, 2.2, 1.0),
    courtyard: { x: -2.75, y: -5.25, w: 10.5, h: 10.5 },
    outline: [circle(2.5, 0, 5)],
    polarity: { kind: 'plus', at: pt(-1.7, 0) },
  },

  // 10 uF and 100 uF, up to a 6.3 mm can.
  'radial-2.54': {
    id: 'radial-2.54',
    pads: row(['+', '-'], 2.54, 'oval', 1.7, 2.4, 0.8),
    courtyard: { x: -2.1, y: -3.4, w: 6.74, h: 6.8 },
    outline: [circle(1.27, 0, 3.15)],
    polarity: { kind: 'plus', at: pt(-1.3, 0) },
  },

  // Ceramic disc capacitors. No polarity.
  'disc-5.08': {
    id: 'disc-5.08',
    pads: row(['1', '2'], 5.08, 'round', 2.2, 2.2, 1.0),
    courtyard: { x: -1.5, y: -2.6, w: 8.08, h: 5.2 },
    outline: [rect(1.2, -2.2, 2.68, 4.4), [pt(0, 0), pt(1.2, 0)], [pt(3.88, 0), pt(5.08, 0)]],
  },

  // 5 mm LED. The flat side of the rim is the cathode, K.
  'led-5mm': {
    id: 'led-5mm',
    pads: row(['A', 'K'], 2.54, 'oval', 1.7, 2.4, 0.8),
    courtyard: { x: -1.8, y: -3.2, w: 6.14, h: 6.4 },
    outline: [flatBody(1.27, 0, 2.5, 2.1, 'right')],
    polarity: { kind: 'flat', at: pt(3.37, 0) },
  },

  // TO-92 transistor, pins E B C seen from the flat face.
  'to92-ebc': {
    id: 'to92-ebc',
    pads: row(['E', 'B', 'C'], 2.54, 'oval', 1.7, 2.4, 0.8),
    courtyard: { x: -1.3, y: -3.0, w: 7.68, h: 5.2 },
    outline: [flatBody(2.54, 0, 2.6, 1.8, 'down')],
    polarity: { kind: 'flat', at: pt(2.54, 1.8) },
  },

  // 7805 in a TO-220. The courtyard runs on past the tab to keep the heatsink clear.
  'to220-igo': {
    id: 'to220-igo',
    pads: row(['IN', 'GND', 'OUT'], 2.54, 'oval', 1.8, 2.8, 1.0),
    courtyard: { x: -3.5, y: -7.5, w: 12.08, h: 10.5 },
    outline: [rect(-2.46, -2.25, 10, 4.5), [pt(-2.46, -1.0), pt(7.54, -1.0)]],
    polarity: { kind: 'tab', at: pt(2.54, -2.25) },
  },

  // Two-way screw terminal block.
  'terminal-2': {
    id: 'terminal-2',
    pads: row(['1', '2'], 5.08, 'round', 2.2, 2.2, 1.2),
    courtyard: { x: -3, y: -4.2, w: 11.16, h: 8.4 },
    outline: [rect(-2.54, -3.75, 10.16, 7.5)],
  },

  // Two pads for the 9 V battery clip's leads.
  'wire-pads-2': {
    id: 'wire-pads-2',
    pads: row(['+', '-'], 5.08, 'round', 2.2, 2.2, 1.0),
    courtyard: { x: -2, y: -2.5, w: 9.08, h: 5 },
    outline: [rect(-1.6, -1.6, 8.28, 3.2)],
    polarity: { kind: 'plus', at: pt(0, -2.0) },
  },
}
