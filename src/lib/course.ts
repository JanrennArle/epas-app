/**
 * The course engine: a module becomes the outline the player, Home and the
 * module page show, and a student's facts become item states and progress.
 * Pure and total, like every engine in this folder. Specified in
 * docs/redesign/data.md section 3; replaces `board.ts`.
 *
 * During the lesson rewrite an outcome may still be in the legacy shape
 * (`lessons`). The outline derives readings and labs from it at run time, so
 * no content file has to change before the new screens work.
 */
import type { Block, LabItem, LearningOutcome, Module, OutcomeItem, PerformanceTask, ReadingItem } from './types'

export type ItemKind = 'pretest' | 'reading' | 'lab' | 'quiz' | 'task' | 'posttest'

export interface CourseItem {
  /** Unique within the module and stable: 'pre', 'post', '<outcomeId>/<itemId>', '<outcomeId>/quiz', 'task/<taskId>'. */
  key: string
  kind: ItemKind
  title: string
  /** "Reading • 5 min", built here so every surface says the same thing. */
  meta: string
  /** Null for tests and tasks. */
  minutes: number | null
  /** False for bench tasks (R18). */
  counts: boolean
  /** The item's hash route. */
  route: string
  outcomeId?: string
}

export interface CourseSection {
  /** 'start', the outcome's id, or 'finish'. */
  id: string
  name: string
  /** The Budget of Work wording, from `module.competencies`, only where it matches the outcome's title. */
  competency?: string
  items: CourseItem[]
}

/** What the engine needs to know about one student and one module. Built by the caller from store.ts. */
export interface ModuleFacts {
  preTaken: boolean
  postTaken: boolean
  completedOutcomes: string[]
  itemsDone: Record<string, string>
}

export type ItemState = 'done' | 'todo' | 'locked'

/** One tick of the progress scale (design-system.md 7.12). Same shape as the kit's `Tick`. */
export interface ScaleTick {
  state: 'done' | 'current' | 'todo'
  sectionStart: boolean
}

export interface ModuleProgress {
  done: number
  total: number
  minutesLeft: number
  complete: boolean
}

export type ContinueState = 'first-run' | 'in-progress' | 'next-module' | 'complete'

const DOT = '•'

/** Titles and minutes for labs derived from a legacy `interactive` block. Subjects, never answers. */
const LEGACY_LABS: Record<string, { title: string; minutes: number }> = {
  multimeter: { title: 'Multimeter lab', minutes: 15 },
  psu: { title: 'Power supply lab', minutes: 8 },
  troubleshoot: { title: 'Fault finding lab', minutes: 10 },
  match: { title: 'Activity', minutes: 5 },
  hotspot: { title: 'Activity', minutes: 5 },
  sequence: { title: 'Activity', minutes: 5 },
  workbench: { title: '3D Workbench', minutes: 15 },
  pcb: { title: 'PCB layout lab', minutes: 15 },
}
const UNKNOWN_LAB = { title: 'Lab', minutes: 10 }

function legacyLab(simId: string): { title: string; minutes: number } {
  return Object.prototype.hasOwnProperty.call(LEGACY_LABS, simId) ? LEGACY_LABS[simId] ?? UNKNOWN_LAB : UNKNOWN_LAB
}

/**
 * The name a lab frame's head shows for a simulation (design-system.md 7.13). The
 * simulation's kind and nothing more, so it can never name an exercise's answers.
 */
export function labName(simId: string): string {
  return legacyLab(simId).title
}

/**
 * An outcome's readings and labs, in order. The new shape is returned as
 * authored. A legacy outcome becomes, for each lesson, a reading of its
 * blocks without the `interactive` ones, followed by one lab per
 * `interactive` block, numbered `<lessonId>-lab<n>` in block order.
 */
export function outcomeItems(o: LearningOutcome): OutcomeItem[] {
  if (o.items) return o.items
  const out: OutcomeItem[] = []
  for (const lesson of o.lessons ?? []) {
    const blocks: Block[] = []
    const labs: LabItem[] = []
    for (const b of lesson.blocks) {
      if (b.kind === 'interactive') {
        const { title, minutes } = legacyLab(b.simId)
        labs.push({ kind: 'lab', id: `${lesson.id}-lab${labs.length + 1}`, title, minutes, simId: b.simId, config: b.config, brief: '' })
      } else {
        blocks.push(b)
      }
    }
    out.push({ kind: 'reading', id: lesson.id, title: lesson.title, learn: [], blocks, summary: [] }, ...labs)
  }
  return out
}

function words(s: string): number {
  return s.split(/\s+/).filter(Boolean).length
}

/** Words of prose in a reading: `text`, `note`, `safety`, `example` and `terms` blocks (lessons.md section 2). */
export function proseWords(r: ReadingItem): number {
  let n = 0
  for (const b of r.blocks) {
    switch (b.kind) {
      case 'text':
      case 'note':
      case 'safety':
        n += words(b.md)
        break
      case 'example':
        n += words(b.title) + words(b.given) + b.steps.reduce((a, s) => a + words(s), 0) + words(b.result)
        break
      case 'terms':
        n += b.items.reduce((a, t) => a + words(t.term) + words(t.meaning), 0)
        break
      default:
        break
    }
  }
  return n
}

/**
 * `max(2, round(proseWords / 90))` plus one for each `steps` block and each
 * `table`, unless the reading sets `minutes`. Ninety words a minute is slow on
 * purpose: technical English as a second language, on a phone, at a bench.
 */
export function estimateMinutes(r: ReadingItem): number {
  if (typeof r.minutes === 'number' && Number.isFinite(r.minutes)) return r.minutes
  const extra = r.blocks.filter(b => b.kind === 'steps' || b.kind === 'table').length
  return Math.max(2, Math.round(proseWords(r) / 90)) + extra
}

function plural(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? '' : 's'}`
}

/** Where a bench task lives: the last module of its `modules` list (R17). */
function taskHome(t: PerformanceTask): string | undefined {
  return t.modules[t.modules.length - 1]
}

/** Tasks that list this module but appear in a later one: "This module prepares you for". */
export function preparesFor(m: Module, tasks: PerformanceTask[]): PerformanceTask[] {
  return tasks.filter(t => t.modules.includes(m.id) && taskHome(t) !== m.id)
}

/** The competency for an outcome: its title exactly, or its title with the full stop the Budget of Work list carries. */
function competencyFor(m: Module, o: LearningOutcome): string | undefined {
  return m.competencies.find(c => c === o.title || c === `${o.title}.`)
}

/**
 * The module's outline: "Get started" (pre-test), one section per outcome in
 * order (its readings and labs, then its quiz), "Finish the module" (bench
 * tasks placed here, then the post-test). `testLength` is the number of items
 * in each test form.
 */
export function moduleOutline(m: Module, tasks: PerformanceTask[], testLength: number): CourseSection[] {
  const base = `/m/${m.id}`
  const testMeta = `Test ${DOT} ${plural(testLength, 'question')}`

  const start: CourseSection = {
    id: 'start',
    name: 'Get started',
    items: [{ key: 'pre', kind: 'pretest', title: 'Pre-test', meta: testMeta, minutes: null, counts: true, route: `${base}/test/pre` }],
  }

  const outcomes: CourseSection[] = m.outcomes.map(o => {
    const items: CourseItem[] = outcomeItems(o).map(i => {
      const minutes = i.kind === 'reading' ? estimateMinutes(i) : i.minutes
      const label = i.kind === 'reading' ? 'Reading' : 'Lab'
      return {
        key: `${o.id}/${i.id}`,
        kind: i.kind,
        title: i.title,
        meta: `${label} ${DOT} ${minutes} min`,
        minutes,
        counts: true,
        route: `${base}/lo/${o.id}/${i.id}`,
        outcomeId: o.id,
      }
    })
    items.push({
      key: `${o.id}/quiz`,
      kind: 'quiz',
      title: 'Practice quiz',
      meta: `Practice quiz ${DOT} ${plural(o.quiz.length, 'question')}`,
      minutes: Math.ceil(o.quiz.length * 1.5),
      counts: true,
      route: `${base}/lo/${o.id}/quiz`,
      outcomeId: o.id,
    })
    const competency = competencyFor(m, o)
    return { id: o.id, name: o.name ?? o.title, ...(competency === undefined ? {} : { competency }), items }
  })

  const finish: CourseSection = {
    id: 'finish',
    name: 'Finish the module',
    items: [
      ...tasks.filter(t => taskHome(t) === m.id).map((t): CourseItem => ({
        key: `task/${t.id}`,
        kind: 'task',
        title: t.title,
        meta: `Bench task ${DOT} ${t.kind === 'group' ? 'Group' : 'Individual'}`,
        minutes: null,
        counts: false,
        route: `${base}/task/${t.id}`,
      })),
      { key: 'post', kind: 'posttest', title: 'Post-test', meta: testMeta, minutes: null, counts: true, route: `${base}/test/post` },
    ],
  }

  return [start, ...outcomes, finish]
}

function marked(facts: ModuleFacts, key: string): boolean {
  const done = facts.itemsDone
  return Object.prototype.hasOwnProperty.call(done, key) && typeof done[key] === 'string'
}

function isDone(item: CourseItem, facts: ModuleFacts): boolean {
  switch (item.kind) {
    case 'pretest': return facts.preTaken
    case 'posttest': return facts.postTaken
    case 'quiz': return item.outcomeId !== undefined && facts.completedOutcomes.includes(item.outcomeId)
    default: return marked(facts, item.key)
  }
}

/**
 * Done: tests by `preTaken`/`postTaken`, a quiz by `completedOutcomes`, a
 * reading, lab or task by `itemsDone`. Locked: a reading, lab, quiz or the
 * post-test before the pre-test. Done is never locked; the pre-test and bench
 * tasks never lock.
 */
export function itemState(item: CourseItem, facts: ModuleFacts): ItemState {
  if (isDone(item, facts)) return 'done'
  if (!facts.preTaken && item.kind !== 'pretest' && item.kind !== 'task') return 'locked'
  return 'todo'
}

function flat(outline: CourseSection[]): CourseItem[] {
  return outline.flatMap(s => s.items)
}

/** Items done out of items that count. Minutes left sums the counted items not done; tests add nothing. */
export function moduleProgress(outline: CourseSection[], facts: ModuleFacts): ModuleProgress {
  let done = 0
  let total = 0
  let minutesLeft = 0
  for (const i of flat(outline)) {
    if (!i.counts) continue
    total++
    if (itemState(i, facts) === 'done') done++
    else minutesLeft += i.minutes ?? 0
  }
  return { done, total, minutesLeft, complete: done === total }
}

/** The scale's ticks: one per counted item, in order; the current tick is the first counted item not done. */
export function scaleTicks(outline: CourseSection[], facts: ModuleFacts): ScaleTick[] {
  const ticks: ScaleTick[] = []
  let current = false
  for (const s of outline) {
    let first = true
    for (const i of s.items) {
      if (!i.counts) continue
      let state: ScaleTick['state'] = 'done'
      if (itemState(i, facts) !== 'done') {
        state = current ? 'todo' : 'current'
        current = true
      }
      ticks.push({ state, sectionStart: first })
      first = false
    }
  }
  return ticks
}

/** The item with this key, or null. */
export function findItem(outline: CourseSection[], key: string): CourseItem | null {
  return flat(outline).find(i => i.key === key) ?? null
}

function step(outline: CourseSection[], key: string, by: 1 | -1): CourseItem | null {
  const all = flat(outline)
  const at = all.findIndex(i => i.key === key)
  if (at < 0) return null
  return all[at + by] ?? null
}

export function nextItem(outline: CourseSection[], key: string): CourseItem | null {
  return step(outline, key, 1)
}

export function prevItem(outline: CourseSection[], key: string): CourseItem | null {
  return step(outline, key, -1)
}

/**
 * The first item in outline order that is neither done nor locked. Before
 * the pre-test that is the pre-test, so this never points at a locked item.
 * Bench tasks are reached in their place.
 */
export function firstOpenItem(outline: CourseSection[], facts: ModuleFacts): CourseItem | null {
  return flat(outline).find(i => itemState(i, facts) === 'todo') ?? null
}

/**
 * The reading, lab or practice quiz that `/m/:moduleId/lo/:outcomeId/:itemId`
 * names, or null. The outcome must match as well as the key: a bench task's
 * key is `task/<id>`, so a lookup by `<outcomeId>/<itemId>` alone would serve
 * a task through an outcome route.
 */
export function outcomeItem(outline: CourseSection[], outcomeId: string, itemId: string): CourseItem | null {
  return flat(outline).find(i => i.outcomeId === outcomeId && i.key === `${outcomeId}/${itemId}`) ?? null
}

/** The bench task that `/m/:moduleId/task/:taskId` names, or null when it does not live in this outline. */
export function taskItem(outline: CourseSection[], taskId: string): CourseItem | null {
  return flat(outline).find(i => i.kind === 'task' && i.key === `task/${taskId}`) ?? null
}

/**
 * Where `/m/:moduleId/lo/:outcomeId` redirects: the outcome's first item that
 * is not done, or its first item when all are. Locked counts as not done, so a
 * student before the pre-test lands on the first item and the player shows its
 * lock. Null when the id is not an outcome of this outline.
 */
export function outcomeEntry(outline: CourseSection[], outcomeId: string, facts: ModuleFacts): CourseItem | null {
  const items = flat(outline).filter(i => i.outcomeId === outcomeId)
  return items.find(i => itemState(i, facts) !== 'done') ?? items[0] ?? null
}

/**
 * Where Home's "continue" card points. A module is started when one counted
 * item is done (a ticked bench task alone does not start it).
 * - first-run: no module started; the first module.
 * - in-progress: the first module that is started and not complete.
 * - next-module: none in progress, some not complete; the first of those.
 * - complete: every module complete; the last module, no item.
 */
export function continueTarget(
  all: { module: Module; outline: CourseSection[]; facts: ModuleFacts }[],
): { moduleId: string; item: CourseItem | null; state: ContinueState } {
  const rows = all.map(a => ({ ...a, p: moduleProgress(a.outline, a.facts) }))
  type Row = (typeof rows)[number]
  const pick = (r: Row, state: ContinueState) =>
    ({ moduleId: r.module.id, item: state === 'complete' ? null : firstOpenItem(r.outline, r.facts), state })
  const started = (r: Row) => r.p.done > 0

  const first = rows[0]
  if (!first) return { moduleId: '', item: null, state: 'first-run' }
  if (rows.every(r => r.p.complete)) return pick(rows[rows.length - 1] ?? first, 'complete')
  if (!rows.some(started)) return pick(first, 'first-run')
  const current = rows.find(r => started(r) && !r.p.complete)
  if (current) return pick(current, 'in-progress')
  return pick(rows.find(r => !r.p.complete) ?? first, 'next-module')
}

/** The student's own wording for a count, so Home says "1 item" and "2 items". */
function items(n: number): string {
  return `${n} item${n === 1 ? '' : 's'}`
}

export interface HomeNext {
  title: string
  /** "Next • Reading • 7 min". */
  meta: string
  to: string
}

export interface HomeLead {
  moduleId: string
  /** 1-based position in the course. */
  number: number
  title: string
  week: string
  progress: ModuleProgress
  ticks: ScaleTick[]
  /** "7 of 11 items done • about 27 min left", or "Not started • ...", or "All 9 modules complete". */
  words: string
  /** Null when the course is complete. */
  next: HomeNext | null
  action: { label: string; to: string }
}

export type HomeRowState = 'not-started' | 'in-progress' | 'complete'

export interface HomeRow {
  moduleId: string
  number: number
  title: string
  to: string
  state: HomeRowState
  /** "Week 1 • 7 of 11 items done", "Week 2 • 16 items • Not started" or "Week 3 • Complete". */
  meta: string
  progress: ModuleProgress
  ticks: ScaleTick[]
}

export interface HomeView {
  state: ContinueState
  heading: string
  lead: HomeLead
  rows: HomeRow[]
  /** Modules with at least one counted item done, complete ones included. */
  started: number
}

const HEADINGS: Record<ContinueState, string> = {
  'first-run': 'Start your course',
  'in-progress': 'Pick up where you left off',
  'next-module': 'Pick up where you left off',
  complete: 'Course complete',
}

/** A module that has not been started shows no blue tick: nothing in it is next yet. */
export function railTicks(outline: CourseSection[], facts: ModuleFacts, started: boolean): ScaleTick[] {
  const ticks = scaleTicks(outline, facts)
  return started ? ticks : ticks.map(t => (t.state === 'current' ? { ...t, state: 'todo' as const } : t))
}

/**
 * Everything Home draws, decided here so it is held by tests (screens/home.md).
 * Every string names the subject: item titles and kinds, counts, minutes, never an
 * answer. `surveyAnswered` picks the last button when the course is complete.
 */
export function homeView(
  all: { module: Module; outline: CourseSection[]; facts: ModuleFacts }[],
  surveyAnswered: boolean,
): HomeView | null {
  const target = continueTarget(all)
  const rows: HomeRow[] = all.map(({ module, outline, facts }, i) => {
    const progress = moduleProgress(outline, facts)
    const started = progress.done > 0
    const state: HomeRowState = progress.complete ? 'complete' : started ? 'in-progress' : 'not-started'
    const detail = state === 'complete'
      ? 'Complete'
      : state === 'in-progress'
        ? `${progress.done} of ${progress.total} items done`
        : `${items(progress.total)} ${DOT} Not started`
    return {
      moduleId: module.id,
      number: i + 1,
      title: module.title,
      to: `/m/${module.id}`,
      state,
      meta: `${module.week} ${DOT} ${detail}`,
      progress,
      ticks: railTicks(outline, facts, started),
    }
  })
  const at = all.findIndex(a => a.module.id === target.moduleId)
  const leadSource = all[at]
  const leadRow = rows[at]
  if (!leadSource || !leadRow) return null

  const { progress } = leadRow
  const item = target.item
  let words: string
  if (target.state === 'complete') words = `All ${all.length} modules complete`
  else if (progress.done === 0) words = `Not started ${DOT} ${items(progress.total)}${progress.minutesLeft > 0 ? ` ${DOT} about ${progress.minutesLeft} min` : ''}`
  else words = `${progress.done} of ${progress.total} items done${progress.minutesLeft > 0 ? ` ${DOT} about ${progress.minutesLeft} min left` : ''}`

  let action: HomeLead['action']
  if (target.state === 'complete') {
    action = surveyAnswered ? { label: 'See your progress', to: '/progress' } : { label: 'Evaluate the app', to: '/evaluate' }
  } else {
    const to = item?.route ?? leadRow.to
    // "Start" for a module nothing has been done in; a pre-test still owed inside a module
    // that has work recorded is named as what it is.
    const label = target.state !== 'in-progress' ? 'Start' : item?.kind === 'pretest' ? 'Take the pre-test' : 'Continue'
    action = { label, to }
  }

  return {
    state: target.state,
    heading: HEADINGS[target.state],
    lead: {
      moduleId: leadRow.moduleId,
      number: leadRow.number,
      title: leadSource.module.title,
      week: leadSource.module.week,
      progress,
      ticks: railTicks(leadSource.outline, leadSource.facts, progress.done > 0),
      words,
      next: item ? { title: item.title, meta: `Next ${DOT} ${item.meta}`, to: item.route } : null,
      action,
    },
    rows,
    started: rows.filter(r => r.state !== 'not-started').length,
  }
}

// ---------------------------------------------------------------------------
// The module page (screens/module.md). Decided here so tests hold it; the
// route draws exactly this and keeps no list of its own.
// ---------------------------------------------------------------------------

/** Why a locked row is locked, in words a student can act on. Names the pre-test, never an answer. */
export const LOCK_REASON = 'Opens after the pre-test'

/** One item row: the same row the module page and the player's side outline draw (design-system.md 7.3). */
export interface OutlineRow {
  key: string
  kind: ItemKind
  title: string
  /** "Reading • 7 min"; a test already sat reads "Test • Done". */
  meta: string
  to: string
  state: ItemState
  /** The item the student would be sent to next; at most one row in a module. */
  current: boolean
  /** Set exactly when `state` is 'locked'. */
  lockReason: string | null
}

export interface ModuleViewSection {
  id: string
  name: string
  /** "2 of 3" over the counted items, or null when the section holds none. */
  count: string | null
  competency?: string
  rows: OutlineRow[]
}

export interface PreparesRow {
  id: string
  title: string
  /** "Bench task • Individual • in Module 2". */
  meta: string
  to: string
}

export type ModulePageState = 'not-started' | 'pre-done' | 'in-progress' | 'complete'

export interface ModuleView {
  state: ModulePageState
  /** 1-based position in the course. */
  number: number
  title: string
  week: string
  progress: ModuleProgress
  ticks: ScaleTick[]
  /** "7 of 11 items done • about 27 min left", or "Complete". */
  words: string
  /** "Next • Reading • 7 min" under the title; null when nothing is left to do. */
  next: { title: string; meta: string } | null
  action: { label: string; to: string; variant: 'primary' | 'secondary' }
  sections: ModuleViewSection[]
  prepares: PreparesRow[]
}

/** The rows of one section, in outline order, with each row's state. `currentKey` is the item "Continue" opens. */
export function outlineRows(section: CourseSection, facts: ModuleFacts, currentKey: string | null): OutlineRow[] {
  return section.items.map(item => {
    const state = itemState(item, facts)
    const sat = state === 'done' && (item.kind === 'pretest' || item.kind === 'posttest')
    return {
      key: item.key,
      kind: item.kind,
      title: item.title,
      meta: sat ? `Test ${DOT} Done` : item.meta,
      to: item.route,
      state,
      current: item.key === currentKey,
      lockReason: state === 'locked' ? LOCK_REASON : null,
    }
  })
}

/**
 * Everything the module page draws. `modules` is the whole course, for the
 * module's number and for the "in Module n" of a task that lives later.
 */
export function moduleView(
  m: Module,
  modules: Module[],
  outline: CourseSection[],
  facts: ModuleFacts,
  tasks: PerformanceTask[],
): ModuleView {
  const progress = moduleProgress(outline, facts)
  // A complete module has nothing next, even when one of its bench tasks is still unticked:
  // tasks do not count (R18), and module.md puts no primary on a complete module's page.
  const target = progress.complete ? null : firstOpenItem(outline, facts)
  const currentKey = target?.key ?? null

  const sections: ModuleViewSection[] = outline.map(s => {
    const counted = s.items.filter(i => i.counts)
    const done = counted.filter(i => itemState(i, facts) === 'done').length
    return {
      id: s.id,
      name: s.name,
      count: counted.length === 0 ? null : `${done} of ${counted.length}`,
      ...(s.competency === undefined ? {} : { competency: s.competency }),
      rows: outlineRows(s, facts, currentKey),
    }
  })

  const all = flat(outline)
  const counted = all.filter(i => i.counts)
  const doneItems = counted.filter(i => itemState(i, facts) === 'done')
  let state: ModulePageState
  if (progress.complete) state = 'complete'
  else if (doneItems.length === 0) state = 'not-started'
  else if (doneItems.length === 1 && doneItems[0]?.kind === 'pretest') state = 'pre-done'
  else state = 'in-progress'

  const words = progress.complete
    ? 'Complete'
    : `${progress.done} of ${progress.total} items done${progress.minutesLeft > 0 ? ` ${DOT} about ${progress.minutesLeft} min left` : ''}`

  let action: ModuleView['action']
  if (!target) {
    const review = all.find(i => i.kind === 'reading' || i.kind === 'lab') ?? all[0]
    action = { label: 'Review the module', to: review?.route ?? `/m/${m.id}`, variant: 'secondary' }
  } else if (target.kind === 'pretest') {
    action = { label: 'Start the pre-test', to: target.route, variant: 'primary' }
  } else if (state === 'pre-done') {
    action = { label: 'Start the first lesson', to: target.route, variant: 'primary' }
  } else {
    action = { label: 'Continue', to: target.route, variant: 'primary' }
  }

  return {
    state,
    number: modules.findIndex(x => x.id === m.id) + 1,
    title: m.title,
    week: m.week,
    progress,
    // The same scale Home draws for this module: no blue tick until the module is started.
    ticks: railTicks(outline, facts, state !== 'not-started'),
    words,
    next: target ? { title: target.title, meta: `Next ${DOT} ${target.meta}` } : null,
    action,
    sections,
    prepares: preparesFor(m, tasks).map(t => {
      const home = modules.findIndex(x => x.id === taskHome(t)) + 1
      return {
        id: t.id,
        title: t.title,
        meta: `Bench task ${DOT} ${t.kind === 'group' ? 'Group' : 'Individual'}${home > 0 ? ` ${DOT} in Module ${home}` : ''}`,
        to: `/tasks/${t.id}`,
      }
    }),
  }
}

// ---------------------------------------------------------------------------
// The player (screens/player.md, design-system.md 7.3 and 7.5). Decided here so
// tests hold it: the outline beside the item, and the one way forward from it.
// ---------------------------------------------------------------------------

/**
 * What pressing a bar action does: navigate, mark the item done then navigate, mark it done and
 * stay, or (a practice quiz submitted in this mount only) complete its outcome then navigate.
 */
export type PlayerEffect = 'go' | 'mark-and-go' | 'mark' | 'complete-and-go'

export interface PlayerAction {
  label: string
  /** Where it leads. For `mark`, the item's own route. */
  to: string
  variant: 'primary' | 'secondary' | 'quiet'
  effect: PlayerEffect
}

/** A scale tick in the outline. `land` is the one authored moment (design-system.md 5). */
export interface PlayerTick extends ScaleTick {
  land: boolean
}

export interface PlayerView {
  /** 1-based position in the course. */
  number: number
  title: string
  week: string
  /** "Module 1 • Week 1". */
  meta: string
  progress: ModuleProgress
  ticks: PlayerTick[]
  /** "7 of 11 items done". */
  words: string
  /** The rows, with the item on screen as the current row. */
  sections: ModuleViewSection[]
  /** The id of the section holding the item on screen. */
  currentSection: string
  state: ItemState
  /** The previous item's route, or null. Never a test. */
  prev: string | null
  /** The bar's primary (or, for an unmarked lab, its secondary), or null. */
  primary: PlayerAction | null
  /** The bar's quiet action ("Skip for now"), or null. */
  quiet: PlayerAction | null
  /** Where finishing this item goes: the next item's route, or the module page when nothing follows. */
  after: string
}

/**
 * Everything the player frame draws around `item` (design-system.md 7.5's table).
 * `landedKey` is the item the student has just finished, whose tick lands.
 *
 * `quizSubmitted` says the practice quiz on screen has been submitted in this mount. Only then does
 * the bar offer "Go to next item" on a quiz not yet complete, and pressing it completes the outcome:
 * it is today's "Mark this outcome complete", which appeared after "Check answers" and not before.
 *
 * Previous never leads into a test: the item before a module's first reading is its
 * pre-test, and a pre-test sat again after the lesson replaces the measurement the gain
 * is computed from. Nor does it lead to a locked item (a bench task is open before the
 * pre-test; the quiz before it is not).
 */
export function playerView(
  m: Module,
  modules: Module[],
  outline: CourseSection[],
  facts: ModuleFacts,
  item: CourseItem,
  landedKey: string | null = null,
  quizSubmitted = false,
): PlayerView {
  const progress = moduleProgress(outline, facts)
  const number = modules.findIndex(x => x.id === m.id) + 1
  const state = itemState(item, facts)
  const done = state === 'done'

  const counted = flat(outline).filter(i => i.counts)
  const ticks = railTicks(outline, facts, progress.done > 0).map((t, i): PlayerTick => {
    const at = counted[i]
    return { ...t, land: landedKey !== null && at?.key === landedKey && t.state === 'done' }
  })

  const sections: ModuleViewSection[] = outline.map(s => {
    const own = s.items.filter(i => i.counts)
    const d = own.filter(i => itemState(i, facts) === 'done').length
    return {
      id: s.id,
      name: s.name,
      count: own.length === 0 ? null : `${d} of ${own.length}`,
      ...(s.competency === undefined ? {} : { competency: s.competency }),
      rows: outlineRows(s, facts, item.key),
    }
  })
  const currentSection = outline.find(s => s.items.some(i => i.key === item.key))?.id ?? ''

  const before = prevItem(outline, item.key)
  // Nor to a locked item: a bench task opens before the pre-test, and the item before it does not.
  const prev = before && before.kind !== 'pretest' && before.kind !== 'posttest' && itemState(before, facts) !== 'locked'
    ? before.route
    : null

  const next = nextItem(outline, item.key)
  const modulePage = `/m/${m.id}`
  const after = next?.route ?? modulePage

  let primary: PlayerAction | null = null
  let quiet: PlayerAction | null = null
  if (state !== 'locked') {
    if (item.kind === 'lab' && !done) {
      primary = { label: 'Mark lab as done', to: item.route, variant: 'secondary', effect: 'mark' }
    } else if (item.kind === 'quiz' && !done && !quizSubmitted) {
      quiet = { label: 'Skip for now', to: after, variant: 'quiet', effect: 'go' }
    } else {
      const effect: PlayerEffect = done ? 'go'
        : item.kind === 'reading' ? 'mark-and-go'
        : item.kind === 'quiz' ? 'complete-and-go'
        : 'go'
      if (!next) primary = { label: 'Back to the module', to: modulePage, variant: 'primary', effect }
      else if (itemState(next, facts) === 'locked') primary = { label: 'Take the pre-test first', to: `${modulePage}/test/pre`, variant: 'primary', effect }
      else primary = { label: 'Go to next item', to: next.route, variant: 'primary', effect }
    }
  }

  return {
    number,
    title: m.title,
    week: m.week,
    meta: `Module ${number} ${DOT} ${m.week}`,
    progress,
    ticks,
    words: `${progress.done} of ${progress.total} items done`,
    sections,
    currentSection,
    state,
    prev,
    primary,
    quiet,
    after,
  }
}

export type TestPhase = 'pre' | 'post'

/** Everything the pre-test and post-test screen draws around a sitting (screens/test-runner.md). */
export interface TestView {
  /** "Module 1 pre-test": the heading before a sitting and the test bar's name during one. */
  name: string
  /** "Test • 3 questions". */
  meta: string
  /** The post-test while the pre-test is not taken: nothing of it mounts. */
  locked: boolean
  /** Counted items not done, other than this test, for the post-test's warning. Always 0 for the pre-test. */
  left: number
  /** Every counted item in the module. */
  total: number
  /** The module's scale, with this test's tick landing when `landed` was asked for and the test is done. */
  ticks: PlayerTick[]
  /** "1 of 11 items done". */
  words: string
  /** The one primary after submit. */
  after: { label: string; to: string }
}

/**
 * What the test screen decides, so the route chooses no label, count or destination of its
 * own. It is never told a score: the tick marks that the test was taken, whatever the
 * result (design-system.md 7.11), and nothing here changes what is served, graded or
 * recorded, which stays in `Assessment.tsx`.
 *
 * - The post-test is locked until the pre-test is taken, even with an old post-test on
 *   record: a post-test sat before the pre-test is recorded with `ordered: false` and
 *   counts for nothing.
 * - After a first pre-test the way on is the first lesson; after a pre-test sat again, and
 *   after any post-test, it is the module page.
 * - `landed` is true only straight after a pointer Submit, so the tick never plays on a
 *   reload or a keyboard press (design-system.md 5).
 */
export function testView(
  m: Module,
  modules: Module[],
  outline: CourseSection[],
  facts: ModuleFacts,
  phase: TestPhase,
  testLength: number,
  { landed = false, firstSitting = true }: { landed?: boolean; firstSitting?: boolean } = {},
): TestView {
  const number = modules.findIndex(x => x.id === m.id) + 1
  const key = phase
  const progress = moduleProgress(outline, facts)
  const counted = flat(outline).filter(i => i.counts)
  const ticks = railTicks(outline, facts, progress.done > 0).map((t, i): PlayerTick => (
    { ...t, land: landed && counted[i]?.key === key && t.state === 'done' }
  ))
  const left = phase === 'post'
    ? counted.filter(i => i.key !== 'post' && itemState(i, facts) !== 'done').length
    : 0

  const modulePage = `/m/${m.id}`
  const firstLesson = nextItem(outline, 'pre')
  const after = phase === 'pre' && firstSitting && firstLesson
    ? { label: 'Start the first lesson', to: firstLesson.route }
    : { label: 'Back to the module', to: modulePage }

  return {
    name: `Module ${number} ${phase}-test`,
    meta: `Test ${DOT} ${plural(testLength, 'question')}`,
    locked: phase === 'post' && !facts.preTaken,
    left,
    total: progress.total,
    ticks,
    words: `${progress.done} of ${progress.total} items done`,
    after,
  }
}
