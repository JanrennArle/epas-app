import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { homeView, moduleOutline, type ModuleFacts } from '../src/lib/course'

/**
 * Task 3.3: what Home draws, decided in the engine (screens/home.md "States").
 * The five page states, the three row states, and the rule that the lead card's
 * words, its ticks and its numbers all agree.
 */

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const facts = (f: Partial<ModuleFacts>): ModuleFacts => ({ ...NONE, ...f })

const mods = MODULES
const outlines = mods.map(m => moduleOutline(m, TASKS, bankFor(m.id, 'A').length))
const itemsOf = (i: number) => outlines[i]!.flatMap(s => s.items)

/** Every counted item of module i done. */
const doneAll = (i: number): ModuleFacts => ({
  preTaken: true,
  postTaken: true,
  completedOutcomes: mods[i]!.outcomes.map(o => o.id),
  itemsDone: Object.fromEntries(itemsOf(i).filter(x => x.kind === 'reading' || x.kind === 'lab').map(x => [x.key, 'x'])),
})
/** The pre-test and the first reading of module i. */
const begun = (i: number): ModuleFacts => {
  const first = itemsOf(i).find(x => x.kind === 'reading')!
  return facts({ preTaken: true, itemsDone: { [first.key]: 'x' } })
}

const build = (f: ModuleFacts[]) => mods.map((module, i) => ({ module, outline: outlines[i]!, facts: f[i] ?? NONE }))
const view = (f: ModuleFacts[], survey = false) => homeView(build(f), survey)!

describe('homeView: the five page states', () => {
  it('first run: "Start your course", Module 1, the pre-test, "Start"', () => {
    const v = view([])
    expect(v.state).toBe('first-run')
    expect(v.heading).toBe('Start your course')
    expect(v.lead.moduleId).toBe('m1')
    expect(v.lead.next?.title).toBe('Pre-test')
    expect(v.lead.next?.meta).toBe(`Next • Test • ${bankFor('m1', 'A').length} questions`)
    expect(v.lead.next?.to).toBe('/m/m1/test/pre')
    expect(v.lead.action).toEqual({ label: 'Start', to: '/m/m1/test/pre' })
    expect(v.lead.words.startsWith('Not started')).toBe(true)
  })

  it('in progress: "Pick up where you left off", the started module, "Continue" at its first open item', () => {
    const v = view([begun(0)])
    expect(v.state).toBe('in-progress')
    expect(v.heading).toBe('Pick up where you left off')
    expect(v.lead.moduleId).toBe('m1')
    expect(v.lead.action.label).toBe('Continue')
    expect(v.lead.action.to).toBe(v.lead.next?.to)
    expect(v.lead.next?.meta.startsWith('Next • ')).toBe(true)
    expect(v.lead.action.to).not.toBe('/m/m1/test/pre')
  })

  it('in progress with the next item locked: names the pre-test, "Take the pre-test"', () => {
    const v = view([facts({ completedOutcomes: [mods[0]!.outcomes[0]!.id] })])
    expect(v.state).toBe('in-progress')
    expect(v.lead.next?.title).toBe('Pre-test')
    expect(v.lead.action).toEqual({ label: 'Take the pre-test', to: '/m/m1/test/pre' })
  })

  it('between modules: the next module, "Not started", "Start" at its pre-test', () => {
    const v = view([doneAll(0)])
    expect(v.state).toBe('next-module')
    expect(v.heading).toBe('Pick up where you left off')
    expect(v.lead.moduleId).toBe('m2')
    expect(v.lead.number).toBe(2)
    expect(v.lead.words.startsWith('Not started')).toBe(true)
    expect(v.lead.action).toEqual({ label: 'Start', to: '/m/m2/test/pre' })
  })

  it('everything complete: "Course complete", the words say so, no Next box', () => {
    const v = view(mods.map((_, i) => doneAll(i)))
    expect(v.state).toBe('complete')
    expect(v.heading).toBe('Course complete')
    expect(v.lead.words).toBe(`All ${mods.length} modules complete`)
    expect(v.lead.next).toBeNull()
  })

  it('everything complete: Evaluate the app while the survey is unanswered, else See your progress', () => {
    const all = mods.map((_, i) => doneAll(i))
    expect(view(all, false).lead.action).toEqual({ label: 'Evaluate the app', to: '/evaluate' })
    expect(view(all, true).lead.action).toEqual({ label: 'See your progress', to: '/progress' })
  })

  it('the survey only matters when the course is complete', () => {
    expect(view([], true).lead.action.label).toBe('Start')
    expect(view([begun(0)], true).lead.action.label).toBe('Continue')
  })

  it('an empty course draws nothing and does not throw', () => {
    expect(homeView([], false)).toBeNull()
  })
})

describe('homeView: the lead card tells one story', () => {
  it('the words carry the same done and total as the progress and the ticks', () => {
    const v = view([begun(0)])
    const { progress, ticks, words } = v.lead
    expect(words.startsWith(`${progress.done} of ${progress.total} items done`)).toBe(true)
    expect(ticks.length).toBe(progress.total)
    expect(ticks.filter(t => t.state === 'done').length).toBe(progress.done)
    expect(progress.done).toBe(2)
  })

  it('minutes are named while there are some left', () => {
    const v = view([begun(0)])
    expect(v.lead.progress.minutesLeft).toBeGreaterThan(0)
    expect(v.lead.words).toBe(`2 of ${v.lead.progress.total} items done • about ${v.lead.progress.minutesLeft} min left`)
  })

  it('a module nothing is done in has no blue tick, in the card or in its row', () => {
    const v = view([])
    expect(v.lead.ticks.some(t => t.state === 'current')).toBe(false)
    for (const r of v.rows) expect(r.ticks.some(t => t.state === 'current')).toBe(false)
  })

  it('one item done is already in progress: the pre-test alone gives the card a blue tick', () => {
    const v = view([facts({ preTaken: true })])
    expect(v.state).toBe('in-progress')
    expect(v.lead.progress.done).toBe(1)
    expect(v.lead.ticks.filter(t => t.state === 'current').length).toBe(1)
    expect(v.rows[0]!.ticks.filter(t => t.state === 'current').length).toBe(1)
  })

  it('a module in progress has exactly one blue tick', () => {
    const v = view([begun(0)])
    expect(v.lead.ticks.filter(t => t.state === 'current').length).toBe(1)
    expect(v.rows[0]!.ticks.filter(t => t.state === 'current').length).toBe(1)
  })
})

describe('homeView: the nine rows', () => {
  it('are in course order, numbered 1 to 9, each to its module page', () => {
    const v = view([])
    expect(v.rows.map(r => r.moduleId)).toEqual(mods.map(m => m.id))
    expect(v.rows.map(r => r.number)).toEqual(mods.map((_, i) => i + 1))
    expect(v.rows.map(r => r.to)).toEqual(mods.map(m => `/m/${m.id}`))
  })

  it('not started: "Week n • t items • Not started", every tick short', () => {
    const v = view([])
    const r = v.rows[1]!
    expect(r.state).toBe('not-started')
    expect(r.meta).toBe(`${mods[1]!.week} • ${r.progress.total} items • Not started`)
    expect(r.ticks.length).toBe(r.progress.total)
    expect(r.ticks.every(t => t.state === 'todo')).toBe(true)
  })

  it('in progress: "Week n • d of t items done", done ticks long, the next one blue', () => {
    const v = view([begun(0)])
    const r = v.rows[0]!
    expect(r.state).toBe('in-progress')
    expect(r.meta).toBe(`${mods[0]!.week} • 2 of ${r.progress.total} items done`)
    expect(r.ticks.filter(t => t.state === 'done').length).toBe(2)
    expect(r.ticks[2]!.state).toBe('current')
  })

  it('complete: "Week n • Complete", every tick done', () => {
    const v = view([doneAll(0)])
    const r = v.rows[0]!
    expect(r.state).toBe('complete')
    expect(r.meta).toBe(`${mods[0]!.week} • Complete`)
    expect(r.ticks.every(t => t.state === 'done')).toBe(true)
    expect(r.progress.done).toBe(r.progress.total)
  })

  it('every row has one tick per counted item of its module, and one long tick per item done', () => {
    const v = view([doneAll(0), begun(1)])
    v.rows.forEach((r, i) => {
      expect(r.ticks.length).toBe(itemsOf(i).filter(x => x.counts).length)
      expect(r.ticks.filter(t => t.state === 'done').length).toBe(r.progress.done)
    })
  })

  it('"n started" counts modules with work done, complete ones included, and no others', () => {
    expect(view([]).started).toBe(0)
    expect(view([begun(0)]).started).toBe(1)
    expect(view([doneAll(0), begun(1)]).started).toBe(2)
    // a ticked bench task alone does not start a module
    expect(view([NONE, facts({ itemsDone: { 'task/t1': 'x' } })]).started).toBe(0)
  })

  it('a row is never locked: a module before its pre-test still goes to its page', () => {
    for (const r of view([]).rows) expect(r.to).toBe(`/m/${r.moduleId}`)
  })

  it('says "1 item", not "1 items"', () => {
    const one = [{
      module: { ...mods[0]!, outcomes: [] },
      outline: [{
        id: 'start',
        name: 'Get started',
        items: [{ key: 'pre', kind: 'pretest' as const, title: 'Pre-test', meta: 'Test', minutes: null, counts: true, route: '/m/m1/test/pre' }],
      }],
      facts: NONE,
    }]
    expect(homeView(one, false)!.rows[0]!.meta).toBe(`${mods[0]!.week} • 1 item • Not started`)
  })
})

describe('homeView: nothing a student reads carries an answer or a dash', () => {
  it('the Next box names an authored item and its kind, and no string holds an em or en dash', () => {
    const states = [view([]), view([begun(0)]), view([doneAll(0)]), view([facts({ completedOutcomes: ['lo1'] })])]
    for (const v of states) {
      const text = [v.heading, v.lead.words, v.lead.action.label, ...v.rows.map(r => r.meta)]
      if (v.lead.next) {
        expect(v.lead.next.meta).toMatch(/^Next • (Test|Reading|Lab|Practice quiz|Bench task)/)
        text.push(v.lead.next.title, v.lead.next.meta)
      }
      expect(text.join(' ')).not.toMatch(/[–—]/)
    }
  })
})
