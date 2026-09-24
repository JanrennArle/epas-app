import type { Appliance, ShapeInstance, Vec3 } from '../../lib/workbench'
import { roundedRect, screw } from './kit'

/** The top face of the circuit board. Every component stands on it. */
const TOP = 0.68

/** The enclosure's plan outline, [x, z]: 17 by 11 with rounded corners. */
const CASE = roundedRect(8.5, 5.5, 0.7)

/** A resistor lying on the board: a beige body with its colour bands, and its two legs. */
const resistor = (x: number, z: number): ShapeInstance[] => [
  { shape: { kind: 'cylinder', radiusTop: 0.13, radiusBottom: 0.13, height: 0.62, segments: 10 }, material: 'ceramic', position: [x, TOP + 0.2, z], rotation: [0, 0, Math.PI / 2] },
  { shape: { kind: 'cylinder', radiusTop: 0.135, radiusBottom: 0.135, height: 0.06, segments: 10 }, material: 'chip', position: [x - 0.16, TOP + 0.2, z], rotation: [0, 0, Math.PI / 2] },
  { shape: { kind: 'cylinder', radiusTop: 0.135, radiusBottom: 0.135, height: 0.06, segments: 10 }, material: 'brass', position: [x + 0.16, TOP + 0.2, z], rotation: [0, 0, Math.PI / 2] },
  { shape: { kind: 'tube', radius: 0.025, path: [[x - 0.3, TOP + 0.2, z], [x - 0.48, TOP + 0.16, z], [x - 0.52, TOP, z]] }, material: 'steel' },
  { shape: { kind: 'tube', radius: 0.025, path: [[x + 0.3, TOP + 0.2, z], [x + 0.48, TOP + 0.16, z], [x + 0.52, TOP, z]] }, material: 'steel' },
]

/** A row of dual in-line pins down both long sides of a chip of length len and width w. */
const pins = (cx: number, y: number, cz: number, n: number, len: number, w: number, axis: 'x' | 'z'): ShapeInstance[] => {
  const out: ShapeInstance[] = []
  for (let i = 0; i < n; i++) {
    const t = -len / 2 + (len * (i + 0.5)) / n
    for (const side of [-1, 1]) {
      const pos: Vec3 = axis === 'x' ? [cx + t, y, cz + side * (w / 2 + 0.03)] : [cx + side * (w / 2 + 0.03), y, cz + t]
      out.push({ shape: { kind: 'box', size: axis === 'x' ? [0.09, 0.34, 0.05] : [0.05, 0.34, 0.09] }, material: 'steel', position: pos })
    }
  }
  return out
}

/**
 * An appliance control board in its enclosure: a green board with a mains side
 * (terminals, fuse, transformer, filter capacitor) and a logic side (regulator on its
 * heat sink, microcontroller in a socket, relay), joined only through the opto isolator,
 * under a clear clip-on lid.
 */
export const controlBoard: Appliance = {
  id: 'control-board',
  name: 'Control board',
  moduleId: 'm9',
  teacherReviewed: false,
  fallbackActivity: 'control-board',
  camera: { position: [16, 18, 20], target: [0, 1, 0] },
  parts: [
    {
      id: 'board',
      name: 'Circuit board',
      what: 'The printed circuit board everything is soldered to.',
      does: 'Carries the copper tracks that join the parts.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // The enclosure's base tray, with a mounting ear at each end.
        { shape: { kind: 'loft', outline: CASE, samples: 64, layers: [[0, 0.975, 0.96, 0], [0.08, 1, 1, 0], [0.08, 1, 1, 0], [0.45, 1, 1, 0]] }, material: 'plastic-dark' },
        { shape: { kind: 'box', size: [1.6, 0.3, 3], radius: 0.12 }, material: 'plastic-dark', position: [-9.1, 0.15, 0] },
        { shape: { kind: 'box', size: [1.6, 0.3, 3], radius: 0.12 }, material: 'plastic-dark', position: [9.1, 0.15, 0] },
        { shape: { kind: 'cylinder', radiusTop: 0.34, radiusBottom: 0.34, height: 0.32, segments: 14 }, material: 'rubber', position: [-9.4, 0.16, 0] },
        { shape: { kind: 'cylinder', radiusTop: 0.34, radiusBottom: 0.34, height: 0.32, segments: 14 }, material: 'rubber', position: [9.4, 0.16, 0] },
        // The board itself, on standoffs, with a screw at each corner.
        { shape: { kind: 'box', size: [16, 0.16, 10], radius: 0.05 }, material: 'pcb', position: [0, 0.6, 0] },
        ...([[-7.55, -4.55], [7.55, -4.55], [-7.55, 4.55], [7.55, 4.55]] as [number, number][]).flatMap(([x, z]) => screw([x, TOP, z], 0.22)),
        // The isolation slot cut under the opto isolator, between the mains side and the logic.
        { shape: { kind: 'box', size: [0.2, 0.02, 4.2] }, material: 'chip', position: [0, TOP + 0.005, 2.7] },
        { shape: { kind: 'box', size: [0.05, 0.01, 9.4] }, material: 'plastic-light', position: [-0.35, TOP + 0.005, 0] },
        // The fuse clips: two sprung tabs at each end cap.
        ...[-6.8, -5.2].flatMap((x): ShapeInstance[] => [
          { shape: { kind: 'box', size: [0.34, 0.66, 0.06] }, material: 'steel', position: [x, TOP + 0.33, 3.4 - 0.33] },
          { shape: { kind: 'box', size: [0.34, 0.66, 0.06] }, material: 'steel', position: [x, TOP + 0.33, 3.4 + 0.33] },
        ]),
        // The microcontroller's socket, which stays soldered in when the chip is eased out.
        { shape: { kind: 'box', size: [3.9, 0.22, 1.7], radius: 0.03 }, material: 'plastic-dark', position: [4.2, TOP + 0.11, -2] },
        // Small parts: resistors, a bridge rectifier, a diode, the power light and a header.
        ...resistor(-1.5, -0.4),
        ...resistor(-1.5, 0.4),
        ...resistor(2.2, 0.6),
        ...resistor(2.2, 1.4),
        { shape: { kind: 'box', size: [0.8, 0.45, 0.8], radius: 0.05 }, material: 'chip', position: [-4.6, TOP + 0.225, 0.2] },
        { shape: { kind: 'cylinder', radiusTop: 0.16, radiusBottom: 0.16, height: 0.6, segments: 10 }, material: 'chip', position: [-2, TOP + 0.18, 1.3], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.165, radiusBottom: 0.165, height: 0.08, segments: 10 }, material: 'plastic-light', position: [-1.78, TOP + 0.18, 1.3], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'lathe', segments: 12, profile: [[0, 0], [0.18, 0], [0.18, 0.3], [0.12, 0.42], [0, 0.46]] }, material: 'led', position: [7.2, TOP, -4.2] },
        { shape: { kind: 'box', size: [2, 0.5, 0.5], radius: 0.04 }, material: 'plastic-dark', position: [6.3, TOP + 0.25, 4.3] },
        ...[5.55, 6.05, 6.55, 7.05].map((x): ShapeInstance => ({ shape: { kind: 'box', size: [0.1, 0.5, 0.1] }, material: 'brass', position: [x, TOP + 0.6, 4.3] })),
      ],
    },
    {
      id: 'lid',
      name: 'Enclosure lid',
      what: 'The plastic cover over the board.',
      does: 'Keeps fingers and moisture away from the mains side of the board.',
      shell: true,
      explode: [0, 9, 0],
      shapes: [
        // A clear moulded cover with softly rounded top edges, and a clip at each end.
        { shape: { kind: 'loft', outline: CASE, samples: 64, layers: [[0.45, 1, 1, 0], [3.35, 1, 1, 0], [3.7, 0.985, 0.975, 0], [3.9, 0.96, 0.94, 0], [3.98, 0.93, 0.89, 0]] }, material: 'plastic-clear' },
        { shape: { kind: 'box', size: [0.3, 1.6, 2.4], radius: 0.1 }, material: 'plastic-clear', position: [-8.6, 1.1, 0] },
        { shape: { kind: 'box', size: [0.3, 1.6, 2.4], radius: 0.1 }, material: 'plastic-clear', position: [8.6, 1.1, 0] },
      ],
    },
    {
      id: 'terminal',
      name: 'Terminal block',
      what: 'The screw terminals along the board edge.',
      does: 'Joins the mains supply and the load wiring to the board.',
      explode: [-8, 2, -2],
      shapes: [
        { shape: { kind: 'box', size: [1.4, 1.2, 4], radius: 0.15 }, material: 'plastic-colour', position: [-7.2, TOP + 0.6, 0] },
        ...[-1.3, 0, 1.3].flatMap((z): ShapeInstance[] => [
          // The wire entry on the outer face, the clamp screw on top, and a wire in each.
          { shape: { kind: 'box', size: [0.05, 0.5, 0.7] }, material: 'chip', position: [-7.91, TOP + 0.5, z] },
          { shape: { kind: 'cylinder', radiusTop: 0.28, radiusBottom: 0.28, height: 0.12, segments: 14 }, material: 'chrome', position: [-7.2, TOP + 1.26, z] },
          { shape: { kind: 'box', size: [0.44, 0.05, 0.08] }, material: 'chip', position: [-7.2, TOP + 1.33, z], rotation: [0, 0.6, 0] },
        ]),
        { shape: { kind: 'tube', radius: 0.17, path: [[-7.9, TOP + 0.5, -1.3], [-9.2, TOP + 0.45, -1.5], [-10.4, 0.25, -2.2]] }, material: 'plastic-dark' },
        { shape: { kind: 'tube', radius: 0.17, path: [[-7.9, TOP + 0.5, 0], [-9.2, TOP + 0.45, 0], [-10.6, 0.25, 0.1]] }, material: 'plastic-colour' },
        { shape: { kind: 'tube', radius: 0.17, path: [[-7.9, TOP + 0.5, 1.3], [-9.2, TOP + 0.45, 1.5], [-10.4, 0.25, 2.2]] }, material: 'plastic-light' },
      ],
    },
    {
      id: 'transformer',
      name: 'Supply transformer',
      what: 'The small transformer in the supply section.',
      does: 'Steps the mains down to a low voltage for the logic.',
      test: {
        setting: 'Resistance',
        probes: 'Across the primary pins, and then across the secondary pins, board unplugged.',
        healthy: 'Tens to a few hundred ohms across the primary, and a low reading across the secondary.',
      },
      explode: [-6, 5, -4],
      shapes: [
        // The steel lamination stack round the tape-wrapped winding, and its clamp.
        { shape: { kind: 'box', size: [2.6, 2.1, 1.3], radius: 0.04 }, material: 'steel', position: [-4, TOP + 1.1, -2.6] },
        { shape: { kind: 'box', size: [1.7, 1.7, 2.3], radius: 0.28 }, material: 'ceramic', position: [-4, TOP + 1.1, -2.6] },
        { shape: { kind: 'box', size: [2.7, 0.14, 1.4] }, material: 'chrome', position: [-4, TOP + 2.2, -2.6] },
        { shape: { kind: 'box', size: [2.2, 0.2, 2.6], radius: 0.05 }, material: 'plastic-dark', position: [-4, TOP + 0.1, -2.6] },
      ],
    },
    {
      id: 'electrolytic',
      name: 'Filter capacitor',
      what: 'The large electrolytic capacitor in the supply section.',
      does: 'Smooths the rectified supply. It is fitted one way round only; the stripe marks negative.',
      test: {
        setting: 'Capacitance',
        probes: 'Across its leads after discharging it, with one lead lifted.',
        healthy: 'At least the value printed on it, within its tolerance.',
      },
      danger: 'It can hold a charge after the board is unplugged. Check it reads near 0 V on DC volts and discharge it through a resistor if it does not.',
      explode: [1, 7, 3],
      shapes: [
        // The sleeved can, its scored aluminium top, and the light stripe down the negative side.
        { shape: { kind: 'cylinder', radiusTop: 0.9, radiusBottom: 0.9, height: 2.6, segments: 28 }, material: 'plastic-dark', position: [-3.6, TOP + 1.3, 2.6] },
        { shape: { kind: 'cylinder', radiusTop: 0.8, radiusBottom: 0.8, height: 0.04, segments: 28 }, material: 'aluminium', position: [-3.6, TOP + 2.61, 2.6] },
        { shape: { kind: 'box', size: [1.2, 0.02, 0.06] }, material: 'chip', position: [-3.6, TOP + 2.64, 2.6], rotation: [0, Math.PI / 6, 0] },
        { shape: { kind: 'box', size: [1.2, 0.02, 0.06] }, material: 'chip', position: [-3.6, TOP + 2.64, 2.6], rotation: [0, -Math.PI / 6, 0] },
        { shape: { kind: 'box', size: [0.5, 2.4, 0.06] }, material: 'plastic-light', position: [-2.97, TOP + 1.3, 3.23], rotation: [0, Math.PI / 4, 0] },
        ...[0.5, 1.1, 1.7].map((dy): ShapeInstance => ({ shape: { kind: 'box', size: [0.26, 0.07, 0.02] }, material: 'chip', position: [-2.94, TOP + dy, 3.26], rotation: [0, Math.PI / 4, 0] })),
      ],
    },
    {
      id: 'fuse',
      name: 'Fuse',
      what: 'The glass fuse in its clips at the supply input.',
      does: 'Opens if too much current flows, protecting the board and the wiring.',
      test: {
        setting: 'Continuity',
        probes: 'Across its two end caps, out of its clips.',
        healthy: 'Continuity, near 0 ohms.',
      },
      explode: [-7, 4, 4],
      shapes: [
        // A clear glass tube with the thin fuse wire running through it, and two metal caps.
        { shape: { kind: 'cylinder', radiusTop: 0.27, radiusBottom: 0.27, height: 1.3, segments: 16 }, material: 'plastic-clear', position: [-6, TOP + 0.45, 3.4], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.025, radiusBottom: 0.025, height: 1.3, segments: 6 }, material: 'copper', position: [-6, TOP + 0.45, 3.4], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 0.4, segments: 16 }, material: 'chrome', position: [-6.85, TOP + 0.45, 3.4], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.3, radiusBottom: 0.3, height: 0.4, segments: 16 }, material: 'chrome', position: [-5.15, TOP + 0.45, 3.4], rotation: [0, 0, Math.PI / 2] },
      ],
    },
    {
      id: 'regulator',
      name: 'Voltage regulator',
      what: 'The three-legged part bolted to the heat sink.',
      does: 'Holds a steady low voltage for the logic and sheds the surplus as heat.',
      explode: [3, 7, -3],
      shapes: [
        // A black body on a metal tab, standing on three legs.
        { shape: { kind: 'box', size: [1, 0.9, 0.45], radius: 0.04 }, material: 'chip', position: [1.8, TOP + 1.0, -3.2] },
        { shape: { kind: 'box', size: [1, 1.5, 0.13] }, material: 'steel', position: [1.8, TOP + 1.3, -3.36] },
        ...[-0.25, 0, 0.25].map((dx): ShapeInstance => ({ shape: { kind: 'box', size: [0.08, 0.55, 0.05] }, material: 'steel', position: [1.8 + dx, TOP + 0.28, -3.2] })),
      ],
    },
    {
      id: 'heatsink',
      name: 'Heat sink',
      what: 'The finned aluminium plate on the regulator.',
      does: 'Draws heat away from the regulator.',
      explode: [3, 9, -5],
      shapes: [
        // The plate behind the regulator's tab, its fins running back, and the fixing screw.
        { shape: { kind: 'box', size: [2.4, 2.4, 0.2] }, material: 'aluminium', position: [1.8, TOP + 1.2, -3.53] },
        ...[-1.1, -0.55, 0, 0.55, 1.1].map((dx): ShapeInstance => ({ shape: { kind: 'box', size: [0.12, 2.4, 0.9] }, material: 'aluminium', position: [1.8 + dx, TOP + 1.2, -4.08] })),
        ...screw([1.8, TOP + 1.78, -3.29], 0.2, 'front'),
      ],
    },
    {
      id: 'relay',
      name: 'Relay',
      what: 'The rectangular block that switches the load.',
      does: 'Uses a small coil current to switch a much larger load current, and clicks when it operates.',
      test: {
        setting: 'Resistance',
        probes: 'Across the coil pins.',
        healthy: 'A steady reading that suits its coil voltage, for example about 400 ohms for a 12 V coil.',
      },
      explode: [8, 5, 0],
      shapes: [
        // A sealed block with its printed rating label on top.
        { shape: { kind: 'box', size: [2, 1.6, 1.6], radius: 0.1 }, material: 'plastic-colour', position: [5, TOP + 0.8, 2.4] },
        { shape: { kind: 'box', size: [1.5, 0.01, 1.1] }, material: 'plastic-light', position: [5, TOP + 1.605, 2.4] },
        ...[-0.3, 0, 0.3].map((dz, i): ShapeInstance => ({ shape: { kind: 'box', size: [i === 1 ? 0.8 : 1.1, 0.012, 0.08] }, material: 'chip', position: [5 - (i === 1 ? 0.15 : 0), TOP + 1.61, 2.4 + dz] })),
      ],
    },
    {
      id: 'opto',
      name: 'Opto isolator',
      what: 'The small four or six pin chip between the mains side and the logic.',
      does: 'Passes a signal across a gap using light, so the mains side and the logic never touch electrically.',
      test: {
        setting: 'Diode',
        probes: 'Across the input LED pins, red probe on the anode.',
        healthy: 'A forward reading of about 1.0 to 1.2 V one way and none the other.',
      },
      explode: [1, 9, 1],
      shapes: [
        // A six-pin chip straddling the isolation slot, with its pin 1 dot.
        { shape: { kind: 'box', size: [0.66, 0.36, 0.9], radius: 0.03 }, material: 'chip', position: [0, TOP + 0.3, 2.6] },
        ...pins(0, TOP + 0.17, 2.6, 3, 0.8, 0.66, 'z'),
        { shape: { kind: 'cylinder', radiusTop: 0.06, radiusBottom: 0.06, height: 0.01, segments: 10 }, material: 'plastic-light', position: [-0.17, TOP + 0.485, 2.3] },
      ],
    },
    {
      id: 'micro',
      name: 'Microcontroller',
      what: 'The largest chip on the logic side, in a socket.',
      does: 'Reads the inputs, decides what should happen, and drives the outputs.',
      explode: [5, 5, -5],
      shapes: [
        // A 28-pin chip with its notch and pin 1 dot.
        { shape: { kind: 'box', size: [3.6, 0.4, 1.3], radius: 0.04 }, material: 'chip', position: [4.2, TOP + 0.56, -2] },
        ...pins(4.2, TOP + 0.36, -2, 14, 3.5, 1.3, 'x'),
        { shape: { kind: 'cylinder', radiusTop: 0.16, radiusBottom: 0.16, height: 0.02, segments: 12 }, material: 'plastic-dark', position: [2.45, TOP + 0.76, -2] },
        { shape: { kind: 'cylinder', radiusTop: 0.07, radiusBottom: 0.07, height: 0.01, segments: 10 }, material: 'plastic-light', position: [2.7, TOP + 0.765, -1.55] },
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the appliance and remove its supply before opening the control board enclosure.', why: 'Part of this board works at mains voltage.' },
    { id: 's1', remove: ['lid'], text: 'Unclip the enclosure lid.', why: 'It covers the mains side of the board.' },
    { id: 's2', remove: ['terminal'], text: 'Check the filter capacitor reads near 0 V on DC volts and discharge it through a resistor if it does not. Then undo the terminal screws and free the wiring.', why: 'The capacitor can hold a charge, and the wiring must be off before the board can be worked on.' },
    { id: 's3', remove: ['heatsink'], text: 'Undo the screw and lift the heat sink off the regulator.', why: 'The regulator is bolted to it.' },
    { id: 's4', remove: ['relay'], text: 'Desolder and lift out the relay.', why: 'Heat each pin in turn with the iron and use a desoldering pump.' },
    { id: 's5', remove: ['regulator'], text: 'Desolder and lift out the voltage regulator.', why: 'Note which leg is which before it comes out.' },
    { id: 's6', remove: ['opto'], text: 'Desolder and lift out the opto isolator, noting its pin 1 mark.', why: 'It fits one way round only.' },
    { id: 's7', remove: ['electrolytic'], text: 'Desolder the filter capacitor, noting which leg is negative.', why: 'It must go back the same way round.' },
    { id: 's8', remove: ['fuse'], text: 'Ease the fuse out of its clips.', why: 'Hold it by the end caps.' },
    { id: 's9', remove: ['transformer'], text: 'Desolder and lift out the supply transformer.', why: 'It has the heaviest pins and needs the most heat.' },
    { id: 's10', remove: ['micro'], text: 'Ease the microcontroller out of its socket, working both ends evenly with a flat blade.', why: 'Lifting one end first bends the pins.' },
  ],
  reassemblyFinish: 'Restore the supply and check the logic voltage, then run the appliance through each function and listen for the relay.',
  questions: [
    { id: 'q1', prompt: 'Which part uses a small current to switch a much larger one, and clicks when it operates?', answer: 'relay', reason: 'The relay\'s coil pulls its contacts closed.' },
    { id: 'q2', prompt: 'Which part passes a signal across a gap using light?', answer: 'opto', reason: 'The opto isolator keeps the mains side and the logic apart.' },
    { id: 'q3', prompt: 'Which part holds a steady low voltage for the logic and runs warm?', answer: 'regulator', reason: 'The voltage regulator sheds the surplus as heat.' },
    { id: 'q4', prompt: 'Which part smooths the supply and is fitted one way round only?', answer: 'electrolytic', reason: 'The filter capacitor is polarised.' },
    { id: 'q5', prompt: 'Which part reads the inputs and drives the outputs?', answer: 'micro', reason: 'The microcontroller runs the program.' },
    { id: 'q6', prompt: 'Which part opens if too much current flows?', answer: 'fuse', reason: 'The fuse protects the board and the wiring.' },
  ],
}
