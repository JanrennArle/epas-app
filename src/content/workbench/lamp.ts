import type { Appliance, ShapeInstance, Vec3 } from '../../lib/workbench'

/**
 * A rounded rectangle, half-width a and half-height b, corner radius r: three points on
 * each corner and one in the middle of each side, listed anticlockwise. Smoothed by the
 * loft and sweep builders into a clean rounded outline.
 */
function roundedRect(a: number, b: number, r: number): [number, number][] {
  const out: [number, number][] = []
  const corners: [number, number][] = [[a - r, b - r], [-(a - r), b - r], [-(a - r), -(b - r)], [a - r, -(b - r)]]
  const mids: [number, number][] = [[a, 0], [0, b], [-a, 0], [0, -b]]
  corners.forEach(([cx, cy], q) => {
    // The middle of the side leading into this corner, then the corner's three points.
    out.push(mids[q]!)
    for (const t of [0, 1, 2]) {
      const ang = ((q * 2 + t) * Math.PI) / 4
      out.push([round(cx + r * Math.cos(ang)), round(cy + r * Math.sin(ang))])
    }
  })
  return out
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** The case's centre line, seen from the front: 17.2 by 10.2, centred 5.5 up. */
const A = 8.6
const B = 5.1
const RC = 2.2
const MID_Y = 5.5
const FACE = roundedRect(A, B, RC)
const ring = (z: number, inset = 0): Vec3[] => roundedRect(A - inset, B - inset, RC - inset).map(([x, y]) => [x, y + MID_Y, z])

/**
 * A loft laid on its back so its layers run toward the viewer (+z): a front panel or the
 * back of the case. Layer heights are world z; the outline is the front view.
 */
const facing = (layers: [number, number, number, number][], material: ShapeInstance['material'], outline = FACE): ShapeInstance => ({
  shape: { kind: 'loft', outline, samples: 64, layers },
  material,
  position: [0, MID_Y, 0],
  rotation: [Math.PI / 2, 0, 0],
})

/** Uniform inset d of the front outline, as loft scales. */
const inset = (d: number): [number, number] => [(A - d) / A, (B - d) / B]

const LED_X = [-6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3]
const LED_Y = [3.7, 6.1, 8.5]
const LED_DOME: [number, number][] = [[0, 0], [0.27, 0], [0.27, 0.2], [0.18, 0.36], [0, 0.42]]

/** A pan-head screw facing the viewer, with its slot. */
const screw = (x: number, y: number, z: number): ShapeInstance[] => [
  { shape: { kind: 'lathe', profile: [[0, 0], [0.36, 0], [0.36, 0.1], [0.27, 0.22], [0, 0.25]], segments: 16 }, material: 'chrome', position: [x, y, z], rotation: [Math.PI / 2, 0, 0] },
  { shape: { kind: 'box', size: [0.56, 0.1, 0.08] }, material: 'chip', position: [x, y, z + 0.24], rotation: [0, 0, Math.PI / 4] },
]

/**
 * A rechargeable emergency lamp, face toward +z: a white case with a carry handle,
 * a blue front frame round a clear window over rows of LEDs, a slide switch on top
 * and a fold-out plug on the left side.
 */
export const lamp: Appliance = {
  id: 'lamp',
  name: 'Rechargeable lamp',
  moduleId: 'm4',
  teacherReviewed: false,
  fallbackActivity: 'lighting-parts',
  camera: { position: [24, 16, 30], target: [0, 5, 0] },
  parts: [
    {
      id: 'housing',
      name: 'Housing',
      what: 'The rear plastic case that everything mounts into.',
      does: 'Holds the boards, the cell and the switch in place and keeps the mains wiring enclosed.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // The walls: one rounded loop with softly curved sides, open at the front.
        { shape: { kind: 'sweep', closed: true, up: [0, 0, 1], section: [0.34, 2.9], path: ring(-0.4) }, material: 'plastic-light' },
        // The back, pillowed out behind the walls; its front face is the floor of the case.
        facing([[-3.62, ...inset(0.9), 0], [-3.5, ...inset(0.45), 0], [-3.3, 1, 1, 0], [-2.6, 1, 1, 0]], 'plastic-light'),
        // The carry handle: a flat strap across the top, flared where it meets the case.
        {
          shape: {
            kind: 'sweep', up: [0, 0, 1], section: [0.5, 0.95],
            path: [[-7.3, 10.4, -1.5], [-7.1, 12.3, -1.5], [-6, 13.8, -1.5], [-3.2, 14.4, -1.5], [0, 14.5, -1.5], [3.2, 14.4, -1.5], [6, 13.8, -1.5], [7.1, 12.3, -1.5], [7.3, 10.4, -1.5]],
            scales: [[1.5, 1.25], [1.15, 1.08], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1.15, 1.08], [1.5, 1.25]],
          },
          material: 'plastic-light',
        },
        // Two rubber feet under the case.
        { shape: { kind: 'box', size: [2.6, 0.36, 3.6], radius: 0.15 }, material: 'rubber', position: [-5.4, 0.08, -0.4] },
        { shape: { kind: 'box', size: [2.6, 0.36, 3.6], radius: 0.15 }, material: 'rubber', position: [5.4, 0.08, -0.4] },
      ],
    },
    {
      id: 'diffuser',
      name: 'Front diffuser',
      what: 'The clear or frosted front cover.',
      does: 'Spreads the light from the LEDs evenly and keeps dust and fingers off the board.',
      shell: true,
      explode: [0, 1.5, 10],
      shapes: [
        // The coloured frame round the front, and the clear window it holds.
        { shape: { kind: 'sweep', closed: true, up: [0, 0, 1], section: [0.42, 0.26], path: ring(2.5) }, material: 'plastic-colour' },
        facing([[2.36, ...inset(0.32), 0], [2.62, ...inset(0.32), 0], [2.7, ...inset(0.5), 0]], 'plastic-clear'),
      ],
    },
    {
      id: 'screws',
      name: 'Case screws',
      what: 'The screws that hold the front diffuser to the housing.',
      does: 'Keep the case closed so the mains side of the charger cannot be touched.',
      explode: [0, 0, 13],
      shapes: [...screw(-7.96, 1.04, 2.74), ...screw(7.96, 1.04, 2.74)],
    },
    {
      id: 'leds',
      name: 'LED board',
      what: 'A circuit board carrying rows of small white LEDs.',
      does: 'Turns electric current into light.',
      test: {
        setting: 'Diode',
        probes: 'Across one LED, red probe on the anode side.',
        healthy: 'A forward reading in one direction only, the same for every LED on the board; many meters light the LED faintly.',
      },
      explode: [0, 4, 7],
      shapes: [
        { shape: { kind: 'box', size: [15, 7, 0.16], radius: 0.06 }, material: 'pcb', position: [0, 6.1, 1.85] },
        ...LED_Y.flatMap(y => LED_X.map((x): ShapeInstance => ({
          shape: { kind: 'lathe', profile: LED_DOME, segments: 12 }, material: 'led-white', position: [x, y, 1.93], rotation: [Math.PI / 2, 0, 0],
        }))),
      ],
    },
    {
      id: 'driver',
      name: 'LED driver',
      what: 'A small circuit that feeds the LED board.',
      does: 'Holds the current through the LEDs steady as the cell voltage falls, so the light stays even.',
      explode: [-11, -0.6, 2],
      shapes: [
        { shape: { kind: 'box', size: [3, 2.3, 0.16], radius: 0.06 }, material: 'pcb', position: [-5.8, 2.05, 0.1] },
        { shape: { kind: 'box', size: [0.9, 0.9, 0.3], radius: 0.05 }, material: 'chip', position: [-6.5, 2.35, 0.33] },
        // The inductor: a small drum core.
        { shape: { kind: 'cylinder', radiusTop: 0.45, radiusBottom: 0.45, height: 0.5, segments: 16 }, material: 'chip', position: [-4.95, 1.6, 0.43], rotation: [Math.PI / 2, 0, 0] },
        { shape: { kind: 'cylinder', radiusTop: 0.36, radiusBottom: 0.36, height: 0.52, segments: 16 }, material: 'copper', position: [-4.95, 1.6, 0.44], rotation: [Math.PI / 2, 0, 0] },
      ],
    },
    {
      id: 'charger',
      name: 'Charging board',
      what: 'The circuit board that charges the cell from the mains, with its rectifier diodes and charge indicator.',
      does: 'Controls how much current goes into the cell and stops when it is full.',
      explode: [6, 0, 4],
      shapes: [
        { shape: { kind: 'box', size: [6.4, 2.8, 0.16], radius: 0.06 }, material: 'pcb', position: [4.3, 2.3, 0.1] },
        // The charge indicator, low on the board so it shows through the window.
        { shape: { kind: 'lathe', profile: LED_DOME, segments: 12 }, material: 'led', position: [1.8, 1.45, 0.18], rotation: [Math.PI / 2, 0, 0] },
        // Four rectifier diodes lying across the board.
        { shape: { kind: 'cylinder', radiusTop: 0.18, radiusBottom: 0.18, height: 0.7, segments: 10 }, material: 'chip', position: [3.0, 1.4, 0.38], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.18, radiusBottom: 0.18, height: 0.7, segments: 10 }, material: 'chip', position: [3.9, 1.4, 0.38], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.18, radiusBottom: 0.18, height: 0.7, segments: 10 }, material: 'chip', position: [4.8, 1.4, 0.38], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.18, radiusBottom: 0.18, height: 0.7, segments: 10 }, material: 'chip', position: [5.7, 1.4, 0.38], rotation: [0, 0, Math.PI / 2] },
      ],
    },
    {
      id: 'dropper',
      name: 'Dropper capacitor',
      what: 'A film capacitor in the mains side of the charging board.',
      does: 'Drops the mains voltage down to a small charging current without a transformer.',
      test: {
        setting: 'Capacitance',
        probes: 'Across its two leads, after discharging it and with one lead lifted.',
        healthy: 'Close to the value printed on it, for example 0.9 to 1.1 microfarads for a 1 microfarad part.',
      },
      danger: 'This capacitor is on the mains side and can hold a charge after the lamp is unplugged. Discharge it through a resistor and check it reads near 0 V on DC volts before touching the board.',
      explode: [7, 4, 4],
      shapes: [
        { shape: { kind: 'box', size: [2.2, 1.4, 0.9], radius: 0.15 }, material: 'plastic-colour', position: [6.2, 2.85, 0.65] },
      ],
    },
    {
      id: 'cell',
      name: 'Rechargeable cell',
      what: 'A sealed rechargeable battery, commonly a 4 V lead-acid block or lithium-ion cells.',
      does: 'Stores the energy that runs the lamp when it is unplugged.',
      test: {
        setting: 'DC volts',
        probes: 'Red to the positive terminal, black to the negative, with the lamp switched off.',
        healthy: 'At or a little above its rated voltage, for example 4.0 to 4.3 V on a charged 4 V lead-acid cell.',
      },
      explode: [0, 0, 4],
      shapes: [
        { shape: { kind: 'box', size: [7, 3.4, 2.3], radius: 0.22 }, material: 'plastic-dark', position: [0, 2.6, -1.4] },
        // A printed label on the front, and the two terminal posts on top.
        { shape: { kind: 'box', size: [4.6, 2.0, 0.04] }, material: 'plastic-light', position: [0, 2.6, -0.24] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.34, 0], [0.34, 0.3], [0.26, 0.4], [0, 0.42]], segments: 14 }, material: 'brass', position: [-2.4, 4.28, -1.4] },
        { shape: { kind: 'lathe', profile: [[0, 0], [0.34, 0], [0.34, 0.3], [0.26, 0.4], [0, 0.42]], segments: 14 }, material: 'brass', position: [2.4, 4.28, -1.4] },
      ],
    },
    {
      id: 'switch',
      name: 'Control switch',
      what: 'The slide or push switch on the top of the case.',
      does: 'Selects off, low or high brightness by choosing how the driver feeds the LEDs.',
      test: {
        setting: 'Continuity',
        probes: 'Across the switch terminals, worked through each position.',
        healthy: 'Continuity in each on position and none in off.',
      },
      explode: [0, 4, 2],
      shapes: [
        // A dark slot plate on the top of the case with a ribbed slider in it.
        { shape: { kind: 'box', size: [3.2, 0.36, 1.3], radius: 0.14 }, material: 'plastic-dark', position: [0, 11.0, 0.7] },
        { shape: { kind: 'box', size: [1.0, 0.6, 1.0], radius: 0.18 }, material: 'plastic-light', position: [-0.8, 11.35, 0.7] },
        { shape: { kind: 'box', size: [0.12, 0.12, 0.9] }, material: 'plastic-dark', position: [-1.0, 11.66, 0.7] },
        { shape: { kind: 'box', size: [0.12, 0.12, 0.9] }, material: 'plastic-dark', position: [-0.6, 11.66, 0.7] },
      ],
    },
    {
      id: 'plug',
      name: 'Fold-out plug',
      what: 'The pair of mains pins that fold out of the case.',
      does: 'Bring mains power to the charging board while the lamp charges.',
      test: {
        setting: 'Continuity',
        probes: 'From each pin to its wire on the charging board.',
        healthy: 'Continuity on each pin, and no beep between the two pins.',
      },
      explode: [-6, 8, -3],
      shapes: [
        // The pivot block set into the left side, with its two flat pins folded out.
        { shape: { kind: 'box', size: [0.7, 2.6, 2.6], radius: 0.22 }, material: 'plastic-dark', position: [-9.05, 6.0, 0.9] },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 2.3, segments: 12 }, material: 'plastic-dark', position: [-9.45, 6.0, 0.9], rotation: [Math.PI / 2, 0, 0] },
        { shape: { kind: 'box', size: [2.0, 0.64, 0.14], radius: 0.05 }, material: 'brass', position: [-10.4, 6.0, 1.52] },
        { shape: { kind: 'box', size: [2.0, 0.64, 0.14], radius: 0.05 }, material: 'brass', position: [-10.4, 6.0, 0.28] },
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the lamp from the wall, fold the pins away and switch it off.', why: 'The charging board is connected straight to the mains while the lamp is plugged in.' },
    { id: 's1', remove: ['screws'], text: 'Remove the case screws.', why: 'They hold the front diffuser on.' },
    { id: 's2', remove: ['diffuser'], text: 'Lift off the front diffuser.', why: 'It covers the LED board and must come off first.' },
    { id: 's3', remove: ['leds', 'driver'], text: 'Discharge the dropper capacitor on the charging board through a resistor and check it reads near 0 V on DC volts. Then unclip the LED board and its driver and lift them out on their wires.', why: 'The LED board sits beside the charging board, and the dropper capacitor can hold a charge after unplugging.' },
    { id: 's4', remove: ['charger', 'dropper'], text: 'Lift out the charging board with its dropper capacitor.', why: 'With the capacitor discharged, the charging board can be handled.' },
    { id: 's5', remove: ['cell'], text: 'Unplug the cell leads one at a time, keeping the two terminals and leads apart, and lift out the cell.', why: 'The cell cannot be switched off, and letting its terminals touch can overheat it or start a fire.' },
    { id: 's6', remove: ['switch'], text: 'Unscrew the control switch from the top of the case.', why: 'It is the only part left on the top panel.' },
    { id: 's7', remove: ['plug'], text: 'Unscrew the fold-out plug block.', why: 'This leaves the empty housing.' },
  ],
  reassemblyFinish: 'Restore the supply to charge it, check the charge indicator lights, then unplug and check each brightness setting on the cell.',
  questions: [
    { id: 'q1', prompt: 'Which part stores the energy that runs the lamp when it is unplugged?', answer: 'cell', reason: 'The rechargeable cell stores the energy; everything else only moves it.' },
    { id: 'q2', prompt: 'Which part controls how much current goes into the cell and stops when it is full?', answer: 'charger', reason: 'The charging board meters the charge and cuts it off at full.' },
    { id: 'q3', prompt: 'Which part turns electricity into light?', answer: 'leds', reason: 'The LED board carries the light-emitting diodes.' },
    { id: 'q4', prompt: 'Which part drops the mains voltage to a small current without a transformer?', answer: 'dropper', reason: 'The dropper capacitor limits the current on the mains side.' },
    { id: 'q5', prompt: 'Which part holds the current through the LEDs steady as the cell voltage falls?', answer: 'driver', reason: 'The driver regulates the LED current.' },
    { id: 'q6', prompt: 'Which part selects the brightness?', answer: 'switch', reason: 'The control switch chooses how the driver feeds the LEDs.' },
  ],
}
