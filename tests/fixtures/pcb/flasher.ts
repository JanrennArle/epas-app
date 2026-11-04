import type { Board, Pt, Trace } from '../../../src/lib/pcb'

/**
 * A hand-routed LED flasher board that passes the board check, at the board
 * size in circuits.ts and with the default 1.5 mm traces. Test only: it proves
 * the circuit fits one layer, and must never be imported from src/, because a
 * finished layout inside the app is a layout a student could copy.
 *
 * The cross-coupled pair forms a ring of copper (Q1C, C1, Q2B, Q2, Q2C, C2,
 * Q1B, Q1) with VCC outside it and GND inside it. On one layer the only way
 * across that ring without a jumper is between two pads of a part: here Q1's
 * base trace passes between the battery clip's two pads.
 */

const t = (id: string, width: number, ...pts: Array<[number, number]>): Trace => ({
  id,
  width,
  points: pts.map(([x, y]): Pt => ({ x, y })),
})

export const flasherBoard: Board = {
  circuit: 'flasher',
  placements: [
    { ref: 'R1', at: { x: 7.62, y: 2.54 }, rot: 90 },
    { ref: 'R2', at: { x: 17.78, y: 2.54 }, rot: 90 },
    { ref: 'R4', at: { x: 33.02, y: 2.54 }, rot: 90 },
    { ref: 'R3', at: { x: 43.18, y: 2.54 }, rot: 90 },
    { ref: 'LED1', at: { x: 7.62, y: 17.78 }, rot: 90 },
    { ref: 'LED2', at: { x: 33.02, y: 17.78 }, rot: 90 },
    { ref: 'C1', at: { x: 15.24, y: 17.78 }, rot: 0 },
    { ref: 'C2', at: { x: 40.64, y: 17.78 }, rot: 0 },
    { ref: 'Q1', at: { x: 15.24, y: 25.4 }, rot: 180 },
    { ref: 'J1', at: { x: 20.32, y: 30.48 }, rot: 270 },
    { ref: 'Q2', at: { x: 25.4, y: 25.4 }, rot: 0 },
  ],
  traces: [
    // VCC: J1 plus round the left side and along the top through every resistor.
    t('vcc', 1.5, [20.32, 30.48], [2.54, 30.48], [2.54, 2.54], [43.18, 2.54]),
    // The resistors down to what they feed.
    t('nl1', 1.5, [7.62, 12.7], [7.62, 17.78]),
    t('nl2', 1.5, [33.02, 12.7], [33.02, 17.78]),
    t('q2b-r2', 1.5, [17.78, 12.7], [17.78, 17.78]),
    t('q1b-r3', 1.5, [43.18, 12.7], [43.18, 17.78]),
    // Q1C: C1 plus and Q1 collector to the LED1 cathode.
    t('q1c-c1', 1.5, [15.24, 17.78], [12.7, 20.32], [7.62, 20.32]),
    t('q1c-q1', 1.5, [10.16, 25.4], [10.16, 22.86], [7.62, 20.32]),
    // Q2B: C1 minus to the Q2 base.
    t('q2b', 1.5, [17.78, 17.78], [24.13, 17.78], [27.94, 21.59], [27.94, 25.4]),
    // Q2C: Q2 collector and C2 plus to the LED2 cathode.
    t('q2c-q2', 1.5, [30.48, 25.4], [30.48, 22.86], [33.02, 20.32]),
    t('q2c-c2', 1.5, [40.64, 17.78], [38.1, 20.32], [33.02, 20.32]),
    // Q1B: Q1 base under the battery clip, between its pads, to C2 minus.
    t('q1b', 1.5, [12.7, 25.4], [12.7, 27.94], [43.18, 27.94], [43.18, 17.78]),
    // GND: both emitters and J1 minus.
    t('gnd', 1.5, [15.24, 25.4], [25.4, 25.4]),
  ],
  passed: false,
}
