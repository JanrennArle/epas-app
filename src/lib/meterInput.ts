/**
 * Tap to clip: every scene tap and every control-list button arrives as a
 * pick id, and this turns it into a meter change. Pure, so the 3D view, the
 * flat fallback and the control list all behave the same way.
 */
import { dialPosition, stepDial } from './meter'
import type { Jack, MeterState } from './meter'

export type Armed = 'tip:red' | 'tip:black' | 'plug:red' | 'plug:black' | 'part'
export interface InputState { armed: Armed | null }
export interface InputResult { input: InputState; meter: MeterState; note: string | null }

export const JACKS: readonly Jack[] = ['COM', 'VOhm', 'mA', '20A']

export function initialMeter(): MeterState {
  return { power: true, dial: 'off', red: { jack: null, clip: null }, black: { jack: null, clip: null }, cx: false }
}

export function clearClips(m: MeterState): MeterState {
  return { ...m, red: { ...m.red, clip: null }, black: { ...m.black, clip: null }, cx: false }
}

type Probe = 'red' | 'black'
const isProbe = (x: string): x is Probe => x === 'red' || x === 'black'
const isJack = (x: string): x is Jack => (JACKS as readonly string[]).includes(x)

export function applyPick(input: InputState, meter: MeterState, pick: string | null, leads: readonly string[]): InputResult {
  const idle: InputState = { armed: null }
  if (pick === null) return { input: idle, meter, note: null }
  const at = pick.indexOf(':')
  const kind = at < 0 ? pick : pick.slice(0, at)
  const arg = at < 0 ? '' : pick.slice(at + 1)
  switch (kind) {
    case 'tip': {
      if (!isProbe(arg)) break
      if (meter[arg].clip !== null) return { input: idle, meter: { ...meter, [arg]: { ...meter[arg], clip: null } }, note: null }
      return { input: { armed: `tip:${arg}` }, meter, note: null }
    }
    case 'lead': {
      if (!leads.includes(arg)) break
      const armed = input.armed
      if (armed === 'tip:red' || armed === 'tip:black') {
        const probe: Probe = armed === 'tip:red' ? 'red' : 'black'
        return { input: idle, meter: { ...meter, cx: false, [probe]: { ...meter[probe], clip: arg } }, note: null }
      }
      return { input, meter, note: 'Tap a probe tip first, then the lead to clip it to.' }
    }
    case 'plug':
      if (isProbe(arg)) return { input: { armed: `plug:${arg}` }, meter, note: null }
      break
    case 'jack': {
      if (!isJack(arg)) break
      const armed = input.armed
      if (armed === 'plug:red' || armed === 'plug:black') {
        const probe: Probe = armed === 'plug:red' ? 'red' : 'black'
        const other: Probe = probe === 'red' ? 'black' : 'red'
        const freed = meter[other].jack === arg ? { ...meter[other], jack: null } : meter[other]
        return { input: idle, meter: { ...meter, [other]: freed, [probe]: { ...meter[probe], jack: arg } }, note: null }
      }
      return { input, meter, note: 'Tap a probe plug first, then the jack.' }
    }
    case 'part':
      return { input: { armed: 'part' }, meter, note: null }
    case 'cx':
      if (meter.cx) return { input: idle, meter: { ...meter, cx: false }, note: null }
      if (input.armed === 'part') return { input: idle, meter: { ...clearClipsOnly(meter), cx: true }, note: null }
      return { input, meter, note: 'Tap the part first, then the Cx slot.' }
    case 'dial':
      if (arg === 'up' || arg === 'down') return { input: idle, meter: { ...meter, dial: stepDial(meter.dial, arg === 'up' ? 1 : -1) }, note: null }
      if (dialPosition(arg)) return { input: idle, meter: { ...meter, dial: arg }, note: null }
      break
    case 'power':
      return { input: idle, meter: { ...meter, power: !meter.power }, note: null }
  }
  return { input, meter, note: null }
}

function clearClipsOnly(m: MeterState): MeterState {
  return { ...m, red: { ...m.red, clip: null }, black: { ...m.black, clip: null } }
}
