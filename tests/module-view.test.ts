import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { LOCK_REASON, homeView, moduleOutline, moduleView, type ModuleFacts } from '../src/lib/course'

/**
 * Task 3.4: what the module page draws, decided in the engine (screens/module.md
 * "States"). The route keeps no list of its own, so what is held here is what a
 * student sees: the lock and its reason, the page states, the one current row,
 * the section counts, and "prepares you for".
 */

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const facts = (f: Partial<ModuleFacts>): ModuleFacts => ({ ...NONE, ...f })
const outlineOf = (i: number) => moduleOutline(MODULES[i]!, TASKS, bankFor(MODULES[i]!.id, 'A').length)
const view = (i: number, f: ModuleFacts) => moduleView(MODULES[i]!, MODULES, outlineOf(i), f, TASKS)
const rows = (v: ReturnType<typeof view>) => v.sections.flatMap(s => s.rows)
const firstReading = (i: number) => outlineOf(i).flatMap(s => s.items).find(x => x.kind === 'reading')!

/** Every counted item of module i done. */
function doneAll(i: number): ModuleFacts {
  const items = outlineOf(i).flatMap(s => s.items)
  return {
    preTaken: true,
    postTaken: true,
    completedOutcomes: MODULES[i]!.outcomes.map(o => o.id),
    itemsDone: Object.fromEntries(items.filter(x => x.kind === 'reading' || x.kind === 'lab').map(x => [x.key, 'x'])),
  }
}

describe('moduleView: not started', () => {
  const v = view(0, NONE)

  it('says "Start the pre-test", primary, to the pre-test, with the pre-test as the next item', () => {
    expect(v.state).toBe('not-started')
    expect(v.action).toEqual({ label: 'Start the pre-test', to: '/m/m1/test/pre', variant: 'primary' })
    expect(v.next?.title).toBe('Pre-test')
    expect(v.next?.meta).toMatch(/^Next • Test • \d+ questions$/)
    expect(v.words).toMatch(/^0 of \d+ items done/)
  })

  it('locks every reading, lab, quiz and the post-test, with the reason, and leaves the pre-test and tasks open', () => {
    for (const r of rows(v)) {
      const mustLock = r.kind !== 'pretest' && r.kind !== 'task'
      expect(r.state === 'locked', r.key).toBe(mustLock)
      expect(r.lockReason, r.key).toBe(mustLock ? LOCK_REASON : null)
    }
    expect(LOCK_REASON).toBe('Opens after the pre-test')
  })

  it('every tick is short (nothing is done) and exactly one row is current: the pre-test', () => {
    // Task 3.5: a current tick is long and blue (design-system.md 7.12), so "every tick short"
    // means every tick is todo, as on Home's lead card and row for the same module.
    expect(v.ticks.length).toBeGreaterThan(0)
    expect(v.ticks.every(t => t.state === 'todo')).toBe(true)
    expect(rows(v).filter(r => r.current).map(r => r.key)).toEqual(['pre'])
  })

  it('Module 2 puts Tasks 1 and 2 under "Finish the module", open, before the post-test', () => {
    const finish = view(1, NONE).sections.at(-1)!
    expect(finish.name).toBe('Finish the module')
    expect(finish.rows.map(r => r.kind)).toEqual(['task', 'task', 'posttest'])
    expect(finish.rows[0]!.state).toBe('todo')
    expect(finish.rows[2]!.state).toBe('locked')
    expect(finish.count).toBe('0 of 1')
  })
})

describe('moduleView: the other states', () => {
  it('pre-test sat, nothing else: "Start the first lesson", rows open, the first open item current', () => {
    const v = view(0, facts({ preTaken: true }))
    expect(v.state).toBe('pre-done')
    expect(v.action.label).toBe('Start the first lesson')
    expect(v.action.variant).toBe('primary')
    expect(v.action.to).toBe(firstReading(0).route)
    expect(rows(v).filter(r => r.state === 'locked')).toHaveLength(0)
    expect(rows(v).find(r => r.key === 'pre')!.meta).toBe('Test • Done')
    expect(rows(v).filter(r => r.current).map(r => r.to)).toEqual([firstReading(0).route])
  })

  it('in progress: "Continue" to the first item not done, which is also the current row', () => {
    const first = firstReading(0)
    const v = view(0, facts({ preTaken: true, itemsDone: { [first.key]: 'x' } }))
    expect(v.state).toBe('in-progress')
    expect(v.action.label).toBe('Continue')
    expect(v.words).toMatch(/^2 of \d+ items done • about \d+ min left$/)
    const current = rows(v).filter(r => r.current)
    expect(current).toHaveLength(1)
    expect(current[0]!.to).toBe(v.action.to)
    expect(current[0]!.state).toBe('todo')
  })

  it('every counted item done: "Complete", every tick done, a secondary "Review the module", no next box and no primary', () => {
    const v = view(0, doneAll(0))
    expect(v.state).toBe('complete')
    expect(v.words).toBe('Complete')
    expect(v.ticks.every(t => t.state === 'done')).toBe(true)
    expect(v.next).toBeNull()
    expect(v.action.variant).toBe('secondary')
    expect(v.action.label).toBe('Review the module')
    expect(v.action.to).toBe(firstReading(0).route)
    expect(rows(v).some(r => r.current)).toBe(false)
  })

  // Task 3.5. Module 1 has no bench task of its own, so the test above could not see this:
  // in a module that is the home of a task (m2, m4, m9), an unticked task is still "todo"
  // after every counted item is done, and the page offered a primary "Continue" to it with
  // the words saying "Complete". module.md: all counted items done means no primary at all.
  it('every module, every counted item done: complete, no next box, no current row, the secondary "Review the module", even with its bench tasks unticked', () => {
    MODULES.forEach((m, i) => {
      const v = view(i, doneAll(i))
      expect(v.state, m.id).toBe('complete')
      expect(v.words, m.id).toBe('Complete')
      expect(v.next, m.id).toBeNull()
      expect(v.action, m.id).toEqual({ label: 'Review the module', to: firstReading(i).route, variant: 'secondary' })
      expect(rows(v).filter(r => r.current).map(r => r.key), m.id).toEqual([])
    })
    // The task rows stay where they were: open links in "Finish the module".
    const tasks = rows(view(1, doneAll(1))).filter(r => r.kind === 'task')
    expect(tasks.map(r => r.state)).toEqual(['todo', 'todo'])
  })

  it('a ticked bench task does not by itself start a module', () => {
    const task = outlineOf(1).flatMap(s => s.items).find(x => x.kind === 'task')!
    const v = view(1, facts({ itemsDone: { [task.key]: 'x' } }))
    expect(v.state).toBe('not-started')
    expect(v.action.label).toBe('Start the pre-test')
  })

  it('a row is never reordered by its state', () => {
    const o = outlineOf(0).flatMap(s => s.items).map(i => i.key)
    expect(rows(view(0, NONE)).map(r => r.key)).toEqual(o)
    expect(rows(view(0, doneAll(0))).map(r => r.key)).toEqual(o)
    expect(rows(view(0, facts({ preTaken: true }))).map(r => r.key)).toEqual(o)
  })
})

describe('moduleView: sections and counts', () => {
  it('counts "d of t" over the counted items of each section, and the section counts add up to the progress', () => {
    const first = firstReading(0)
    const v = view(0, facts({ preTaken: true, itemsDone: { [first.key]: 'x' } }))
    expect(v.sections[0]!.count).toBe('1 of 1')
    let d = 0
    let t = 0
    for (const s of v.sections) {
      if (s.count === null) continue
      const [a, b] = s.count.split(' of ').map(Number)
      d += a!
      t += b!
    }
    expect([d, t]).toEqual([v.progress.done, v.progress.total])
    expect(v.progress.done).toBe(2)
  })

  it('has one section per outcome plus the two ends, with the number, week and title of the module', () => {
    const v = view(3, NONE)
    expect(v.sections).toHaveLength(MODULES[3]!.outcomes.length + 2)
    expect(v.number).toBe(4)
    expect(v.week).toBe(MODULES[3]!.week)
    expect(v.title).toBe(MODULES[3]!.title)
  })

  it('prints a competency under an outcome only as the Budget of Work wording of this module', () => {
    for (let i = 0; i < MODULES.length; i++) {
      for (const s of view(i, NONE).sections) {
        if (s.competency !== undefined) expect(MODULES[i]!.competencies).toContain(s.competency)
      }
    }
  })
})

describe('moduleView: "This module prepares you for"', () => {
  it('Module 1 lists Tasks 1 and 2 with the module they live in; Module 2 lists none', () => {
    const v = view(0, NONE)
    expect(v.prepares.map(p => p.id)).toEqual(['t1', 't2'])
    for (const p of v.prepares) {
      expect(p.to).toBe(`/tasks/${p.id}`)
      expect(p.meta).toMatch(/^Bench task • (Individual|Group) • in Module 2$/)
    }
    expect(view(1, NONE).prepares).toEqual([])
  })

  it('is not changed by what the student has done', () => {
    expect(view(0, doneAll(0)).prepares.map(p => p.id)).toEqual(['t1', 't2'])
  })
})

// Task 3.5 (design-system.md 14, "the scale in all five places" looks the same): the module
// page's scale and the module's row on Home were drawn by two different helpers, and they
// disagreed on a module not yet started (a blue tick on one, none on the other).
describe('the module page scale agrees with Home', () => {
  const all = (f: (i: number) => ModuleFacts) =>
    MODULES.map((module, i) => ({ module, outline: outlineOf(i), facts: f(i) }))
  const cases: [string, (i: number) => ModuleFacts][] = [
    ['nothing done', () => NONE],
    ['pre-test only', () => facts({ preTaken: true })],
    ['pre-test and one reading', i => facts({ preTaken: true, itemsDone: { [firstReading(i).key]: 'x' } })],
    ['everything done', doneAll],
  ]
  for (const [name, f] of cases) {
    it(`draws the same ticks on both screens: ${name}`, () => {
      const home = homeView(all(f), false)!
      MODULES.forEach((m, i) => {
        expect(view(i, f(i)).ticks, m.id).toEqual(home.rows[i]!.ticks)
      })
    })
  }
})
