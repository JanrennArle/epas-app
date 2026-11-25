import { describe, expect, it } from 'vitest'
import {
  continueTarget,
  estimateMinutes,
  findItem,
  labName,
  firstOpenItem,
  itemState,
  moduleOutline,
  moduleProgress,
  nextItem,
  outcomeEntry,
  outcomeItem,
  outcomeItems,
  preparesFor,
  prevItem,
  proseWords,
  scaleTicks,
  taskItem,
  type CourseItem,
  type CourseSection,
  type ModuleFacts,
} from '../src/lib/course'
import type { LabItem, Module, PerformanceTask, QuizItem, ReadingItem } from '../src/lib/types'
import { MODULES } from '../src/content'
import { TASKS } from '../src/content/tasks'

// ---------------------------------------------------------------------------
// Fixtures. Small and fixed, so every count below can be checked by hand.
// ---------------------------------------------------------------------------

const tf = (id: string): QuizItem => ({ kind: 'truefalse', id, competency: 'C', stem: 'S', answer: true, rationale: 'R' })

/** Ten words, exactly. */
const TEN = 'one two three four five six seven eight nine ten'

/**
 * A module of several outcomes: lo1 one reading, lo2 a reading and a lab, lo3 two readings and three
 * labs. Its item ids are the ones the multi derivation gave the same content before 6.10 deleted it,
 * so every key-based test below still means what it meant.
 */
const lab = (id: string, simId: string, title: string, minutes: number, config?: Record<string, unknown>): LabItem =>
  ({ kind: 'lab', id, title, minutes, simId, ...(config ? { config } : {}), brief: 'B' })
const plain = (id: string, title: string, blocks: ReadingItem['blocks']): ReadingItem =>
  ({ kind: 'reading', id, title, learn: [], blocks, summary: [] })

const multi: Module = {
  id: 'mx',
  week: 'Week 1',
  title: 'Several outcomes',
  tint: 'm1',
  competencies: ['First outcome.', 'Second outcome', 'Third outcome.'],
  outcomes: [
    {
      id: 'lo1',
      title: 'First outcome',
      items: [plain('l1', 'Lesson one', [{ kind: 'text', md: TEN }])],
      quiz: [tf('a1'), tf('a2')],
    },
    {
      id: 'lo2',
      title: 'Second outcome',
      items: [
        plain('l1', 'Lesson two', [{ kind: 'text', md: 'before' }, { kind: 'note', md: 'after' }]),
        lab('l1-lab1', 'psu', 'Power supply lab', 8),
      ],
      quiz: [tf('b1'), tf('b2'), tf('b3')],
    },
    {
      id: 'lo3',
      title: 'Third outcome',
      items: [
        plain('l1', 'Lesson three', [{ kind: 'text', md: 'middle' }, { kind: 'safety', md: 'last' }]),
        lab('l1-lab1', 'multimeter', 'Multimeter lab', 15, { preset: 'identify' }),
        lab('l1-lab2', 'match', 'Activity', 5, { activity: 'x' }),
        plain('l2', 'Lesson four', []),
        lab('l2-lab1', 'troubleshoot', 'Fault finding lab', 10, { scenario: 's' }),
      ],
      quiz: [tf('c1')],
    },
  ],
}

const r1: ReadingItem = { kind: 'reading', id: 'r1', title: 'Reading one', learn: ['a', 'b'], blocks: [{ kind: 'text', md: TEN }], summary: ['x', 'y', 'z'] }
const r2: ReadingItem = { kind: 'reading', id: 'r2', title: 'Reading two', learn: ['a', 'b'], blocks: [{ kind: 'text', md: TEN }], summary: ['x', 'y', 'z'], minutes: 6 }

/** A module in the new shape: one outcome with two readings and a lab, with a `name`. */
const fresh: Module = {
  id: 'my',
  week: 'Week 2',
  title: 'New module',
  tint: 'm2',
  competencies: ['Do the thing.'],
  outcomes: [{
    id: 'lo1',
    title: 'Do the thing',
    name: 'Doing the thing',
    items: [r1, r2, { kind: 'lab', id: 'lab1', title: 'Thing lab', minutes: 12, simId: 'pcb', brief: 'Lay it out.' }],
    quiz: [tf('d1'), tf('d2'), tf('d3')],
  }],
}

const task = (id: string, modules: string[], kind: 'individual' | 'group' = 'individual'): PerformanceTask => ({
  id, kind, title: `Task ${id}`, brief: 'B', modules, safety: [], steps: [], rubric: [],
})

const TASKS_X = [task('ta', ['mw', 'mx']), task('tb', ['mx'], 'group'), task('tc', ['mx', 'my']), task('td', [])]

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const facts = (f: Partial<ModuleFacts>): ModuleFacts => ({ ...NONE, ...f })

const keys = (outline: CourseSection[]) => outline.flatMap(s => s.items.map(i => i.key))
const item = (outline: CourseSection[], key: string): CourseItem => {
  const found = findItem(outline, key)
  if (!found) throw new Error(`no item ${key}`)
  return found
}

const multiOutline = moduleOutline(multi, TASKS_X, 3)
const freshOutline = moduleOutline(fresh, TASKS_X, 1)

// ---------------------------------------------------------------------------

describe('moduleOutline: order of sections and items', () => {
  it('runs Get started, one section per outcome in order, then Finish the module', () => {
    expect(multiOutline.map(s => s.id)).toEqual(['start', 'lo1', 'lo2', 'lo3', 'finish'])
    expect(multiOutline.map(s => s.name)).toEqual(['Get started', 'First outcome', 'Second outcome', 'Third outcome', 'Finish the module'])
  })

  it('puts the pre-test alone first, each outcome its items then its quiz, then tasks, then the post-test', () => {
    expect(keys(multiOutline)).toEqual([
      'pre',
      'lo1/l1', 'lo1/quiz',
      'lo2/l1', 'lo2/l1-lab1', 'lo2/quiz',
      'lo3/l1', 'lo3/l1-lab1', 'lo3/l1-lab2', 'lo3/l2', 'lo3/l2-lab1', 'lo3/quiz',
      'task/ta', 'task/tb', 'post',
    ])
    expect(multiOutline.flatMap(s => s.items.map(i => i.kind))).toEqual([
      'pretest', 'reading', 'quiz', 'reading', 'lab', 'quiz',
      'reading', 'lab', 'lab', 'reading', 'lab', 'quiz', 'task', 'task', 'posttest',
    ])
  })

  it('titles and metas say the same thing on every surface', () => {
    expect(item(multiOutline, 'pre')).toMatchObject({ title: 'Pre-test', meta: 'Test • 3 questions', minutes: null, counts: true })
    expect(item(multiOutline, 'post')).toMatchObject({ title: 'Post-test', meta: 'Test • 3 questions', minutes: null, counts: true })
    expect(item(freshOutline, 'pre').meta).toBe('Test • 1 question')
    expect(item(multiOutline, 'lo2/quiz')).toMatchObject({ title: 'Practice quiz', meta: 'Practice quiz • 3 questions', minutes: 5, counts: true, outcomeId: 'lo2' })
    expect(item(multiOutline, 'lo3/quiz')).toMatchObject({ meta: 'Practice quiz • 1 question', minutes: 2 })
    expect(item(multiOutline, 'lo1/quiz').minutes).toBe(3)
    expect(item(multiOutline, 'task/ta')).toMatchObject({ title: 'Task ta', meta: 'Bench task • Individual', minutes: null, counts: false })
    expect(item(multiOutline, 'task/tb').meta).toBe('Bench task • Group')
    expect(item(freshOutline, 'lo1/r1')).toMatchObject({ title: 'Reading one', meta: 'Reading • 2 min', minutes: 2, counts: true, outcomeId: 'lo1' })
    expect(item(freshOutline, 'lo1/r2')).toMatchObject({ meta: 'Reading • 6 min', minutes: 6 })
    expect(item(freshOutline, 'lo1/lab1')).toMatchObject({ kind: 'lab', title: 'Thing lab', meta: 'Lab • 12 min', minutes: 12, counts: true })
  })

  it('takes the competency only where the outcome title matches a module competency, with or without its full stop', () => {
    expect(multiOutline.map(s => s.competency)).toEqual([undefined, 'First outcome.', 'Second outcome', 'Third outcome.', undefined])
    const odd = moduleOutline({ ...multi, competencies: ['Something else entirely.'] }, [], 3)
    expect(odd.map(s => s.competency)).toEqual([undefined, undefined, undefined, undefined, undefined])
  })

  it('is deterministic and does not change the module', () => {
    const before = JSON.stringify(multi)
    expect(moduleOutline(multi, TASKS_X, 3)).toEqual(moduleOutline(multi, TASKS_X, 3))
    expect(JSON.stringify(multi)).toBe(before)
  })
})

describe('outcomeItems', () => {
  it("returns every outcome's authored items as they are, in order", () => {
    for (const m of [multi, ...MODULES]) {
      for (const o of m.outcomes) expect(outcomeItems(o)).toBe(o.items)
    }
    expect(outcomeItems(multi.outcomes[2]!).map(i => i.id)).toEqual(['l1', 'l1-lab1', 'l1-lab2', 'l2', 'l2-lab1'])
  })

  it('an outcome with no items gives just its quiz', () => {
    expect(outcomeItems({ id: 'o', title: 't', items: [], quiz: [] })).toEqual([])
    const m: Module = { ...fresh, outcomes: [{ id: 'lo1', title: 'Bare', items: [], quiz: [tf('e1')] }] }
    expect(keys(moduleOutline(m, [], 1))).toEqual(['pre', 'lo1/quiz', 'post'])
  })

  it('ids are stable: an item added later does not renumber an earlier one', () => {
    const grown: Module = {
      ...multi,
      outcomes: multi.outcomes.map(o => o.id !== 'lo3' ? o : { ...o, items: [...o.items, plain('l3', 'Added', [])] }),
    }
    const before = keys(multiOutline)
    const after = keys(moduleOutline(grown, TASKS_X, 3))
    expect(after.filter(k => before.includes(k))).toEqual(before)
    expect(after.filter(k => !before.includes(k))).toEqual(['lo3/l3'])
  })
})

describe("labName: the lab frame's head", () => {
  it('names each simulation by its kind, and an unknown one plainly', () => {
    expect(labName('multimeter')).toBe('Multimeter lab')
    expect(labName('psu')).toBe('Power supply lab')
    expect(labName('troubleshoot')).toBe('Fault finding lab')
    for (const s of ['match', 'hotspot', 'sequence']) expect(labName(s)).toBe('Activity')
    expect(labName('workbench')).toBe('3D Workbench')
    expect(labName('pcb')).toBe('PCB layout lab')
    expect(labName('no-such-sim')).toBe('Lab')
  })

  it('a simId named like an Object prototype member gets the plain name, never undefined', () => {
    // Phase 2 review: a plain lookup of 'constructor' returns Object's constructor.
    for (const s of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect(labName(s), s).toBe('Lab')
  })
})

describe('moduleOutline: a new-format outcome', () => {
  it('uses the authored items as they are, and the section takes the short name', () => {
    expect(outcomeItems(fresh.outcomes[0]!)).toBe(fresh.outcomes[0]!.items)
    expect(freshOutline[1]).toMatchObject({ id: 'lo1', name: 'Doing the thing', competency: 'Do the thing.' })
    expect(freshOutline[1]!.items.map(i => i.key)).toEqual(['lo1/r1', 'lo1/r2', 'lo1/lab1', 'lo1/quiz'])
  })
})

describe('moduleOutline: keys and routes', () => {
  const ROUTE = /^\/m\/[a-z0-9]+\/(test\/(pre|post)|lo\/[a-z0-9]+\/[a-z0-9-]+|task\/[a-z0-9]+)$/

  const all = [
    { m: multi, outline: multiOutline },
    { m: fresh, outline: freshOutline },
    ...MODULES.map(m => ({ m, outline: moduleOutline(m, TASKS, 3) })),
  ]

  it('every key is unique within its module', () => {
    for (const { outline } of all) {
      const k = keys(outline)
      expect(new Set(k).size).toBe(k.length)
    }
  })

  it('every route is well formed and agrees with its key', () => {
    for (const { m, outline } of all) {
      for (const i of outline.flatMap(s => s.items)) {
        expect(i.route).toMatch(ROUTE)
        const want =
          i.kind === 'pretest' ? `/m/${m.id}/test/pre`
          : i.kind === 'posttest' ? `/m/${m.id}/test/post`
          : i.kind === 'task' ? `/m/${m.id}/${i.key}`
          : `/m/${m.id}/lo/${i.key}`
        expect(i.route).toBe(want)
      }
    }
  })

  it('keys follow the table: pre, post, <outcome>/<item>, <outcome>/quiz, task/<id>', () => {
    for (const { m, outline } of all) {
      for (const s of outline) {
        for (const i of s.items) {
          if (i.kind === 'pretest') expect(i.key).toBe('pre')
          else if (i.kind === 'posttest') expect(i.key).toBe('post')
          else if (i.kind === 'task') expect(i.key).toMatch(/^task\/t?[a-z0-9]+$/)
          else {
            expect(i.outcomeId).toBe(s.id)
            expect(m.outcomes.map(o => o.id)).toContain(s.id)
            expect(i.key.startsWith(`${s.id}/`)).toBe(true)
            expect(i.key === `${s.id}/quiz`).toBe(i.kind === 'quiz')
          }
        }
      }
    }
  })

  it('every real module has a pre-test first and a post-test last, and every outcome a quiz', () => {
    for (const m of MODULES) {
      const outline = moduleOutline(m, TASKS, 3)
      const flat = outline.flatMap(s => s.items)
      expect(flat[0]!.key).toBe('pre')
      expect(flat[flat.length - 1]!.key).toBe('post')
      for (const o of m.outcomes) expect(flat.some(i => i.key === `${o.id}/quiz`)).toBe(true)
    }
  })
})

describe('task placement', () => {
  const placed = (moduleId: string) => {
    const m = MODULES.find(x => x.id === moduleId)
    if (!m) throw new Error(moduleId)
    return moduleOutline(m, TASKS, 3).flatMap(s => s.items).filter(i => i.kind === 'task').map(i => i.key)
  }

  it('puts each of the eight tasks in the last module of its list', () => {
    expect(placed('m1')).toEqual([])
    expect(placed('m2')).toEqual(['task/t1', 'task/t2'])
    expect(placed('m3')).toEqual([])
    expect(placed('m4')).toEqual(['task/t3', 'task/t4'])
    expect(placed('m5')).toEqual(['task/t5'])
    expect(placed('m6')).toEqual([])
    expect(placed('m7')).toEqual(['task/t6'])
    expect(placed('m8')).toEqual([])
    expect(placed('m9')).toEqual(['task/t7', 'task/t8'])
  })

  it('every task is placed exactly once across the course', () => {
    const all = MODULES.flatMap(m => placed(m.id)).sort()
    expect(all).toEqual(TASKS.map(t => `task/${t.id}`).sort())
  })

  it('tasks sit in Finish the module, before the post-test', () => {
    const m2 = MODULES.find(x => x.id === 'm2')!
    const finish = moduleOutline(m2, TASKS, 3).at(-1)!
    expect(finish.id).toBe('finish')
    expect(finish.items.map(i => i.key)).toEqual(['task/t1', 'task/t2', 'post'])
  })

  it('preparesFor names the tasks that list a module but live later', () => {
    const prep = (id: string) => preparesFor(MODULES.find(x => x.id === id)!, TASKS).map(t => t.id)
    expect(prep('m1')).toEqual(['t1', 't2'])
    expect(prep('m2')).toEqual([])
    expect(prep('m3')).toEqual(['t3'])
    expect(prep('m4')).toEqual(['t5'])
    expect(prep('m5')).toEqual([])
    expect(prep('m6')).toEqual(['t6'])
    expect(prep('m7')).toEqual([])
    expect(prep('m8')).toEqual(['t7'])
    expect(prep('m9')).toEqual([])
  })

  it('on fixtures: last module wins, a task with no modules is never placed', () => {
    expect(keys(multiOutline).filter(k => k.startsWith('task/'))).toEqual(['task/ta', 'task/tb'])
    expect(keys(freshOutline).filter(k => k.startsWith('task/'))).toEqual(['task/tc'])
    expect(preparesFor(multi, TASKS_X).map(t => t.id)).toEqual(['tc'])
    expect(preparesFor(fresh, TASKS_X)).toEqual([])
  })
})

describe('itemState: done and locked', () => {
  const o = multiOutline
  const pre = item(o, 'pre')
  const post = item(o, 'post')
  const reading = item(o, 'lo2/l1')
  const lab = item(o, 'lo2/l1-lab1')
  const quiz = item(o, 'lo2/quiz')
  const tsk = item(o, 'task/ta')

  it('pre-test: done by preTaken, never locked', () => {
    expect(itemState(pre, NONE)).toBe('todo')
    expect(itemState(pre, facts({ preTaken: true }))).toBe('done')
    expect(itemState(pre, facts({ postTaken: true }))).toBe('todo')
    expect(itemState(pre, facts({ itemsDone: { pre: 'x' } }))).toBe('todo')
  })

  it('post-test: done by postTaken, locked until the pre-test', () => {
    expect(itemState(post, NONE)).toBe('locked')
    expect(itemState(post, facts({ preTaken: true }))).toBe('todo')
    expect(itemState(post, facts({ preTaken: true, postTaken: true }))).toBe('done')
    expect(itemState(post, facts({ itemsDone: { post: 'x' } }))).toBe('locked')
  })

  it('reading and lab: done by itemsDone, locked before the pre-test', () => {
    for (const i of [reading, lab]) {
      expect(itemState(i, NONE)).toBe('locked')
      expect(itemState(i, facts({ preTaken: true }))).toBe('todo')
      expect(itemState(i, facts({ preTaken: true, itemsDone: { [i.key]: '2026-11-15T00:00:00Z' } }))).toBe('done')
      expect(itemState(i, facts({ preTaken: true, completedOutcomes: ['lo2'] }))).toBe('todo')
      expect(itemState(i, facts({ preTaken: true, itemsDone: { 'lo2/other': 'x' } }))).toBe('todo')
    }
  })

  it('practice quiz: done by completedOutcomes only, locked before the pre-test', () => {
    expect(itemState(quiz, NONE)).toBe('locked')
    expect(itemState(quiz, facts({ preTaken: true }))).toBe('todo')
    expect(itemState(quiz, facts({ preTaken: true, completedOutcomes: ['lo2'] }))).toBe('done')
    expect(itemState(quiz, facts({ preTaken: true, completedOutcomes: ['lo1', 'lo3'] }))).toBe('todo')
    expect(itemState(quiz, facts({ preTaken: true, itemsDone: { 'lo2/quiz': 'x' } }))).toBe('todo')
  })

  it('bench task: done by itemsDone, never locked', () => {
    expect(itemState(tsk, NONE)).toBe('todo')
    expect(itemState(tsk, facts({ itemsDone: { 'task/ta': 'x' } }))).toBe('done')
    expect(itemState(tsk, facts({ preTaken: true }))).toBe('todo')
  })

  it('done is never locked: every kind, done without a pre-test, is done', () => {
    expect(itemState(post, facts({ postTaken: true }))).toBe('done')
    expect(itemState(reading, facts({ itemsDone: { [reading.key]: 'x' } }))).toBe('done')
    expect(itemState(lab, facts({ itemsDone: { [lab.key]: 'x' } }))).toBe('done')
    expect(itemState(quiz, facts({ completedOutcomes: ['lo2'] }))).toBe('done')
    expect(itemState(tsk, facts({ itemsDone: { [tsk.key]: 'x' } }))).toBe('done')
  })

  it('a non-string or inherited itemsDone entry is not done', () => {
    const bad = { [reading.key]: 1 } as unknown as Record<string, string>
    expect(itemState(reading, facts({ preTaken: true, itemsDone: bad }))).toBe('todo')
    const proto = Object.create({ [reading.key]: 'x' }) as Record<string, string>
    expect(itemState(reading, facts({ preTaken: true, itemsDone: proto }))).toBe('todo')
  })
})

describe('moduleProgress', () => {
  it('counts every item but bench tasks', () => {
    // 15 items, 2 tasks: 13 count.
    expect(moduleProgress(multiOutline, NONE)).toMatchObject({ done: 0, total: 13, complete: false })
    expect(moduleProgress(freshOutline, NONE)).toMatchObject({ done: 0, total: 6, complete: false })
  })

  it('minutes left sums readings, labs and quizzes not done; tests and tasks add nothing', () => {
    // fresh: r1 2 + r2 6 + lab 12 + quiz ceil(3 * 1.5) = 5, so 25.
    expect(moduleProgress(freshOutline, NONE).minutesLeft).toBe(25)
    expect(moduleProgress(freshOutline, facts({ preTaken: true, itemsDone: { 'lo1/r2': 'x' } }))).toMatchObject({ done: 2, minutesLeft: 19 })
    expect(moduleProgress(freshOutline, facts({ preTaken: true, completedOutcomes: ['lo1'] }))).toMatchObject({ done: 2, minutesLeft: 20 })
  })

  it('a bench task marked done does not move the count', () => {
    const p = moduleProgress(multiOutline, facts({ itemsDone: { 'task/ta': 'x', 'task/tb': 'x' } }))
    expect(p).toMatchObject({ done: 0, total: 13, complete: false })
  })

  it('complete is done === total, and tasks are not needed for it', () => {
    const all = facts({
      preTaken: true, postTaken: true, completedOutcomes: ['lo1'],
      itemsDone: { 'lo1/r1': 'x', 'lo1/r2': 'x', 'lo1/lab1': 'x' },
    })
    expect(moduleProgress(freshOutline, all)).toEqual({ done: 6, total: 6, minutesLeft: 0, complete: true })
    const missing = { ...all, postTaken: false }
    expect(moduleProgress(freshOutline, missing)).toMatchObject({ done: 5, complete: false, minutesLeft: 0 })
  })

  it('ignores done marks that are not in the outline', () => {
    const p = moduleProgress(freshOutline, facts({ preTaken: true, completedOutcomes: ['lo9'], itemsDone: { 'lo1/r9': 'x', 'zz': 'x' } }))
    expect(p.done).toBe(1)
  })

  it('an empty outline is complete with nothing to do', () => {
    expect(moduleProgress([], NONE)).toEqual({ done: 0, total: 0, minutesLeft: 0, complete: true })
  })
})

describe('scaleTicks', () => {
  it('one tick per counted item, in outline order, with a mark at each section start', () => {
    const t = scaleTicks(freshOutline, NONE)
    // start: pre | lo1: r1 r2 lab1 quiz | finish: post (task tc has no tick)
    expect(t.map(x => x.sectionStart)).toEqual([true, true, false, false, false, true])
    expect(t.map(x => x.state)).toEqual(['current', 'todo', 'todo', 'todo', 'todo', 'todo'])
  })

  it('done ticks are done and the blue tick is the first counted item not done, even past a gap', () => {
    const t = scaleTicks(freshOutline, facts({ preTaken: true, itemsDone: { 'lo1/r2': 'x' } }))
    expect(t.map(x => x.state)).toEqual(['done', 'current', 'done', 'todo', 'todo', 'todo'])
  })

  it('a finished module has no current tick', () => {
    const all = facts({ preTaken: true, postTaken: true, completedOutcomes: ['lo1'], itemsDone: { 'lo1/r1': 'x', 'lo1/r2': 'x', 'lo1/lab1': 'x' } })
    expect(scaleTicks(freshOutline, all).every(x => x.state === 'done')).toBe(true)
  })

  it('agrees with moduleProgress on every module', () => {
    for (const m of MODULES) {
      const outline = moduleOutline(m, TASKS, 3)
      const f = facts({ preTaken: true, completedOutcomes: [m.outcomes[0]!.id] })
      const t = scaleTicks(outline, f)
      const p = moduleProgress(outline, f)
      expect(t.length).toBe(p.total)
      expect(t.filter(x => x.state === 'done').length).toBe(p.done)
      expect(t.filter(x => x.state === 'current').length).toBe(p.complete ? 0 : 1)
      expect(t.filter(x => x.sectionStart).length).toBe(outline.length)
    }
  })
})

describe('nextItem and prevItem', () => {
  it('step through every item, across sections, and stop at both ends', () => {
    const k = keys(multiOutline)
    expect(prevItem(multiOutline, 'pre')).toBeNull()
    expect(nextItem(multiOutline, 'post')).toBeNull()
    for (let i = 0; i < k.length - 1; i++) {
      expect(nextItem(multiOutline, k[i]!)?.key).toBe(k[i + 1])
      expect(prevItem(multiOutline, k[i + 1]!)?.key).toBe(k[i])
    }
  })

  it('cross a section boundary', () => {
    expect(nextItem(multiOutline, 'pre')?.key).toBe('lo1/l1')
    expect(nextItem(multiOutline, 'lo1/quiz')?.key).toBe('lo2/l1')
    expect(prevItem(multiOutline, 'lo2/l1')?.key).toBe('lo1/quiz')
    expect(nextItem(multiOutline, 'lo3/quiz')?.key).toBe('task/ta')
    expect(prevItem(multiOutline, 'post')?.key).toBe('task/tb')
  })

  it('an unknown key returns null and never throws', () => {
    for (const bad of ['', 'nope', 'lo9/r1', 'task/zz', '__proto__', 'constructor']) {
      expect(nextItem(multiOutline, bad)).toBeNull()
      expect(prevItem(multiOutline, bad)).toBeNull()
      expect(findItem(multiOutline, bad)).toBeNull()
    }
    expect(nextItem([], 'pre')).toBeNull()
    expect(prevItem([], 'pre')).toBeNull()
  })
})

describe('firstOpenItem', () => {
  it('is the pre-test on fresh data', () => {
    expect(firstOpenItem(multiOutline, NONE)?.key).toBe('pre')
  })

  it('is the first lesson once the pre-test is in', () => {
    expect(firstOpenItem(multiOutline, facts({ preTaken: true }))?.key).toBe('lo1/l1')
  })

  it('skips what is done and stops at the first gap', () => {
    const f = facts({ preTaken: true, itemsDone: { 'lo1/l1': 'x', 'lo2/l1': 'x' }, completedOutcomes: ['lo1'] })
    expect(firstOpenItem(multiOutline, f)?.key).toBe('lo2/l1-lab1')
  })

  it('never returns a locked item: with old progress and no pre-test it is the pre-test', () => {
    const f = facts({ completedOutcomes: ['lo1', 'lo2'], itemsDone: { 'lo1/l1': 'x' } })
    expect(firstOpenItem(multiOutline, f)?.key).toBe('pre')
    // On a real outline the pre-test is always first, so "first not done" and "first open" agree there.
    // Without it, the contract still holds: skip locked rows to the first one that opens.
    expect(firstOpenItem(multiOutline.slice(1), NONE)?.key).toBe('task/ta')
  })

  it('reaches bench tasks in their place, then the post-test', () => {
    const counted = {
      preTaken: true, postTaken: false, completedOutcomes: ['lo1', 'lo2', 'lo3'],
      itemsDone: Object.fromEntries(keys(multiOutline).filter(k => /\/l\d/.test(k)).map(k => [k, 'x'])),
    }
    expect(firstOpenItem(multiOutline, counted)?.key).toBe('task/ta')
    expect(firstOpenItem(multiOutline, { ...counted, itemsDone: { ...counted.itemsDone, 'task/ta': 'x', 'task/tb': 'x' } })?.key).toBe('post')
  })

  it('is null when every item is done', () => {
    const all = facts({ preTaken: true, postTaken: true, completedOutcomes: ['lo1'], itemsDone: { 'lo1/r1': 'x', 'lo1/r2': 'x', 'lo1/lab1': 'x', 'task/tc': 'x' } })
    expect(firstOpenItem(freshOutline, all)).toBeNull()
    expect(firstOpenItem([], NONE)).toBeNull()
  })
})

describe('outcomeEntry: where /m/:moduleId/lo/:outcomeId redirects', () => {
  const pre = facts({ preTaken: true })

  it("is the outcome's first item on fresh data, locked or not, so the player decides the lock", () => {
    expect(outcomeEntry(multiOutline, 'lo1', NONE)?.key).toBe('lo1/l1')
    expect(outcomeEntry(multiOutline, 'lo3', pre)?.key).toBe('lo3/l1')
    expect(outcomeEntry(freshOutline, 'lo1', NONE)?.key).toBe('lo1/r1')
  })

  it('is the first item of that outcome that is not done, in outline order', () => {
    expect(outcomeEntry(multiOutline, 'lo2', facts({ preTaken: true, itemsDone: { 'lo2/l1': 'x' } }))?.key).toBe('lo2/l1-lab1')
    const most = facts({ preTaken: true, itemsDone: { 'lo3/l1': 'x', 'lo3/l1-lab1': 'x', 'lo3/l1-lab2': 'x', 'lo3/l2': 'x', 'lo3/l2-lab1': 'x' } })
    expect(outcomeEntry(multiOutline, 'lo3', most)?.key).toBe('lo3/quiz')
    // A gap behind a done item is found, not skipped.
    expect(outcomeEntry(multiOutline, 'lo3', facts({ preTaken: true, itemsDone: { 'lo3/l1': 'x', 'lo3/l1-lab2': 'x' } }))?.key).toBe('lo3/l1-lab1')
  })

  it('only looks inside that outcome: done items elsewhere, and later outcomes, do not move it', () => {
    const f = facts({ preTaken: true, itemsDone: { 'lo1/l1': 'x' }, completedOutcomes: ['lo1'] })
    expect(outcomeEntry(multiOutline, 'lo2', f)?.key).toBe('lo2/l1')
    expect(outcomeEntry(multiOutline, 'lo1', facts({ preTaken: true, itemsDone: { 'lo2/l1': 'x' } }))?.key).toBe('lo1/l1')
  })

  it('counts a locked item as not done: old progress with no pre-test lands on the lock, not on a done item', () => {
    const f = facts({ itemsDone: { 'lo2/l1': 'x' } })
    expect(itemState(item(multiOutline, 'lo2/l1-lab1'), f)).toBe('locked')
    expect(outcomeEntry(multiOutline, 'lo2', f)?.key).toBe('lo2/l1-lab1')
  })

  it("is the outcome's first item when every item of it is done", () => {
    const f = facts({ preTaken: true, itemsDone: { 'lo1/l1': 'x' }, completedOutcomes: ['lo1'] })
    expect(outcomeEntry(multiOutline, 'lo1', f)?.key).toBe('lo1/l1')
  })

  it('is null for an id that is not an outcome, including the two section ids', () => {
    for (const bad of ['', 'nope', 'start', 'finish', 'task', 'quiz', '__proto__', 'constructor']) {
      expect(outcomeEntry(multiOutline, bad, NONE)).toBeNull()
    }
    expect(outcomeEntry([], 'lo1', NONE)).toBeNull()
  })
})

describe('outcomeItem and taskItem: what a player route names', () => {
  it('finds a reading, a lab and the quiz of the named outcome', () => {
    expect(outcomeItem(multiOutline, 'lo1', 'l1')?.key).toBe('lo1/l1')
    expect(outcomeItem(multiOutline, 'lo3', 'l2-lab1')?.kind).toBe('lab')
    expect(outcomeItem(multiOutline, 'lo2', 'quiz')?.key).toBe('lo2/quiz')
    expect(outcomeItem(freshOutline, 'lo1', 'lab1')?.route).toBe('/m/my/lo/lo1/lab1')
  })

  it('never reaches a bench task or a test through an outcome route', () => {
    // The key of a task is "task/<id>", so a lookup by "<outcomeId>/<itemId>" alone would
    // serve /m/mx/lo/task/ta as the bench task.
    expect(outcomeItem(multiOutline, 'task', 'ta')).toBeNull()
    expect(outcomeItem(multiOutline, 'task', 'tb')).toBeNull()
    expect(outcomeItem(multiOutline, 'start', 'pre')).toBeNull()
    expect(outcomeItem(multiOutline, 'finish', 'post')).toBeNull()
  })

  it('is null for an item of another outcome, an unknown id, or a prototype name', () => {
    expect(outcomeItem(multiOutline, 'lo1', 'l1-lab1')).toBeNull()
    expect(outcomeItem(multiOutline, 'lo2', 'l2')).toBeNull()
    for (const bad of ['', 'nope', '__proto__', 'constructor']) {
      expect(outcomeItem(multiOutline, 'lo1', bad)).toBeNull()
      expect(outcomeItem(multiOutline, bad, 'quiz')).toBeNull()
    }
  })

  it('finds a bench task only in its home module', () => {
    expect(taskItem(multiOutline, 'ta')?.key).toBe('task/ta')
    expect(taskItem(multiOutline, 'tb')?.kind).toBe('task')
    // tc lists mx but lives in my.
    expect(taskItem(multiOutline, 'tc')).toBeNull()
    expect(taskItem(freshOutline, 'tc')?.route).toBe('/m/my/task/tc')
    for (const bad of ['', 'zz', 'quiz', '__proto__']) expect(taskItem(multiOutline, bad)).toBeNull()
  })
})

describe('continueTarget', () => {
  const mods = MODULES.slice(0, 3)
  const outlines = mods.map(m => moduleOutline(m, TASKS, 3))
  const doneAll = (i: number): ModuleFacts => ({
    preTaken: true,
    postTaken: true,
    completedOutcomes: mods[i]!.outcomes.map(o => o.id),
    itemsDone: Object.fromEntries(outlines[i]!.flatMap(s => s.items).filter(x => x.kind === 'reading' || x.kind === 'lab').map(x => [x.key, 'x'])),
  })
  const build = (f: ModuleFacts[]) => mods.map((module, i) => ({ module, outline: outlines[i]!, facts: f[i] ?? NONE }))

  it('first run: nothing recorded, Module 1 and its pre-test', () => {
    const t = continueTarget(build([NONE, NONE, NONE]))
    expect(t.state).toBe('first-run')
    expect(t.moduleId).toBe('m1')
    expect(t.item?.key).toBe('pre')
  })

  it('first run even with a bench task ticked, because a task does not count', () => {
    const t = continueTarget(build([NONE, facts({ itemsDone: { 'task/t1': 'x' } }), NONE]))
    expect(t.state).toBe('first-run')
    expect(t.moduleId).toBe('m1')
  })

  it('in progress: the first started module that is not complete, at its first open item', () => {
    const t = continueTarget(build([doneAll(0), facts({ preTaken: true }), NONE]))
    expect(t.state).toBe('in-progress')
    expect(t.moduleId).toBe('m2')
    expect(t.item?.key).toBe(firstOpenItem(outlines[1]!, facts({ preTaken: true }))?.key)
    expect(t.item?.kind).toBe('reading')
  })

  it('in progress skips an unstarted earlier module for a started later one', () => {
    const t = continueTarget(build([NONE, NONE, facts({ preTaken: true })]))
    expect(t.state).toBe('in-progress')
    expect(t.moduleId).toBe('m3')
  })

  it('in progress with the next item locked: old progress, no pre-test, names the pre-test', () => {
    const t = continueTarget(build([facts({ completedOutcomes: [mods[0]!.outcomes[0]!.id] }), NONE, NONE]))
    expect(t.state).toBe('in-progress')
    expect(t.moduleId).toBe('m1')
    expect(t.item?.key).toBe('pre')
  })

  it('next module: one complete, the next not started', () => {
    const t = continueTarget(build([doneAll(0), NONE, NONE]))
    expect(t.state).toBe('next-module')
    expect(t.moduleId).toBe('m2')
    expect(t.item?.key).toBe('pre')
  })

  it('next module is the first incomplete one, even before a complete one', () => {
    const t = continueTarget(build([NONE, doneAll(1), NONE]))
    expect(t.state).toBe('next-module')
    expect(t.moduleId).toBe('m1')
  })

  it('complete: every module complete, no item', () => {
    const t = continueTarget(build([doneAll(0), doneAll(1), doneAll(2)]))
    expect(t.state).toBe('complete')
    expect(t.item).toBeNull()
    expect(t.moduleId).toBe('m3')
  })

  it('an empty course is a first run with nowhere to go, and does not throw', () => {
    expect(continueTarget([])).toEqual({ moduleId: '', item: null, state: 'first-run' })
  })
})

describe('estimateMinutes and proseWords', () => {
  const reading = (blocks: ReadingItem['blocks'], minutes?: number): ReadingItem =>
    ({ kind: 'reading', id: 'r', title: 'T', learn: ['learn words here'], summary: ['summary words here'], blocks, ...(minutes === undefined ? {} : { minutes }) })

  it('proseWords counts text, note, safety, example and terms, and nothing else', () => {
    expect(proseWords(reading([{ kind: 'text', md: TEN }]))).toBe(10)
    expect(proseWords(reading([{ kind: 'note', md: 'a b' }, { kind: 'safety', md: '  c   d\ne  ' }]))).toBe(5)
    expect(proseWords(reading([{ kind: 'example', title: 'one two', given: 'three', steps: ['four five', 'six'], result: 'seven' }]))).toBe(7)
    expect(proseWords(reading([{ kind: 'terms', items: [{ term: 'ohm', meaning: 'unit of resistance' }, { term: 'volt', meaning: 'potential' }] }]))).toBe(6)
    expect(proseWords(reading([
      { kind: 'heading', text: 'not counted' },
      { kind: 'steps', title: 'not counted', items: ['not counted at all'] },
      { kind: 'table', headers: ['not'], rows: [['counted']] },
      { kind: 'diagram', diagramId: 'd', alt: 'not counted', caption: 'nor this' },
      { kind: 'figure', src: 's', alt: 'not counted' },
      { kind: 'text', md: '' },
    ]))).toBe(0)
  })

  it('estimateMinutes is max(2, round(words / 90)) plus one per steps block and table', () => {
    const words = (n: number) => Array.from({ length: n }, () => 'w').join(' ')
    expect(estimateMinutes(reading([]))).toBe(2)
    expect(estimateMinutes(reading([{ kind: 'text', md: words(224) }]))).toBe(2)
    expect(estimateMinutes(reading([{ kind: 'text', md: words(225) }]))).toBe(3)
    expect(estimateMinutes(reading([{ kind: 'text', md: words(450) }]))).toBe(5)
    expect(estimateMinutes(reading([
      { kind: 'text', md: words(360) },
      { kind: 'steps', items: ['a'] },
      { kind: 'steps', items: ['b'] },
      { kind: 'table', headers: ['h'], rows: [] },
    ]))).toBe(7)
    expect(estimateMinutes(reading([{ kind: 'steps', items: ['a'] }]))).toBe(3)
  })

  it('an authored minutes value overrides the estimate', () => {
    expect(estimateMinutes(reading([{ kind: 'text', md: TEN }], 9))).toBe(9)
  })

  it('an authored 0 is kept, so the content guard sees it, and a non-number falls back to the estimate', () => {
    // Phase 2 review: a truthiness test would swap an authored 0 for the estimate, and the guard's
    // 2 to 10 minute rule would never see the bad value.
    expect(estimateMinutes(reading([{ kind: 'text', md: TEN }], 0))).toBe(0)
    expect(estimateMinutes(reading([{ kind: 'text', md: TEN }], Number.NaN))).toBe(2)
  })
})
