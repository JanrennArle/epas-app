import type { Appliance, ShapeInstance, Vec3 } from '../../lib/workbench'

/** The height of the fan's axis, which runs along +z. */
const AXIS = 34

/** Twelve points round a circle of radius r at depth z, starting at the top. */
const around = (r: number, z: number, n = 12): Vec3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n
    return [round(r * Math.sin(a)), round(AXIS + r * Math.cos(a)), z]
  })

function round(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * The front guard's wires: each bows forward from the badge to the rim, so the
 * guard is a shallow dome. The rings sit on the same curve.
 */
const frontSpokes: ShapeInstance[] = around(1, 0).map(([x, y]): ShapeInstance => {
  const dx = x
  const dy = y - AXIS
  return {
    shape: { kind: 'tube', radius: 0.12, path: [[round(dx * 3.2), round(AXIS + dy * 3.2), 6.85], [round(dx * 10), round(AXIS + dy * 10), 5.8], [round(dx * 15), round(AXIS + dy * 15), 4.0]] },
    material: 'chrome',
  }
})

/** The rear guard is flatter: straight wires from the centre plate out to the rim. */
const rearSpokes: ShapeInstance[] = around(1, 0).map(([x, y]): ShapeInstance => {
  const dx = x
  const dy = y - AXIS
  return {
    shape: { kind: 'tube', radius: 0.12, path: [[round(dx * 6.6), round(AXIS + dy * 6.6), -1.82], [round(dx * 15), round(AXIS + dy * 15), -1.0]] },
    material: 'chrome',
  }
})

/**
 * One blade's planform, [radial, chord] from the hub outward: a narrow root, a broad
 * swept paddle and a rounded tip. Lofted thin, with rounded edges.
 */
const BLADE: [number, number][] = [
  [1.8, -1.1], [3.8, -2.3], [6.6, -3.3], [9.6, -3.6], [11.8, -3.0], [12.9, -1.5], [12.9, 0.4], [12.1, 2.1], [10.2, 3.2], [7.4, 3.3], [4.6, 2.4], [2.4, 1.2], [1.8, 0.6],
]
const BLADE_LAYERS: [number, number, number, number][] = [[-0.13, 0.99, 0.94, 0.02], [-0.07, 1, 1, 0], [0.07, 1, 1, 0], [0.13, 0.99, 0.94, 0.02]]

/**
 * Each blade points out at 90, 210 and 330 degrees round the axis and is pitched 22
 * degrees about its own length. These are that rotation written as XYZ Euler angles.
 */
const BLADE_ROTATIONS: Vec3[] = [[0, -1.1868, 1.5708], [1.1343, 0.482, -2.9286], [-1.1343, 0.482, -0.213]]

/** Rotates a shape built along +y so it faces the viewer (+z). */
const FACE: Vec3 = [Math.PI / 2, 0, 0]
/** Rotates a shape built along +y so it runs back from the head (-z). */
const BACK: Vec3 = [-Math.PI / 2, 0, 0]

/** The base's plan outline: a broad rounded foot, [x, z]. */
const FOOT: [number, number][] = [
  [12, 0], [11.6, 5.4], [9.6, 8.9], [5.5, 10], [0, 10.2], [-5.5, 10], [-9.6, 8.9], [-11.6, 5.4], [-12, 0],
  [-11.6, -5.4], [-9.6, -8.9], [-5.5, -10], [0, -10.2], [5.5, -10], [9.6, -8.9], [11.6, -5.4],
]

/**
 * A desk fan: a round wire guard over a three-blade propeller, a motor housing on a
 * neck with a tilt joint, and a weighted base with piano-key speed switches.
 */
export const fan: Appliance = {
  id: 'fan',
  name: 'Electric fan',
  moduleId: 'm3',
  teacherReviewed: false,
  camera: { position: [48, 38, 58], target: [0, 22, 0] },
  parts: [
    {
      id: 'base',
      name: 'Base',
      what: 'The weighted foot the fan stands on.',
      does: 'Keeps the fan steady and houses the speed switch.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // A rubber foot ring, then the body: a crisp lower edge, sloped sides and a rounded top.
        { shape: { kind: 'loft', outline: FOOT, samples: 72, layers: [[0, 0.95, 0.94, 0], [0.34, 0.965, 0.955, 0]] }, material: 'rubber' },
        {
          shape: {
            kind: 'loft', outline: FOOT, samples: 72,
            layers: [[0.3, 0.98, 0.975, 0], [0.75, 1, 1, 0], [0.75, 1, 1, 0], [2.6, 0.955, 0.94, 0], [3.5, 0.88, 0.85, 0], [3.95, 0.76, 0.7, 0], [4.12, 0.6, 0.52, 0]],
          },
          material: 'plastic-light',
        },
      ],
    },
    {
      id: 'stand',
      name: 'Stand',
      what: 'The upright pole that carries the head.',
      does: 'Holds the head at working height and carries the wiring up to the motor.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // A tapered neck flaring into the base, a collar at the top, the tilt joint and
        // the bracket that carries the motor.
        {
          shape: {
            kind: 'lathe', segments: 32,
            profile: [[0, 0], [3.1, 0], [3.0, 0.35], [2.2, 0.9], [1.5, 1.8], [1.3, 3], [1.12, 19.6], [1.3, 20.6], [1.6, 21.0], [1.6, 21.6], [0, 21.6]],
          },
          material: 'plastic-light', position: [0, 3.95, -5.5],
        },
        { shape: { kind: 'cylinder', radiusTop: 1.3, radiusBottom: 1.3, height: 3.8, segments: 20 }, material: 'plastic-dark', position: [0, 26.3, -5.5], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 1.5, radiusBottom: 1.5, height: 0.3, segments: 20 }, material: 'plastic-dark', position: [2.05, 26.3, -5.5], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'box', size: [1.8, 3.2, 2.6], radius: 0.3 }, material: 'steel', position: [0, 27.4, -5.5] },
      ],
    },
    {
      id: 'stator',
      name: 'Stator winding',
      what: 'The fixed coils of enamelled copper wire inside the motor.',
      does: 'Carry the current that makes the turning magnetic field which drives the rotor.',
      test: {
        setting: 'Resistance',
        probes: 'Across the main winding leads at the switch end, with the fan unplugged.',
        healthy: 'A steady reading of a few hundred ohms, for example 250 to 350 ohms on a small desk fan.',
      },
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // The laminated steel ring, with the copper end turns of the winding at each face.
        {
          shape: { kind: 'lathe', segments: 36, profile: [[3.5, 0], [5.4, 0], [5.4, 0], [5.4, 3.2], [5.4, 3.2], [3.5, 3.2], [3.5, 3.2], [3.5, 0]] },
          material: 'steel', position: [0, AXIS, -7.1], rotation: FACE,
        },
        { shape: { kind: 'torus', radius: 4.45, tube: 0.95 }, material: 'copper', position: [0, AXIS, -3.6] },
        { shape: { kind: 'torus', radius: 4.45, tube: 0.95 }, material: 'copper', position: [0, AXIS, -7.4] },
      ],
    },
    {
      id: 'front-guard',
      name: 'Front guard',
      what: 'The wire grille in front of the blade.',
      does: 'Keeps fingers and objects out of the spinning blade.',
      shell: true,
      explode: [0, 0, 24],
      shapes: [
        { shape: { kind: 'torus', radius: 15, tube: 0.32 }, material: 'chrome', position: [0, AXIS, 4] },
        { shape: { kind: 'torus', radius: 7.2, tube: 0.12 }, material: 'chrome', position: [0, AXIS, 6.32] },
        { shape: { kind: 'torus', radius: 11.8, tube: 0.12 }, material: 'chrome', position: [0, AXIS, 5.24] },
        ...frontSpokes,
        // The badge at the centre of the guard.
        { shape: { kind: 'lathe', segments: 32, profile: [[0, 0], [3.4, 0], [3.4, 0.22], [3.1, 0.42], [0, 0.48]] }, material: 'plastic-colour', position: [0, AXIS, 6.75], rotation: FACE },
      ],
    },
    {
      id: 'spinner',
      name: 'Spinner',
      what: 'The cap that holds the blade on the shaft.',
      does: 'Clamps the blade to the motor shaft. It has a left-hand thread so it cannot work loose as the blade turns.',
      explode: [0, 7, 18],
      shapes: [
        // A fluted cap you can grip to turn.
        { shape: { kind: 'knob', radius: 1.55, height: 1.4, flutes: 14, depth: 0.16 }, material: 'plastic-light', position: [0, AXIS, 1.9], rotation: FACE },
      ],
    },
    {
      id: 'blade',
      name: 'Blade',
      what: 'The moulded plastic fan blade.',
      does: 'Pushes the air as the motor turns it.',
      explode: [0, 0, 13],
      shapes: [
        ...BLADE_ROTATIONS.map((rotation): ShapeInstance => ({
          shape: { kind: 'loft', outline: BLADE, samples: 64, layers: BLADE_LAYERS }, material: 'plastic-colour', position: [0, AXIS, 0.9], rotation,
        })),
        // The hub the three blades are moulded into.
        { shape: { kind: 'lathe', segments: 32, profile: [[0, 0], [2.7, 0], [2.7, 0.3], [2.55, 1.2], [2.15, 1.85], [1.5, 2.25], [0, 2.35]] }, material: 'plastic-colour', position: [0, AXIS, -0.45], rotation: FACE },
      ],
    },
    {
      id: 'rear-guard',
      name: 'Rear guard',
      what: 'The wire grille behind the blade.',
      does: 'Closes the back of the blade space and locates the front guard.',
      shell: true,
      explode: [0, 0, 7],
      shapes: [
        { shape: { kind: 'torus', radius: 15, tube: 0.32 }, material: 'chrome', position: [0, AXIS, -1] },
        { shape: { kind: 'torus', radius: 10.8, tube: 0.12 }, material: 'chrome', position: [0, AXIS, -1.41] },
        ...rearSpokes,
        // The centre plate the wires are fixed to, and the fluted guard nut that holds it.
        { shape: { kind: 'lathe', segments: 36, profile: [[2.3, 0], [7.0, 0], [7.0, 0.16], [2.3, 0.16], [2.3, 0]] }, material: 'steel', position: [0, AXIS, -1.9], rotation: FACE },
        { shape: { kind: 'knob', radius: 2.5, height: 1.0, flutes: 10, depth: 0.2 }, material: 'plastic-dark', position: [0, AXIS, -1.85], rotation: FACE },
      ],
    },
    {
      id: 'housing',
      name: 'Motor housing',
      what: 'The two covers around the motor.',
      does: 'Enclose the motor and its capacitor and keep the windings clean.',
      shell: true,
      explode: [0, 12, -6],
      shapes: [
        // Front cover, then the domed rear cover; the small step between them is the joint.
        { shape: { kind: 'lathe', segments: 48, profile: [[0, 0], [5.6, 0], [6.05, 0.2], [6.3, 0.65], [6.42, 1.5], [6.45, 3.9], [6.3, 3.9]] }, material: 'plastic-light', position: [0, AXIS, -1.95], rotation: BACK },
        { shape: { kind: 'lathe', segments: 48, profile: [[6.3, 3.9], [6.36, 4.05], [6.4, 5.0], [6.1, 7.0], [5.4, 8.5], [4.2, 9.45], [2.4, 9.95], [0, 10.1]] }, material: 'plastic-light', position: [0, AXIS, -1.95], rotation: BACK },
        // The oscillation knob on top.
        { shape: { kind: 'cylinder', radiusTop: 0.45, radiusBottom: 0.45, height: 1.6, segments: 12 }, material: 'plastic-dark', position: [0, 40.6, -8.6] },
        { shape: { kind: 'knob', radius: 0.9, height: 0.8, flutes: 10, depth: 0.1 }, material: 'plastic-dark', position: [0, 41.3, -8.6] },
      ],
    },
    {
      id: 'capacitor',
      name: 'Run capacitor',
      what: 'A cylindrical capacitor wired to the motor windings.',
      does: 'Shifts the current in the second winding so the motor starts and turns in one direction.',
      test: {
        setting: 'Capacitance',
        probes: 'Across its two leads, after discharging it and with one lead lifted.',
        healthy: 'Within 5 percent of the value printed on it, for example 1.4 to 1.6 microfarads for a 1.5 microfarad capacitor.',
      },
      danger: 'It can hold a charge after the fan is unplugged. Discharge it through a resistor and check it reads near 0 V on DC volts before touching its leads.',
      explode: [9, 9, -12],
      shapes: [
        { shape: { kind: 'cylinder', radiusTop: 1.0, radiusBottom: 1.0, height: 3.4, segments: 20 }, material: 'plastic-dark', position: [0, 37.2, -9.5], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 1.02, radiusBottom: 1.02, height: 1.6, segments: 20 }, material: 'plastic-light', position: [0, 37.2, -9.5], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'tube', radius: 0.07, path: [[-1.7, 37.2, -9.5], [-2.3, 37.0, -8.9], [-2.6, 36.6, -8.3]] }, material: 'copper' },
        { shape: { kind: 'tube', radius: 0.07, path: [[1.7, 37.2, -9.5], [2.3, 37.0, -8.9], [2.6, 36.6, -8.3]] }, material: 'copper' },
      ],
    },
    {
      id: 'rotor',
      name: 'Rotor and shaft',
      what: 'The rotating core of the motor on its steel shaft.',
      does: 'Is pulled round by the stator\'s magnetic field and turns the blade.',
      explode: [0, 0, -14],
      shapes: [
        { shape: { kind: 'cylinder', radiusTop: 3.25, radiusBottom: 3.25, height: 3.0, segments: 32 }, material: 'steel', position: [0, AXIS, -5.5], rotation: FACE },
        { shape: { kind: 'cylinder', radiusTop: 3.3, radiusBottom: 3.3, height: 0.35, segments: 32 }, material: 'aluminium', position: [0, AXIS, -3.85], rotation: FACE },
        { shape: { kind: 'cylinder', radiusTop: 3.3, radiusBottom: 3.3, height: 0.35, segments: 32 }, material: 'aluminium', position: [0, AXIS, -7.15], rotation: FACE },
        { shape: { kind: 'cylinder', radiusTop: 0.4, radiusBottom: 0.4, height: 11, segments: 16 }, material: 'chrome', position: [0, AXIS, -2.5], rotation: FACE },
      ],
    },
    {
      id: 'fuse',
      name: 'Thermal fuse',
      what: 'A small one-time cut-out tucked into the winding under a sleeve.',
      does: 'Opens permanently if the winding overheats, and does not reset.',
      test: {
        setting: 'Continuity',
        probes: 'Across its two leads, with one lead freed from the winding.',
        healthy: 'Continuity, near 0 ohms.',
      },
      explode: [14, -6, 0],
      shapes: [
        // A sleeved cylinder lying along the front of the winding, a lead out of each end.
        { shape: { kind: 'cylinder', radiusTop: 0.32, radiusBottom: 0.32, height: 1.7, segments: 14 }, material: 'ceramic', position: [2.86, 37.41, -2.4], rotation: [0, 0, 0.873] },
        { shape: { kind: 'tube', radius: 0.06, path: [[3.51, 36.86, -2.4], [4.1, 36.0, -2.45], [4.45, 34.9, -2.6]] }, material: 'copper' },
        { shape: { kind: 'tube', radius: 0.06, path: [[2.21, 37.96, -2.4], [1.3, 38.35, -2.45], [0.2, 38.45, -2.6]] }, material: 'copper' },
      ],
    },
    {
      id: 'switch',
      name: 'Speed switch',
      what: 'The row of piano keys in the base.',
      does: 'Chooses which winding tap is fed, which sets the speed, and switches the fan off.',
      test: {
        setting: 'Continuity',
        probes: 'From the common terminal to each speed terminal, pressing each key in turn.',
        healthy: 'Continuity only on the key that is pressed.',
      },
      explode: [0, -4, 12],
      shapes: [
        // The dark key bank set into the front of the base, with four keys; one is pressed.
        { shape: { kind: 'box', size: [10.4, 1.4, 3.6], radius: 0.35 }, material: 'plastic-dark', position: [0, 4.0, 6.6], rotation: [-0.3, 0, 0] },
        { shape: { kind: 'box', size: [2.05, 1.0, 3.0], radius: 0.28 }, material: 'plastic-light', position: [-3.45, 4.95, 6.85], rotation: [-0.3, 0, 0] },
        { shape: { kind: 'box', size: [2.05, 1.0, 3.0], radius: 0.28 }, material: 'plastic-light', position: [-1.15, 4.6, 6.85], rotation: [-0.3, 0, 0] },
        { shape: { kind: 'box', size: [2.05, 1.0, 3.0], radius: 0.28 }, material: 'plastic-light', position: [1.15, 4.95, 6.85], rotation: [-0.3, 0, 0] },
        { shape: { kind: 'box', size: [2.05, 1.0, 3.0], radius: 0.28 }, material: 'plastic-light', position: [3.45, 4.95, 6.85], rotation: [-0.3, 0, 0] },
      ],
    },
    {
      id: 'cord',
      name: 'Supply cord',
      what: 'The two-core supply cord and its grommet.',
      does: 'Brings mains power to the switch.',
      test: {
        setting: 'Continuity',
        probes: 'From each plug pin to its conductor at the switch, flexing the cord near the grommet.',
        healthy: 'Steady continuity on both conductors, and none between them.',
      },
      explode: [-14, 0, 0],
      shapes: [
        // The cord leaves the side of the base through a ribbed grommet, curls forward
        // on the bench and ends in a two-pin plug.
        { shape: { kind: 'tube', radius: 0.42, path: [[-11.4, 1.5, -3], [-14.5, 1.5, -3], [-17.2, 0.8, -1.8], [-19.2, 0.45, 0.8], [-19.4, 0.45, 4], [-18.8, 0.6, 7.8], [-17.6, 0.8, 9.45]] }, material: 'rubber' },
        {
          shape: { kind: 'lathe', segments: 20, profile: [[0.01, 0], [0.95, 0], [0.95, 0.5], [0.8, 0.65], [0.84, 1.1], [0.7, 1.25], [0.74, 1.7], [0.62, 1.85], [0.66, 2.3], [0.55, 2.45], [0.58, 2.9], [0.5, 3.1], [0.01, 3.1]] },
          material: 'rubber', position: [-11.4, 1.5, -3], rotation: [0, 0, Math.PI / 2],
        },
        { shape: { kind: 'box', size: [2.6, 1.5, 2.3], radius: 0.4 }, material: 'plastic-dark', position: [-15.7, 0.8, 9.5] },
        { shape: { kind: 'cylinder', radiusTop: 0.7, radiusBottom: 0.5, height: 1.0, segments: 16 }, material: 'plastic-dark', position: [-17.4, 0.8, 9.45], rotation: [0, 0, -Math.PI / 2] },
        { shape: { kind: 'box', size: [1.7, 0.65, 0.16] }, material: 'brass', position: [-13.6, 0.8, 8.87] },
        { shape: { kind: 'box', size: [1.7, 0.65, 0.16] }, material: 'brass', position: [-13.6, 0.8, 10.13] },
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the fan and wait for the blade to stop.', why: 'The motor windings are live while it is plugged in, and a turning blade can catch fingers.' },
    { id: 's1', remove: ['front-guard'], text: 'Unclip the guard ring and lift off the front guard.', why: 'It covers the blade.' },
    { id: 's2', remove: ['spinner'], text: 'Turn the spinner clockwise to loosen it and take it off.', why: 'It has a left-hand thread, so it undoes the opposite way to a normal nut.' },
    { id: 's3', remove: ['blade'], text: 'Pull the blade straight off the shaft.', why: 'It is a push fit on the flat of the shaft.' },
    { id: 's4', remove: ['rear-guard'], text: 'Unscrew the guard nut and lift off the rear guard.', why: 'This exposes the motor housing.' },
    { id: 's5', remove: ['housing'], text: 'Remove the screws and open the motor housing.', why: 'The motor and its capacitor are inside.' },
    { id: 's6', remove: ['capacitor'], text: 'Discharge the run capacitor through a resistor and check it reads near 0 V on DC volts, then unplug its leads and remove it.', why: 'It can hold a charge after the fan is unplugged.' },
    { id: 's7', remove: ['rotor'], text: 'Remove the rear bearing plate and slide out the rotor and shaft.', why: 'The rotor must come out before you can reach the winding.' },
    { id: 's8', remove: ['fuse'], text: 'Peel back the sleeve on the winding and free the thermal fuse.', why: 'It is tucked into the winding so it feels the winding\'s temperature.' },
    { id: 's9', remove: ['switch'], text: 'Turn the fan over, open the base and lift out the speed switch.', why: 'It is screwed into the base under the keys.' },
    { id: 's10', remove: ['cord'], text: 'Free the supply cord from the switch and the grommet.', why: 'This leaves the base, the stand and the stator.' },
  ],
  reassemblyFinish: 'Restore the supply and check the fan runs on every speed, turns the right way and the switch turns it off.',
  questions: [
    { id: 'q1', prompt: 'Which part helps the motor start and turn in one direction?', answer: 'capacitor', reason: 'The run capacitor shifts the current in the second winding.' },
    { id: 'q2', prompt: 'Which part chooses how fast the fan runs?', answer: 'switch', reason: 'The speed switch picks the winding tap that is fed.' },
    { id: 'q3', prompt: 'Which part cuts the power permanently if the winding overheats?', answer: 'fuse', reason: 'The thermal fuse sits in the winding and opens once.' },
    { id: 'q4', prompt: 'Which part has a left-hand thread?', answer: 'spinner', reason: 'The spinner is threaded so the blade\'s turning tightens it.' },
    { id: 'q5', prompt: 'Which part is pulled round by the magnetic field?', answer: 'rotor', reason: 'The rotor turns inside the fixed stator.' },
    { id: 'q6', prompt: 'Which part pushes the air?', answer: 'blade', reason: 'The blade is what moves the air.' },
  ],
}
