import {
  applyTakeApartTap, checkReassemblyTap, checkTakeApartTap, currentReassemblyStep,
  currentTakeApartStep, findRun, partById, reassemblyOrder, removableParts, scoreFind,
  scoreReassembly,
} from '../src/lib/workbench'
import type { Appliance, Part, TakeApartState } from '../src/lib/workbench'

function part(id: string, extra: Partial<Part> = {}): Part {
  return { id, name: id.toUpperCase(), what: 'w', does: 'd', explode: [0, 1, 0], shapes: [], ...extra }
}

const box: Appliance = {
  id: 'box', name: 'Box', moduleId: 'm1', teacherReviewed: false,
  camera: { position: [10, 10, 10], target: [0, 0, 0] },
  parts: [part('base', { base: true, explode: [0, 0, 0] }), part('lid'), part('screw'), part('board'), part('cap', { danger: 'd' })],
  takeApart: [
    { id: 's0', remove: [], text: 'Unplug it.', why: 'y' },
    { id: 's1', remove: ['screw'], text: 'Remove the screw.', why: 'y' },
    { id: 's2', remove: ['lid'], text: 'Lift the lid.', why: 'y' },
    { id: 's3', remove: ['board', 'cap'], text: 'Discharge the cap, then lift out the board.', why: 'y' },
  ],
  reassemblyFinish: 'Restore the supply and check it works.',
  questions: [
    { id: 'q1', prompt: 'p1', answer: 'lid', reason: 'r1' },
    { id: 'q2', prompt: 'p2', answer: 'board', reason: 'r2' },
    { id: 'q3', prompt: 'p3', answer: 'cap', reason: 'r3' },
  ],
}

const fresh: TakeApartState = { safetyDone: false, removed: [] }

describe('parts', () => {
  it('finds a part by id and lists the removable ones', () => {
    expect(partById(box, 'lid')?.name).toBe('LID')
    expect(partById(box, 'nope')).toBeUndefined()
    expect(removableParts(box).map(p => p.id)).toEqual(['lid', 'screw', 'board', 'cap'])
  })
})

describe('take apart', () => {
  it('starts on the safety step and refuses every tap until it is confirmed', () => {
    expect(currentTakeApartStep(box, fresh)?.id).toBe('s0')
    const r = checkTakeApartTap(box, fresh, 'screw')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('Unplug it.')
  })

  it('accepts only the part the current step removes', () => {
    const st = { safetyDone: true, removed: [] }
    expect(currentTakeApartStep(box, st)?.id).toBe('s1')
    expect(checkTakeApartTap(box, st, 'screw').ok).toBe(true)
    const r = checkTakeApartTap(box, st, 'lid')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('Remove the screw.')
  })

  it('keeps a step open until every part it names is removed', () => {
    let st: TakeApartState = { safetyDone: true, removed: ['screw', 'lid'] }
    expect(currentTakeApartStep(box, st)?.id).toBe('s3')
    st = applyTakeApartTap(st, 'board')
    expect(currentTakeApartStep(box, st)?.id).toBe('s3')
    st = applyTakeApartTap(st, 'cap')
    expect(currentTakeApartStep(box, st)).toBeNull()
  })

  it('explains a base part and a part already off', () => {
    const st = { safetyDone: true, removed: ['screw'] }
    const base = checkTakeApartTap(box, st, 'base')
    expect(base.ok).toBe(false)
    if (!base.ok) expect(base.reason).toContain('frame')
    const again = checkTakeApartTap(box, st, 'screw')
    expect(again.ok).toBe(false)
    if (!again.ok) expect(again.reason).toContain('already off')
  })

  it('does not add a part twice', () => {
    expect(applyTakeApartTap({ safetyDone: true, removed: ['screw'] }, 'screw').removed).toEqual(['screw'])
  })
})

describe('reassembly', () => {
  it('is the take-apart order reversed, without the safety step', () => {
    expect(reassemblyOrder(box).map(s => s.place)).toEqual([['board', 'cap'], ['lid'], ['screw']])
  })

  it('accepts the next part and explains a part that goes later', () => {
    expect(currentReassemblyStep(box, [])?.place).toEqual(['board', 'cap'])
    expect(checkReassemblyTap(box, [], 'cap').ok).toBe(true)
    const r = checkReassemblyTap(box, [], 'screw')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('goes back after')
    expect(currentReassemblyStep(box, ['board', 'cap', 'lid', 'screw'])).toBeNull()
  })

  it('explains a part already in place and a base part', () => {
    const placed = checkReassemblyTap(box, ['board', 'cap'], 'board')
    expect(placed.ok).toBe(false)
    if (!placed.ok) expect(placed.reason).toContain('already in place')
    const base = checkReassemblyTap(box, [], 'base')
    expect(base.ok).toBe(false)
    if (!base.ok) expect(base.reason).toContain('never came off')
  })

  it('scores the steps placed right first time', () => {
    const steps = reassemblyOrder(box)
    expect(scoreReassembly(steps, [])).toEqual({ score: 1, wrong: [] })
    const s = scoreReassembly(steps, [steps[1]!.id])
    expect(s.score).toBeCloseTo(2 / 3)
    expect(s.wrong).toEqual([steps[1]!.id])
  })
})

describe('find the part', () => {
  it('returns every question once, in an order that depends on the seed', () => {
    const a = findRun(box, 1).map(q => q.id)
    expect([...a].sort()).toEqual(['q1', 'q2', 'q3'])
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(s => findRun(box, s).map(q => q.id).join()))
    expect(orders.size).toBeGreaterThan(1)
  })

  it('is the same for the same seed', () => {
    expect(findRun(box, 42)).toEqual(findRun(box, 42))
  })

  it('scores first taps, and an unanswered question is wrong', () => {
    const run = findRun(box, 3)
    const taps: Record<string, string> = {}
    for (const q of run) taps[q.id] = q.answer
    expect(scoreFind(run, taps)).toEqual({ score: 1, wrong: [] })
    const [first] = run
    delete taps[first!.id]
    const s = scoreFind(run, taps)
    expect(s.score).toBeCloseTo(2 / 3)
    expect(s.wrong).toEqual([first!.id])
  })
})
