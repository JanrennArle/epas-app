import type { Board, Pt, Trace } from '../../../src/lib/pcb'

/**
 * A hand-routed regulated power supply board that passes the board check, at
 * the board size in circuits.ts and with the default widths: 2.0 mm on VRAW,
 * V5 and GND, 1.5 mm on the rest. Test only: it proves the circuit fits one
 * layer, and must never be imported from src/, because a finished layout
 * inside the app is a layout a student could copy.
 *
 * The bridge sits on the left with its diodes lying across the board. AC1's
 * two diodes are joined by copper that runs under the diode bodies, between
 * their pads. VRAW and V5 run along the top, GND along the bottom.
 */

const t = (id: string, width: number, ...pts: Array<[number, number]>): Trace => ({
  id,
  width,
  points: pts.map(([x, y]): Pt => ({ x, y })),
})

export const psuBoard: Board = {
  circuit: 'psu',
  placements: [
    { ref: 'J1', at: { x: 5.08, y: 7.62 }, rot: 90 },
    { ref: 'D1', at: { x: 12.7, y: 7.62 }, rot: 0 },
    { ref: 'D2', at: { x: 12.7, y: 12.7 }, rot: 0 },
    { ref: 'D4', at: { x: 22.86, y: 17.78 }, rot: 180 },
    { ref: 'D3', at: { x: 22.86, y: 22.86 }, rot: 180 },
    { ref: 'U1', at: { x: 30.48, y: 7.62 }, rot: 0 },
    { ref: 'C1', at: { x: 30.48, y: 15.24 }, rot: 90 },
    { ref: 'C2', at: { x: 25.4, y: 27.94 }, rot: 90 },
    { ref: 'C3', at: { x: 40.64, y: 12.7 }, rot: 90 },
    { ref: 'C4', at: { x: 48.26, y: 12.7 }, rot: 90 },
    { ref: 'R1', at: { x: 55.88, y: 7.62 }, rot: 90 },
    { ref: 'LED1', at: { x: 55.88, y: 22.86 }, rot: 90 },
    { ref: 'J2', at: { x: 45.72, y: 22.86 }, rot: 90 },
  ],
  traces: [
    // AC1: J1 pin 1 to D1, and D3 to D1 under the diode bodies.
    t('ac1', 1.5, [5.08, 7.62], [12.7, 7.62]),
    t('ac1-under', 1.5, [12.7, 22.86], [17.78, 22.86], [17.78, 7.62], [12.7, 7.62]),
    // AC2: J1 pin 2 to D2 and on to D4.
    t('ac2', 1.5, [5.08, 12.7], [12.7, 12.7], [12.7, 17.78]),
    // VRAW: D1 and D2 cathodes, along the top to U1 IN, down to C1 and C2.
    t('vraw-link', 2.0, [22.86, 12.7], [22.86, 7.62]),
    t('vraw', 2.0, [22.86, 7.62], [30.48, 7.62]),
    t('vraw-c1', 2.0, [30.48, 7.62], [30.48, 15.24]),
    t('vraw-c2', 2.0, [26.67, 7.62], [26.67, 26.67], [25.4, 27.94]),
    // GND: D4 and D3 anodes, down to the bus along the bottom.
    t('gnd-link', 2.0, [22.86, 17.78], [22.86, 22.86]),
    t('gnd-bridge', 2.0, [22.86, 22.86], [21.59, 24.13], [21.59, 33.02]),
    t('gnd-bus', 2.0, [21.59, 33.02], [55.88, 33.02]),
    t('gnd-u1', 2.0, [33.02, 7.62], [33.02, 10.16], [34.29, 11.43], [34.29, 33.02]),
    t('gnd-c1', 2.0, [30.48, 20.24], [34.29, 20.24]),
    t('gnd-c3', 2.0, [40.64, 17.78], [34.29, 17.78]),
    t('gnd-c4', 2.0, [48.26, 15.24], [49.53, 16.51], [49.53, 33.02]),
    t('gnd-j2', 2.0, [45.72, 27.94], [45.72, 33.02]),
    t('gnd-led', 2.0, [55.88, 25.4], [55.88, 33.02]),
    // V5: U1 OUT along the top to R1, down to C3, C4 and J2.
    t('v5', 2.0, [35.56, 7.62], [55.88, 7.62]),
    t('v5-c3', 2.0, [40.64, 7.62], [40.64, 12.7]),
    t('v5-c4', 2.0, [48.26, 7.62], [48.26, 12.7]),
    t('v5-j2', 2.0, [44.45, 7.62], [44.45, 21.59], [45.72, 22.86]),
    // NLED: R1 to the LED anode.
    t('nled', 1.5, [55.88, 17.78], [55.88, 22.86]),
  ],
  passed: false,
}
