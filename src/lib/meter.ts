/**
 * The DT-9205A digital multimeter: dial, ranges, the 3½ digit display, jacks,
 * probe polarity, the buzzer and the Cx slot. Pure and total. It knows
 * nothing about part kinds: a part reaches it as a Device, the electrical
 * view between its leads, so later stages add parts without touching this.
 */

export type Jack = 'COM' | 'VOhm' | 'mA' | '20A'
export type MeterFn = 'off' | 'dcv' | 'acv' | 'dca' | 'ohm' | 'diode' | 'cap' | 'hfe'

export interface DialPosition {
  id: string
  fn: MeterFn
  /** The legend printed at this position on the dial. */
  label: string
  /** Full scale in base units (V, A, ohms, farads); 0 where there is no range. */
  full: number
  /** One count, in base units. */
  res: number
  /** The highest count the display shows before it reads over range. */
  maxCount: number
  /** The unit annunciator. */
  unit: string
  /** Base units per displayed unit (1000 for kilohms). */
  unitScale: number
  decimals: number
}

function p(id: string, fn: MeterFn, label: string, full: number, res: number, unit: string, unitScale: number, decimals: number, maxCount = 1999): DialPosition {
  return { id, fn, label, full, res, maxCount, unit, unitScale, decimals }
}

/** In dial order, clockwise from OFF. */
export const DIAL: readonly DialPosition[] = [
  p('off', 'off', 'OFF', 0, 1, '', 1, 0),
  p('dcv-1000', 'dcv', '1000', 1000, 1, 'V', 1, 0, 1000),
  p('dcv-200', 'dcv', '200', 200, 0.1, 'V', 1, 1),
  p('dcv-20', 'dcv', '20', 20, 0.01, 'V', 1, 2),
  p('dcv-2', 'dcv', '2', 2, 0.001, 'V', 1, 3),
  p('dcv-200m', 'dcv', '200m', 0.2, 0.0001, 'mV', 0.001, 1),
  p('acv-700', 'acv', '700', 700, 1, 'V', 1, 0, 700),
  p('acv-200', 'acv', '200', 200, 0.1, 'V', 1, 1),
  p('acv-20', 'acv', '20', 20, 0.01, 'V', 1, 2),
  p('acv-2', 'acv', '2', 2, 0.001, 'V', 1, 3),
  p('hfe', 'hfe', 'hFE', 0, 1, '', 1, 0, 1000),
  p('diode', 'diode', 'diode', 2, 0.001, 'V', 1, 3),
  p('ohm-200', 'ohm', '200', 200, 0.1, 'Ω', 1, 1),
  p('ohm-2k', 'ohm', '2k', 2e3, 1, 'kΩ', 1e3, 3),
  p('ohm-20k', 'ohm', '20k', 2e4, 10, 'kΩ', 1e3, 2),
  p('ohm-200k', 'ohm', '200k', 2e5, 100, 'kΩ', 1e3, 1),
  p('ohm-2M', 'ohm', '2M', 2e6, 1e3, 'MΩ', 1e6, 3),
  p('ohm-20M', 'ohm', '20M', 2e7, 1e4, 'MΩ', 1e6, 2),
  p('ohm-200M', 'ohm', '200M', 2e8, 1e5, 'MΩ', 1e6, 1),
  p('cap-2n', 'cap', '2n', 2e-9, 1e-12, 'nF', 1e-9, 3),
  p('cap-20n', 'cap', '20n', 2e-8, 1e-11, 'nF', 1e-9, 2),
  p('cap-200n', 'cap', '200n', 2e-7, 1e-10, 'nF', 1e-9, 1),
  p('cap-2u', 'cap', '2µ', 2e-6, 1e-9, 'µF', 1e-6, 3),
  p('cap-20u', 'cap', '20µ', 2e-5, 1e-8, 'µF', 1e-6, 2),
  p('cap-200u', 'cap', '200µ', 2e-4, 1e-7, 'µF', 1e-6, 1),
  p('dca-2m', 'dca', '2m', 0.002, 1e-6, 'mA', 1e-3, 3),
  p('dca-20m', 'dca', '20m', 0.02, 1e-5, 'mA', 1e-3, 2),
  p('dca-200m', 'dca', '200m', 0.2, 1e-4, 'mA', 1e-3, 1),
  p('dca-20A', 'dca', '20A', 20, 0.01, 'A', 1, 2),
]

export function dialPosition(id: string): DialPosition | undefined {
  return DIAL.find(d => d.id === id)
}

export function stepDial(id: string, dir: 1 | -1): string {
  const n = DIAL.length
  const i = Math.max(0, DIAL.findIndex(d => d.id === id))
  return DIAL[(i + dir + n) % n]?.id ?? 'off'
}

/** The electrical path from one lead to another: red on `from`, black on `to`. */
export interface Path {
  /** Ohms; Infinity when no current can flow. */
  ohms: number
  /** Forward drop in volts when a junction conducts from `from` to `to`; null otherwise. */
  drop: number | null
  farads: number
  /** Volts on `from` relative to `to` (a charged capacitor). */
  volts: number
  /** An LED on this path lights on the diode test. */
  glows: boolean
}

export const OPEN: Path = { ohms: Infinity, drop: null, farads: 0, volts: 0, glows: false }

export interface Device {
  leads: string[]
  path(from: string, to: string): Path
}

export interface ProbeState { jack: Jack | null; clip: string | null }

export interface MeterState {
  power: boolean
  dial: string
  red: ProbeState
  black: ProbeState
  /** The part's leads are in the Cx slot. */
  cx: boolean
}

export interface Display {
  /** '' when blank; '1' when over range. */
  text: string
  unit: string
  overload: boolean
  beep: boolean
  glow: boolean
  /** A charged capacitor under Ω or capacitance: the digits wander and mean nothing. */
  unstable: boolean
  /** The digits have stopped moving. */
  settled: boolean
}

export type MeterMistake = 'wrong-jack' | 'charged-measure'

/** Above this, a capacitor is charged enough to spoil an Ω or capacitance reading. */
export const CHARGE_THRESHOLD = 0.05

/** How long an Ω reading takes to climb across a capacitor of this size. */
export function climbSeconds(farads: number): number {
  return Math.min(3, farads * 2e4)
}

const BLANK: Display = { text: '', unit: '', overload: false, beep: false, glow: false, unstable: false, settled: true }

function format(pos: DialPosition, value: number): { text: string; overload: boolean } {
  if (!Number.isFinite(value)) return { text: '1', overload: true }
  const count = Math.round(Math.abs(value) / pos.res)
  if (count > pos.maxCount) return { text: '1', overload: true }
  const text = ((count * pos.res) / pos.unitScale).toFixed(pos.decimals)
  return { text: value < 0 && count > 0 ? `-${text}` : text, overload: false }
}

/** The lowest range of a function that shows this value without going over. */
export function bestRange(fn: MeterFn, value: number): DialPosition | null {
  if (!Number.isFinite(value)) return null
  const ranges = DIAL.filter(d => d.fn === fn).sort((a, b) => a.full - b.full)
  return ranges.find(d => Math.round(Math.abs(value) / d.res) <= d.maxCount) ?? null
}

export function probesOn(m: MeterState, d: Device | null): boolean {
  const r = m.red.clip
  const b = m.black.clip
  return !!d && r !== null && b !== null && r !== b && d.leads.includes(r) && d.leads.includes(b)
}

export function jacksRight(m: MeterState, pos: DialPosition): boolean {
  if (m.black.jack !== 'COM') return false
  if (pos.fn === 'dca') return m.red.jack === (pos.id === 'dca-20A' ? '20A' : 'mA')
  return m.red.jack === 'VOhm'
}

function probePath(m: MeterState, d: Device | null): Path {
  const r = m.red.clip
  const b = m.black.clip
  return d && r !== null && b !== null ? d.path(r, b) : OPEN
}

function slotPath(d: Device | null): Path {
  const [a, b] = d?.leads ?? []
  return d && a !== undefined && b !== undefined ? d.path(a, b) : OPEN
}

/** Digits a charged capacitor makes the meter show: moving, negative, meaningless. */
function wander(pos: DialPosition, t: number): Display {
  const count = Math.floor((t * 997) % pos.maxCount)
  const text = ((count * pos.res) / pos.unitScale).toFixed(pos.decimals)
  return { text: `-${text}`, unit: pos.unit, overload: false, beep: false, glow: false, unstable: true, settled: false }
}

export function read(m: MeterState, d: Device | null, t: number): Display {
  const pos = dialPosition(m.dial)
  if (!m.power || !pos || pos.fn === 'off') return BLANK
  const show = (value: number, extra: Partial<Display> = {}): Display => ({
    ...BLANK, unit: pos.unit, ...format(pos, value), ...extra,
  })
  if (pos.fn === 'hfe') return show(0)
  if (pos.fn === 'cap') {
    if (!m.cx || !d) return show(0)
    const sp = slotPath(d)
    if (Math.abs(sp.volts) > CHARGE_THRESHOLD) return wander(pos, t)
    return show(sp.farads)
  }
  const live = !m.cx && probesOn(m, d) && jacksRight(m, pos)
  const path = live ? probePath(m, d) : OPEN
  switch (pos.fn) {
    case 'dcv':
      return show(path.volts)
    case 'acv':
    case 'dca':
      return show(0)
    case 'ohm': {
      if (Math.abs(path.volts) > CHARGE_THRESHOLD) return wander(pos, t)
      const T = path.farads > 0 ? climbSeconds(path.farads) : 0
      if (t < T) {
        const target = Number.isFinite(path.ohms) ? path.ohms : pos.full * 1.2
        return show(target * (t / T), { settled: false })
      }
      return show(path.ohms)
    }
    case 'diode':
      if (path.drop !== null) return show(path.drop, { glow: path.glows })
      if (Number.isFinite(path.ohms)) return show(path.ohms * 1e-3, { beep: path.ohms < 50 })
      return show(Infinity)
  }
  return BLANK
}

/**
 * A plug is actually in the wrong jack for the function being measured: the
 * black plug in something other than COM, or the red plug in mA or 20A
 * while on V, ohms or diode. A plug in no jack at all (null) has simply not
 * been plugged in yet, which is not a mistake. Stage 1 has no current
 * measurement, so the DC current positions never record a jack mistake.
 */
function wrongJack(m: MeterState, pos: DialPosition): boolean {
  if (pos.fn === 'dca') return false
  if (m.black.jack !== null && m.black.jack !== 'COM') return true
  return m.red.jack === 'mA' || m.red.jack === '20A'
}

export function mistakes(m: MeterState, d: Device | null): MeterMistake[] {
  const pos = dialPosition(m.dial)
  if (!m.power || !pos || !d || pos.fn === 'off' || pos.fn === 'hfe') return []
  if (pos.fn === 'cap') {
    return m.cx && Math.abs(slotPath(d).volts) > CHARGE_THRESHOLD ? ['charged-measure'] : []
  }
  if (m.cx || !probesOn(m, d)) return []
  if (wrongJack(m, pos)) return ['wrong-jack']
  if (pos.fn === 'ohm' && Math.abs(probePath(m, d).volts) > CHARGE_THRESHOLD) return ['charged-measure']
  return []
}
