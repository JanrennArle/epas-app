import { render } from '@testing-library/react'
import { AnalogFace } from '../src/interactives/meter/AnalogFace'
import { ANALOG_RANGES, analogRange, analogRun, answerOf, formatQuantity } from '../src/lib/analog'

/**
 * The analog face is a surface a student reads before answering. Its printed scales and
 * knob legends must be the same drawing for every item, so nothing printed can carry the
 * answer; only the needle, the knob's pointer and the "Knob:" line may change. Its
 * accessible text names the range and never the reading.
 */
const textOf = (el: HTMLElement) => [...el.querySelectorAll('text')].map(t => t.textContent ?? '').join('|')

describe('the analog face', () => {
  it('prints the same scales for every item; only the knob label differs', () => {
    const base = render(<AnalogFace item={{ id: 'A1', range: 'dcv-10', scaleValue: 3 }} />)
    const baseText = textOf(base.container).replace('Knob: DC V 10', '')
    base.unmount()
    for (const seed of [1, 2, 3, 4, 5]) for (const item of analogRun(seed)) {
      const r = render(<AnalogFace item={item} />)
      const label = analogRange(item.range)!.label
      expect(textOf(r.container).replace(`Knob: ${label}`, '')).toBe(baseText)
      r.unmount()
    }
  })
  it('never names the answer in its accessible text', () => {
    for (const item of analogRun(9)) {
      const r = render(<AnalogFace item={item} />)
      const aria = r.container.querySelector('[role="img"]')!.getAttribute('aria-label') ?? ''
      expect(aria).not.toContain(formatQuantity(answerOf(item), analogRange(item.range)!.fn))
      expect(aria).toContain(analogRange(item.range)!.label)
      r.unmount()
    }
  })
  it('knows every range', () => {
    for (const r of ANALOG_RANGES) expect(() => render(<AnalogFace item={{ id: 'A1', range: r.id, scaleValue: 1 }} />).unmount()).not.toThrow()
  })
})
