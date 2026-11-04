import type { Board } from '../../../src/lib/pcb'

/**
 * A hand-routed starter board that passes the board check. Test only: it
 * proves the circuit fits one layer, and must never be imported from src/,
 * because a finished layout inside the app is a layout a student could copy.
 */
export const starterBoard: Board = {
  circuit: 'starter',
  placements: [
    { ref: 'J1', at: { x: 5.08, y: 5.08 }, rot: 0 },
    { ref: 'R1', at: { x: 5.08, y: 12.7 }, rot: 0 },
    { ref: 'LED1', at: { x: 22.86, y: 12.7 }, rot: 0 },
  ],
  traces: [
    // VBAT: J1 + down to R1 pin 1.
    { id: 'vbat', width: 1.5, points: [{ x: 5.08, y: 5.08 }, { x: 5.08, y: 12.7 }] },
    // N1: R1 pin 2 across to the LED anode.
    { id: 'n1', width: 1.5, points: [{ x: 15.24, y: 12.7 }, { x: 22.86, y: 12.7 }] },
    // GND: the LED cathode up and back to J1 minus.
    {
      id: 'gnd',
      width: 1.5,
      points: [{ x: 25.4, y: 12.7 }, { x: 25.4, y: 5.08 }, { x: 10.16, y: 5.08 }],
    },
  ],
  passed: false,
}
