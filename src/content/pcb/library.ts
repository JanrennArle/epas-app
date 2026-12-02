import type { SymbolKind } from '../../lib/pcb'

/**
 * The parts a student can add to a free design: what each is called, how it is
 * drawn on the schematic, which footprints it can have on the board, and the
 * value it starts with. Every value is the student's to edit.
 *
 * `pins` names the symbol's pins in the shared SYMBOL_PINS order of
 * src/lib/symbols.ts, and every footprint a kind offers has exactly those pad
 * ids, so a wire to a pin on the schematic is a connection to that pad on the
 * board. tests/pcb-design.test.ts holds both.
 */

export type PartKindId =
  | 'resistor' | 'cap-ceramic' | 'cap-elec' | 'diode' | 'led' | 'terminal-2' | 'terminal-3' | 'battery' | 'jumper'
  | 'npn' | 'pnp' | 'reg-78' | 'reg-79'
  | 'dip-8' | 'dip-14' | 'pushbutton' | 'slide-switch' | 'pot'
  | 'relay' | 'buzzer' | 'speaker' | 'mic' | 'fuse' | 'bridge'

export type PartGroup = 'basics' | 'semis' | 'chips' | 'bigger'

export interface FootprintChoice {
  id: string
  /** What the choice is called in the part's Size list. */
  label: string
}

export interface PartKind {
  id: PartKindId
  /** The name on the add button and in the parts list. */
  label: string
  group: PartGroup
  /** The letters of its reference: R for R1, R2. */
  prefix: string
  symbol: SymbolKind
  pins: string[]
  /** The first is the default. */
  footprints: FootprintChoice[]
  value: string
  /** One plain sentence on what the part is. Student facing. */
  describe: string
}

export const PART_GROUPS: Array<{ id: PartGroup; label: string }> = [
  { id: 'basics', label: 'Basics' },
  { id: 'semis', label: 'Transistors and regulators' },
  { id: 'chips', label: 'Chips and switches' },
  { id: 'bigger', label: 'Bigger parts' },
]

export const PART_KINDS: PartKind[] = [
  // ----- Basics ----------------------------------------------------------------
  {
    id: 'resistor', label: 'Resistor', group: 'basics', prefix: 'R', symbol: 'resistor', pins: ['1', '2'],
    footprints: [{ id: 'axial-400', label: '1/4 W' }, { id: 'axial-600', label: '1 W' }],
    value: '1 kΩ',
    describe: 'A resistor. It limits current. A 1 W resistor is longer, so its legs are further apart.',
  },
  {
    id: 'cap-ceramic', label: 'Ceramic capacitor', group: 'basics', prefix: 'C', symbol: 'capacitor', pins: ['1', '2'],
    footprints: [{ id: 'disc-5.08', label: '5 mm legs' }],
    value: '0.1 µF',
    describe: 'A ceramic capacitor. It has no + or - leg, so it fits either way round.',
  },
  {
    id: 'cap-elec', label: 'Electrolytic capacitor', group: 'basics', prefix: 'C', symbol: 'capacitor-polar', pins: ['+', '-'],
    footprints: [{ id: 'radial-2.54', label: 'Small, up to 6 mm across' }, { id: 'radial-5.0', label: 'Large, 10 mm across' }],
    value: '100 µF 16 V',
    describe: 'An electrolytic capacitor. It is polarised, so the + and - legs matter.',
  },
  {
    id: 'diode', label: 'Diode', group: 'basics', prefix: 'D', symbol: 'diode', pins: ['A', 'K'],
    footprints: [{ id: 'diode-400', label: 'Axial' }],
    value: '1N4007',
    describe: 'A diode. Current flows from its anode (A) to its cathode (K), the banded end.',
  },
  {
    id: 'led', label: 'LED', group: 'basics', prefix: 'LED', symbol: 'led', pins: ['A', 'K'],
    footprints: [{ id: 'led-5mm', label: '5 mm' }],
    value: 'Red LED, 5 mm',
    describe: 'A light. It glows when current flows from its anode (A) to its cathode (K), the flat side.',
  },
  {
    id: 'terminal-2', label: 'Screw terminal, 2 way', group: 'basics', prefix: 'J', symbol: 'connector', pins: ['1', '2'],
    footprints: [{ id: 'terminal-2', label: '5.08 mm' }],
    value: '2-pin screw terminal',
    describe: 'Where wires come on or off the board.',
  },
  {
    id: 'terminal-3', label: 'Screw terminal, 3 way', group: 'basics', prefix: 'J', symbol: 'connector3', pins: ['1', '2', '3'],
    footprints: [{ id: 'terminal-3', label: '5.08 mm' }],
    value: '3-pin screw terminal',
    describe: 'Where wires come on or off the board.',
  },
  {
    id: 'battery', label: 'Battery clip', group: 'basics', prefix: 'BT', symbol: 'battery', pins: ['+', '-'],
    footprints: [{ id: 'wire-pads-2', label: 'Two wire pads' }],
    value: '9 V battery clip',
    describe: 'Where a battery clip is soldered in. The red lead goes to +.',
  },
  {
    id: 'jumper', label: 'Jumper wire', group: 'basics', prefix: 'JP', symbol: 'jumper', pins: ['1', '2'],
    footprints: [
      { id: 'jumper-400', label: '10 mm' },
      { id: 'jumper-600', label: '15 mm' },
      { id: 'jumper-800', label: '20 mm' },
    ],
    value: 'Wire link',
    describe: 'A short bare wire on the top of the board. It lets one connection cross over a trace.',
  },

  // ----- Transistors and regulators -----------------------------------------------
  {
    id: 'npn', label: 'NPN transistor', group: 'semis', prefix: 'Q', symbol: 'npn', pins: ['B', 'C', 'E'],
    footprints: [{ id: 'to92-ebc', label: 'TO-92, E B C' }],
    value: '2N3904',
    describe: 'An NPN transistor. A small current into its base (B) switches a larger one from collector (C) to emitter (E).',
  },
  {
    id: 'pnp', label: 'PNP transistor', group: 'semis', prefix: 'Q', symbol: 'pnp', pins: ['B', 'C', 'E'],
    footprints: [{ id: 'to92-ebc', label: 'TO-92, E B C' }],
    value: '2N3906',
    describe: 'A PNP transistor. It switches current from emitter (E) to collector (C) when its base (B) is pulled low.',
  },
  {
    id: 'reg-78', label: '78xx regulator', group: 'semis', prefix: 'U', symbol: 'regulator', pins: ['IN', 'OUT', 'GND'],
    footprints: [{ id: 'to220-igo', label: 'TO-220, IN GND OUT' }],
    value: '7805',
    describe: 'A positive voltage regulator. Its pins are IN, GND and OUT, and the tab side needs room for a heatsink.',
  },
  {
    id: 'reg-79', label: '79xx regulator', group: 'semis', prefix: 'U', symbol: 'regulator', pins: ['IN', 'OUT', 'GND'],
    footprints: [{ id: 'to220-gio', label: 'TO-220, GND IN OUT' }],
    value: '7905',
    describe: 'A negative voltage regulator. Its pins run GND, IN and OUT, a different order from a 78xx.',
  },

  // ----- Chips and switches ---------------------------------------------------------
  {
    id: 'dip-8', label: '8 pin chip', group: 'chips', prefix: 'U', symbol: 'dip8',
    pins: ['1', '2', '3', '4', '5', '6', '7', '8'],
    footprints: [{ id: 'dip-8', label: 'DIP-8' }],
    value: 'NE555',
    describe: 'An 8 pin chip such as a 555 timer or an LM386. The dot or notch marks pin 1.',
  },
  {
    id: 'dip-14', label: '14 pin chip', group: 'chips', prefix: 'U', symbol: 'dip14',
    pins: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14'],
    footprints: [{ id: 'dip-14', label: 'DIP-14' }],
    value: 'LM324',
    describe: 'A 14 pin chip such as a quad op-amp or a logic chip. The dot or notch marks pin 1.',
  },
  {
    id: 'pushbutton', label: 'Push button', group: 'chips', prefix: 'SW', symbol: 'pushbutton', pins: ['1', '2'],
    footprints: [{ id: 'tact-2', label: '6 mm tactile' }],
    value: 'Push button',
    describe: 'A button that joins its two pins while it is pressed.',
  },
  {
    id: 'slide-switch', label: 'Slide switch', group: 'chips', prefix: 'SW', symbol: 'switch', pins: ['C', '1', '2'],
    footprints: [{ id: 'spdt-3', label: 'Mini, 3 pins' }],
    value: 'Slide switch',
    describe: 'A switch that joins its middle pin (C) to one end pin or the other.',
  },
  {
    id: 'pot', label: 'Potentiometer', group: 'chips', prefix: 'RV', symbol: 'pot', pins: ['1', 'W', '3'],
    footprints: [{ id: 'pot-3', label: 'Small, 3 pins' }],
    value: '10 kΩ',
    describe: 'A variable resistor. The wiper (W) slides along the track between pins 1 and 3.',
  },

  // ----- Bigger parts ----------------------------------------------------------------
  {
    id: 'relay', label: 'Relay', group: 'bigger', prefix: 'K', symbol: 'relay', pins: ['C1', 'C2', 'COM', 'NC', 'NO'],
    footprints: [{ id: 'relay-5', label: '5 V, 5 pins' }],
    value: '5 V relay',
    describe: 'A switch worked by a coil (C1, C2). Common (COM) joins NC at rest and NO when the coil is on.',
  },
  {
    id: 'buzzer', label: 'Buzzer', group: 'bigger', prefix: 'BZ', symbol: 'buzzer', pins: ['+', '-'],
    footprints: [{ id: 'buzzer-12', label: '12 mm' }],
    value: '5 V buzzer',
    describe: 'A buzzer. It is polarised, so the + leg matters.',
  },
  {
    id: 'speaker', label: 'Speaker', group: 'bigger', prefix: 'LS', symbol: 'speaker', pins: ['+', '-'],
    footprints: [{ id: 'wire-pads-2', label: 'Two wire pads' }],
    value: '8 Ω speaker',
    describe: 'Where the speaker wires are soldered in.',
  },
  {
    id: 'mic', label: 'Microphone', group: 'bigger', prefix: 'MK', symbol: 'mic', pins: ['+', '-'],
    footprints: [{ id: 'wire-pads-2', label: 'Two wire pads' }],
    value: 'Electret mic',
    describe: 'Where an electret microphone is soldered in. Its - leg goes to the case.',
  },
  {
    id: 'fuse', label: 'Fuse holder', group: 'bigger', prefix: 'F', symbol: 'fuse', pins: ['1', '2'],
    footprints: [{ id: 'fuse-5x20', label: '5 x 20 mm' }],
    value: '500 mA',
    describe: 'Holds a fuse that breaks the circuit if too much current flows. On this board it is for low voltage only.',
  },
  {
    id: 'bridge', label: 'Bridge rectifier', group: 'bigger', prefix: 'BR', symbol: 'bridge', pins: ['~1', '~2', '+', '-'],
    footprints: [{ id: 'bridge-4', label: 'Inline, 4 pins' }],
    value: 'Bridge rectifier',
    describe: 'Four diodes in one part. AC goes in on the two ~ pins and DC comes out on + and -.',
  },
]

export function partKind(id: string): PartKind | undefined {
  return PART_KINDS.find(k => k.id === id)
}
