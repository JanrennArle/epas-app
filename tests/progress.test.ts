import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { SURVEY } from '../src/content/survey'
import { TASKS } from '../src/content/tasks'
import { competencyGains } from '../src/lib/assess'
import { moduleOutline, moduleProgress, type ModuleFacts } from '../src/lib/course'
import { csvHeader, csvRow, toBundle } from '../src/lib/export'
import { consentWords, dataFile, progressView, spreadsheetFile, surveyStatus, type ProgressInput } from '../src/lib/progress'
import type { Attempt, StoreV1 } from '../src/lib/store'

/**
 * Task 5.2: the Progress screen's engine. What each module row says, the consent
 * answer as recorded, the survey's state, and the two files the screen saves. The
 * files' bytes are also held end to end by tests/export-snapshot.test.ts, whose
 * fixture now calls `dataFile` and `spreadsheetFile` rather than a copy of the glue.
 */

const NONE: ModuleFacts = { preTaken: false, postTaken: false, completedOutcomes: [], itemsDone: {} }
const outline = (i: number) => moduleOutline(MODULES[i]!, TASKS, bankFor(MODULES[i]!.id, 'A').length)

function run(moduleId: string, context: 'pretest' | 'posttest', marks: [string, boolean][]): Attempt[] {
  return marks.map(([competency, correct], n) => ({
    itemId: `${moduleId}-${context}-${n}`, moduleId, competency, correct, at: '2026-11-01T00:00:00.000Z', context, runId: `${context}-run`,
  }))
}

function input(i: number, facts: Partial<ModuleFacts> = {}, pre: Attempt[] = [], post: Attempt[] = []): ProgressInput {
  return { module: MODULES[i]!, outline: outline(i), facts: { ...NONE, ...facts }, pre, post }
}

function everyCountedDone(i: number): Partial<ModuleFacts> {
  const items = outline(i).flatMap(s => s.items)
  return {
    preTaken: true,
    postTaken: true,
    completedOutcomes: MODULES[i]!.outcomes.map(o => o.id),
    itemsDone: Object.fromEntries(items.map(x => [x.key, '2026-11-01T00:00:00.000Z'])),
  }
}

describe('progressView rows', () => {
  it('one numbered row per module, in course order, linking to the module page', () => {
    const v = progressView(MODULES.map((_, i) => input(i)))
    expect(v.rows.map(r => r.moduleId)).toEqual(MODULES.map(m => m.id))
    expect(v.rows.map(r => r.number)).toEqual(MODULES.map((_, i) => i + 1))
    expect(v.rows.map(r => r.title)).toEqual(MODULES.map(m => m.title))
    expect(v.rows.map(r => r.to)).toEqual(MODULES.map(m => `/m/${m.id}`))
  })

  it('nothing recorded: every row "Not started", both tests "Not taken", no gain line, no blue tick', () => {
    const v = progressView(MODULES.map((_, i) => input(i)))
    for (const [i, r] of v.rows.entries()) {
      const total = moduleProgress(outline(i), NONE).total
      expect(r.words).toBe(`Not started • ${total} items`)
      expect(r.tests).toBe('Pre-test Not taken • Post-test Not taken')
      expect(r.gains).toBeNull()
      expect(r.complete).toBe(false)
      expect(r.ticks).toHaveLength(total)
      expect(r.ticks.every(t => t.state === 'todo')).toBe(true)
    }
    expect(v.started).toBe(0)
  })

  it('in progress: "d of t items done", from moduleProgress, and the blue tick on the first item not done', () => {
    const facts = { preTaken: true }
    const p = moduleProgress(outline(0), { ...NONE, ...facts })
    const v = progressView([input(0, facts)])
    const r = v.rows[0]!
    expect(p.done).toBe(1)
    expect(r.words).toBe(`1 of ${p.total} items done`)
    expect(r.tests).toBe('Pre-test Done • Post-test Not taken')
    expect(r.ticks.filter(t => t.state === 'done')).toHaveLength(1)
    expect(r.ticks.filter(t => t.state === 'current')).toHaveLength(1)
    expect(v.started).toBe(1)
  })

  it('a finished module says "Complete" and is marked complete', () => {
    const v = progressView([input(0, everyCountedDone(0))])
    expect(v.rows[0]!.words).toBe('Complete')
    expect(v.rows[0]!.complete).toBe(true)
    expect(v.rows[0]!.tests).toBe('Pre-test Done • Post-test Done')
    expect(v.rows[0]!.ticks.every(t => t.state === 'done')).toBe(true)
  })

  it('the pre-test and post-test state each read their own fact', () => {
    expect(progressView([input(0, { postTaken: true })]).rows[0]!.tests).toBe('Pre-test Not taken • Post-test Done')
    expect(progressView([input(0, { preTaken: true })]).rows[0]!.tests).toBe('Pre-test Done • Post-test Not taken')
  })

  it('the gain line is competencyGains, as the old table showed it: gained of measured', () => {
    const pre = run('m1', 'pretest', [['A', false], ['B', true], ['C', false]])
    const post = run('m1', 'posttest', [['A', true], ['B', true], ['C', false]])
    const gains = competencyGains(pre, post)
    const gained = gains.filter(g => g.gained).length
    const measured = gains.filter(g => g.ordered && g.pre !== null && g.post !== null).length
    expect([gained, measured]).toEqual([1, 3])
    const v = progressView([input(0, { preTaken: true, postTaken: true }, pre, post)])
    expect(v.rows[0]!.gains).toBe('Competencies gained 1 of 3')
  })

  it('no gain line with a pre-test and no post-test', () => {
    const pre = run('m1', 'pretest', [['A', false]])
    expect(progressView([input(0, { preTaken: true }, pre, [])]).rows[0]!.gains).toBeNull()
  })

  it('a pre-test sat after the post-test measures nothing, so no gain line', () => {
    const post = run('m1', 'posttest', [['A', true]]).map(a => ({ ...a, at: '2026-11-01T00:00:00.000Z' }))
    const pre = run('m1', 'pretest', [['A', false]]).map(a => ({ ...a, at: '2026-11-09T00:00:00.000Z' }))
    expect(progressView([input(0, { preTaken: true, postTaken: true }, pre, post)]).rows[0]!.gains).toBeNull()
  })

  it('says "1 item", not "1 items"', () => {
    const one = { ...input(0), outline: [{ id: 'x', name: 'x', items: [outline(0).flatMap(s => s.items).find(i => i.counts)!] }] } as ProgressInput
    expect(progressView([one]).rows[0]!.words).toBe('Not started • 1 item')
  })

  it('no row text uses a dash', () => {
    const v = progressView(MODULES.map((_, i) => input(i, i % 2 ? { preTaken: true } : {})))
    for (const r of v.rows) expect(`${r.words} ${r.tests} ${r.gains ?? ''}`).not.toMatch(/[–—]/)
  })
})

describe('consentWords', () => {
  it('names the answer as recorded, and an absent answer as not recorded', () => {
    expect(consentWords(true)).toBe('Taking part in the study')
    expect(consentWords(false)).toBe('Not taking part in the study')
    expect(consentWords(undefined)).toBe('No answer recorded on taking part in the study')
  })
})

describe('surveyStatus', () => {
  const all = Object.fromEntries(SURVEY.map(i => [i.id, 3])) as Record<string, number | string>

  it('complete only with every item answered by a number and a respondent type', () => {
    expect(surveyStatus({ ...all, respondent: 'student' })).toEqual({ answered: SURVEY.length, total: SURVEY.length, complete: true })
    expect(surveyStatus(all).complete).toBe(false)
    const { [SURVEY[0]!.id]: _gone, ...missing } = all
    void _gone
    expect(surveyStatus({ ...missing, respondent: 'student' })).toEqual({ answered: SURVEY.length - 1, total: SURVEY.length, complete: false })
  })

  it('a non-numeric answer does not count', () => {
    expect(surveyStatus({ ...all, [SURVEY[0]!.id]: '3', respondent: 'student' }).complete).toBe(false)
    expect(surveyStatus(undefined)).toEqual({ answered: 0, total: SURVEY.length, complete: false })
  })
})

describe('the two files the screen saves', () => {
  const state: StoreV1 = {
    schemaVersion: 1,
    participant: { code: 'EPAS-PRG234', consentedAt: '2026-11-01T01:00:00.000Z', research: false },
    modules: { m1: { completedOutcomes: ['lo1'], itemsDone: { 'lo1/r1': 'x' } } },
    attempts: run('m1', 'pretest', [['A', true]]),
    sims: [],
  }
  const at = '2026-11-17T08:00:00.000Z'

  it('the data file is named epas-<code>.json and is toBundle at the given time', () => {
    const f = dataFile(state, at)
    expect(f.name).toBe('epas-EPAS-PRG234.json')
    expect(f.bundle).toEqual(toBundle(state, at))
    expect(f.bundle.exportedAt).toBe(at)
  })

  it('the data file is written whatever the consent answer; the class table is where consent filters', () => {
    expect(dataFile(state, at).bundle.state.participant.research).toBe(false)
    expect(dataFile(state, at).bundle.state.attempts).toHaveLength(1)
  })

  it('the spreadsheet is named epas-<code>.csv: the header and one row, exported now, one file from the student', () => {
    const f = spreadsheetFile(state, at)
    expect(f.name).toBe('epas-EPAS-PRG234.csv')
    expect(f.rows).toEqual([csvHeader(), csvRow(state, { exportedAt: at, filesFromStudent: 1 })])
  })
})
