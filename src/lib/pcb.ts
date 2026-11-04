/**
 * PCB layout lab: shared types and the basic transforms.
 *
 * Units are millimetres. Footprint coordinates have the origin at pad 1 and y
 * pointing down, as on screen. This file holds no content; the footprints and
 * circuits live under src/content/pcb/ and import their types from here.
 */

export interface Pt {
  x: number
  y: number
}

/** A part is turned in quarter turns, clockwise on screen (y down). */
export type Rot = 0 | 90 | 180 | 270

export type PadShape = 'round' | 'oval'

/**
 * One drilled pad. For `oval`, `w` runs along the footprint's x axis, which is
 * the pin row, and `h` across it. `drill` is the hole diameter.
 */
export interface PadDef {
  id: string
  x: number
  y: number
  shape: PadShape
  w: number
  h: number
  drill: number
}

export type PolarityKind = 'plus' | 'band' | 'flat' | 'tab'

export interface Footprint {
  id: string
  pads: PadDef[]
  /** The keep-out box a part claims on the board. Includes the 7805 heatsink space. */
  courtyard: { x: number; y: number; w: number; h: number }
  /** Silkscreen polylines, drawn in the part's own coordinates. */
  outline: Pt[][]
  /** Where the part is marked so it can be fitted the right way round. */
  polarity?: { kind: PolarityKind; at: Pt }
}

export type CircuitId = 'starter' | 'psu' | 'flasher'

export interface PartDef {
  ref: string
  /** What the part is worth, as printed on a parts list: "470 Ω", "10 µF 16 V". */
  value: string
  /** A key of FOOTPRINTS. */
  footprint: string
  /** One plain sentence on what the part does here. Student facing. */
  describe: string
}

/** The symbols the schematic view knows how to draw. */
export type SymbolKind =
  | 'battery'
  | 'connector'
  | 'resistor'
  | 'capacitor'
  | 'capacitor-polar'
  | 'diode'
  | 'led'
  | 'npn'
  | 'regulator'

/**
 * One drawn symbol. `at` is the symbol's centre and `rot` its orientation as
 * for a footprint. `pins` holds every pin's absolute position in schematic
 * grid units, keyed by the footprint pad id, so a drawer never has to know a
 * symbol's pin layout to join a wire to it.
 */
export interface SchematicSymbol {
  ref: string
  kind: SymbolKind
  at: Pt
  rot: Rot
  pins: Record<string, Pt>
}

/** An orthogonal polyline of one net. A junction is a shared vertex. */
export interface SchematicWire {
  net: string
  points: Pt[]
}

export interface SchematicData {
  /** The drawing's extent in schematic grid units, margin included. */
  bounds: { x: number; y: number; w: number; h: number }
  symbols: SchematicSymbol[]
  wires: SchematicWire[]
}

export interface Circuit {
  id: CircuitId
  title: string
  board: { w: number; h: number }
  parts: PartDef[]
  /** Net name to its members. A member is written "R1.1": part ref, dot, pad id. */
  nets: Record<string, string[]>
  /** Nets that carry the supply and so default to the wide trace. */
  powerNets: string[]
  schematic: SchematicData
  /** What is deliberately not on the board, shown to the student. */
  offBoard?: string
}

/** Turns a point about the origin, clockwise on screen. Never returns -0. */
export function rotPt(p: Pt, rot: Rot): Pt {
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
 * A pad as it lies on the board: its centre, and its width and height on the
 * board's axes. `at` is where the part's origin (pad 1) sits. A quarter turn
 * swaps an oval pad's width and height.
 */
export function padWorld(
  _fp: Footprint,
  pad: PadDef,
  at: Pt,
  rot: Rot,
): { center: Pt; w: number; h: number } {
  const r = rotPt({ x: pad.x, y: pad.y }, rot)
  const turned = rot === 90 || rot === 270
  return {
    center: { x: at.x + r.x, y: at.y + r.y },
    w: turned ? pad.h : pad.w,
    h: turned ? pad.w : pad.h,
  }
}

/** The net a pad belongs to, or null when no net lists it. */
export function netOf(circuit: Circuit, ref: string, padId: string): string | null {
  const member = `${ref}.${padId}`
  for (const [name, members] of Object.entries(circuit.nets)) {
    if (members.includes(member)) return name
  }
  return null
}
