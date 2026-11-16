import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline, playerView, type CourseItem, type ModuleFacts } from '../src/lib/course'
import type { Module } from '../src/lib/types'

/**
 * Task 4.1: what the player frame draws, decided in the engine (screens/player.md,
 * design-system.md 7.3 and 7.5). The route keeps no list and no label of its own, so
 * what is held here is what the student sees: the next-item bar's one action for each
 * item and state, Previous, the outline's current row and its scale.
 */

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const PRE: ModuleFacts = { ...NONE, preTaken: true }

function mod(id: string): Module {
  const m = MODULES.find(x => x.id === id)
  if (!m) throw new Error(`no module ${id}`)
  return m
}
const outlineOf = (m: Module) => moduleOutline(m, TASKS, bankFor(m.id, 'A').length)
const itemsOf = (m: Module) => outlineOf(m).flatMap(s => s.items)
function item(m: Module, key: string): CourseItem {
  const i = itemsOf(m).find(x => x.key === key)
  if (!i) throw new Error(`no item ${key} in ${m.id}`)
  return i
}
const view = (m: Module, key: string, f: ModuleFacts, landed: string | null = null) =>
  playerView(m, MODULES, outlineOf(m), f, item(m, key), landed)

const m1 = mod('m1')
const m2 = mod('m2')

describe('playerView: the next-item bar (design-system.md 7.5)', () => {
  it('a reading not yet done: primary "Go to next item", which marks it done and goes to the next item', () => {
    const v = view(m1, 'lo1/l1', PRE)
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo1/quiz').route, variant: 'primary', effect: 'mark-and-go' })
    expect(v.quiet).toBeNull()
  })

  it('a reading already done only navigates', () => {
    const v = view(m1, 'lo1/l1', { ...PRE, itemsDone: { 'lo1/l1': 't' } })
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo1/quiz').route, variant: 'primary', effect: 'go' })
  })

  it('a lab not yet marked: "Mark lab as done" in the secondary style, which stays on the lab', () => {
    const v = view(m1, 'lo2/l1-lab1', PRE)
    expect(v.primary).toEqual({ label: 'Mark lab as done', to: item(m1, 'lo2/l1-lab1').route, variant: 'secondary', effect: 'mark' })
    expect(v.quiet).toBeNull()
  })

  it('a lab marked: "Go to next item", navigation only', () => {
    const v = view(m1, 'lo2/l1-lab1', { ...PRE, itemsDone: { 'lo2/l1-lab1': 't' } })
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo2/quiz').route, variant: 'primary', effect: 'go' })
  })

  it('a practice quiz not submitted: no primary, a quiet "Skip for now" that marks nothing', () => {
    const v = view(m1, 'lo1/quiz', PRE)
    expect(v.primary).toBeNull()
    expect(v.quiet).toEqual({ label: 'Skip for now', to: item(m1, 'lo2/l1').route, variant: 'quiet', effect: 'go' })
  })

  it('a practice quiz complete: "Go to next item", navigation only', () => {
    const v = view(m1, 'lo1/quiz', { ...PRE, completedOutcomes: ['lo1'] })
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo2/l1').route, variant: 'primary', effect: 'go' })
    expect(v.quiet).toBeNull()
  })

  // Task 4.4: the bar's "Go to next item" on a submitted quiz is today's "Mark this outcome
  // complete" (design-system.md 7.5), so it is offered only once the quiz in this mount is submitted.
  const submitted = (m: Module, key: string, f: ModuleFacts) =>
    playerView(m, MODULES, outlineOf(m), f, item(m, key), null, true)

  it('a practice quiz just submitted: "Go to next item", which completes the outcome and goes on', () => {
    const v = submitted(m1, 'lo1/quiz', PRE)
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo2/l1').route, variant: 'primary', effect: 'complete-and-go' })
    expect(v.quiet).toBeNull()
  })

  it('the last quiz just submitted leads to the post-test and completes its outcome', () => {
    const v = submitted(m1, 'lo3/quiz', PRE)
    expect(v.primary).toEqual({ label: 'Go to next item', to: '/m/m1/test/post', variant: 'primary', effect: 'complete-and-go' })
  })

  it('a quiz already complete and submitted again only navigates', () => {
    const v = submitted(m1, 'lo1/quiz', { ...PRE, completedOutcomes: ['lo1'] })
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m1, 'lo2/l1').route, variant: 'primary', effect: 'go' })
  })

  it('"submitted" changes nothing for a reading, a lab, a task or a locked quiz', () => {
    expect(submitted(m1, 'lo1/l1', PRE).primary).toEqual(view(m1, 'lo1/l1', PRE).primary)
    expect(submitted(m1, 'lo2/l1-lab1', PRE).primary).toEqual(view(m1, 'lo2/l1-lab1', PRE).primary)
    expect(submitted(m2, 'task/t1', PRE).primary).toEqual(view(m2, 'task/t1', PRE).primary)
    const locked = submitted(m1, 'lo1/quiz', NONE)
    expect(locked.primary).toBeNull()
    expect(locked.quiet).toBeNull()
  })

  it('no action but a submitted quiz\'s completes an outcome', () => {
    for (const m of MODULES) {
      for (const i of itemsOf(m)) {
        for (const s of [false, true]) {
          const v = playerView(m, MODULES, outlineOf(m), PRE, i, null, s)
          for (const a of [v.primary, v.quiet]) {
            if (a?.effect === 'complete-and-go') expect(`${i.kind} ${s}`, `${m.id} ${i.key}`).toBe('quiz true')
          }
        }
      }
    }
  })

  it('a bench task goes on to the next item and marks nothing (its own button does that, 4.6)', () => {
    const v = view(m2, 'task/t1', PRE)
    expect(v.primary).toEqual({ label: 'Go to next item', to: item(m2, 'task/t2').route, variant: 'primary', effect: 'go' })
  })

  it('when the next item is locked: "Take the pre-test first", to the pre-test', () => {
    // A bench task is never locked; before the pre-test the post-test after it is.
    const v = view(m2, 'task/t2', NONE)
    expect(v.primary).toEqual({ label: 'Take the pre-test first', to: '/m/m2/test/pre', variant: 'primary', effect: 'go' })
    // A reading done with old progress and no pre-test: the quiz after it is locked.
    const r = view(m1, 'lo1/l1', { ...NONE, itemsDone: { 'lo1/l1': 't' } })
    expect(r.primary?.label).toBe('Take the pre-test first')
    expect(r.primary?.effect).toBe('go')
  })

  it('a locked item offers nothing in the bar: the lock card holds the one primary', () => {
    for (const key of ['lo1/l1', 'lo2/l1-lab1', 'lo1/quiz']) {
      const v = view(m1, key, NONE)
      expect(v.state, key).toBe('locked')
      expect(v.primary, key).toBeNull()
      expect(v.quiet, key).toBeNull()
    }
  })

  it('"Go to next item" leads to the post-test from the last item before it', () => {
    const v = view(m1, 'lo3/quiz', { ...PRE, completedOutcomes: ['lo3'] })
    expect(v.primary).toEqual({ label: 'Go to next item', to: '/m/m1/test/post', variant: 'primary', effect: 'go' })
  })

  it('"Back to the module" when nothing follows', () => {
    const post = item(m1, 'post')
    const v = playerView(m1, MODULES, outlineOf(m1), { ...PRE, postTaken: true }, post, null)
    expect(v.primary).toEqual({ label: 'Back to the module', to: '/m/m1', variant: 'primary', effect: 'go' })
    expect(v.after).toBe('/m/m1')
  })

  it('every reading, lab, quiz and task of every module has exactly one way forward once the pre-test is in', () => {
    for (const m of MODULES) {
      for (const i of itemsOf(m).filter(x => x.kind !== 'pretest' && x.kind !== 'posttest')) {
        for (const s of [false, true]) {
          const v = playerView(m, MODULES, outlineOf(m), PRE, i, null, s)
          expect((v.primary ? 1 : 0) + (v.quiet ? 1 : 0), `${m.id} ${i.key} ${s}`).toBe(1)
        }
      }
    }
  })
})

describe('playerView: Previous and where an item leads', () => {
  it('Previous is the item before, by route', () => {
    expect(view(m1, 'lo1/quiz', PRE).prev).toBe(item(m1, 'lo1/l1').route)
    expect(view(m1, 'lo2/l1', PRE).prev).toBe(item(m1, 'lo1/quiz').route)
  })

  it('Previous never leads back into a test: a retake after the lesson would rewrite the pre-test', () => {
    expect(view(m1, 'lo1/l1', PRE).prev).toBeNull()
    for (const m of MODULES) {
      for (const i of itemsOf(m)) {
        const prev = playerView(m, MODULES, outlineOf(m), PRE, i, null).prev
        expect(prev === null || !prev.includes('/test/'), `${m.id} ${i.key}`).toBe(true)
      }
    }
  })

  // Added (4.7): a bench task is open before the pre-test, and the item before it was a locked
  // quiz, so Previous led to the lock card. Previous only ever leads to an item that opens.
  it('Previous never leads to a locked item', () => {
    const t1 = itemsOf(m2).find(i => i.kind === 'task')
    if (!t1) throw new Error('no task in m2')
    expect(playerView(m2, MODULES, outlineOf(m2), NONE, t1, null).prev).toBeNull()
    for (const m of MODULES) {
      for (const i of itemsOf(m)) {
        const v = playerView(m, MODULES, outlineOf(m), NONE, i, null)
        if (v.prev === null) continue
        const before = itemsOf(m).find(x => x.route === v.prev)
        const row = v.sections.flatMap(s => s.rows).find(r => r.key === before?.key)
        expect(row?.state, `${m.id} ${i.key}`).not.toBe('locked')
      }
    }
  })

  it('after: the next item\'s route, used when a quiz is finished in its own body', () => {
    expect(view(m1, 'lo1/quiz', PRE).after).toBe(item(m1, 'lo2/l1').route)
  })
})

describe('playerView: the outline (design-system.md 7.3)', () => {
  it('the current row is the item on screen, not the first item still open', () => {
    const v = view(m1, 'lo2/l1', PRE)
    const current = v.sections.flatMap(s => s.rows).filter(r => r.current).map(r => r.key)
    expect(current).toEqual(['lo2/l1'])
    expect(v.currentSection).toBe('lo2')
  })

  it('the head: module title, "Module n • Week", and "d of t items done"', () => {
    const v = view(m1, 'lo1/l1', { ...PRE, itemsDone: { 'lo1/l1': 't' } })
    expect(v.title).toBe(m1.title)
    expect(v.meta).toBe(`Module 1 • ${m1.week}`)
    expect(v.words).toBe(`2 of ${v.progress.total} items done`)
    expect(v.progress.done).toBe(2)
  })

  it('rows keep the module page\'s states and lock reason, and the section counts', () => {
    const v = view(m1, 'lo1/l1', NONE)
    const rows = v.sections.flatMap(s => s.rows)
    expect(rows.find(r => r.key === 'pre')?.state).toBe('todo')
    expect(rows.find(r => r.key === 'lo1/quiz')?.lockReason).toBe('Opens after the pre-test')
    expect(v.sections.find(s => s.id === 'start')?.count).toBe('0 of 1')
  })

  it('the scale matches Home and the module page: no blue tick on a module not started', () => {
    expect(view(m1, 'lo1/l1', NONE).ticks.every(t => t.state === 'todo')).toBe(true)
    const started = view(m1, 'lo1/l1', PRE).ticks
    expect(started.map(t => t.state).slice(0, 2)).toEqual(['done', 'current'])
  })

  it('the landing tick is the one item just finished, only when it is done, and only one', () => {
    const f = { ...PRE, itemsDone: { 'lo1/l1': 't' } }
    const v = view(m1, 'lo1/quiz', f, 'lo1/l1')
    expect(v.ticks.map(t => t.land)).toEqual(v.ticks.map((_, i) => i === 1))
    expect(view(m1, 'lo1/quiz', f, null).ticks.some(t => t.land)).toBe(false)
    // Not done (a stale key): nothing lands.
    expect(view(m1, 'lo1/quiz', f, 'lo2/l1').ticks.some(t => t.land)).toBe(false)
    // A bench task has no tick, so nothing lands for it.
    expect(view(m2, 'post', { ...PRE, itemsDone: { 'task/t1': 't' } }, 'task/t1').ticks.some(t => t.land)).toBe(false)
  })
})
