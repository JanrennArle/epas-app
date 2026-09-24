import {
  applyReassemblyTap, applyTakeApartTap, checkReassemblyTap, checkTakeApartTap, currentReassemblyStep,
  currentTakeApartStep, findNumbering, findRun, fullyApartMessage, partById, partsListOrder,
  reassemblyOrder, rebuildListOrder, removableParts, scoreFind, scoreReassembly,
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

  it('names the base parts, not a frame, when everything else is off', () => {
    expect(fullyApartMessage({ ...box, parts: [part('board', { name: 'Circuit board', base: true }), part('lid')] }))
      .toBe('Fully apart. Every part is off except the circuit board.')
    expect(fullyApartMessage({ ...box, parts: [part('a', { name: 'Soleplate', base: true }), part('b', { name: 'Heating element', base: true }), part('c', { name: 'LED board', base: true })] }))
      .toBe('Fully apart. Every part is off except the soleplate, heating element and LED board.')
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

/** Six parts and six questions asked in part order: the case a shared stream would leak. */
const six: Appliance = {
  ...box,
  parts: ['a', 'b', 'c', 'd', 'e', 'f'].map(id => part(id)),
  questions: ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id: `q-${id}`, prompt: 'p', answer: id, reason: 'r' })),
}
const SEEDS = Array.from({ length: 1000 }, (_, i) => i)

describe('find the part numbering', () => {
  it('numbers every part once, and the same seed gives the same numbering', () => {
    expect([...findNumbering(box, 7)].sort()).toEqual(box.parts.map(p => p.id).sort())
    expect(findNumbering(box, 7)).toEqual(findNumbering(box, 7))
    expect(new Set(SEEDS.slice(0, 20).map(s => findNumbering(box, s).join())).size).toBeGreaterThan(1)
  })

  it('is never the authoring order, nor its reverse from three parts up', () => {
    const two = { ...box, parts: [part('x'), part('y')] }
    const three = { ...box, parts: [part('x'), part('y'), part('z')] }
    for (const s of SEEDS) {
      expect(findNumbering(two, s), `seed ${s}`).toEqual(['y', 'x'])
      const n = findNumbering(three, s).join()
      expect(n, `seed ${s}`).not.toBe('x,y,z')
      expect(n, `seed ${s}`).not.toBe('z,y,x')
    }
  })

  // findRun and findNumbering share a seed. Drawn from one stream, equal
  // lengths give the same permutation, and question k would ask for Part k.
  it('does not tie a question place in the run to the number of its answer', () => {
    let same = 0
    let total = 0
    for (const s of SEEDS) {
      const numbering = findNumbering(six, s)
      findRun(six, s).forEach((q, k) => { total++; if (numbering.indexOf(q.answer) === k) same++ })
    }
    expect(same / total).toBeLessThan(0.3)
  })

  it('lists the parts in numbering order in Find, and in authoring order otherwise', () => {
    expect(partsListOrder(box, null)).toBe(box.parts)
    const numbering = findNumbering(box, 3)
    expect(partsListOrder(box, numbering).map(p => p.id)).toEqual(numbering)
    expect(partsListOrder(box, ['cap', 'lid']).map(p => p.id)).toEqual(['cap', 'lid', 'base', 'screw', 'board'])
  })
})

describe('put it back', () => {
  const none = { placed: [], wrongSteps: [] }

  it('places a right tap and charges nothing', () => {
    const { state, result } = applyReassemblyTap(box, none, 'cap')
    expect(result.ok).toBe(true)
    expect(state).toEqual({ placed: ['cap'], wrongSteps: [] })
  })

  it('charges a real ordering mistake to the current step, once', () => {
    const first = applyReassemblyTap(box, none, 'screw')
    expect(first.result.ok).toBe(false)
    expect(first.state.wrongSteps).toEqual(['re-s3'])
    const again = applyReassemblyTap(box, first.state, 'lid')
    expect(again.state.wrongSteps).toEqual(['re-s3'])
  })

  it('charges nothing for a base part or a part already in place', () => {
    expect(applyReassemblyTap(box, none, 'base').state).toBe(none)
    const placed = { placed: ['board'], wrongSteps: [] }
    expect(applyReassemblyTap(box, placed, 'board').state).toBe(placed)
  })

  it('lists every part once, and the same seed gives the same list', () => {
    expect(rebuildListOrder(box, 7).map(p => p.id).sort()).toEqual(box.parts.map(p => p.id).sort())
    expect(rebuildListOrder(box, 7)).toEqual(rebuildListOrder(box, 7))
    expect(new Set(SEEDS.slice(0, 20).map(s => rebuildListOrder(box, s).map(p => p.id).join())).size).toBeGreaterThan(1)
  })

  // Authoring order follows the take-apart order; reassembly is its reverse.
  it('never lists the removable parts in a step order, authoring order, or either reversed', () => {
    const steps = reassemblyOrder(box)
    const stepOf = (id: string) => steps.findIndex(s => s.place.includes(id))
    const monotone = (ids: string[]) => ids.every((id, i) => i === 0 || stepOf(ids[i - 1]!) <= stepOf(id))
    const authored = removableParts(box).map(p => p.id)
    for (const s of SEEDS) {
      const ids = rebuildListOrder(box, s).map(p => p.id).filter(id => authored.includes(id))
      expect(monotone(ids), `seed ${s} top-down`).toBe(false)
      expect(monotone([...ids].reverse()), `seed ${s} bottom-up`).toBe(false)
      expect(ids.join(), `seed ${s}`).not.toBe(authored.join())
      expect(ids.join(), `seed ${s}`).not.toBe([...authored].reverse().join())
    }
  })

  it('does not share its order with the Find numbering for the same seed', () => {
    let same = 0
    for (const s of SEEDS) if (rebuildListOrder(box, s).map(p => p.id).join() === findNumbering(box, s).join()) same++
    expect(same / SEEDS.length).toBeLessThan(0.1)
  })
})
