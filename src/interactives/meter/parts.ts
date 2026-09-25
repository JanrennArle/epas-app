/**
 * The part on the bench mat, as data. Built only from a PartLook: what a
 * student could see by looking at the part. tests/meter-models.test.ts builds
 * every kind in Node, holds each under its triangle budget, and checks that
 * the same look always gives the same model.
 *
 * Part frame: the mat is y = 0, the part lies along x with its middle at the
 * origin, lead ends at -x and +x in the order LEADS lists them.
 */
import { LEADS } from '../../lib/samples'
import type { BandColour, PartKind, PartLook } from '../../lib/samples'
import type { MaterialKey, ShapeInstance, Vec3 } from '../../lib/workbench'

export interface PartModel {
  shapes: { inst: ShapeInstance; colour?: string; pick: string }[]
  /** The tip of each lead, keyed by lead id, where a probe clips on. */
  leadEnds: Record<string, Vec3>
  /** Printed text on the part, drawn by the scene on a small plane. */
  print: { text: string; at: Vec3; size: [number, number]; rotation?: Vec3 } | null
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

/** Height of a part's axis above the mat: its leads bend down to hold it there. */
const AXIS_Y = 0.42
const WIRE = 0.03
/** How far each lead reaches from the middle of the part. */
const REACH = 2.2

/** A lead from the body's end, bent down to the mat and run out along it. */
function lead(side: 1 | -1, from: number): Vec3[] {
  const y = WIRE + 0.005
  return [
    [side * from, AXIS_Y, 0],
    [side * (from + 0.18), AXIS_Y, 0],
    [side * (from + 0.3), AXIS_Y - 0.14, 0],
    [side * (from + 0.35), 0.12, 0],
    [side * (from + 0.55), y, 0],
    [side * REACH, y, 0],
  ]
}

function leads(ids: readonly string[], from: number): Pick<PartModel, 'shapes' | 'leadEnds'> {
  const [a, b] = ids
  const shapes: PartModel['shapes'] = []
  const leadEnds: Record<string, Vec3> = {}
  const sides: [string | undefined, 1 | -1][] = [[a, -1], [b, 1]]
  for (const [id, side] of sides) {
    if (id === undefined) continue
    shapes.push({ inst: { shape: { kind: 'tube', path: lead(side, from), radius: WIRE }, material: 'steel' }, pick: `lead:${id}` })
    leadEnds[id] = [side * REACH, WIRE + 0.005, 0]
  }
  return { shapes, leadEnds }
}

/** Lying along x: a lathe or cylinder is built standing on y, and this lays it down with its top toward +x. */
const ALONG_X: Vec3 = [0, 0, -Math.PI / 2]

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
  const l = leads(LEADS.resistor, HALF - 0.02)
  return { shapes: [...shapes, ...l.shapes], leadEnds: l.leadEnds, print: null }
}

const LED_HEX: Record<string, string> = { red: '#B8242C', green: '#2E9E48', yellow: '#E8C22A' }

/**
 * A plain labelled stand-in for the kinds Task 7 models in full: a small box on two
 * leads, carrying its printed marking. Task 7 replaces these with the real shapes.
 */
function standIn(kind: PartKind, look: PartLook): PartModel {
  const led = look.marking.kind === 'led'
  const colour = led && look.marking.kind === 'led' ? LED_HEX[look.marking.colour] : undefined
  const material: MaterialKey = led ? 'led' : 'plastic-dark'
  const shapes: PartModel['shapes'] = [
    { inst: { shape: { kind: 'box', size: [1.1, 0.6, 0.6], radius: 0.08 }, material, position: [0, AXIS_Y, 0] }, ...(colour ? { colour } : {}), pick: 'part' },
  ]
  const l = leads(LEADS[kind], 0.55)
  const text = look.marking.kind === 'text' ? look.marking.text : ''
  return {
    shapes: [...shapes, ...l.shapes],
    leadEnds: l.leadEnds,
    print: text ? { text, at: [0, AXIS_Y + 0.305, 0], size: [1.0, 0.36], rotation: [-Math.PI / 2, 0, 0] } : null,
  }
}

export function buildPart(look: PartLook): PartModel {
  switch (look.kind) {
    case 'resistor':
      return resistor(look)
    default:
      return standIn(look.kind, look)
  }
}
