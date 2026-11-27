import { rotPt } from '../../lib/pcb'
import type {
  Circuit, CircuitId, Pt, Rot, SchematicData, SchematicSymbol, SchematicWire, SymbolKind,
} from '../../lib/pcb'

/**
 * The four circuits, as data: parts, netlist, schematic and board size. A
 * netlist member is written "R1.1", the part's ref, a dot, the footprint's pad
 * id. There is deliberately no placement and no routing here. A finished layout
 * of any circuit belongs under tests/fixtures/pcb/ and nowhere in src/.
 */

// ----- schematic building helpers -------------------------------------------
// Positions are schematic grid units, y down. The helpers return plain data.

/** Where each kind's pins sit relative to its centre at rotation 0, in pin-name order. */
const LOCAL_PINS: Record<SymbolKind, Pt[]> = {
  battery: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  connector: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  resistor: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  capacitor: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  'capacitor-polar': [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  diode: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  led: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  npn: [{ x: -2, y: 0 }, { x: 2, y: -2 }, { x: 2, y: 2 }],
  regulator: [{ x: -3, y: -1 }, { x: 3, y: -1 }, { x: 0, y: 2 }],
}

/**
 * Place a symbol. `pinIds` names its pins in LOCAL_PINS order. At rotation 90 a
 * two pin symbol has its first pin on top; at 270 its first pin is at the bottom.
 */
function sym(
  ref: string, kind: SymbolKind, x: number, y: number, rot: Rot, pinIds: string[],
): SchematicSymbol {
  const pins: Record<string, Pt> = {}
  const local = LOCAL_PINS[kind]
  pinIds.forEach((id, i) => {
    const p = local[i]
    if (!p) return
    const r = rotPt(p, rot)
    pins[id] = { x: x + r.x, y: y + r.y }
  })
  return { ref, kind, at: { x, y }, rot, pins }
}

function wire(net: string, ...pts: Array<[number, number]>): SchematicWire {
  return { net, points: pts.map(([x, y]) => ({ x, y })) }
}

/** Assemble a drawing and compute its bounds from every pin and wire vertex. */
function schematic(symbols: SchematicSymbol[], wires: SchematicWire[]): SchematicData {
  const pts: Pt[] = [
    ...symbols.flatMap(s => Object.values(s.pins)),
    ...wires.flatMap(w => w.points),
  ]
  const margin = 3
  const xs = pts.map(p => p.x)
  const ys = pts.map(p => p.y)
  const x = Math.min(...xs) - margin
  const y = Math.min(...ys) - margin
  return {
    bounds: { x, y, w: Math.max(...xs) + margin - x, h: Math.max(...ys) + margin - y },
    symbols,
    wires,
  }
}

// ----- starter ---------------------------------------------------------------

const starter: Circuit = {
  id: 'starter',
  title: 'Starter board',
  board: { w: 35, h: 25 },
  parts: [
    { ref: 'J1', value: '9 V battery clip', footprint: 'wire-pads-2', describe: 'Where the 9 V battery clip is soldered in. The red lead goes to +.' },
    { ref: 'R1', value: '470 Ω', footprint: 'axial-400', describe: 'Limits the current through the LED so the LED is not damaged.' },
    { ref: 'LED1', value: 'Red LED, 5 mm', footprint: 'led-5mm', describe: 'The light. It only glows when current flows from its anode (A) to its cathode (K).' },
  ],
  nets: {
    VBAT: ['J1.+', 'R1.1'],
    N1: ['R1.2', 'LED1.A'],
    GND: ['LED1.K', 'J1.-'],
  },
  powerNets: [],
  schematic: schematic(
    [
      sym('J1', 'battery', 0, 6, 90, ['+', '-']),
      sym('R1', 'resistor', 6, 4, 0, ['1', '2']),
      sym('LED1', 'led', 12, 6, 90, ['A', 'K']),
    ],
    [
      wire('VBAT', [0, 4], [4, 4]),
      wire('N1', [8, 4], [12, 4]),
      wire('GND', [12, 8], [12, 10], [0, 10], [0, 8]),
    ],
  ),
}

// ----- regulated power supply -------------------------------------------------

const psu: Circuit = {
  id: 'psu',
  title: 'Regulated DC power supply',
  board: { w: 60, h: 40 },
  parts: [
    { ref: 'J1', value: '2-pin screw terminal', footprint: 'terminal-2', describe: 'The low-voltage AC from the transformer secondary comes in here.' },
    { ref: 'D1', value: '1N4007', footprint: 'diode-400', describe: 'One of four rectifier diodes. Together they turn AC into pulsing DC. The banded end is the cathode (K).' },
    { ref: 'D2', value: '1N4007', footprint: 'diode-400', describe: 'One of four rectifier diodes. Together they turn AC into pulsing DC. The banded end is the cathode (K).' },
    { ref: 'D3', value: '1N4007', footprint: 'diode-400', describe: 'One of four rectifier diodes. Together they turn AC into pulsing DC. The banded end is the cathode (K).' },
    { ref: 'D4', value: '1N4007', footprint: 'diode-400', describe: 'One of four rectifier diodes. Together they turn AC into pulsing DC. The banded end is the cathode (K).' },
    { ref: 'C1', value: '1000 µF 25 V', footprint: 'radial-5.0', describe: 'The big smoothing capacitor after the rectifier. It is polarised, so the + and - legs matter.' },
    { ref: 'C2', value: '0.33 µF', footprint: 'disc-5.08', describe: 'A ceramic capacitor at the regulator input. It helps keep the regulator steady.' },
    { ref: 'U1', value: '7805', footprint: 'to220-igo', describe: 'The regulator that holds the output at 5 V. Its pins are IN, GND and OUT, and the tab side needs room for a heatsink.' },
    { ref: 'C3', value: '0.1 µF', footprint: 'disc-5.08', describe: 'A ceramic capacitor at the regulator output. It filters out fast noise.' },
    { ref: 'C4', value: '100 µF 16 V', footprint: 'radial-2.54', describe: 'Smooths the 5 V output. It is polarised, so the + and - legs matter.' },
    { ref: 'R1', value: '1 kΩ', footprint: 'axial-400', describe: 'Limits the current through the power indicator LED.' },
    { ref: 'LED1', value: 'Red LED, 5 mm', footprint: 'led-5mm', describe: 'The power indicator. It glows when the 5 V output is live.' },
    { ref: 'J2', value: '2-pin screw terminal', footprint: 'terminal-2', describe: 'The 5 V output leaves the board here.' },
  ],
  nets: {
    AC1: ['J1.1', 'D1.A', 'D3.K'],
    AC2: ['J1.2', 'D2.A', 'D4.K'],
    VRAW: ['D1.K', 'D2.K', 'C1.+', 'C2.1', 'U1.IN'],
    GND: ['D3.A', 'D4.A', 'C1.-', 'C2.2', 'U1.GND', 'C3.2', 'C4.-', 'LED1.K', 'J2.2'],
    V5: ['U1.OUT', 'C3.1', 'C4.+', 'R1.1', 'J2.1'],
    NLED: ['R1.2', 'LED1.A'],
  },
  powerNets: ['VRAW', 'V5', 'GND'],
  offBoard:
    'The transformer, its primary wiring, the mains lead and the switch carry mains voltage and are not on this board. Wire and insulate them as the regulated power supply task sheet shows, and never work on them while the supply is plugged in.',
  schematic: schematic(
    [
      // Rectifier: two diodes up the left, two up the right, the transformer secondary between.
      sym('D1', 'diode', 6, 4, 270, ['A', 'K']),
      sym('D3', 'diode', 6, 16, 270, ['A', 'K']),
      sym('D2', 'diode', 18, 4, 270, ['A', 'K']),
      sym('D4', 'diode', 18, 16, 270, ['A', 'K']),
      sym('J1', 'connector', 12, 10, 0, ['1', '2']),
      // Smoothing and regulator.
      sym('C1', 'capacitor-polar', 24, 10, 90, ['+', '-']),
      sym('C2', 'capacitor', 30, 10, 90, ['1', '2']),
      sym('U1', 'regulator', 38, 3, 0, ['IN', 'OUT', 'GND']),
      // Output side.
      sym('C3', 'capacitor', 47, 10, 90, ['1', '2']),
      sym('C4', 'capacitor-polar', 53, 10, 90, ['+', '-']),
      sym('R1', 'resistor', 59, 6, 90, ['1', '2']),
      sym('LED1', 'led', 59, 12, 90, ['A', 'K']),
      sym('J2', 'connector', 65, 10, 90, ['1', '2']),
    ],
    [
      wire('AC1', [6, 6], [6, 10], [6, 14]),
      wire('AC1', [6, 10], [10, 10]),
      wire('AC2', [18, 6], [18, 10], [18, 14]),
      wire('AC2', [18, 10], [14, 10]),
      wire('VRAW', [6, 2], [18, 2], [24, 2], [30, 2], [35, 2]),
      wire('VRAW', [24, 2], [24, 8]),
      wire('VRAW', [30, 2], [30, 8]),
      wire('V5', [41, 2], [47, 2], [53, 2], [59, 2], [65, 2]),
      wire('V5', [47, 2], [47, 8]),
      wire('V5', [53, 2], [53, 8]),
      wire('V5', [59, 2], [59, 4]),
      wire('V5', [65, 2], [65, 8]),
      wire('NLED', [59, 8], [59, 10]),
      wire('GND', [6, 18], [18, 18], [24, 18], [30, 18], [38, 18], [47, 18], [53, 18], [59, 18], [65, 18]),
      wire('GND', [24, 12], [24, 18]),
      wire('GND', [30, 12], [30, 18]),
      wire('GND', [38, 5], [38, 18]),
      wire('GND', [47, 12], [47, 18]),
      wire('GND', [53, 12], [53, 18]),
      wire('GND', [59, 14], [59, 18]),
      wire('GND', [65, 12], [65, 18]),
    ],
  ),
}

// ----- IC regulated power supply, 12 V and 5 V --------------------------------

const rectifier = 'One of four rectifier diodes. Together they turn AC into pulsing DC. The banded end is the cathode (K).'

const psu12: Circuit = {
  id: 'psu12',
  title: 'IC regulated power supply, 12 V and 5 V',
  board: { w: 85, h: 55 },
  parts: [
    { ref: 'J1', value: '2-pin screw terminal', footprint: 'terminal-2', describe: 'The 12 V AC from the transformer secondary comes in here.' },
    { ref: 'D1', value: '1N4001', footprint: 'diode-400', describe: rectifier },
    { ref: 'D2', value: '1N4001', footprint: 'diode-400', describe: rectifier },
    { ref: 'D3', value: '1N4001', footprint: 'diode-400', describe: rectifier },
    { ref: 'D4', value: '1N4001', footprint: 'diode-400', describe: rectifier },
    { ref: 'C1', value: '1000 µF 25 V', footprint: 'radial-5.0', describe: 'The big smoothing capacitor after the rectifier. It is polarised, so the + and - legs matter.' },
    { ref: 'R1', value: '10 Ω 1 W', footprint: 'axial-600', describe: 'A 1 W resistor between the smoothing capacitor and the two regulators. It limits the surge of current and takes some of the heat. Its body is longer than a quarter watt resistor, so its legs are further apart.' },
    { ref: 'IC1', value: '7812', footprint: 'to220-igo', describe: 'The regulator that holds its output at 12 V. Its pins are IN, GND and OUT, and the tab side needs room for a heatsink.' },
    { ref: 'IC2', value: '7805', footprint: 'to220-igo', describe: 'The regulator that holds its output at 5 V. Its pins are IN, GND and OUT, and the tab side needs room for a heatsink.' },
    { ref: 'C3', value: '0.1 µF 25 V', footprint: 'radial-2.54', describe: 'Filters fast noise on the 12 V output. It is polarised, so the + and - legs matter.' },
    { ref: 'C2', value: '0.1 µF 25 V', footprint: 'radial-2.54', describe: 'Filters fast noise on the 5 V output. It is polarised, so the + and - legs matter.' },
    { ref: 'R2', value: '1 kΩ ¼ W', footprint: 'axial-400', describe: 'Limits the current through the power indicator LED.' },
    { ref: 'LED1', value: 'Red LED, 5 mm', footprint: 'led-5mm', describe: 'The power indicator. It glows when the 12 V output is live.' },
    { ref: 'J2', value: '2-pin screw terminal', footprint: 'terminal-2', describe: 'The 12 V output leaves the board here, with its ground.' },
    { ref: 'J3', value: '2-pin screw terminal', footprint: 'terminal-2', describe: 'The 5 V output leaves the board here, with its ground.' },
  ],
  nets: {
    AC1: ['J1.1', 'D1.K', 'D4.A'],
    AC2: ['J1.2', 'D2.K', 'D3.A'],
    VRAW: ['D3.K', 'D4.K', 'C1.+', 'R1.1'],
    VIN: ['R1.2', 'IC1.IN', 'IC2.IN'],
    V12: ['IC1.OUT', 'C3.+', 'R2.1', 'J2.1'],
    V5: ['IC2.OUT', 'C2.+', 'J3.1'],
    NLED: ['R2.2', 'LED1.A'],
    GND: ['D1.A', 'D2.A', 'C1.-', 'IC1.GND', 'IC2.GND', 'C3.-', 'C2.-', 'LED1.K', 'J2.2', 'J3.2'],
  },
  powerNets: ['VRAW', 'VIN', 'V12', 'V5', 'GND'],
  offBoard:
    'The fuse, the switch, the transformer and the mains lead carry mains voltage and are not on this board. Wire and insulate them as your teacher shows, and never work on them while the supply is plugged in.',
  schematic: schematic(
    [
      // Rectifier: two diodes up the left, two up the right, the transformer secondary between.
      sym('D4', 'diode', 6, 4, 270, ['A', 'K']),
      sym('D1', 'diode', 6, 16, 270, ['A', 'K']),
      sym('D3', 'diode', 18, 4, 270, ['A', 'K']),
      sym('D2', 'diode', 18, 16, 270, ['A', 'K']),
      sym('J1', 'connector', 12, 10, 0, ['1', '2']),
      // Smoothing, the series resistor and the 12 V regulator.
      sym('C1', 'capacitor-polar', 24, 10, 90, ['+', '-']),
      sym('R1', 'resistor', 28, 2, 0, ['1', '2']),
      sym('IC1', 'regulator', 38, 3, 0, ['IN', 'OUT', 'GND']),
      // The 12 V output side.
      sym('C3', 'capacitor-polar', 45, 10, 90, ['+', '-']),
      sym('R2', 'resistor', 50, 6, 90, ['1', '2']),
      sym('LED1', 'led', 50, 12, 90, ['A', 'K']),
      sym('J2', 'connector', 55, 10, 90, ['1', '2']),
      // The 5 V regulator, fed from the same supply over the top, and its output side.
      sym('IC2', 'regulator', 63, 3, 0, ['IN', 'OUT', 'GND']),
      sym('C2', 'capacitor-polar', 70, 10, 90, ['+', '-']),
      sym('J3', 'connector', 75, 10, 90, ['1', '2']),
    ],
    [
      wire('AC1', [6, 6], [6, 10], [6, 14]),
      wire('AC1', [6, 10], [10, 10]),
      wire('AC2', [18, 6], [18, 10], [18, 14]),
      wire('AC2', [18, 10], [14, 10]),
      wire('VRAW', [6, 2], [18, 2], [24, 2], [26, 2]),
      wire('VRAW', [24, 2], [24, 8]),
      wire('VIN', [30, 2], [32, 2], [35, 2]),
      wire('VIN', [32, 2], [32, -3], [60, -3], [60, 2]),
      wire('V12', [41, 2], [45, 2], [50, 2], [55, 2]),
      wire('V12', [45, 2], [45, 8]),
      wire('V12', [50, 2], [50, 4]),
      wire('V12', [55, 2], [55, 8]),
      wire('NLED', [50, 8], [50, 10]),
      wire('V5', [66, 2], [70, 2], [75, 2]),
      wire('V5', [70, 2], [70, 8]),
      wire('V5', [75, 2], [75, 8]),
      wire('GND', [6, 18], [18, 18], [24, 18], [38, 18], [45, 18], [50, 18], [55, 18], [63, 18], [70, 18], [75, 18]),
      wire('GND', [24, 12], [24, 18]),
      wire('GND', [38, 5], [38, 18]),
      wire('GND', [45, 12], [45, 18]),
      wire('GND', [50, 14], [50, 18]),
      wire('GND', [55, 12], [55, 18]),
      wire('GND', [63, 5], [63, 18]),
      wire('GND', [70, 12], [70, 18]),
      wire('GND', [75, 12], [75, 18]),
    ],
  ),
}

// ----- LED flasher ------------------------------------------------------------

const ledNote = 'The light. It only glows when current flows from its anode (A) to its cathode (K).'

const flasher: Circuit = {
  id: 'flasher',
  title: 'LED flasher',
  board: { w: 50, h: 35 },
  parts: [
    { ref: 'J1', value: '9 V battery clip', footprint: 'wire-pads-2', describe: 'Where the 9 V battery clip is soldered in. The red lead goes to +.' },
    { ref: 'R1', value: '470 Ω', footprint: 'axial-400', describe: 'Limits the current through the first LED.' },
    { ref: 'R2', value: '47 kΩ', footprint: 'axial-400', describe: 'Sets the flash timing together with C1.' },
    { ref: 'R3', value: '47 kΩ', footprint: 'axial-400', describe: 'Sets the flash timing together with C2.' },
    { ref: 'R4', value: '470 Ω', footprint: 'axial-400', describe: 'Limits the current through the second LED.' },
    { ref: 'C1', value: '10 µF 16 V', footprint: 'radial-2.54', describe: 'Couples the two transistors so they take turns. It is polarised, so the + and - legs matter.' },
    { ref: 'C2', value: '10 µF 16 V', footprint: 'radial-2.54', describe: 'Couples the two transistors so they take turns. It is polarised, so the + and - legs matter.' },
    { ref: 'Q1', value: '2N3904', footprint: 'to92-ebc', describe: 'An NPN transistor that switches the first LED. Its pins are E, B and C.' },
    { ref: 'Q2', value: '2N3904', footprint: 'to92-ebc', describe: 'An NPN transistor that switches the second LED. Its pins are E, B and C.' },
    { ref: 'LED1', value: 'Red LED, 5 mm', footprint: 'led-5mm', describe: ledNote },
    { ref: 'LED2', value: 'Red LED, 5 mm', footprint: 'led-5mm', describe: ledNote },
  ],
  nets: {
    VCC: ['J1.+', 'R1.1', 'R2.1', 'R3.1', 'R4.1'],
    NL1: ['R1.2', 'LED1.A'],
    Q1C: ['LED1.K', 'Q1.C', 'C1.+'],
    Q2B: ['C1.-', 'R2.2', 'Q2.B'],
    NL2: ['R4.2', 'LED2.A'],
    Q2C: ['LED2.K', 'Q2.C', 'C2.+'],
    Q1B: ['C2.-', 'R3.2', 'Q1.B'],
    GND: ['Q1.E', 'Q2.E', 'J1.-'],
  },
  powerNets: [],
  schematic: schematic(
    [
      sym('J1', 'battery', -4, 10, 90, ['+', '-']),
      sym('R3', 'resistor', 2, 4, 90, ['1', '2']),
      sym('R1', 'resistor', 10, 4, 90, ['1', '2']),
      sym('R2', 'resistor', 18, 4, 90, ['1', '2']),
      sym('R4', 'resistor', 26, 4, 90, ['1', '2']),
      sym('LED1', 'led', 10, 10, 90, ['A', 'K']),
      sym('LED2', 'led', 26, 10, 90, ['A', 'K']),
      sym('C1', 'capacitor-polar', 16, 12, 0, ['+', '-']),
      sym('C2', 'capacitor-polar', 16, 21, 180, ['+', '-']),
      sym('Q1', 'npn', 8, 16, 0, ['B', 'C', 'E']),
      sym('Q2', 'npn', 24, 16, 0, ['B', 'C', 'E']),
    ],
    [
      wire('VCC', [-4, 8], [-4, 0], [2, 0], [10, 0], [18, 0], [26, 0]),
      wire('VCC', [2, 0], [2, 2]),
      wire('VCC', [10, 0], [10, 2]),
      wire('VCC', [18, 0], [18, 2]),
      wire('VCC', [26, 0], [26, 2]),
      wire('NL1', [10, 6], [10, 8]),
      wire('NL2', [26, 6], [26, 8]),
      wire('Q1C', [10, 14], [10, 12]),
      wire('Q1C', [10, 12], [14, 12]),
      wire('Q2B', [18, 6], [18, 12], [18, 16], [22, 16]),
      wire('Q2C', [26, 14], [26, 12], [30, 12], [30, 21], [18, 21]),
      wire('Q1B', [2, 6], [2, 16], [4, 16], [6, 16]),
      wire('Q1B', [4, 16], [4, 21], [14, 21]),
      wire('GND', [-4, 12], [-4, 24], [10, 24], [26, 24]),
      wire('GND', [10, 18], [10, 24]),
      wire('GND', [26, 18], [26, 24]),
    ],
  ),
}

export const CIRCUITS: Record<CircuitId, Circuit> = { starter, psu, psu12, flasher }

export const CIRCUIT_ORDER: CircuitId[] = ['starter', 'psu', 'psu12', 'flasher']
