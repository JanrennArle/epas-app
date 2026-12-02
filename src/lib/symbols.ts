import type { Pt, Rot, SchematicSymbol, SymbolKind } from './pcb'

/**
 * This file imports nothing at run time. The fixed circuits place their
 * symbols while they load, and they load in the middle of pcb.ts loading, so a
 * run time import from pcb.ts here would be read before it exists. The turn is
 * pcb.ts's `rotPt`, repeated; tests/pcb-design.test.ts holds the two equal.
 */
export function turn(p: Pt, rot: Rot): Pt {
  switch (rot) {
    case 0:
      return { x: p.x, y: p.y }
    case 90:
      return { x: 0 - p.y, y: p.x }
    case 180:
      return { x: 0 - p.x, y: 0 - p.y }
    case 270:
      return { x: p.y, y: 0 - p.x }
  }
}

/**
 * Where each schematic symbol's pins sit relative to its centre at rotation 0,
 * in schematic grid units, y down, in the order a symbol's pin ids are given.
 * Every pin is on a whole grid point at every quarter turn, so a wire drawn on
 * the grid always lands on one. Shared by the fixed circuits in
 * src/content/pcb/circuits.ts and the free designs in src/lib/design.ts, and
 * matched by the drawings in src/lib/schematic.ts.
 */
export const SYMBOL_PINS: Record<SymbolKind, Pt[]> = {
  battery: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  connector: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  resistor: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  capacitor: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  'capacitor-polar': [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  diode: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  led: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  npn: [{ x: -2, y: 0 }, { x: 2, y: -2 }, { x: 2, y: 2 }],
  regulator: [{ x: -3, y: -1 }, { x: 3, y: -1 }, { x: 0, y: 2 }],
  // Base, collector, emitter, as the npn.
  pnp: [{ x: -2, y: 0 }, { x: 2, y: -2 }, { x: 2, y: 2 }],
  connector3: [{ x: -2, y: 2 }, { x: 0, y: 2 }, { x: 2, y: 2 }],
  // Pin 1 at the top left, down the left side, then up the right side.
  dip8: [
    { x: -3, y: -3 }, { x: -3, y: -1 }, { x: -3, y: 1 }, { x: -3, y: 3 },
    { x: 3, y: 3 }, { x: 3, y: 1 }, { x: 3, y: -1 }, { x: 3, y: -3 },
  ],
  dip14: [
    { x: -3, y: -6 }, { x: -3, y: -4 }, { x: -3, y: -2 }, { x: -3, y: 0 }, { x: -3, y: 2 }, { x: -3, y: 4 }, { x: -3, y: 6 },
    { x: 3, y: 6 }, { x: 3, y: 4 }, { x: 3, y: 2 }, { x: 3, y: 0 }, { x: 3, y: -2 }, { x: 3, y: -4 }, { x: 3, y: -6 },
  ],
  pushbutton: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  // Common on the left, the two throws on the right.
  switch: [{ x: -2, y: 0 }, { x: 2, y: -1 }, { x: 2, y: 1 }],
  // End 1, the wiper from above, end 3.
  pot: [{ x: -2, y: 0 }, { x: 0, y: -2 }, { x: 2, y: 0 }],
  // Coil 1, coil 2, common, normally closed, normally open.
  relay: [{ x: -3, y: -2 }, { x: -3, y: 2 }, { x: 2, y: 2 }, { x: 1, y: -2 }, { x: 3, y: -2 }],
  buzzer: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  speaker: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  mic: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  fuse: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
  // AC in at the top and bottom, + on the right, - on the left.
  bridge: [{ x: 0, y: -2 }, { x: 0, y: 2 }, { x: 2, y: 0 }, { x: -2, y: 0 }],
  jumper: [{ x: -2, y: 0 }, { x: 2, y: 0 }],
}

/**
 * Place a symbol. `pinIds` names its pins in SYMBOL_PINS order. At rotation 90
 * a two pin symbol has its first pin on top; at 270 its first pin is at the
 * bottom.
 */
export function placeSymbol(ref: string, kind: SymbolKind, at: Pt, rot: Rot, pinIds: string[]): SchematicSymbol {
  const pins: Record<string, Pt> = {}
  const local = SYMBOL_PINS[kind]
  pinIds.forEach((id, i) => {
    const p = local[i]
    if (!p) return
    const r = turn(p, rot)
    pins[id] = { x: at.x + r.x, y: at.y + r.y }
  })
  return { ref, kind, at: { x: at.x, y: at.y }, rot, pins }
}
