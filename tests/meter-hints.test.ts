import { hintFor } from '../src/lib/meterHints'
import { DIAL, read } from '../src/lib/meter'
import type { MeterState } from '../src/lib/meter'
import { CONDITIONS, KINDS, LEADS, VALUES, VARIANTS, deviceOf, makeSample, variantAllowed } from '../src/lib/samples'

const JUDGING = new RegExp('\\b(good|faulty|open|short|shorted|leaky|leak|drift|drifted|blown|bad|broken|defective|healthy)\\b', 'i')

describe('practice hints', () => {
  it('never judge the part, on any part, condition or dial position', () => {
    for (const kind of KINDS) for (const fault of CONDITIONS[kind]) {
      const nominal = VALUES[kind][0]!
      const variant = VARIANTS[kind].find(v => variantAllowed(kind, nominal, v))!
      const s = makeSample('S1', { kind, nominal, variant, fault }, 3)
      const d = deviceOf(s, false)
      const [a, b] = LEADS[kind]
      for (const pos of DIAL) for (const cx of [false, true]) for (const t of [0, 60]) {
        const m: MeterState = { power: true, dial: pos.id, red: { jack: 'VOhm', clip: cx ? null : a! }, black: { jack: 'COM', clip: cx ? null : b! }, cx }
        const hint = hintFor(m, read(m, d, t), !cx)
        expect(hint, `${kind} ${fault} ${pos.id}`).not.toMatch(JUDGING)
      }
    }
  })
  it('points at over range and at a finer range', () => {
    const m = (dial: string): MeterState => ({ power: true, dial, red: { jack: 'VOhm', clip: 'a' }, black: { jack: 'COM', clip: 'b' }, cx: false })
    const r = makeSample('S1', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 1)
    const d = deviceOf(r, false)
    expect(hintFor(m('ohm-2k'), read(m('ohm-2k'), d, 0), true)).toMatch(/higher range/)
    expect(hintFor(m('ohm-2M'), read(m('ohm-2M'), d, 0), true)).toMatch(/lower range/)
  })
})
