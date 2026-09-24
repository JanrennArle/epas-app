import type { Appliance, ShapeInstance, Vec3 } from '../../lib/workbench'
import { roundedRect, screw, TO_BACK, TO_FRONT } from './kit'

/**
 * A loft laid on its back so its layers run along z: the chassis tray and the back
 * cover. Layer heights are world z; the outline is the rear view, centred at height cy.
 */
const alongZ = (outline: [number, number][], cy: number, layers: [number, number, number, number][], material: ShapeInstance['material']): ShapeInstance => ({
  shape: { kind: 'loft', outline, samples: 64, layers },
  material,
  position: [0, cy, 0],
  rotation: TO_FRONT,
})

/** The back cover's rear outline: 60 by 33, centred 22.5 up. */
const COVER = roundedRect(30, 16.5, 2.6)
const COVER_Y = 22.5

/** Board components stand off the rear face of a board mounted at z = -2.3. */
const ON = -2.38

/** A standing electrolytic capacitor on a board, its axis along -z, with its stripe. */
const cap = (x: number, y: number, r: number, h: number): ShapeInstance[] => [
  { shape: { kind: 'cylinder', radiusTop: r, radiusBottom: r, height: h, segments: 18 }, material: 'plastic-dark', position: [x, y, ON - h / 2], rotation: TO_FRONT },
  { shape: { kind: 'cylinder', radiusTop: r * 0.9, radiusBottom: r * 0.9, height: 0.04, segments: 18 }, material: 'aluminium', position: [x, y, ON - h - 0.01], rotation: TO_FRONT },
  { shape: { kind: 'box', size: [0.05, r * 0.7, h * 0.94] }, material: 'plastic-light', position: [x - r - 0.005, y, ON - h / 2] },
]

/** Six backlight strips, and ten LED lenses on each, facing the panel. */
const STRIP_Y = [8, 14, 20, 26, 32, 38]
const LED_X = Array.from({ length: 10 }, (_, i) => -29.7 + 6.6 * i)
const LENS: [number, number][] = [[0, 0], [0.5, 0], [0.5, 0.12], [0.34, 0.32], [0, 0.4]]

/** A row of vent slots on the back cover's top face. */
const vents = (x0: number, y: number, n: number, h: number): ShapeInstance[] =>
  Array.from({ length: n }, (_, i): ShapeInstance => ({
    shape: { kind: 'box', size: [0.42, h, 0.06] }, material: 'rubber', position: [x0 + i * 1.1, y, -6.52],
  }))

/** A rear-firing oval speaker in its box: the cone and its rim face the back. */
const speaker = (x: number): ShapeInstance[] => [
  { shape: { kind: 'box', size: [8, 2.5, 2.2], radius: 0.4 }, material: 'plastic-dark', position: [x, 4.45, -2.95] },
  { shape: { kind: 'lathe', segments: 24, profile: [[1.12, 0], [1.12, 0.08], [1.0, 0.1], [0.92, 0.06], [0.86, 0], [0.4, -0.4], [0.3, -0.42], [0.26, -0.34], [0, -0.3]] }, material: 'rubber', position: [x, 4.45, -4.06], rotation: TO_BACK, scale: [2.9, 1, 0.9] },
  // Mounting ears with a screw each, and the two-pin plug on the top.
  { shape: { kind: 'box', size: [1.3, 1.3, 0.3], radius: 0.1 }, material: 'plastic-dark', position: [x - 4.5, 4.8, -2.0] },
  { shape: { kind: 'box', size: [1.3, 1.3, 0.3], radius: 0.1 }, material: 'plastic-dark', position: [x + 4.5, 4.8, -2.0] },
  ...screw([x - 4.5, 4.8, -2.15], 0.3, 'back'),
  ...screw([x + 4.5, 4.8, -2.15], 0.3, 'back'),
  { shape: { kind: 'box', size: [1.1, 0.5, 0.7], radius: 0.06 }, material: 'plastic-light', position: [x + 2.6, 5.95, -2.95] },
]

/**
 * A 32 inch flat-screen television, screen toward +z, seen from behind: a metal
 * chassis tray, a dark back cover over the boards, a pedestal stand, the boards,
 * the ribbons, rear-firing speakers, LED backlight strips and the LCD panel.
 */
export const tv: Appliance = {
  id: 'tv',
  name: 'Television',
  moduleId: 'm9',
  teacherReviewed: false,
  fallbackActivity: 'tv-boards',
  camera: { position: [-40, 30, -70], target: [0, 20, 0] },
  parts: [
    {
      id: 'frame',
      name: 'Chassis frame',
      what: 'The metal tray at the back of the panel that everything mounts to.',
      does: 'Holds the boards and the backlight in position and spreads their heat.',
      base: true,
      explode: [0, 0, 0],
      shapes: [
        // The pressed back of the tray, with a small chamfer round its rear edge.
        alongZ(roundedRect(35, 20, 1.2), 23, [[-1.82, 0.994, 0.99, 0], [-1.72, 1, 1, 0], [-1.72, 1, 1, 0], [-1.35, 1, 1, 0]], 'aluminium'),
        // The lip that runs forward round the edge to carry the panel.
        { shape: { kind: 'box', size: [67.6, 0.3, 1.15] }, material: 'aluminium', position: [0, 42.85, -0.78] },
        { shape: { kind: 'box', size: [67.6, 0.3, 1.15] }, material: 'aluminium', position: [0, 3.15, -0.78] },
        { shape: { kind: 'box', size: [0.3, 37.6, 1.15] }, material: 'aluminium', position: [-34.85, 23, -0.78] },
        { shape: { kind: 'box', size: [0.3, 37.6, 1.15] }, material: 'aluminium', position: [34.85, 23, -0.78] },
        // Stiffening ribs pressed into the exposed border.
        { shape: { kind: 'box', size: [48, 0.9, 0.14], radius: 0.06 }, material: 'aluminium', position: [0, 41.1, -1.84] },
        { shape: { kind: 'box', size: [0.9, 26, 0.14], radius: 0.06 }, material: 'aluminium', position: [-32.6, 23, -1.84] },
        { shape: { kind: 'box', size: [0.9, 26, 0.14], radius: 0.06 }, material: 'aluminium', position: [32.6, 23, -1.84] },
      ],
    },
    {
      id: 'back-cover',
      name: 'Back cover',
      what: 'The plastic rear cover.',
      does: 'Encloses the boards and keeps fingers off the power supply.',
      shell: true,
      explode: [4, -3, -18],
      shapes: [
        // A flat flange screwed to the tray, then the body rising to a crowned back.
        alongZ(COVER, COVER_Y, [
          [-1.76, 1, 1, 0], [-2.35, 1, 1, 0], [-2.35, 1, 1, 0], [-2.35, 0.975, 0.955, 0], [-2.35, 0.975, 0.955, 0],
          [-2.7, 0.97, 0.945, 0], [-4.9, 0.945, 0.915, 0], [-5.9, 0.91, 0.87, 0], [-6.35, 0.86, 0.8, 0], [-6.5, 0.8, 0.72, 0],
        ], 'plastic-dark'),
        // Vent slots over the two boards, the rating label and the wall-mount inserts.
        ...vents(-21.6, 29.5, 9, 4.6),
        ...vents(12.8, 29.5, 9, 4.6),
        ...vents(-21.6, 15, 9, 3.2),
        { shape: { kind: 'box', size: [6, 3.2, 0.04] }, material: 'plastic-light', position: [0, 32, -6.52] },
        { shape: { kind: 'box', size: [4.4, 0.18, 0.02] }, material: 'chip', position: [0, 33, -6.55] },
        { shape: { kind: 'box', size: [4.4, 0.18, 0.02] }, material: 'chip', position: [0, 32.3, -6.55] },
        { shape: { kind: 'box', size: [3, 0.18, 0.02] }, material: 'chip', position: [-0.7, 31.6, -6.55] },
        ...([[-5, 17.5], [5, 17.5], [-5, 27.5], [5, 27.5]] as [number, number][]).map(([x, y]): ShapeInstance => ({
          shape: { kind: 'lathe', segments: 16, profile: [[0.34, 0], [0.8, 0], [0.8, 0.1], [0.34, 0.1]] }, material: 'steel', position: [x, y, -6.48], rotation: TO_BACK,
        })),
        // Screws round the flange, the ones the take-apart asks for.
        ...([[-29.6, 12], [-29.6, 33], [29.6, 12], [29.6, 33], [-14, 6.37], [14, 6.37], [-14, 38.63], [14, 38.63]] as [number, number][])
          .flatMap(([x, y]) => screw([x, y, -2.35], 0.32, 'back')),
      ],
    },
    {
      id: 'stand',
      name: 'Stand',
      what: 'The foot the set stands on.',
      does: 'Holds the set upright and steady.',
      explode: [0, -16, 0],
      shapes: [
        // A low glossy pedestal foot with a rolled edge, and the neck that bolts to the back.
        {
          shape: { kind: 'loft', outline: roundedRect(15, 8, 5.5), samples: 64, layers: [[0, 0.97, 0.95, 0], [0.16, 1, 1, 0], [0.16, 1, 1, 0], [0.8, 0.985, 0.975, 0], [1.05, 0.95, 0.91, 0], [1.2, 0.88, 0.8, 0]] },
          material: 'plastic-dark', position: [0, 0, -2],
        },
        {
          shape: { kind: 'loft', outline: roundedRect(3, 1.25, 0.9), samples: 32, layers: [[1.1, 1.3, 1.45, 0], [1.5, 1.08, 1.12, 0], [2.3, 1, 1, 0], [7.6, 1, 1, 0]] },
          material: 'plastic-dark', position: [0, 0, -3.08],
        },
        ...screw([-1.6, 5.6, -4.33], 0.3, 'back'),
        ...screw([1.6, 5.6, -4.33], 0.3, 'back'),
      ],
    },
    {
      id: 'psu',
      name: 'Power supply board',
      what: 'The board where the mains cord enters.',
      does: 'Turns the mains into the low-voltage rails every other board runs on.',
      test: {
        setting: 'DC volts',
        probes: 'Across its large filter capacitor, with the set unplugged.',
        healthy: 'Near 0 V before you touch the board.',
      },
      danger: 'Its large capacitor can hold a dangerous charge after the set is unplugged. Check it reads near 0 V on DC volts and discharge it through a resistor if it does not.',
      explode: [-22, 0, -10],
      shapes: [
        { shape: { kind: 'box', size: [18, 14, 0.16], radius: 0.05 }, material: 'pcb', position: [-19, 21, -2.3] },
        // The mains inlet at the board's outer edge, still inside the back cover (which reaches x = -30), and its fuse.
        { shape: { kind: 'box', size: [2.4, 2.2, 1.9], radius: 0.2 }, material: 'plastic-dark', position: [-27.55, 15, -3.33] },
        { shape: { kind: 'box', size: [0.06, 1.3, 1.1], radius: 0.02 }, material: 'rubber', position: [-28.76, 15, -3.33] },
        { shape: { kind: 'cylinder', radiusTop: 0.28, radiusBottom: 0.28, height: 1.6, segments: 12 }, material: 'plastic-clear', position: [-25.6, 18.2, -2.72], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.31, radiusBottom: 0.31, height: 0.35, segments: 12 }, material: 'chrome', position: [-26.45, 18.2, -2.72], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.31, radiusBottom: 0.31, height: 0.35, segments: 12 }, material: 'chrome', position: [-24.75, 18.2, -2.72], rotation: [0, 0, Math.PI / 2] },
        // The line filter choke: two copper windings on a dark core.
        { shape: { kind: 'box', size: [1.8, 1.8, 1.4], radius: 0.2 }, material: 'chip', position: [-25.6, 22.6, -3.1] },
        { shape: { kind: 'cylinder', radiusTop: 0.62, radiusBottom: 0.62, height: 1.5, segments: 14 }, material: 'copper', position: [-25.6, 23.1, -3.2], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.62, radiusBottom: 0.62, height: 1.5, segments: 14 }, material: 'copper', position: [-25.6, 22.1, -3.2], rotation: [0, 0, Math.PI / 2] },
        // The large filter capacitor, the one the danger warning is about.
        ...cap(-21.4, 24, 1.45, 3.1),
        // The switching transformer: tape-wrapped windings through a ferrite core.
        { shape: { kind: 'box', size: [3.2, 2.8, 2.3], radius: 0.3 }, material: 'ceramic', position: [-15.6, 18, -3.55] },
        { shape: { kind: 'box', size: [0.7, 3.1, 2.6], radius: 0.08 }, material: 'chip', position: [-17.5, 18, -3.62] },
        { shape: { kind: 'box', size: [0.7, 3.1, 2.6], radius: 0.08 }, material: 'chip', position: [-13.7, 18, -3.62] },
        // A heat sink along the top with the switching transistor and the rectifier on it.
        { shape: { kind: 'box', size: [7, 0.22, 2.4] }, material: 'aluminium', position: [-17, 26.4, -3.6] },
        { shape: { kind: 'box', size: [7, 0.9, 0.2] }, material: 'aluminium', position: [-17, 26.8, -4.72] },
        { shape: { kind: 'box', size: [1.1, 0.5, 1.5], radius: 0.05 }, material: 'chip', position: [-19, 25.95, -3.3] },
        { shape: { kind: 'box', size: [1.1, 0.5, 1.5], radius: 0.05 }, material: 'chip', position: [-15.4, 25.95, -3.3] },
        // Smaller capacitors on the output rails, and the output connectors.
        ...cap(-12, 22.6, 0.55, 1.5),
        ...cap(-12, 20.8, 0.55, 1.5),
        ...cap(-19.4, 15.4, 0.5, 1.3),
        { shape: { kind: 'box', size: [0.9, 2.6, 0.9], radius: 0.06 }, material: 'plastic-light', position: [-10.9, 16.2, -2.82] },
        { shape: { kind: 'box', size: [0.9, 1.8, 0.9], radius: 0.06 }, material: 'plastic-light', position: [-10.9, 25.6, -2.82] },
      ],
    },
    {
      id: 'main',
      name: 'Main board',
      what: 'The board with the aerial and HDMI sockets.',
      does: 'Decodes the incoming signal into a picture and sound and runs the menus.',
      explode: [26, 0, -10],
      shapes: [
        { shape: { kind: 'box', size: [18, 12, 0.16], radius: 0.05 }, material: 'pcb', position: [19, 20, -2.3] },
        // The processor under a finned heat sink, with its memory beside it.
        { shape: { kind: 'box', size: [3.2, 3.2, 0.3] }, material: 'chip', position: [16.5, 20.5, -2.53] },
        { shape: { kind: 'box', size: [3.6, 3.6, 0.2] }, material: 'aluminium', position: [16.5, 20.5, -2.78] },
        ...[-1.4, -0.7, 0, 0.7, 1.4].map((dx): ShapeInstance => ({
          shape: { kind: 'box', size: [0.16, 3.6, 0.9] }, material: 'aluminium', position: [16.5 + dx, 20.5, -3.3],
        })),
        { shape: { kind: 'box', size: [1.4, 1.0, 0.18] }, material: 'chip', position: [20.3, 22.7, -2.47] },
        { shape: { kind: 'box', size: [1.4, 1.0, 0.18] }, material: 'chip', position: [20.3, 18.3, -2.47] },
        // The tuner can and the aerial socket, and two HDMI sockets, all out through the side.
        { shape: { kind: 'box', size: [3.4, 2.6, 0.9], radius: 0.05 }, material: 'steel', position: [25.6, 23.6, -2.84] },
        { shape: { kind: 'cylinder', radiusTop: 0.55, radiusBottom: 0.55, height: 2, segments: 16 }, material: 'chrome', position: [28.2, 23.6, -3.0], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'cylinder', radiusTop: 0.2, radiusBottom: 0.2, height: 0.3, segments: 8 }, material: 'brass', position: [29.3, 23.6, -3.0], rotation: [0, 0, Math.PI / 2] },
        { shape: { kind: 'box', size: [2.6, 1.5, 0.6], radius: 0.05 }, material: 'steel', position: [28.5, 19.6, -2.72] },
        { shape: { kind: 'box', size: [2.6, 1.5, 0.6], radius: 0.05 }, material: 'steel', position: [28.5, 17.4, -2.72] },
        { shape: { kind: 'box', size: [0.05, 1.1, 0.34] }, material: 'chip', position: [29.81, 19.6, -2.72] },
        { shape: { kind: 'box', size: [0.05, 1.1, 0.34] }, material: 'chip', position: [29.81, 17.4, -2.72] },
        { shape: { kind: 'box', size: [2.2, 1.3, 0.7], radius: 0.05 }, material: 'steel', position: [28.2, 15.4, -2.78] },
        // The crystal, a few capacitors and the connectors to the other boards.
        { shape: { kind: 'box', size: [1.1, 0.45, 0.35], radius: 0.15 }, material: 'chrome', position: [13.6, 18, -2.56] },
        ...cap(22.6, 16, 0.4, 1.0),
        ...cap(13.2, 22.8, 0.4, 1.0),
        { shape: { kind: 'box', size: [2.8, 0.7, 0.6], radius: 0.05 }, material: 'plastic-light', position: [12, 25.2, -2.68] },
        { shape: { kind: 'box', size: [0.9, 2.2, 0.8], radius: 0.06 }, material: 'plastic-light', position: [10.9, 16.2, -2.78] },
      ],
    },
    {
      id: 'tcon',
      name: 'T-con board',
      what: 'The timing board joined to the panel by flat ribbons.',
      does: 'Turns the picture from the main board into the row and column signals that drive the panel.',
      explode: [-6, 4, -10],
      shapes: [
        { shape: { kind: 'box', size: [14, 3, 0.16], radius: 0.05 }, material: 'pcb', position: [0, 37, -2.3] },
        { shape: { kind: 'box', size: [1.6, 1.6, 0.22] }, material: 'chip', position: [-1.6, 36.8, -2.49] },
        { shape: { kind: 'box', size: [0.9, 0.9, 0.18] }, material: 'chip', position: [1.2, 36.4, -2.47] },
        ...cap(-4.2, 36.4, 0.35, 0.8),
        ...cap(5.6, 36.4, 0.35, 0.8),
        // The ribbon sockets along the top edge, and the input socket from the main board.
        { shape: { kind: 'box', size: [3.4, 0.6, 0.45], radius: 0.05 }, material: 'plastic-dark', position: [-4.5, 38.1, -2.6] },
        { shape: { kind: 'box', size: [3.4, 0.6, 0.45], radius: 0.05 }, material: 'plastic-dark', position: [4.5, 38.1, -2.6] },
        { shape: { kind: 'box', size: [2.2, 0.7, 0.55], radius: 0.05 }, material: 'plastic-light', position: [3.2, 36, -2.66] },
      ],
    },
    {
      id: 'ribbons',
      name: 'Ribbon cables',
      what: 'The flat flexible cables between the boards and the panel.',
      does: 'Carry the picture and control signals between the boards.',
      explode: [12, 10, -7],
      shapes: [
        // Two flat copper ribbons from the T-con up over the top of the tray to the panel's
        // edge, each carrying its driver chip, and the white cable in from the main board.
        ...[-4.5, 4.5].flatMap((x): ShapeInstance[] => [
          { shape: { kind: 'sweep', up: [1, 0, 0], section: [0.03, 1.5], path: [[x, 38.3, -2.86], [x, 40.2, -2.0], [x, 43.1, -1.95], [x, 43.9, -1.1], [x, 44.1, 0.2]] }, material: 'copper' },
          { shape: { kind: 'box', size: [1.4, 0.8, 0.1] }, material: 'chip', position: [x, 41.4, -2.03] },
        ]),
        { shape: { kind: 'sweep', up: [0, 0, 1], section: [0.6, 0.03], path: [[12, 25.6, -3.0], [10.6, 28.5, -2.45], [5.6, 33.2, -2.4], [3.2, 35.6, -2.96]] }, material: 'plastic-light' },
      ],
    },
    {
      id: 'speakers',
      name: 'Speakers',
      what: 'Two small speakers at the bottom edge.',
      does: 'Turn the audio signal into sound.',
      test: {
        setting: 'Resistance',
        probes: 'Across each speaker\'s two terminals, with its plug disconnected.',
        healthy: 'A little below its rated impedance, for example 6 to 7 ohms for an 8 ohm speaker.',
      },
      explode: [0, -4, -18],
      shapes: [...speaker(-22), ...speaker(22)],
    },
    {
      id: 'ir',
      name: 'IR and keypad board',
      what: 'The small board behind the front edge with the remote receiver and buttons.',
      does: 'Receives the remote control and the front buttons and passes them to the main board.',
      explode: [-6, -12, 16],
      shapes: [
        // A small board lying under the bottom edge: the receiver looking out of the
        // front, the standby light beside it and the keypad buttons behind.
        { shape: { kind: 'box', size: [6, 0.14, 1.9], radius: 0.04 }, material: 'pcb', position: [13, 1.35, -0.25] },
        { shape: { kind: 'box', size: [0.9, 0.75, 0.55], radius: 0.08 }, material: 'chip', position: [12.2, 1.8, 0.35] },
        { shape: { kind: 'lathe', segments: 12, profile: [[0, 0], [0.25, 0], [0.25, 0.08], [0.16, 0.2], [0, 0.24]] }, material: 'chip', position: [12.2, 1.85, 0.62], rotation: TO_FRONT },
        { shape: { kind: 'lathe', segments: 12, profile: [[0, 0], [0.16, 0], [0.16, 0.14], [0.1, 0.24], [0, 0.27]] }, material: 'led', position: [13.4, 1.55, 0.5], rotation: TO_FRONT },
        ...[14.2, 15.1, 16].map((x): ShapeInstance => ({ shape: { kind: 'box', size: [0.6, 0.32, 0.6], radius: 0.08 }, material: 'plastic-dark', position: [x, 1.58, -0.55] })),
        { shape: { kind: 'box', size: [1.3, 0.5, 0.6], radius: 0.05 }, material: 'plastic-light', position: [10.8, 1.66, -0.75] },
      ],
    },
    {
      id: 'panel',
      name: 'LCD panel',
      what: 'The sheet of glass that forms the image.',
      does: 'Makes the picture by letting more or less of the backlight through each pixel. Hold it only by its edges and keep it flat.',
      explode: [0, 48, 16],
      shapes: [
        // The glass, edged in a thin black frame.
        { shape: { kind: 'box', size: [71.6, 41.6, 0.5], radius: 0.12 }, material: 'glass', position: [0, 23, 0.45] },
        { shape: { kind: 'box', size: [72.4, 0.5, 0.8], radius: 0.12 }, material: 'plastic-dark', position: [0, 44.05, 0.45] },
        { shape: { kind: 'box', size: [72.4, 0.5, 0.8], radius: 0.12 }, material: 'plastic-dark', position: [0, 1.95, 0.45] },
        { shape: { kind: 'box', size: [0.5, 41.6, 0.8], radius: 0.12 }, material: 'plastic-dark', position: [-35.95, 23, 0.45] },
        { shape: { kind: 'box', size: [0.5, 41.6, 0.8], radius: 0.12 }, material: 'plastic-dark', position: [35.95, 23, 0.45] },
      ],
    },
    {
      id: 'backlight',
      name: 'Backlight strips',
      what: 'Rows of LEDs behind the panel.',
      does: 'Light the picture from behind.',
      test: {
        setting: 'Diode',
        probes: 'Across each LED on the strip, red probe on the anode side.',
        healthy: 'A forward reading in one direction only, the same for every LED on the strip.',
      },
      explode: [0, 26, 9],
      shapes: [
        ...STRIP_Y.flatMap((y): ShapeInstance[] => [
          { shape: { kind: 'box', size: [66, 1.0, 0.14] }, material: 'pcb', position: [0, y, -1.26] },
          { shape: { kind: 'box', size: [1.0, 0.7, 0.4], radius: 0.05 }, material: 'plastic-light', position: [33.2, y, -1.12] },
          ...LED_X.map((x): ShapeInstance => ({
            shape: { kind: 'lathe', profile: LENS, segments: 8 }, material: 'led-white', position: [x, y, -1.19] as Vec3, rotation: TO_FRONT,
          })),
        ]),
      ],
    },
  ],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug the television and leave it unplugged for a few minutes before opening it.', why: 'The power supply board works at mains voltage and its large capacitor can still hold a charge.' },
    { id: 's1', remove: ['stand'], text: 'Lay the set face down on a soft cloth and unscrew the stand.', why: 'Face down on a cloth protects the panel while you work on the back.' },
    { id: 's2', remove: ['back-cover'], text: 'Remove the screws and lift off the back cover.', why: 'This exposes the boards.' },
    { id: 's3', remove: ['psu'], text: 'Check the power board\'s large capacitor reads near 0 V on DC volts and discharge it through a resistor if it does not. Then unplug its connectors and remove the board.', why: 'It is the only board working at mains voltage.' },
    { id: 's4', remove: ['main'], text: 'Unplug the main board\'s connectors and remove it.', why: 'Note where each connector goes before you pull it.' },
    { id: 's5', remove: ['tcon', 'ribbons'], text: 'Release the ribbon latches, free the ribbons and remove the T-con board.', why: 'The ribbon latches lift up; pulling a ribbon without opening its latch tears it.' },
    { id: 's6', remove: ['speakers'], text: 'Unplug and unscrew the speakers.', why: 'They sit at the bottom edge of the frame.' },
    { id: 's7', remove: ['ir'], text: 'Unplug and unclip the IR and keypad board.', why: 'It sits behind the front edge.' },
    { id: 's8', remove: ['panel'], text: 'Turn the set over and lift the LCD panel from the frame, holding it only by its edges and keeping it flat.', why: 'Bending or levering the glass cracks it.' },
    { id: 's9', remove: ['backlight'], text: 'Unclip the backlight strips from the frame.', why: 'They sit behind the panel and are reached only once it is off.' },
  ],
  reassemblyFinish: 'Restore the supply and check the picture, the sound, the backlight across the whole screen and the remote control.',
  questions: [
    { id: 'q1', prompt: 'Which board has the mains cord entering it and makes the low-voltage rails?', answer: 'psu', reason: 'The power supply board turns the mains into the rails the others run on.' },
    { id: 'q2', prompt: 'Which part lights the picture from behind?', answer: 'backlight', reason: 'The backlight strips sit behind the panel.' },
    { id: 'q3', prompt: 'Which board has the aerial and HDMI sockets?', answer: 'main', reason: 'The main board decodes the incoming signal.' },
    { id: 'q4', prompt: 'Which part is a sheet of glass you must never lever or twist?', answer: 'panel', reason: 'The LCD panel forms the image and cracks if bent.' },
    { id: 'q5', prompt: 'Which board drives the panel\'s rows and columns?', answer: 'tcon', reason: 'The T-con board does the panel timing.' },
    { id: 'q6', prompt: 'Which board receives the remote control?', answer: 'ir', reason: 'The IR and keypad board carries the remote receiver.' },
  ],
}
