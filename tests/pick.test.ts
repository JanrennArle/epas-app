import { describe, expect, it } from 'vitest'
import { HOLD_MS, IDLE_TAP, SLOP_MOUSE, SLOP_TOUCH, nearestMarker, stepTap } from '../src/lib/pick'
import type { TapEvent, TapState } from '../src/lib/pick'

/** Runs a stream of events and returns every tap it produced. */
function run(events: Array<Partial<TapEvent> & Pick<TapEvent, 'type'>>): Array<{ x: number; y: number }> {
  let s: TapState = IDLE_TAP
  const taps: Array<{ x: number; y: number }> = []
  for (const e of events) {
    const r = stepTap(s, { id: 1, x: 0, y: 0, t: 0, kind: 'touch', ...e })
    s = r.state
    if (r.tap) taps.push(r.tap)
  }
  return taps
}

describe('the Workbench tap', () => {
  it('taps on a press and lift in place', () => {
    expect(run([{ type: 'down', x: 10, y: 10 }, { type: 'up', x: 12, y: 11, t: 120 }])).toEqual([{ x: 12, y: 11 }])
  })

  it('gives a finger a wider slop than a mouse', () => {
    const lift = SLOP_MOUSE + 3
    expect(lift).toBeLessThanOrEqual(SLOP_TOUCH)
    expect(run([{ type: 'down' }, { type: 'up', x: lift, t: 100 }])).toHaveLength(1)
    expect(run([{ type: 'down', kind: 'mouse' }, { type: 'up', x: lift, t: 100, kind: 'mouse' }])).toHaveLength(0)
  })

  it('never taps after a drag that comes back to where it started', () => {
    expect(run([
      { type: 'down', x: 50, y: 50 },
      { type: 'move', x: 120, y: 60, t: 50 },
      { type: 'move', x: 51, y: 50, t: 100 },
      { type: 'up', x: 50, y: 50, t: 150 },
    ])).toEqual([])
  })

  it('never taps out of a pinch, even under the finger that held still', () => {
    expect(run([
      { type: 'down', id: 1, x: 50, y: 50 },
      { type: 'down', id: 2, x: 200, y: 200, t: 10 },
      { type: 'move', id: 2, x: 260, y: 260, t: 60 },
      { type: 'up', id: 2, x: 260, y: 260, t: 100 },
      { type: 'up', id: 1, x: 50, y: 50, t: 120 },
    ])).toEqual([])
  })

  it('waits for every finger of a pinch to lift before a fresh tap counts', () => {
    expect(run([
      { type: 'down', id: 1 },
      { type: 'down', id: 2, t: 10 },
      { type: 'up', id: 2, t: 50 },
      // Finger 1 is still down: a new finger landing now is part of the old gesture.
      { type: 'down', id: 3, t: 60 },
      { type: 'up', id: 3, t: 80 },
      { type: 'up', id: 1, t: 90 },
      { type: 'down', id: 4, t: 200 },
      { type: 'up', id: 4, t: 260 },
    ])).toHaveLength(1)
  })

  it('never taps with the right or middle mouse button', () => {
    for (const button of [1, 2]) {
      expect(run([{ type: 'down', kind: 'mouse', button }, { type: 'up', kind: 'mouse', t: 50 }])).toEqual([])
    }
  })

  it('never taps on a long hold', () => {
    expect(run([{ type: 'down' }, { type: 'up', t: HOLD_MS + 1 }])).toEqual([])
    expect(run([{ type: 'down' }, { type: 'up', t: HOLD_MS }])).toHaveLength(1)
  })

  it('drops a cancelled press', () => {
    expect(run([{ type: 'down' }, { type: 'cancel' }, { type: 'up', t: 40 }])).toEqual([])
  })
})

describe('nearestMarker', () => {
  const markers = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 30, y: 0 }]

  it('picks the nearest marker inside the radius', () => {
    expect(nearestMarker(markers, 20, 0, 24)).toBe('b')
    expect(nearestMarker(markers, 10, 0, 24)).toBe('a')
  })

  it('picks nothing outside the radius', () => {
    expect(nearestMarker(markers, 0, 40, 24)).toBeNull()
    expect(nearestMarker([], 0, 0, 24)).toBeNull()
  })
})
