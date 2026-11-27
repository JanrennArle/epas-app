import type { Board, Pt, Trace } from '../../../src/lib/pcb'

/**
 * A hand-routed 12 V and 5 V IC regulated power supply board that passes the
 * board check, at the board size in circuits.ts and with the default widths:
 * 2.0 mm on VRAW, VIN, V12, V5 and GND, 1.5 mm on the rest. Test only: it
 * proves the circuit fits one layer, and must never be imported from src/,
 * because a finished layout inside the app is a layout a student could copy.
 *
 * The bridge sits on the left with its diodes lying across the board, AC on
 * their left ends. AC1's two diodes are joined by copper that runs under the
 * bodies, between their pads. R1 runs along the top to a VIN rail that feeds
 * both regulators from the left. The 7812 sits above the 7805, and the ground
 * between their middle pins carries on right as a ground line that keeps the
 * 12 V side above it apart from the 5 V side below.
 */

const t = (id: string, width: number, ...pts: Array<[number, number]>): Trace => ({
  id,
  width,
  points: pts.map(([x, y]): Pt => ({ x, y })),
})

export const psu12Board: Board = {
  circuit: 'psu12',
  placements: [
    { ref: 'J1', at: { x: 5.08, y: 7.62 }, rot: 90 },
    { ref: 'D4', at: { x: 12.7, y: 7.62 }, rot: 0 },
    { ref: 'D3', at: { x: 12.7, y: 12.7 }, rot: 0 },
    { ref: 'D1', at: { x: 22.86, y: 17.78 }, rot: 180 },
    { ref: 'D2', at: { x: 22.86, y: 22.86 }, rot: 180 },
    { ref: 'C1', at: { x: 30.48, y: 12.7 }, rot: 90 },
    { ref: 'R1', at: { x: 27.94, y: 5.08 }, rot: 0 },
    { ref: 'IC1', at: { x: 50.8, y: 10.16 }, rot: 0 },
    { ref: 'IC2', at: { x: 50.8, y: 35.56 }, rot: 0 },
    { ref: 'C3', at: { x: 60.96, y: 17.78 }, rot: 90 },
    { ref: 'R2', at: { x: 68.58, y: 10.16 }, rot: 90 },
    { ref: 'LED1', at: { x: 68.58, y: 25.4 }, rot: 90 },
    { ref: 'J2', at: { x: 78.74, y: 10.16 }, rot: 90 },
    { ref: 'C2', at: { x: 63.5, y: 35.56 }, rot: 90 },
    { ref: 'J3', at: { x: 78.74, y: 35.56 }, rot: 90 },
  ],
  traces: [
    // AC1: J1 pin 1 to D4, and D4 to D1 under the diode bodies.
    t('ac1', 1.5, [5.08, 7.62], [12.7, 7.62]),
    t('ac1-under', 1.5, [12.7, 7.62], [17.78, 7.62], [17.78, 17.78], [12.7, 17.78]),
    // AC2: J1 pin 2 to D3, and down the left of D1 to D2.
    t('ac2', 1.5, [5.08, 12.7], [12.7, 12.7]),
    t('ac2-left', 1.5, [8.89, 12.7], [8.89, 22.86], [12.7, 22.86]),
    // VRAW: D4 and D3 cathodes, across to C1 and up to R1.
    t('vraw-link', 2.0, [22.86, 7.62], [22.86, 12.7]),
    t('vraw-c1', 2.0, [22.86, 12.7], [30.48, 12.7]),
    t('vraw-r1', 2.0, [27.94, 5.08], [27.94, 12.7]),
    // VIN: R1 down the rail to IC2, with a branch to IC1.
    t('vin', 2.0, [43.18, 5.08], [45.72, 7.62], [45.72, 35.56], [50.8, 35.56]),
    t('vin-ic1', 2.0, [45.72, 10.16], [50.8, 10.16]),
    // GND: the bridge, C1 and both regulators down to the bus along the bottom.
    t('gnd-bridge', 2.0, [22.86, 17.78], [22.86, 45.72]),
    t('gnd-c1', 2.0, [30.48, 17.7], [30.48, 45.72]),
    t('gnd-ic', 2.0, [53.34, 10.16], [53.34, 45.72]),
    t('gnd-bus', 2.0, [22.86, 45.72], [78.74, 45.72]),
    // GND line between the two output sides, and the 12 V side's grounds.
    t('gnd-line', 2.0, [53.34, 27.94], [78.74, 27.94]),
    t('gnd-c3', 2.0, [60.96, 20.32], [60.96, 27.94]),
    t('gnd-j2', 2.0, [78.74, 15.24], [78.74, 27.94]),
    // The 5 V side's grounds.
    t('gnd-c2', 2.0, [63.5, 38.1], [63.5, 45.72]),
    t('gnd-j3', 2.0, [78.74, 40.64], [78.74, 45.72]),
    // V12: IC1 OUT along to J2 through R2, with C3 below.
    t('v12', 2.0, [55.88, 10.16], [78.74, 10.16]),
    t('v12-c3', 2.0, [60.96, 10.16], [60.96, 17.78]),
    // V5: IC2 OUT along to J3 through C2.
    t('v5', 2.0, [55.88, 35.56], [78.74, 35.56]),
    // NLED: R2 to the LED anode.
    t('nled', 1.5, [68.58, 20.32], [68.58, 25.4]),
  ],
  passed: false,
}
