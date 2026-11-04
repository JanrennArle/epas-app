import { initialGesture, initialShared, sharedStep, step } from '../src/lib/pcbGesture'
import type { GestureAction, GestureState } from '../src/lib/pcbGesture'

type Ev = Parameters<typeof step>[1]

/** Feeds events through the machine and returns every action, in order. */
function run(events: Ev[], from: GestureState = initialGesture()): { state: GestureState; actions: GestureAction[] } {
  let state = from
  const actions: GestureAction[] = []
  for (const e of events) {
    const r = step(state, e)
    state = r.state
    actions.push(r.action)
  }
  return { state, actions }
}

const down = (id: number, x: number, y: number): Ev => ({ type: 'down', id, p: { x, y } })
const move = (id: number, x: number, y: number): Ev => ({ type: 'move', id, p: { x, y } })
const up = (id: number, x: number, y: number): Ev => ({ type: 'up', id, p: { x, y } })
const cancel = (id: number, x: number, y: number): Ev => ({ type: 'cancel', id, p: { x, y } })

const kinds = (a: GestureAction[]) => a.map(x => x.kind)
const finals = (a: GestureAction[]) => a.filter(x => x.kind === 'segment' && x.final)

describe('the PCB gesture machine', () => {
  it('a short press is a tap', () => {
    const { actions } = run([down(1, 100, 100), move(1, 103, 102), up(1, 104, 103)])
    expect(actions.at(-1)).toEqual({ kind: 'tap', p: { x: 104, y: 103 } })
    expect(actions.some(a => a.kind === 'segment')).toBe(false)
  })

  it('a press that moves exactly 6 px is still a tap', () => {
    const { actions } = run([down(1, 0, 0), move(1, 6, 0), up(1, 6, 0)])
    expect(kinds(actions)).toEqual(['none', 'none', 'tap'])
  })

  it('a drag becomes a segment and commits on up', () => {
    const { state, actions } = run([down(1, 10, 10), move(1, 30, 10), move(1, 60, 12), up(1, 61, 12)])
    expect(actions[1]).toEqual({ kind: 'segment', from: { x: 10, y: 10 }, to: { x: 30, y: 10 }, final: false })
    expect(actions[2]).toEqual({ kind: 'segment', from: { x: 10, y: 10 }, to: { x: 60, y: 12 }, final: false })
    expect(actions[3]).toEqual({ kind: 'segment', from: { x: 10, y: 10 }, to: { x: 61, y: 12 }, final: true })
    expect(finals(actions)).toHaveLength(1)
    expect(state).toEqual(initialGesture())
  })

  it('a drag that comes back to where it started is still a segment, never a tap', () => {
    const { actions } = run([down(1, 10, 10), move(1, 40, 10), move(1, 11, 10), up(1, 11, 10)])
    expect(actions.at(-1)?.kind).toBe('segment')
    expect(actions.some(a => a.kind === 'tap')).toBe(false)
  })

  it('a second finger mid-drag cancels the segment and pans', () => {
    const { actions } = run([
      down(1, 100, 100),
      move(1, 140, 100), // a segment is under way
      down(2, 200, 100), // the second finger lands
      move(1, 90, 100),
      move(2, 210, 100), // the two spread apart
      up(1, 90, 100),
      up(2, 210, 100),
    ])
    expect(actions[1]?.kind).toBe('segment')
    const after = actions.slice(2)
    expect(after.some(a => a.kind === 'segment')).toBe(false)
    expect(after.some(a => a.kind === 'tap')).toBe(false)
    expect(finals(actions)).toHaveLength(0)
    // The landing of the second finger itself tells the screen to drop the preview.
    expect(after[0]?.kind).toBe('panzoom')
    expect(after.filter(a => a.kind === 'panzoom').length).toBeGreaterThanOrEqual(2)
  })

  it('reports a pinch as a pan of the centre and a scale of the spread', () => {
    const { actions } = run([down(1, 100, 100), down(2, 200, 100), move(2, 300, 100)])
    // The fingers were 100 px apart about x 150; now 200 apart about x 200.
    expect(actions[2]).toEqual({ kind: 'panzoom', dx: 50, dy: 0, scale: 2, about: { x: 200, y: 100 } })
  })

  it('moving two fingers together pans without zooming', () => {
    const { actions } = run([down(1, 100, 100), down(2, 200, 100), move(1, 110, 120), move(2, 210, 120)])
    const pz = actions.filter((a): a is Extract<GestureAction, { kind: 'panzoom' }> => a.kind === 'panzoom')
    const dx = pz.reduce((s, a) => s + a.dx, 0)
    const dy = pz.reduce((s, a) => s + a.dy, 0)
    expect(dx).toBeCloseTo(10)
    expect(dy).toBeCloseTo(20)
    // Each finger moves on its own event, so the spread wobbles in between;
    // what matters is that the zoom comes back to where it started.
    expect(pz.reduce((k, a) => k * a.scale, 1)).toBeCloseTo(1)
  })

  it('lifting the last finger after a pinch produces nothing', () => {
    const { state, actions } = run([
      down(1, 100, 100),
      down(2, 200, 100),
      move(2, 260, 100),
      up(2, 260, 100),
      move(1, 160, 160), // the finger left behind wanders off
      move(1, 20, 20),
      up(1, 20, 20),
    ])
    expect(kinds(actions.slice(3))).toEqual(['none', 'none', 'none', 'none'])
    expect(state).toEqual(initialGesture())
  })

  it('a fresh press after a pinch has fully ended works again', () => {
    const pinched = run([down(1, 0, 0), down(2, 50, 0), up(1, 0, 0), up(2, 50, 0)])
    const { actions } = run([down(3, 10, 10), up(3, 10, 10)], pinched.state)
    expect(actions.at(-1)).toEqual({ kind: 'tap', p: { x: 10, y: 10 } })
  })

  it('cancel discards everything', () => {
    // Mid-drag.
    const a = run([down(1, 0, 0), move(1, 50, 0), cancel(1, 50, 0), up(1, 50, 0)])
    expect(finals(a.actions)).toHaveLength(0)
    expect(a.actions.slice(2).some(x => x.kind !== 'none')).toBe(false)
    expect(a.state).toEqual(initialGesture())
    // Mid-press: no tap.
    const b = run([down(1, 0, 0), cancel(1, 0, 0), up(1, 0, 0)])
    expect(b.actions.some(x => x.kind === 'tap')).toBe(false)
    // Mid-pinch: the other finger lifting later does nothing either.
    const c = run([down(1, 0, 0), down(2, 50, 0), cancel(2, 50, 0), move(1, 80, 0), up(1, 80, 0)])
    expect(c.actions.slice(2).some(x => x.kind !== 'none')).toBe(false)
    expect(c.state).toEqual(initialGesture())
  })

  it('ignores a pointer it is not tracking', () => {
    const { actions } = run([down(1, 0, 0), move(9, 80, 80), up(9, 80, 80), up(1, 0, 0)])
    expect(kinds(actions)).toEqual(['none', 'none', 'none', 'tap'])
  })
})

describe('one gesture across the board and the tray', () => {
  type Src = 'board' | 'chip:R1' | 'chip:J1'
  function feed(events: Array<[Src, Ev]>) {
    let state = initialShared<Src>()
    const out: Array<{ action: GestureAction; source: Src | null }> = []
    for (const [src, e] of events) {
      const r = sharedStep(state, e, src)
      state = r.state
      out.push({ action: r.action, source: r.source })
    }
    return { state, out }
  }

  it('a press on a second chip while one is dragged cancels the drag and pans', () => {
    const { state, out } = feed([
      ['chip:R1', down(1, 100, 700)],
      ['chip:R1', move(1, 100, 600)], // R1 is being dragged towards the board
      ['chip:J1', down(2, 200, 700)], // a second chip pressed
      ['chip:J1', move(2, 220, 690)],
      ['chip:R1', up(1, 100, 400)], // the first chip's lift drops nothing
      ['chip:J1', up(2, 220, 690)],
    ])
    expect(out[1]?.action.kind).toBe('segment')
    expect(out[2]?.action.kind).toBe('panzoom')
    const after = out.slice(2)
    expect(after.some(x => x.action.kind === 'segment' || x.action.kind === 'tap')).toBe(false)
    // Everything belongs to the gesture R1 started; J1 never owns a drag.
    expect(after.every(x => x.source === 'chip:R1')).toBe(true)
    expect(state).toEqual(initialShared())
  })

  it('a finger on the board during a tray drag never starts a second drag', () => {
    const { out } = feed([
      ['chip:R1', down(1, 100, 700)],
      ['chip:R1', move(1, 120, 500)],
      ['board', down(2, 150, 200)], // a finger lands on the board
      ['board', move(2, 190, 240)], // and moves, as if dragging a placed part
      ['board', move(2, 230, 280)],
      ['board', up(2, 230, 280)],
      ['chip:R1', move(1, 140, 300)],
      ['chip:R1', up(1, 140, 300)],
    ])
    const after = out.slice(2)
    expect(after.some(x => x.action.kind === 'segment' || x.action.kind === 'tap')).toBe(false)
    expect(after.some(x => x.source === 'board')).toBe(false)
  })

  it('the next gesture belongs to wherever its first pointer lands', () => {
    const { out } = feed([
      ['chip:R1', down(1, 0, 0)],
      ['chip:R1', up(1, 0, 0)],
      ['board', down(1, 50, 50)],
      ['board', move(1, 90, 50)],
      ['board', up(1, 90, 50)],
    ])
    expect(out[1]).toEqual({ action: { kind: 'tap', p: { x: 0, y: 0 } }, source: 'chip:R1' })
    expect(out[4]?.source).toBe('board')
    expect(out[4]?.action).toMatchObject({ kind: 'segment', final: true })
  })
})
