import { DIAL, OPEN, bestRange, climbSeconds, dialPosition, mistakes, read, stepDial } from '../src/lib/meter'
import type { Device, MeterState, Path } from '../src/lib/meter'

const path = (p: Partial<Path>): Path => ({ ...OPEN, ...p })
/** A two-lead part whose path is the same both ways, except a junction a to b. */
function device(p: Partial<Path>, junction?: { drop: number; glows?: boolean }): Device {
  return {
    leads: ['a', 'b'],
    path(from, to) {
      if (from === to || !['a', 'b'].includes(from) || !['a', 'b'].includes(to)) return OPEN
      const volts = p.volts ? (from === 'a' ? p.volts : -p.volts) : 0
      const j = from === 'a' ? junction : undefined
      return path({ ...p, volts, drop: j ? j.drop : null, glows: j?.glows ?? false })
    },
  }
}
const on = (dial: string, over: Partial<MeterState> = {}): MeterState => ({
  power: true, dial, red: { jack: 'VOhm', clip: 'a' }, black: { jack: 'COM', clip: 'b' }, cx: false, ...over,
})

describe('the display', () => {
  const r = device({ ohms: 4700 })
  it('shows each range at its own resolution, with a leading zero', () => {
    expect(read(on('ohm-20k'), r, 0)).toMatchObject({ text: '4.70', unit: 'kΩ', overload: false })
    expect(read(on('ohm-200k'), r, 0).text).toBe('4.7')
    expect(read(on('ohm-2M'), r, 0)).toMatchObject({ text: '0.005', unit: 'MΩ' })
    expect(read(on('ohm-20M'), r, 0).text).toBe('0.00')
  })
  it('shows a lone 1 over range', () => {
    expect(read(on('ohm-2k'), r, 0)).toMatchObject({ text: '1', overload: true })
    expect(read(on('ohm-200'), device({}), 0)).toMatchObject({ text: '1', overload: true })
  })
  it('is blank when off', () => {
    expect(read(on('off'), r, 0).text).toBe('')
    expect(read({ ...on('ohm-20k'), power: false }, r, 0).text).toBe('')
  })
  it('caps the 1000 V range at 1000', () => {
    expect(read(on('dcv-1000'), device({ volts: 1000 }), 0).text).toBe('1000')
    expect(read(on('dcv-1000'), device({ volts: 1001 }), 0).overload).toBe(true)
  })
})

describe('probes and jacks', () => {
  it('reads nothing through the wrong jack and records the mistake', () => {
    const m = on('ohm-20k', { red: { jack: 'mA', clip: 'a' } })
    expect(read(m, device({ ohms: 4700 }), 0).text).toBe('1')
    expect(mistakes(m, device({ ohms: 4700 }))).toEqual(['wrong-jack'])
  })
  it('records no jack mistake while the probes are off the part', () => {
    expect(mistakes(on('ohm-20k', { red: { jack: 'mA', clip: null } }), device({ ohms: 1 }))).toEqual([])
  })
  it('records no mistake for a plug not yet in any jack', () => {
    const r = device({ ohms: 4700 })
    expect(mistakes(on('ohm-20k', { red: { jack: null, clip: 'a' } }), r)).toEqual([])
    expect(mistakes(on('ohm-20k', { black: { jack: null, clip: 'b' } }), r)).toEqual([])
  })
  it('records no mistake for the red plug correctly in VOhm while the dial sits on a current position', () => {
    expect(mistakes(on('dca-20A'), device({ ohms: 4700 }))).toEqual([])
  })
  it('still records the mistake for the red plug in mA while on ohms', () => {
    const m = on('ohm-20k', { red: { jack: 'mA', clip: 'a' } })
    expect(mistakes(m, device({ ohms: 4700 }))).toEqual(['wrong-jack'])
  })
  it('reads open with a probe unclipped or both on one lead', () => {
    expect(read(on('ohm-200', { red: { jack: 'VOhm', clip: null } }), device({ ohms: 10 }), 0).overload).toBe(true)
    expect(read(on('ohm-200', { red: { jack: 'VOhm', clip: 'b' } }), device({ ohms: 10 }), 0).overload).toBe(true)
  })
})

describe('diode and buzzer', () => {
  const d = device({}, { drop: 0.621 })
  it('shows the drop only with red on the anode', () => {
    expect(read(on('diode'), d, 0)).toMatchObject({ text: '0.621', unit: 'V' })
    expect(read(on('diode', { red: { jack: 'VOhm', clip: 'b' }, black: { jack: 'COM', clip: 'a' } }), d, 0).overload).toBe(true)
  })
  it('lights an LED forward', () => {
    expect(read(on('diode'), device({}, { drop: 1.8, glows: true }), 0).glow).toBe(true)
  })
  it('beeps below 50 ohms and not above', () => {
    expect(read(on('diode'), device({ ohms: 10 }), 0)).toMatchObject({ beep: true, text: '0.010' })
    expect(read(on('diode'), device({ ohms: 220 }), 0)).toMatchObject({ beep: false, text: '0.220' })
  })
})

describe('capacitors', () => {
  it('reads capacitance only in the Cx slot', () => {
    const c = device({ farads: 100e-6 })
    expect(read(on('cap-200u', { cx: true }), c, 0)).toMatchObject({ text: '100.0', unit: 'µF' })
    expect(read(on('cap-200u'), c, 0).text).toBe('0.0')
  })
  it('climbs on ohms and ends over range when good, at the leak when leaky', () => {
    const good = device({ farads: 100e-6 })
    const T = climbSeconds(100e-6)
    expect(read(on('ohm-200k'), good, T / 2).settled).toBe(false)
    expect(read(on('ohm-200k'), good, T)).toMatchObject({ overload: true, settled: true })
    expect(read(on('ohm-200k'), device({ farads: 100e-6, ohms: 47000 }), T).text).toBe('47.0')
  })
  it('wanders and records a mistake when charged', () => {
    const charged = device({ farads: 100e-6, volts: 12 })
    expect(read(on('ohm-20k'), charged, 1)).toMatchObject({ unstable: true, settled: false })
    expect(mistakes(on('ohm-20k'), charged)).toEqual(['charged-measure'])
    expect(mistakes(on('cap-200u', { cx: true }), charged)).toEqual(['charged-measure'])
  })
  it('shows the charge on DC volts, signed by probe direction', () => {
    const charged = device({ volts: 12.34 })
    expect(read(on('dcv-20'), charged, 0).text).toBe('12.34')
    expect(read(on('dcv-20', { red: { jack: 'VOhm', clip: 'b' }, black: { jack: 'COM', clip: 'a' } }), charged, 0).text).toBe('-12.34')
  })
})

describe('the dial', () => {
  it('steps and wraps', () => {
    expect(stepDial('off', -1)).toBe(DIAL[DIAL.length - 1]!.id)
    expect(stepDial(DIAL[DIAL.length - 1]!.id, 1)).toBe('off')
  })
  it('knows every position it lists', () => {
    for (const p of DIAL) expect(dialPosition(p.id)).toBe(p)
  })
  it('finds the best range', () => {
    expect(bestRange('ohm', 4700)?.id).toBe('ohm-20k')
    expect(bestRange('ohm', Infinity)).toBeNull()
    expect(bestRange('cap', 100e-9)?.id).toBe('cap-200n')
  })
})
