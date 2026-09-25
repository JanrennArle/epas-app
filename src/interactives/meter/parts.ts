/**
 * The part on the bench mat, as data. Built only from a PartLook: what a
 * student could see by looking at the part. tests/meter-models.test.ts builds
 * every kind in Node, holds each under its triangle budget, and checks that
 * the same look always gives the same model.
 *
 * Part frame: the mat is y = 0, the part's middle is at the origin, and its
 * lead ends lie out along -x and +x in the order leadOrder gives: LEADS' order,
 * or reversed when the look is flipped, so a polar part's band, stripe or longer
 * leg is on either side from sample to sample. Axial parts
 * (resistor, diodes, fuses) lie along x. Radial parts (the electrolytic, the
 * ceramic disc, the LED) stand on their legs with the legs splayed out along
 * the mat, the way a technician bends them apart to clip on.
 *
 * Sizes are true: a 6.3 mm resistor, a DO-41 rectifier, a 5 mm LED, a 5 x 20
 * mm fuse. "Look at the part" in the lab glides in close enough to read them.
 */
import { leadOrder } from '../../lib/samples'
import type { BandColour, PartLook } from '../../lib/samples'
import type { MaterialKey, ShapeInstance, Vec3 } from '../../lib/workbench'

/** What a print shows: text in one ink, or an electrolytic's minus stripe. */
export type PrintArt =
  | { kind: 'text'; text: string; ink: string; vertical?: boolean }
  | { kind: 'stripe'; ground: string; ink: string }

export interface PartPrint {
  art: PrintArt
  /** The middle of a flat print, or of the cylinder a wrapped print is part of. */
  at: Vec3
  /** Width and height in cm. For a wrapped print the width is measured round the curve. */
  size: [number, number]
  rotation?: Vec3
  /** Wrapped round a cylinder of this radius whose axis is the print's own y, facing its own +z. */
  wrap?: number
  /** This print shows which lead is which (the electrolytic's minus stripe). */
  polarity?: true
}

export interface PartModel {
  /** `polarity` marks the shape that shows which lead is which: a diode's band, the LED's cathode anvil. */
  shapes: { inst: ShapeInstance; colour?: string; pick: string; polarity?: true }[]
  /** The tip of each lead, keyed by lead id, where a probe clips on. */
  leadEnds: Record<string, Vec3>
  /** Printed markings, drawn by the scene on planes or curved strips. */
  prints: PartPrint[]
  /** How far in from a lead end a clip bites, when the scene's usual bite would miss the part. */
  bite?: number
}

/** The resistor colour code as printed on real parts. Band red is a part colour, not the safety token. */
export const BAND_HEX: Record<BandColour, string> = {
  black: '#1B1B1B',
  brown: '#6E3B1F',
  red: '#C4262E',
  orange: '#E8761C',
  yellow: '#F1CF26',
  green: '#2F8A3F',
  blue: '#2458B6',
  violet: '#7A3E9E',
  grey: '#8B8C8E',
  white: '#F3F2EC',
  gold: '#C9A23E',
  silver: '#BFC4C9',
}

/** Height of an axial part's axis above the mat: its leads bend down to hold it there. */
const AXIS_Y = 0.42
const WIRE = 0.03
/** The height of a lead lying on the mat. */
const ON_MAT = WIRE + 0.005
/** How far each lead reaches from the middle of the part. */
const REACH = 2.2
/** A radial part's shorter lead: the electrolytic's minus, the LED's cathode. */
const SHORT_REACH = 1.75

/** An axial lead: out of the body's end, bent down to the mat and run out along it. */
function axialLead(side: 1 | -1, from: number, reach = REACH): Vec3[] {
  return [
    [side * from, AXIS_Y, 0],
    [side * (from + 0.18), AXIS_Y, 0],
    [side * (from + 0.3), AXIS_Y - 0.14, 0],
    [side * (from + 0.35), 0.12, 0],
    [side * (from + 0.55), ON_MAT, 0],
    [side * reach, ON_MAT, 0],
  ]
}

/** A radial leg: straight down out of the body, then bent out along the mat. */
function radialLead(side: 1 | -1, pitch: number, top: number, reach: number, z = 0): Vec3[] {
  return [
    [side * pitch, top, z],
    [side * pitch, Math.min(top - 0.12, 0.3), z * 0.4],
    [side * (pitch + 0.1), 0.14, 0],
    [side * (pitch + 0.3), ON_MAT, 0],
    [side * reach, ON_MAT, 0],
  ]
}

/** The part's two leads as wire tubes, left to right as given; each lead's end is its path's last point. */
function wires(ids: readonly string[], path: (side: 1 | -1, id: string) => Vec3[]): Pick<PartModel, 'shapes' | 'leadEnds'> {
  const shapes: PartModel['shapes'] = []
  const leadEnds: Record<string, Vec3> = {}
  ids.slice(0, 2).forEach((id, i) => {
    const side: 1 | -1 = i === 0 ? -1 : 1
    const p = path(side, id)
    shapes.push({ inst: { shape: { kind: 'tube', path: p, radius: WIRE }, material: 'steel' }, pick: `lead:${id}` })
    const end = p[p.length - 1]
    if (end) leadEnds[id] = end
  })
  return { shapes, leadEnds }
}

/** Lying along x: a lathe or cylinder is built standing on y, and this lays it down with its top toward +x. */
const ALONG_X: Vec3 = [0, 0, -Math.PI / 2]
/** A lathe or cylinder stood out of the mat toward the viewer, tipped back by `tilt`. */
const facing = (tilt: number): Vec3 => [Math.PI / 2 - tilt, 0, 0]
/** How far round from the top toward the viewer a print on a lying body faces. */
const PRINT_TURN = 0.55

/** A flat print lying on a body along x at height `axisY`, turned toward the viewer. */
function onAxial(x: number, r: number, axisY: number, size: [number, number], art: PrintArt): PartPrint {
  const d = r + 0.004
  return { art, at: [x, axisY + d * Math.cos(PRINT_TURN), d * Math.sin(PRINT_TURN)], size, rotation: [-Math.PI / 2 + PRINT_TURN, 0, 0] }
}

const textOf = (look: PartLook) => (look.marking.kind === 'text' ? look.marking.text : '')
/** Which side a polar part's second lead (cathode, minus) lies on: +1 on the right, -1 when flipped. */
const secondSide = (look: PartLook): 1 | -1 => (look.flipped ? -1 : 1)

// ---------- the resistor ----------

const LENGTH = 0.63
const HALF = LENGTH / 2
/** The dog-bone: fat end caps, a slimmer middle. [radius, position along the part]. */
const PROFILE: [number, number][] = [
  [0, -HALF], [0.07, -HALF], [0.105, -0.305], [0.12, -0.28], [0.123, -0.24], [0.118, -0.2], [0.104, -0.17], [0.1, -0.14],
  [0.1, 0.14], [0.104, 0.17], [0.118, 0.2], [0.123, 0.24], [0.12, 0.28], [0.105, 0.305], [0.07, HALF], [0, HALF],
]

function radiusAt(x: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, x0] = PROFILE[i - 1]!
    const [r1, x1] = PROFILE[i]!
    if (x >= x0 && x <= x1 && x1 > x0) return r0 + ((r1 - r0) * (x - x0)) / (x1 - x0)
  }
  return 0.1
}

/** Where each band sits: the digit and multiplier bands grouped from one end, the tolerance band apart at the other. */
const BAND_AT: Record<number, number[]> = {
  4: [-0.24, -0.155, -0.07, 0.235],
  5: [-0.245, -0.17, -0.095, -0.02, 0.24],
}

function bandMaterial(c: BandColour): MaterialKey {
  if (c === 'gold') return 'brass'
  if (c === 'silver') return 'steel'
  return 'resistor-body'
}

function resistor(look: PartLook): PartModel {
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'lathe', profile: PROFILE, segments: 32 }, material: 'resistor-body', position: [0, AXIS_Y, 0], rotation: ALONG_X }, pick: 'part' },
  ]
  const bands = look.marking.kind === 'bands' ? look.marking.bands : []
  const at = BAND_AT[bands.length] ?? []
  const width = bands.length === 5 ? 0.04 : 0.045
  bands.forEach((c, i) => {
    const x = at[i]
    if (x === undefined) return
    shapes.push({
      inst: {
        shape: { kind: 'cylinder', radiusTop: radiusAt(x + width / 2) + 0.005, radiusBottom: radiusAt(x - width / 2) + 0.005, height: width, segments: 24 },
        material: bandMaterial(c), position: [x, AXIS_Y, 0], rotation: ALONG_X,
      },
      colour: BAND_HEX[c],
      pick: 'part',
    })
  })
  const l = wires(leadOrder(look), side => axialLead(side, HALF - 0.02))
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints: [] }
}

// ---------- the electrolytic capacitor ----------

/** A 6.3 x 11 mm radial can standing on its legs: radius, height, and the height of its base. */
const CAN = { r: 0.315, h: 1.1, base: 0.47 }

function electrolytic(look: PartLook): PartModel {
  const { r, h, base } = CAN
  const minus = secondSide(look)
  // The sleeve, with the crimp near the base and the sleeve rolled over the top edge.
  const profile: [number, number][] = [
    [0, 0], [0.28, 0], [0.305, 0.02], [r, 0.06], [r, 0.12], [0.298, 0.15], [r, 0.18],
    [r, h - 0.07], [0.308, h - 0.03], [0.29, h - 0.006], [0.27, h], [0, h],
  ]
  const top = base + h
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'lathe', profile, segments: 32 }, material: 'electrolytic-sleeve', position: [0, base, 0] }, pick: 'part' },
    // The bare aluminium top, scored with a vent cross, and the rubber bung the legs come through.
    { inst: { shape: { kind: 'cylinder', radiusTop: 0.268, radiusBottom: 0.268, height: 0.012, segments: 32 }, material: 'aluminium', position: [0, top + 0.004, 0] }, pick: 'part' },
    { inst: { shape: { kind: 'box', size: [0.36, 0.008, 0.022] }, material: 'chip', position: [0, top + 0.01, 0], rotation: [0, Math.PI / 4, 0] }, pick: 'part' },
    { inst: { shape: { kind: 'box', size: [0.36, 0.008, 0.022] }, material: 'chip', position: [0, top + 0.01, 0], rotation: [0, -Math.PI / 4, 0] }, pick: 'part' },
    { inst: { shape: { kind: 'cylinder', radiusTop: 0.272, radiusBottom: 0.272, height: 0.05, segments: 24 }, material: 'rubber', position: [0, base - 0.02, 0] }, pick: 'part' },
  ]
  // The minus lead is the shorter one, on the stripe's side.
  const l = wires(leadOrder(look), (side, id) => radialLead(side, 0.125, base - 0.04, id === 'minus' ? SHORT_REACH : REACH))
  const band = { y: base + 0.2 + (h - 0.34) / 2, len: h - 0.34 }
  const prints: PartPrint[] = [
    // The stripe down the minus side, turned toward the viewer so it can be seen from the front.
    { art: { kind: 'stripe', ground: '#9DB3CF', ink: '#1D3F7A' }, at: [0, band.y, 0], size: [0.3, band.len], rotation: [0, 0.9 * minus, 0], wrap: r + 0.003, polarity: true },
  ]
  const text = textOf(look)
  if (text) prints.push({ art: { kind: 'text', text, ink: '#EEF0F3', vertical: true }, at: [0, band.y, 0], size: [0.3, band.len], rotation: [0, -0.45 * minus, 0], wrap: r + 0.003 })
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints }
}

// ---------- the ceramic disc capacitor ----------

const DISC = { centre: 0.62, tilt: 0.3, face: 0.113 }

function ceramic(look: PartLook): PartModel {
  const { centre, tilt, face } = DISC
  // A dipped disc: rounded at the rim, with a thin epoxy blob of a body.
  const profile: [number, number][] = [
    [0, -0.11], [0.19, -0.11], [0.24, -0.085], [0.265, -0.03], [0.265, 0.03], [0.24, 0.085], [0.19, 0.11], [0, 0.11],
  ]
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'lathe', profile, segments: 32 }, material: 'ceramic-disc', position: [0, centre, 0], rotation: facing(tilt) }, pick: 'part' },
  ]
  // The legs leave the lower part of the disc, which is tipped back, so they start a little toward the viewer.
  const legTop = centre - 0.19 * Math.cos(tilt)
  const l = wires(leadOrder(look), side => radialLead(side, 0.1, legTop, REACH, 0.19 * Math.sin(tilt)))
  const text = textOf(look)
  const prints: PartPrint[] = text
    ? [{ art: { kind: 'text', text, ink: '#2A1E12' }, at: [0, centre + face * Math.sin(tilt), face * Math.cos(tilt)], size: [0.36, 0.17], rotation: [-tilt, 0, 0] }]
    : []
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints }
}

// ---------- the diodes ----------

/** A body lying along x with rounded ends: radius and half length. */
function pill(r: number, half: number): [number, number][] {
  return [[0, -half], [r * 0.72, -half], [r * 0.94, -half + r * 0.12], [r, -half + r * 0.35], [r, half - r * 0.35], [r * 0.94, half - r * 0.12], [r * 0.72, half], [0, half]]
}

/** 1N400x in a DO-41 body: black epoxy, a grey band at the cathode end, the part number printed. */
function rectifier(look: PartLook): PartModel {
  const r = 0.135
  const half = 0.26
  const cathode = secondSide(look)
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'lathe', profile: pill(r, half), segments: 24 }, material: 'chip', position: [0, AXIS_Y, 0], rotation: ALONG_X }, pick: 'part' },
    // The band is at the cathode end, whichever way round the part lies.
    { inst: { shape: { kind: 'cylinder', radiusTop: r + 0.003, radiusBottom: r + 0.003, height: 0.075, segments: 24 }, material: 'plastic-light', position: [(half - 0.095) * cathode, AXIS_Y, 0], rotation: ALONG_X }, colour: '#A7ABAE', pick: 'part', polarity: true },
  ]
  const l = wires(leadOrder(look), side => axialLead(side, half - 0.01))
  const text = textOf(look)
  const prints = text ? [onAxial(-0.045 * cathode, r, AXIS_Y, [0.3, 0.085], { kind: 'text', text, ink: '#C3C7CA' })] : []
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints }
}

/** 1N4148 in a DO-35 glass body: orange-tinted glass, a black cathode band, the slugs visible inside. */
function signalDiode(look: PartLook): PartModel {
  const r = 0.09
  const half = 0.19
  const cathode = secondSide(look)
  const slug = (x: number): PartModel['shapes'][number] => ({
    inst: { shape: { kind: 'cylinder', radiusTop: 0.05, radiusBottom: 0.05, height: 0.1, segments: 12 }, material: 'steel', position: [x, AXIS_Y, 0], rotation: ALONG_X },
    pick: 'part',
  })
  const shapes: PartModel['shapes'] = [
    slug(-0.12), slug(0.12),
    { inst: { shape: { kind: 'lathe', profile: pill(r, half), segments: 24 }, material: 'glass-diode', position: [0, AXIS_Y, 0], rotation: ALONG_X }, pick: 'part' },
    { inst: { shape: { kind: 'cylinder', radiusTop: r + 0.003, radiusBottom: r + 0.003, height: 0.05, segments: 24 }, material: 'chip', position: [(half - 0.075) * cathode, AXIS_Y, 0], rotation: ALONG_X }, pick: 'part', polarity: true },
  ]
  const l = wires(leadOrder(look), side => axialLead(side, half - 0.01))
  const text = textOf(look)
  const prints = text ? [onAxial(-0.04 * cathode, r, AXIS_Y, [0.17, 0.055], { kind: 'text', text, ink: '#1B1B1B' })] : []
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints }
}

// ---------- the LED ----------

const LED_MATERIAL: Record<string, MaterialKey> = { red: 'led-red', green: 'led-green', yellow: 'led-yellow' }

/** A 5 mm LED standing on its legs: a flange, a domed lens, the post and the larger cathode anvil inside. */
function led(look: PartLook): PartModel {
  const material = LED_MATERIAL[look.marking.kind === 'led' ? look.marking.colour : 'red'] ?? 'led-red'
  const base = 0.5
  const r = 0.25
  const cathode = secondSide(look)
  const dome: [number, number][] = Array.from({ length: 6 }, (_, k) => {
    const a = ((k + 1) / 6) * (Math.PI / 2)
    return [r * Math.cos(a), 0.5 + r * Math.sin(a)] as [number, number]
  })
  const lens: [number, number][] = [[0, 0], [r, 0], [r, 0.5], ...dome.slice(0, -1), [0, 0.75]]
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'box', size: [0.035, 0.42, 0.03] }, material: 'steel', position: [-0.064 * cathode, base + 0.28, 0] }, pick: 'part' },
    { inst: { shape: { kind: 'box', size: [0.11, 0.34, 0.03] }, material: 'steel', position: [0.07 * cathode, base + 0.24, 0] }, pick: 'part', polarity: true },
    { inst: { shape: { kind: 'cylinder', radiusTop: 0.29, radiusBottom: 0.29, height: 0.1, segments: 32 }, material, position: [0, base + 0.05, 0] }, pick: 'part' },
    { inst: { shape: { kind: 'lathe', profile: lens, segments: 32 }, material, position: [0, base + 0.1, 0] }, pick: 'part' },
  ]
  // The anode is the longer leg, on whichever side it lies.
  const l = wires(leadOrder(look), (side, id) => radialLead(side, 0.127, base + 0.02, id === 'anode' ? REACH : SHORT_REACH))
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, prints: [] }
}

// ---------- the fuses ----------

/** A 5 x 20 mm cartridge fuse lying on the mat: body radius, cap radius, half length, where the caps start. */
const FUSE = { r: 0.25, capR: 0.275, half: 1.0, capIn: 0.42 }

function fuse(look: PartLook): PartModel {
  const { r, capR, half, capIn } = FUSE
  const axis = capR + 0.005
  const glass = look.variant === 'glass'
  const capProfile = (s: 1 | -1): [number, number][] => {
    const right: [number, number][] = [[r + 0.002, capIn], [capR, capIn + 0.02], [capR, half - 0.025], [capR - 0.013, half], [0, half]]
    return s === 1 ? right : right.map(([a, b]) => [a, -b] as [number, number]).reverse()
  }
  const [a = 'a', b = 'b'] = leadOrder(look)
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'cylinder', radiusTop: r, radiusBottom: r, height: (capIn + 0.05) * 2, segments: 28 }, material: glass ? 'plastic-clear' : 'ceramic', position: [0, axis, 0], rotation: ALONG_X }, pick: 'part' },
    // The end caps are the fuse's contacts: a probe clips straight onto them.
    { inst: { shape: { kind: 'lathe', profile: capProfile(-1), segments: 28 }, material: 'steel', position: [0, axis, 0], rotation: ALONG_X }, pick: `lead:${a}` },
    { inst: { shape: { kind: 'lathe', profile: capProfile(1), segments: 28 }, material: 'steel', position: [0, axis, 0], rotation: ALONG_X }, pick: `lead:${b}` },
  ]
  if (glass) {
    // The element runs corner to corner inside the tube. A blown one has melted apart in the
    // middle, leaving a gap and a faint grey film on the glass: the one thing a look can tell.
    const at = (t: number, droop = 0): Vec3 => [t * (capIn + 0.02), axis + t * 0.06 - droop, -t * 0.08]
    const wire = (path: Vec3[]) => shapes.push({ inst: { shape: { kind: 'tube', path, radius: 0.012 }, material: 'steel' }, pick: 'part' })
    if (look.blownGlass) {
      wire([at(-1), at(-0.5), at(-0.14, 0.02)])
      wire([at(0.16, 0.025), at(0.5), at(1)])
      for (const t of [-0.14, 0.16]) {
        const p = at(t, 0.022)
        shapes.push({ inst: { shape: { kind: 'cylinder', radiusTop: 0.02, radiusBottom: 0.02, height: 0.03, segments: 10 }, material: 'steel', position: p }, pick: 'part' })
      }
      shapes.push({ inst: { shape: { kind: 'cylinder', radiusTop: r - 0.012, radiusBottom: r - 0.012, height: 0.36, segments: 28 }, material: 'plastic-clear', position: [0, axis, 0], rotation: ALONG_X }, colour: '#6E7377', pick: 'part' })
    } else {
      wire([at(-1), at(0), at(1)])
    }
  }
  const text = textOf(look)
  const prints = !text ? [] : glass
    ? [onAxial((capIn + half) / 2, capR, axis, [0.48, 0.12], { kind: 'text', text, ink: '#41464A' })]
    : [onAxial(0, r, axis, [0.78, 0.17], { kind: 'text', text, ink: '#2A2E31' })]
  return {
    shapes,
    leadEnds: { [a]: [-half, axis, 0], [b]: [half, axis, 0] },
    prints,
    // The jaws close on the middle of each cap.
    bite: (half - capIn) / 2,
  }
}

export function buildPart(look: PartLook): PartModel {
  switch (look.kind) {
    case 'resistor': return resistor(look)
    case 'electrolytic': return electrolytic(look)
    case 'ceramic': return ceramic(look)
    case 'rectifier': return rectifier(look)
    case 'signal-diode': return signalDiode(look)
    case 'led': return led(look)
    case 'fuse': return fuse(look)
  }
}
