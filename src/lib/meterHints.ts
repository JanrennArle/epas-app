/**
 * Practice hints. They describe what the meter is doing and what to try
 * next, and never say anything about the part's condition; the test in
 * tests/meter-hints.test.ts walks every part, condition and dial position.
 */
import { DIAL, dialPosition, jacksRight } from './meter'
import type { Display, MeterFn, MeterState } from './meter'

const SECTION: Record<MeterFn, string> = {
  off: '', dcv: 'DC volts', acv: 'AC volts', dca: 'DC current', ohm: 'ohms', diode: 'diode and buzzer', cap: 'capacitance', hfe: 'hFE',
}

export function hintFor(m: MeterState, shown: Display, onPart: boolean): string {
  const pos = dialPosition(m.dial)
  if (!m.power) return 'The meter is switched off. Press POWER.'
  if (!pos || pos.fn === 'off') return 'Turn the dial to the function you want to use.'
  if (pos.fn === 'cap') {
    if (!m.cx) return 'Capacitance is read in the Cx slot. Tap the part, then the slot.'
  } else {
    if (!jacksRight(m, pos)) {
      return pos.fn === 'dca'
        ? 'For current, the black plug goes in COM and the red plug in mA or 20A.'
        : 'Plug the black lead into COM and the red lead into VΩ.'
    }
    if (!onPart) return 'Clip both probe tips to the leads of the part.'
  }
  if (pos.fn === 'hfe') return 'The hFE setting tests small transistors in the socket. The parts on this bench are not tested this way.'
  if (shown.unstable) return 'The digits keep wandering. Check the part on DC volts for a leftover charge.'
  if (!shown.settled) return 'The reading is still changing. Wait for it to stop.'
  const ranges = DIAL.filter(d => d.fn === pos.fn).sort((a, b) => a.full - b.full)
  const i = ranges.findIndex(d => d.id === pos.id)
  if (shown.overload) {
    if (pos.fn === 'diode') return 'The display shows 1: no current flows this way round. Try the probes the other way too.'
    return i >= 0 && i < ranges.length - 1
      ? 'The display shows 1, which means over range. Try a higher range.'
      : 'The display shows 1 even on the highest range. This meter shows no value here.'
  }
  const count = Math.round(Math.abs(Number(shown.text)) * pos.unitScale / pos.res)
  if (count === 0 && (pos.fn === 'dcv' || pos.fn === 'acv' || pos.fn === 'dca')) return 'The display shows zero. Nothing is driving a voltage or current across these leads.'
  if (i > 0 && count < pos.maxCount / 10) return 'Try a lower range to see more digits.'
  return `The dial is on ${pos.label} ${SECTION[pos.fn]}. The display shows ${shown.text} ${shown.unit}.`
}
