import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline, testView, type ModuleFacts, type TestPhase } from '../src/lib/course'
import type { Module } from '../src/lib/types'

/**
 * Task 4.5: what the pre-test and post-test screen draws around a sitting
 * (screens/test-runner.md, design-system.md 7.11), decided in the engine so the
 * route chooses no label, count or destination of its own. Nothing here touches
 * what is served, graded or recorded: that stays in `Assessment.tsx` and is held by
 * `tests/test-runner.test.tsx`.
 */

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const PRE: ModuleFacts = { ...NONE, preTaken: true }

function mod(id: string): Module {
  const m = MODULES.find(x => x.id === id)
  if (!m) throw new Error(`no module ${id}`)
  return m
}
const outlineOf = (m: Module) => moduleOutline(m, TASKS, bankFor(m.id, 'A').length)
const counted = (m: Module) => outlineOf(m).flatMap(s => s.items).filter(i => i.counts)

/** Every counted item of the module done, except the ones named. */
function allDoneBut(m: Module, ...keys: string[]): ModuleFacts {
  const items = counted(m).filter(i => !keys.includes(i.key))
  return {
    preTaken: !keys.includes('pre'),
    postTaken: !keys.includes('post'),
    completedOutcomes: items.filter(i => i.kind === 'quiz').map(i => i.outcomeId ?? ''),
    itemsDone: Object.fromEntries(items.filter(i => i.kind === 'reading' || i.kind === 'lab').map(i => [i.key, 't'])),
  }
}

const view = (m: Module, f: ModuleFacts, phase: TestPhase, opts?: { landed?: boolean; firstSitting?: boolean }) =>
  testView(m, MODULES, outlineOf(m), f, phase, bankFor(m.id, phase === 'pre' ? 'A' : 'B').length, opts)

const m1 = mod('m1')
const m4 = mod('m4')

describe('testView: the name and the meta line', () => {
  it('names the test by its module position and phase, for the h1 and the test bar', () => {
    expect(view(m1, NONE, 'pre').name).toBe('Module 1 pre-test')
    expect(view(m4, PRE, 'post').name).toBe('Module 4 post-test')
  })

  it('says how many questions the sitting has, from the form being sat', () => {
    expect(view(m1, NONE, 'pre').meta).toBe(`Test • ${bankFor('m1', 'A').length} questions`)
    expect(view(m4, PRE, 'post').meta).toBe(`Test • ${bankFor('m4', 'B').length} questions`)
  })
})

describe('testView: the post-test lock (test-runner.md)', () => {
  it('locks the post-test while the pre-test is not taken', () => {
    expect(view(m1, NONE, 'post').locked).toBe(true)
  })

  it('keeps it locked even with an old post-test on record: a sitting before the pre-test counts for nothing', () => {
    expect(view(m1, { ...NONE, postTaken: true }, 'post').locked).toBe(true)
  })

  it('opens it once the pre-test is taken, and never locks the pre-test', () => {
    expect(view(m1, PRE, 'post').locked).toBe(false)
    expect(view(m1, NONE, 'pre').locked).toBe(false)
    expect(view(m1, PRE, 'pre').locked).toBe(false)
  })
})

describe('testView: the unfinished-items warning', () => {
  it('counts the counted items not done, other than the post-test itself, out of every counted item', () => {
    const total = counted(m1).length
    const v = view(m1, PRE, 'post')
    expect(v.total).toBe(total)
    // Everything but the pre-test and the post-test is left.
    expect(v.left).toBe(total - 2)
  })

  it('is zero when only the post-test is left, so no warning shows', () => {
    expect(view(m1, allDoneBut(m1, 'post'), 'post').left).toBe(0)
    expect(view(m4, allDoneBut(m4, 'post'), 'post').left).toBe(0)
  })

  it('counts one left when one reading is not done', () => {
    const reading = counted(m1).find(i => i.kind === 'reading')
    if (!reading) throw new Error('m1 has no reading')
    expect(view(m1, allDoneBut(m1, 'post', reading.key), 'post').left).toBe(1)
  })

  it('does not count bench tasks, which have no tick', () => {
    // m4 is the home of a bench task; none is ticked here and the count is still zero.
    const outline = outlineOf(m4).flatMap(s => s.items)
    expect(outline.some(i => i.kind === 'task')).toBe(true)
    expect(view(m4, allDoneBut(m4, 'post'), 'post').left).toBe(0)
  })

  it('is zero for the pre-test, which has no warning', () => {
    expect(view(m1, NONE, 'pre').left).toBe(0)
  })
})

describe('testView: after submit', () => {
  it('a first pre-test leads to the first lesson', () => {
    const first = outlineOf(m1).flatMap(s => s.items)[1]
    expect(first?.kind).toBe('reading')
    expect(view(m1, PRE, 'pre', { firstSitting: true }).after).toEqual({ label: 'Start the first lesson', to: first?.route })
  })

  it('a pre-test sat again leads back to the module', () => {
    expect(view(m1, PRE, 'pre', { firstSitting: false }).after).toEqual({ label: 'Back to the module', to: '/m/m1' })
  })

  it('a post-test leads back to the module, first sitting or not', () => {
    const post = { ...PRE, postTaken: true }
    expect(view(m1, post, 'post', { firstSitting: true }).after).toEqual({ label: 'Back to the module', to: '/m/m1' })
    expect(view(m1, post, 'post', { firstSitting: false }).after).toEqual({ label: 'Back to the module', to: '/m/m1' })
  })

  it('says how many items are done in the module', () => {
    expect(view(m1, PRE, 'pre').words).toBe(`1 of ${counted(m1).length} items done`)
  })
})

describe('testView: the scale and its one landing tick (design-system.md 5, 7.11)', () => {
  it('draws one tick per counted item', () => {
    expect(view(m1, PRE, 'pre').ticks).toHaveLength(counted(m1).length)
  })

  it('lands the pre-test tick, and only it, when the sitting was just submitted', () => {
    const ticks = view(m1, PRE, 'pre', { landed: true }).ticks
    expect(ticks.map(t => t.land)).toEqual(ticks.map((_, i) => i === 0))
    expect(ticks[0]?.state).toBe('done')
  })

  it('lands the post-test tick, the last one, and only it', () => {
    const f = { ...allDoneBut(m1, 'post'), postTaken: true }
    const ticks = view(m1, f, 'post', { landed: true }).ticks
    expect(ticks.map(t => t.land)).toEqual(ticks.map((_, i) => i === ticks.length - 1))
  })

  it('lands nothing when not asked to (a reload, a keyboard press)', () => {
    expect(view(m1, PRE, 'pre').ticks.some(t => t.land)).toBe(false)
  })

  it('lands nothing for a test that is not done', () => {
    expect(view(m1, NONE, 'pre', { landed: true }).ticks.some(t => t.land)).toBe(false)
  })

  it('marks only that the test was taken: the ticks are the same whatever the score', () => {
    // The engine is never told a score, so a right and a wrong sitting draw alike.
    expect(Object.keys(view(m1, PRE, 'pre')).sort()).toEqual(['after', 'left', 'locked', 'meta', 'name', 'ticks', 'total', 'words'])
  })
})
