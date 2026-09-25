/**
 * Free look copy for the multimeter lab: what each control is for and what
 * each part is. Content only; no answers live here, because Free look has no
 * task and the graded modes never show this text.
 */
import type { PartKind } from '../lib/samples'

export interface Info { name: string; text: string }

export const CONTROL_INFO: Record<string, Info> = {
  dial: { name: 'Range dial', text: 'Chooses what the meter measures and the largest value it can show. On a manual range meter you pick the range yourself: start high and turn down until the display shows the most digits without reading 1.' },
  'jack:COM': { name: 'COM jack', text: 'The common input. The black probe plug always goes here.' },
  'jack:VOhm': { name: 'VΩ jack', text: 'The red plug goes here for volts, ohms, the diode test and the buzzer.' },
  'jack:mA': { name: 'mA jack', text: 'For small currents only, in series with a circuit. Never measure volts or ohms with the red plug here.' },
  'jack:20A': { name: '20A jack', text: 'For large currents up to 20 A, for a few seconds at a time. It has no fuse on many meters, so it is used with great care.' },
  cx: { name: 'Cx slot', text: 'Plug a capacitor\'s two leads in here and turn the dial to a capacitance range to read its value. Discharge it first.' },
  hfe: { name: 'hFE socket', text: 'Tests the gain of a small transistor. Each hole is marked E, B or C for NPN and PNP types.' },
  power: { name: 'POWER button', text: 'Switches the meter on and off. Switch off when you finish to save the battery.' },
  hold: { name: 'HOLD button', text: 'Freezes the reading on the display so you can look away from the probes.' },
  display: { name: 'Display', text: 'A 3½ digit display: it counts up to 1999. A lone 1 at the left means the value is over the range you chose.' },
  'tip:red': { name: 'Red probe', text: 'The positive probe. Tap it, then tap a lead, to clip it on.' },
  'tip:black': { name: 'Black probe', text: 'The negative, or common, probe. Tap it, then tap a lead, to clip it on.' },
  'plug:red': { name: 'Red plug', text: 'Tap it, then tap a jack, to plug it in.' },
  'plug:black': { name: 'Black plug', text: 'Tap it, then tap a jack, to plug it in.' },
}

export const PART_INFO: Record<PartKind, Info> = {
  resistor: { name: 'Resistor', text: 'Limits current. Its value is read from the colour bands and checked on an ohms range with the part out of circuit.' },
  electrolytic: { name: 'Electrolytic capacitor', text: 'Stores charge. It has a polarity: the stripe marks the negative lead. Discharge it, then read it in the Cx slot or watch an ohms reading climb.' },
  ceramic: { name: 'Ceramic capacitor', text: 'A small, non-polarised capacitor. The three-digit code gives its value in picofarads: the first two digits, then the number of zeros.' },
  rectifier: { name: 'Rectifier diode', text: 'Lets current through one way only. The band marks the cathode. The diode test shows its forward drop with the red probe on the anode.' },
  'signal-diode': { name: 'Signal diode', text: 'A small, fast diode in a glass body. The black band marks the cathode.' },
  led: { name: 'LED', text: 'A diode that gives light. The longer lead is the anode. On the diode test it shows its forward drop and may glow faintly.' },
  fuse: { name: 'Fuse', text: 'A thin link that melts when too much current flows, protecting the circuit. It is checked for continuity: close to zero ohms.' },
}

export const SAFETY_TEXT =
  'Electrolytic capacitors can hold a charge. Check across the leads on DC volts and discharge through a resistor before you measure ohms or capacitance. In a real appliance a large capacitor can hold a dangerous charge long after it is unplugged. The parts on this bench are out of circuit and unpowered.'

export function infoFor(pick: string): Info | null {
  if (pick.startsWith('dial')) return CONTROL_INFO.dial ?? null
  return CONTROL_INFO[pick] ?? null
}
