/**
 * The DT-9205A digital multimeter and its two test leads, as data. Pure: no
 * three.js here, so tests/meter-models.test.ts can build every mesh in Node and
 * count its triangles. Units are centimetres, to match a real DT-9205A in its
 * yellow boot (about 18.9 x 9.1 x 3.1 cm).
 *
 * The meter is drawn in its own face frame, [u, v, w]: u across the face, v up
 * from the bottom of the boot, w out of the face, with the origin at the bottom
 * centre, halfway through the body. `toWorld` stands it on the mat at the left,
 * leaning back on its stand, so every exported position is already in world space.
 *
 * Front of the meter, top to bottom, as on the real one: the display; the POWER
 * and HOLD buttons either side of the model name; the hFE socket (left) and the Cx
 * slot (right) above the range dial; the dial and its legend; the four jacks along
 * the bottom, left to right 20A, mA, COM, VΩ.
 */
import { DIAL } from '../../lib/meter'
import type { Jack } from '../../lib/meter'
import type { MaterialKey, Shape, ShapeInstance, Vec3 } from '../../lib/workbench'

export type Probe = 'red' | 'black'

/** One mesh of the meter or a lead. `hit` marks an invisible tap target (a dial tab, a jack's enlarged target). */
export interface MeterShape { inst: ShapeInstance; pick: string; hit?: true }

/** The lean back on the stand, in radians. Negative: the top tips away from the viewer. */
export const TILT = (-15 * Math.PI) / 180
const COS = Math.cos(TILT)
const SIN = Math.sin(TILT)

export const BODY = { width: 9.1, height: 18.9, depth: 3.1 }
/** The back shell's corner radius. */
const SHELL_R = 0.9
const SHELL = { depth: 2.5, back: -BODY.depth / 2 }

/** Lifts the leaning body so its lowest point, the back bottom corner of the shell, rests on the mat. */
const LIFT = (() => {
  // The shell's rounded bottom back edge: a quarter circle about (v, w) = (R, back + R).
  const cv = SHELL_R
  const cw = SHELL.back + SHELL_R
  return -(cv * COS - cw * SIN) + SHELL_R
})()

/** Face frame to world: the lean, then the lift. */
export function toWorld([u, v, w]: Vec3): Vec3 {
  return [u, v * COS - w * SIN + LIFT, v * SIN + w * COS]
}

/** A direction in the face frame, in world space (no lift). */
export function dirToWorld([u, v, w]: Vec3): Vec3 {
  return [u, v * COS - w * SIN, v * SIN + w * COS]
}

/** The dark face plate: its size, its middle and the height of its front surface. */
export const FACE = { width: 7.9, height: 17.6, centreV: 9.45, front: 1.22 }
const F = FACE.front

/** The display window. */
export const LCD = { width: 6.3, height: 3.1, u: 0, v: 15.95 }
export const DIAL_AT = { u: 0, v: 6.75 }
/** Radii of the dial and its printed legend, in cm, from the dial's middle. */
export const LEGEND = { half: 3.9, knob: 1.85, tickIn: 1.98, tickOut: 2.2, label: 2.74, arc: 3.2, name: 3.52 }
export const JACK_ORDER: readonly Jack[] = ['20A', 'mA', 'COM', 'VOhm']
const JACK_V = 1.8
const JACK_U: Record<Jack, number> = { '20A': -2.85, mA: -0.95, COM: 0.95, VOhm: 2.85 }
const HFE = { u: -2.55, v: 11.2 }
const CX = { u: 2.55, v: 11.2 }
const BUTTON_V = 12.95

/** Text printed on the face, in the face frame: [u, v] is the middle of the text, `size` its cap height in cm. */
export interface FacePrint { text: string; at: [number, number]; size: number; bold?: boolean; tone?: 'white' | 'yellow' | 'grey' }

export const FACE_PRINT: readonly FacePrint[] = [
  { text: 'DT9205A', at: [0, 13.05], size: 0.42, bold: true },
  { text: 'DIGITAL MULTIMETER', at: [0, 12.5], size: 0.17, tone: 'grey' },
  { text: 'POWER', at: [-2.55, 13.72], size: 0.24, bold: true },
  { text: 'HOLD', at: [2.55, 13.72], size: 0.24, bold: true },
  { text: 'hFE', at: [HFE.u, 12.2], size: 0.26, bold: true },
  { text: 'NPN', at: [HFE.u - 1.12, HFE.v + 0.22], size: 0.13, tone: 'grey' },
  { text: 'PNP', at: [HFE.u - 1.12, HFE.v - 0.22], size: 0.13, tone: 'grey' },
  { text: 'Cx', at: [CX.u, 12.0], size: 0.3, bold: true },
  { text: '20A', at: [JACK_U['20A'], 2.66], size: 0.3, bold: true },
  { text: 'mA', at: [JACK_U.mA, 2.66], size: 0.3, bold: true },
  { text: 'COM', at: [JACK_U.COM, 2.66], size: 0.3, bold: true },
  { text: 'VΩ', at: [JACK_U.VOhm, 2.66], size: 0.3, bold: true },
]

/** Where each position sits round the dial: evenly round a full turn, clockwise, OFF at the top. */
export function dialAngle(positionId: string): number {
  const i = DIAL.findIndex(d => d.id === positionId)
  return i < 0 ? 0 : (i / DIAL.length) * Math.PI * 2
}

/** A shape placed in the face frame, carried into world space. */
function onFace(shape: Shape, material: MaterialKey, at: Vec3, rotation: Vec3 = [0, 0, 0]): ShapeInstance {
  return { shape, material, position: toWorld(at), rotation: [rotation[0] + TILT, rotation[1], rotation[2]] }
}

/** A lathe or cylinder stands on +y; this turns it to stand out of the face (+w). */
const OUT: Vec3 = [Math.PI / 2, 0, 0]

/**
 * A rounded rectangle's centreline, anticlockwise: three points on each corner's arc,
 * then one in the middle of the straight edge that follows it, so a closed sweep along
 * it keeps its edges straight. The corner middles are every fourth point from index 1.
 */
function roundedRectPath(halfU: number, halfV: number, r: number, cv: number): Vec3[] {
  const pts: Vec3[] = []
  const cu = halfU - r
  const ch = halfV - r
  const centres: [number, number][] = [[cu, ch], [-cu, ch], [-cu, -ch], [cu, -ch]]
  const at = (i: number, a: number): [number, number] => {
    const c = centres[i % 4]!
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
  }
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2
    for (let k = 0; k <= 2; k++) {
      const [x, y] = at(i, a0 + (k * Math.PI) / 4)
      pts.push([x, cv + y, 0])
    }
    const [x1, y1] = at(i, a0 + Math.PI / 2)
    const [x2, y2] = at(i + 1, a0 + Math.PI / 2)
    pts.push([(x1 + x2) / 2, cv + (y1 + y2) / 2, 0])
  }
  return pts
}

function body(): MeterShape[] {
  const out: MeterShape[] = []
  const add = (inst: ShapeInstance, pick = 'body') => out.push({ inst, pick })
  // The boot: a deep back shell and a thick rubber rim standing proud of the face,
  // fattest at the corners where the real boot's bumpers are.
  add(onFace({ kind: 'box', size: [BODY.width, BODY.height, SHELL.depth], radius: SHELL_R }, 'holster',
    [0, BODY.height / 2, SHELL.back + SHELL.depth / 2]))
  const rimPath = roundedRectPath(4.3, 9.1, 1.05, BODY.height / 2)
  const scales: [number, number][] = rimPath.map((_, i) => (i % 4 === 1 ? [1.28, 1.12] : [1, 1]))
  add(onFace({ kind: 'sweep', path: rimPath, section: [0.46, 0.4], up: [0, 0, 1], scales, closed: true }, 'holster', [0, 0, 1.15]))
  // The dark face plate, recessed inside the rim.
  add(onFace({ kind: 'box', size: [FACE.width, FACE.height, 0.5], radius: 0.12 }, 'meter-face', [0, FACE.centreV, F - 0.25]))
  // The stand folded out behind, which is what holds it at this lean.
  const hinge = toWorld([0, 11.5, SHELL.back])
  const foot: Vec3 = [0, 0.12, hinge[2] - 4.2]
  const dy = hinge[1] - foot[1]
  const dz = hinge[2] - foot[2]
  const len = Math.hypot(dy, dz)
  add({
    shape: { kind: 'box', size: [5.2, len, 0.28], radius: 0.12 },
    material: 'holster',
    position: [0, (hinge[1] + foot[1]) / 2, (hinge[2] + foot[2]) / 2 - 0.15],
    rotation: [Math.atan2(dz, dy), 0, 0],
  })
  return out
}

function display(): MeterShape[] {
  return [
    { inst: onFace({ kind: 'box', size: [LCD.width + 0.75, LCD.height + 0.8, 0.2], radius: 0.08 }, 'chip', [LCD.u, LCD.v, F]), pick: 'display' },
    { inst: onFace({ kind: 'box', size: [LCD.width, LCD.height, 0.1] }, 'lcd', [LCD.u, LCD.v, F + 0.08]), pick: 'display' },
  ]
}

function buttons(): MeterShape[] {
  const cap = (u: number, pick: string): MeterShape => ({
    inst: onFace({ kind: 'box', size: [1.5, 0.66, 0.34], radius: 0.12 }, 'plastic-light', [u, BUTTON_V, F + 0.1]),
    pick,
  })
  return [cap(-2.55, 'power'), cap(2.55, 'hold')]
}

function sockets(): MeterShape[] {
  const out: MeterShape[] = []
  // hFE: a round socket with two rows of four contacts, NPN above PNP.
  out.push({ inst: onFace({ kind: 'cylinder', radiusTop: 0.74, radiusBottom: 0.78, height: 0.18, segments: 32 }, 'chip', [HFE.u, HFE.v, F + 0.09], OUT), pick: 'hfe' })
  for (const dv of [0.22, -0.22]) {
    for (const du of [-0.42, -0.14, 0.14, 0.42]) {
      const bow = dv > 0 ? -Math.abs(du) * 0.12 : Math.abs(du) * 0.12
      out.push({ inst: onFace({ kind: 'cylinder', radiusTop: 0.055, radiusBottom: 0.055, height: 0.02, segments: 10 }, 'steel', [HFE.u + du, HFE.v + dv + bow, F + 0.185], OUT), pick: 'hfe' })
    }
  }
  // Cx: a slot with two contacts.
  out.push({ inst: onFace({ kind: 'box', size: [1.7, 0.62, 0.16], radius: 0.06 }, 'chip', [CX.u, CX.v, F + 0.08]), pick: 'cx' })
  for (const du of [-0.36, 0.36]) {
    out.push({ inst: onFace({ kind: 'box', size: [0.36, 0.11, 0.02] }, 'steel', [CX.u + du, CX.v, F + 0.165]), pick: 'cx' })
  }
  return out
}

function jacks(): MeterShape[] {
  const out: MeterShape[] = []
  for (const jack of JACK_ORDER) {
    const u = JACK_U[jack]
    const pick = `jack:${jack}`
    // The moulded shroud round each socket, the dark hole and the sprung contact inside.
    out.push({ inst: onFace({ kind: 'lathe', profile: [[0.25, -0.1], [0.25, 0.14], [0.3, 0.2], [0.52, 0.2], [0.57, 0.14], [0.57, -0.1]], segments: 28 }, 'plastic-dark', [u, JACK_V, F], OUT), pick })
    out.push({ inst: onFace({ kind: 'cylinder', radiusTop: 0.26, radiusBottom: 0.26, height: 0.02, segments: 20 }, 'chip', [u, JACK_V, F + 0.04], OUT), pick })
    out.push({ inst: onFace({ kind: 'torus', radius: 0.14, tube: 0.035 }, 'brass', [u, JACK_V, F + 0.08]), pick })
    // A tap target well beyond the shroud, so a thumb finds the jack on a phone.
    out.push({ inst: onFace({ kind: 'cylinder', radiusTop: 0.88, radiusBottom: 0.88, height: 0.6, segments: 12 }, 'plastic-dark', [u, JACK_V, F + 0.3], OUT), pick, hit: true })
  }
  return out
}

function dial(): MeterShape[] {
  const out: MeterShape[] = []
  const at: Vec3 = [DIAL_AT.u, DIAL_AT.v, F]
  // The knob: a fluted disc with a raised grip bar across it and a white pointer at the
  // bar's top end. At OFF the pointer stands straight up; the scene turns all of these together.
  out.push({ inst: onFace({ kind: 'knob', radius: LEGEND.knob, height: 0.42, flutes: 24, depth: 0.05 }, 'plastic-dark', at, OUT), pick: 'dial' })
  out.push({ inst: onFace({ kind: 'box', size: [0.78, 3.3, 0.5], radius: 0.2 }, 'plastic-dark', [at[0], at[1], F + 0.55]), pick: 'dial' })
  out.push({ inst: onFace({ kind: 'box', size: [0.16, 0.95, 0.06] }, 'plastic-light', [at[0], at[1] + 1.05, F + 0.8]), pick: 'dial' })
  // One invisible tab on each legend label: tapping a label turns the dial there.
  for (const d of DIAL) {
    const a = dialAngle(d.id)
    out.push({
      inst: onFace({ kind: 'box', size: [0.58, 0.44, 0.1] }, 'plastic-dark',
        [at[0] + Math.sin(a) * (LEGEND.label + 0.16 * Math.cos(a) ** 2), at[1] + Math.cos(a) * (LEGEND.label + 0.16 * Math.cos(a) ** 2), F + 0.06], [0, 0, -a]),
      pick: `dial:${d.id}`,
      hit: true,
    })
  }
  return out
}

/** The two banana plugs, each in its own frame: the jack mouth at the origin, the pin into -z, the body out along +z. */
export const PLUG_LENGTH = 3.3
function plug(probe: Probe): MeterShape[] {
  const pick = `plug:${probe}`
  const colour: MaterialKey = probe === 'red' ? 'lead-red' : 'lead-black'
  return [
    { inst: { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.2, height: 1.3, segments: 16 }, material: 'steel', position: [0, 0, -0.65], rotation: OUT }, pick },
    {
      inst: {
        shape: {
          kind: 'lathe', segments: 24,
          profile: [[0.2, 0], [0.48, 0], [0.52, 0.08], [0.52, 0.85], [0.47, 0.95], [0.47, 1.2], [0.5, 1.3], [0.47, 1.4], [0.47, 1.65], [0.5, 1.75], [0.47, 1.85], [0.46, 2.3], [0.36, 2.6], [0.27, 3.0], [0.2, PLUG_LENGTH], [0, PLUG_LENGTH]],
        },
        material: colour, position: [0, 0, 0], rotation: OUT,
      },
      pick,
    },
  ]
}

/** The probes, each in its own frame: the crocodile clip's jaw point at the origin, the handle running back along +z. */
export const TIP_LENGTH = 7.2
function tip(probe: Probe): MeterShape[] {
  const pick = `tip:${probe}`
  const colour: MaterialKey = probe === 'red' ? 'lead-red' : 'lead-black'
  return [
    // The clip: two steel jaws closing to a point on the wire, and the spring at the hinge.
    { inst: { shape: { kind: 'box', size: [0.34, 0.07, 2.0] }, material: 'steel', position: [0, 0.09, 1.0], rotation: [-0.06, 0, 0] }, pick },
    { inst: { shape: { kind: 'box', size: [0.34, 0.07, 2.0] }, material: 'steel', position: [0, -0.09, 1.0], rotation: [0.06, 0, 0] }, pick },
    { inst: { shape: { kind: 'torus', radius: 0.17, tube: 0.045 }, material: 'steel', position: [0, 0, 1.75], rotation: [0, Math.PI / 2, 0] }, pick },
    // The insulating boot over the clip, flattened as a real one is.
    {
      inst: {
        shape: { kind: 'lathe', segments: 20, profile: [[0, 1.55], [0.26, 1.55], [0.38, 1.8], [0.44, 2.3], [0.44, 3.2], [0.38, 3.6], [0, 3.6]] },
        material: colour, position: [0, 0, 0], rotation: OUT, scale: [1.2, 1, 0.78],
      },
      pick,
    },
    // The handle, with its finger guard.
    {
      inst: {
        shape: {
          kind: 'lathe', segments: 24,
          profile: [[0, 3.55], [0.34, 3.55], [0.62, 3.7], [0.62, 3.9], [0.4, 4.05], [0.42, 4.6], [0.45, 5.2], [0.43, 5.9], [0.36, 6.5], [0.26, 7.0], [0.2, TIP_LENGTH], [0, TIP_LENGTH]],
        },
        material: colour, position: [0, 0, 0], rotation: OUT,
      },
      pick,
    },
  ]
}

/** Every mesh of the meter and both leads, with its pick id. Plugs and tips are in their own frames. */
export const METER_SHAPES: { inst: ShapeInstance; pick: string; hit?: true }[] = [
  ...body(), ...display(), ...buttons(), ...sockets(), ...jacks(), ...dial(),
  ...plug('red'), ...plug('black'), ...tip('red'), ...tip('black'),
]

/** The mouth of each jack, in world space, where a plug's origin goes. */
export const JACK_AT: Record<Jack, Vec3> = {
  COM: toWorld([JACK_U.COM, JACK_V, F + 0.2]),
  VOhm: toWorld([JACK_U.VOhm, JACK_V, F + 0.2]),
  mA: toWorld([JACK_U.mA, JACK_V, F + 0.2]),
  '20A': toWorld([JACK_U['20A'], JACK_V, F + 0.2]),
}
/** Straight out of the face: the way a plug in a jack points. */
export const FACE_NORMAL: Vec3 = dirToWorld([0, 0, 1])
export const DIAL_CENTRE: Vec3 = toWorld([DIAL_AT.u, DIAL_AT.v, F])
export const LCD_AT: Vec3 = toWorld([LCD.u, LCD.v, F + 0.135])
/** The face plate's middle, on its front surface, where the printed labels go. */
export const FACE_AT: Vec3 = toWorld([0, FACE.centreV, F + 0.004])
export const LEGEND_AT: Vec3 = toWorld([DIAL_AT.u, DIAL_AT.v, F + 0.008])

/** The middle of the bench mat, to the right of the meter, where the part lies. */
export const PART_ORIGIN: Vec3 = [10, 0, 5.5]
/** Where a part's leads go when it is in the Cx slot. */
export const CX_AT: Vec3 = toWorld([CX.u, CX.v, F + 0.17])
export const MAT = { size: [34, 26] as [number, number], thickness: 0.3 }

/**
 * Where the plugs and probes lie on the mat when they are not in a jack or on a lead,
 * and the way each one points there (its own +z, the way its cable leaves it).
 */
export const REST: { tip: Record<Probe, Vec3>; plug: Record<Probe, Vec3> } = {
  tip: { red: [3.2, 0.46, 10.4], black: [3.6, 0.46, 12.4] },
  plug: { red: [-1.4, 0.52, 7.4], black: [-3.4, 0.52, 7.4] },
}
export const REST_AIM: { tip: Record<Probe, Vec3>; plug: Record<Probe, Vec3> } = {
  tip: { red: [-1, 0, 0.22], black: [-1, 0, 0.3] },
  plug: { red: [0.25, 0, 1], black: [0.1, 0, 1] },
}
/** A clipped probe lies back from its lead at this pitch, so the handle clears the mat, turned this far toward the viewer. */
export const CLIP_PITCH = (13 * Math.PI) / 180
export const CLIP_YAW = (38 * Math.PI) / 180
/** How far along the wire, from its end, the jaws bite. */
export const CLIP_BITE = 0.9

/**
 * Each test lead's cable, which the scene sweeps from the plug to the probe as a tube:
 * its radius and segment counts. Here rather than in the scene so the triangle budget
 * in tests/meter-models.test.ts counts the leads the student sees, not only the meter.
 */
export const CABLE = { radius: 0.15, tubular: 72, radial: 8 }
