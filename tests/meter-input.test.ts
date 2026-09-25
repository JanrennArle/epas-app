import { applyPick, clearClips, initialMeter } from '../src/lib/meterInput'
import { CONTROL_INFO, PART_INFO, SAFETY_TEXT, infoFor } from '../src/content/meter'

const leads = ['a', 'b']
const dash = new RegExp('[\\u2013\\u2014]')

describe('tap to clip', () => {
  it('starts off, with the plugs out', () => {
    expect(initialMeter()).toEqual({ power: true, dial: 'off', red: { jack: null, clip: null }, black: { jack: null, clip: null }, cx: false })
  })
  it('clips a tip to a lead in two taps, and unclips on a third', () => {
    let r = applyPick({ armed: null }, initialMeter(), 'tip:red', leads)
    expect(r.input.armed).toBe('tip:red')
    r = applyPick(r.input, r.meter, 'lead:a', leads)
    expect(r.meter.red.clip).toBe('a')
    expect(r.input.armed).toBeNull()
    r = applyPick(r.input, r.meter, 'tip:red', leads)
    expect(r.meter.red.clip).toBeNull()
  })
  it('asks for a tip first', () => {
    expect(applyPick({ armed: null }, initialMeter(), 'lead:a', leads).note).toMatch(/probe tip first/)
  })
  it('plugs one plug per jack', () => {
    let r = applyPick({ armed: 'plug:red' }, initialMeter(), 'jack:COM', leads)
    expect(r.meter.red.jack).toBe('COM')
    r = applyPick({ armed: 'plug:black' }, r.meter, 'jack:COM', leads)
    expect(r.meter.black.jack).toBe('COM')
    expect(r.meter.red.jack).toBeNull()
  })
  it('puts the part in the Cx slot, freeing the clips, and takes it out again', () => {
    let r = applyPick({ armed: 'tip:red' }, initialMeter(), 'lead:a', leads)
    r = applyPick({ armed: 'part' }, r.meter, 'cx', leads)
    expect(r.meter.cx).toBe(true)
    expect(r.meter.red.clip).toBeNull()
    r = applyPick(r.input, r.meter, 'cx', leads)
    expect(r.meter.cx).toBe(false)
  })
  it('turns the dial by step or to a position, and ignores unknown ids', () => {
    let r = applyPick({ armed: null }, initialMeter(), 'dial:up', leads)
    expect(r.meter.dial).toBe('dcv-1000')
    r = applyPick(r.input, r.meter, 'dial:ohm-20k', leads)
    expect(r.meter.dial).toBe('ohm-20k')
    expect(applyPick(r.input, r.meter, 'dial:nonsense', leads).meter.dial).toBe('ohm-20k')
  })
  it('clears clips for a new sample but keeps dial and jacks', () => {
    const m = { ...initialMeter(), dial: 'diode', red: { jack: 'VOhm' as const, clip: 'a' }, cx: true }
    expect(clearClips(m)).toEqual({ ...m, red: { jack: 'VOhm', clip: null }, cx: false })
  })
})

describe('free look copy', () => {
  it('describes every control and part without dashes', () => {
    for (const [id, info] of Object.entries({ ...CONTROL_INFO, ...PART_INFO })) {
      expect(info.name, id).not.toBe('')
      expect(info.text, id).not.toMatch(dash)
    }
    expect(SAFETY_TEXT).not.toMatch(dash)
    expect(infoFor('jack:COM')?.name).toBe('COM jack')
    expect(infoFor('dial:ohm-20k')?.name).toBe('Range dial')
  })
})
