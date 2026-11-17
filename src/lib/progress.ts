import type { Module } from './types'
import type { Attempt, StoreV1 } from './store'
import { competencyGains } from './assess'
import { moduleProgress, railTicks, type CourseSection, type ModuleFacts, type ScaleTick } from './course'
import { csvHeader, csvRow, toBundle, type Cell, type ExportBundle } from './export'
import { SURVEY } from '../content/survey'

/**
 * The Progress screen (screens/progress.md), decided here so tests hold it. The route
 * draws exactly this, and saves exactly the two files named at the foot of this file.
 *
 * The row words are progress, never answers: items done, whether each test has been
 * sat, and the competency gain the screen has always shown, computed by the same
 * `competencyGains` the teacher's report uses.
 */

const DOT = '•'

export interface ProgressInput {
  module: Module
  outline: CourseSection[]
  facts: ModuleFacts
  /** `attemptsFor(id, 'pretest')`: the newest run only. */
  pre: Attempt[]
  /** `attemptsFor(id, 'posttest')`: the newest run only. */
  post: Attempt[]
}

export interface ProgressRow {
  moduleId: string
  /** 1-based position in the course. */
  number: number
  title: string
  to: string
  complete: boolean
  /** "Not started • 16 items", "7 of 11 items done" or "Complete". */
  words: string
  /** "Pre-test Done • Post-test Not taken". */
  tests: string
  /** "Competencies gained 1 of 3", or null when no competency has been measured both ways. */
  gains: string | null
  ticks: ScaleTick[]
}

export interface ProgressView {
  rows: ProgressRow[]
  /** Modules with at least one counted item done, complete ones included. */
  started: number
}

function items(n: number): string {
  return `${n} item${n === 1 ? '' : 's'}`
}

function sat(taken: boolean): string {
  return taken ? 'Done' : 'Not taken'
}

export function progressView(all: ProgressInput[]): ProgressView {
  let startedCount = 0
  const rows = all.map(({ module, outline, facts, pre, post }, i): ProgressRow => {
    const p = moduleProgress(outline, facts)
    const started = p.done > 0
    if (started) startedCount++
    const words = p.complete ? 'Complete' : started ? `${p.done} of ${p.total} items done` : `Not started ${DOT} ${items(p.total)}`
    // As the old table: gained out of the competencies measured in order, pre then post.
    const gains = competencyGains(pre, post)
    const gained = gains.filter(g => g.gained).length
    const measured = gains.filter(g => g.ordered && g.pre !== null && g.post !== null).length
    return {
      moduleId: module.id,
      number: i + 1,
      title: module.title,
      to: `/m/${module.id}`,
      complete: p.complete,
      words,
      tests: `Pre-test ${sat(facts.preTaken)} ${DOT} Post-test ${sat(facts.postTaken)}`,
      gains: measured > 0 ? `Competencies gained ${gained} of ${measured}` : null,
      ticks: railTicks(outline, facts, started),
    }
  })
  return { rows, started: startedCount }
}

/** The consent answer as recorded. A record written before the choice existed has none. */
export function consentWords(research: boolean | undefined): string {
  if (research === true) return 'Taking part in the study'
  if (research === false) return 'Not taking part in the study'
  return 'No answer recorded on taking part in the study'
}

export interface SurveyStatus {
  answered: number
  total: number
  /** Every statement answered with a number, and a respondent type chosen. */
  complete: boolean
}

export function surveyStatus(answers: Record<string, number | string> | undefined): SurveyStatus {
  const answered = SURVEY.filter(i => typeof answers?.[i.id] === 'number').length
  return { answered, total: SURVEY.length, complete: answered === SURVEY.length && typeof answers?.respondent === 'string' }
}

// ---------------------------------------------------------------------------
// The two files. This is the glue the Progress screen used to hold inline; it
// lives here so tests/fixtures/characterise/export-store.ts runs the screen's
// own code rather than a copy of it, and the export snapshot holds it byte for
// byte. Every student file is named from the participant code: merge.ts keys
// nothing on the name, but the teacher reads it.
// ---------------------------------------------------------------------------

export interface DataFile {
  name: string
  bundle: ExportBundle
}

export interface SpreadsheetFile {
  name: string
  rows: Cell[][]
}

/** "Save my results for my teacher": the whole store as the lossless bundle. */
export function dataFile(state: StoreV1, exportedAt: string): DataFile {
  return { name: `epas-${state.participant.code}.json`, bundle: toBundle(state, exportedAt) }
}

/** "Save a spreadsheet copy": the same results as one row of the class table, for the student to keep. */
export function spreadsheetFile(state: StoreV1, exportedAt: string): SpreadsheetFile {
  return {
    name: `epas-${state.participant.code}.csv`,
    rows: [csvHeader(), csvRow(state, { exportedAt, filesFromStudent: 1 })],
  }
}
