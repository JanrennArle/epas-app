import type { Attempt, StoreV1 } from '../../../src/lib/store'
import type { LoadedFile } from '../../../src/lib/merge'
import { groupByStudent, includedStudents, markingList } from '../../../src/lib/merge'
import { classTable, codebookRows, parseBundle, rubricRows, toBundle, toCsv } from '../../../src/lib/export'
import { dataFile, spreadsheetFile } from '../../../src/lib/progress'

/**
 * Fixed stores for `tests/export-snapshot.test.ts` (task 0.2), and the export
 * pipeline run over them exactly as the Progress and Teacher screens run it.
 * Progress's glue is called, not copied (`dataFile` and `spreadsheetFile` in
 * src/lib/progress.ts, task 5.2); the class table below is still a copy of
 * `forExport` in Teacher.tsx until task 5.4 moves it.
 * Not a test file: it holds no `it`, so importing it runs nothing.
 *
 * The stores are written to reach every branch of the row that matters to
 * the research: a retaken pre-test (only the newest run counts), a matched
 * post-test, a module with only a pre-test (gain blank), legacy attempts with
 * no `runId`, formative attempts, sims, a survey with text a spreadsheet
 * would run as a formula, a task sheet, a saved PCB board (left out of the
 * bundle), a student who declined (left out of the class table) and one who
 * agreed.
 */

const COMP = {
  m1c1: 'Explain the overview of Electronic Systems Servicing.',
  m1c2: 'Discuss electronic components identification.',
  m1c3: 'Demonstrate procedures in testing electronic components.',
  m4c1: 'Discuss the procedures in servicing appliances with heating components.',
}

function run(
  moduleId: string, context: Attempt['context'], at: string, runId: string | undefined,
  marks: [itemId: string, competency: string, correct: boolean][],
): Attempt[] {
  return marks.map(([itemId, competency, correct]) => ({
    itemId, moduleId, competency, correct, at, context, ...(runId === undefined ? {} : { runId }),
  }))
}

export const AGREED: StoreV1 = {
  schemaVersion: 1,
  participant: { code: 'EPAS-FIX2A3', name: 'Test Student', consentedAt: '2026-11-01T01:00:00.000Z', research: true },
  modules: {
    m1: { started: '2026-11-01T02:00:00.000Z', completedOutcomes: ['lo2'] },
    m2: { started: '2026-11-02T02:00:00.000Z', completedOutcomes: ['lo1'] },
  },
  attempts: [
    // First pre-test sitting, superseded by the retake below.
    ...run('m1', 'pretest', '2026-11-01T01:10:00.000Z', 'aaaaaaaaaaaaaaa1', [
      ['b-m1-c1-a', COMP.m1c1, true], ['b-m1-c2-a', COMP.m1c2, true], ['b-m1-c3-a', COMP.m1c3, true],
    ]),
    // The retake: the run the gain is measured from.
    ...run('m1', 'pretest', '2026-11-01T01:20:00.000Z', 'aaaaaaaaaaaaaaa2', [
      ['b-m1-c1-a', COMP.m1c1, true], ['b-m1-c2-a', COMP.m1c2, false], ['b-m1-c3-a', COMP.m1c3, false],
    ]),
    ...run('m1', 'formative', '2026-11-01T02:30:00.000Z', 'aaaaaaaaaaaaaaa3', [
      ['m1-lo2-q1', COMP.m1c2, true], ['m1-lo2-q2', COMP.m1c2, false],
    ]),
    ...run('m1', 'posttest', '2026-11-05T01:00:00.000Z', 'aaaaaaaaaaaaaaa4', [
      ['b-m1-c1-b', COMP.m1c1, true], ['b-m1-c2-b', COMP.m1c2, true], ['b-m1-c3-b', COMP.m1c3, false],
    ]),
    // A module with a pre-test and no post-test: the gain stays blank.
    ...run('m4', 'pretest', '2026-11-06T01:00:00.000Z', 'aaaaaaaaaaaaaaa5', [
      ['b-m4-c1-a', COMP.m4c1, false],
    ]),
  ],
  sims: [
    { simId: 'hotspot', moduleId: 'm1', score: 0.8, at: '2026-11-01T02:10:00.000Z', evidence: { picks: 5 }, runId: 'bbbbbbbbbbbbbbb1' },
    { simId: 'hotspot', moduleId: 'm1', score: 1, at: '2026-11-01T02:20:00.000Z', evidence: { picks: 5 }, runId: 'bbbbbbbbbbbbbbb2' },
    { simId: 'match', moduleId: 'm2', score: 0.5, at: '2026-11-02T02:10:00.000Z', evidence: {} },
  ],
  survey: { fs1: 5, rl1: 4, pe1: 2, respondent: 'student', comments: '-slow on my phone, "but" fine\nsecond line' },
  tasks: { t1: { checked: [0, 2], notes: 'regulator, 7805', at: '2026-11-03T01:00:00.000Z' } },
  pcb: { psu: { circuit: 'psu', placements: [], traces: [] } } as unknown as StoreV1['pcb'],
}

export const DECLINED: StoreV1 = {
  schemaVersion: 1,
  participant: { code: 'EPAS-FIX3B4', consentedAt: '2026-11-01T01:00:00.000Z', research: false },
  modules: {},
  attempts: run('m1', 'pretest', '2026-11-01T01:15:00.000Z', 'ccccccccccccccc1', [
    ['b-m1-c1-a', COMP.m1c1, false], ['b-m1-c2-a', COMP.m1c2, false], ['b-m1-c3-a', COMP.m1c3, false],
  ]),
  sims: [],
}

/** Written before runs existed: no `runId` on any attempt. */
export const LEGACY: StoreV1 = {
  schemaVersion: 1,
  participant: { code: 'EPAS-FIX4C5', consentedAt: '2026-10-01T01:00:00.000Z', research: true },
  modules: { m1: { completedOutcomes: ['lo2', 'lo3'] } },
  attempts: [
    ...run('m1', 'pretest', '2026-10-01T01:10:00.000Z', undefined, [
      ['b-m1-c1-a', COMP.m1c1, false], ['b-m1-c2-a', COMP.m1c2, true], ['b-m1-c3-a', COMP.m1c3, false],
    ]),
    ...run('m1', 'posttest', '2026-10-09T01:10:00.000Z', undefined, [
      ['b-m1-c1-b', COMP.m1c1, true], ['b-m1-c2-b', COMP.m1c2, true], ['b-m1-c3-b', COMP.m1c3, true],
    ]),
  ],
  sims: [],
}

export const EXPORTED_AT = '2026-11-14T08:00:00.000Z'

export interface ExportSnapshot {
  /** What the Progress screen's "Save my work" writes, as JSON text. */
  bundle: string
  /** What the Progress screen's CSV button writes. */
  studentCsv: string
  /** The teacher's merged class table from the three students' files. */
  classCsv: string
  unreadable: string[]
  codebookCsv: string
  rubricCsv: string
}

/** Runs the export as the screens do, with the clock fixed. */
export function buildExportSnapshot(): ExportSnapshot {
  const files: LoadedFile[] = [AGREED, DECLINED, LEGACY].map((state, n) => {
    const exportedAt = `2026-11-1${n + 1}T09:00:00.000Z`
    const parsed = parseBundle(JSON.stringify(toBundle(state, exportedAt)))
    if (!parsed.ok) throw new Error(parsed.reason)
    const s = parsed.bundle.state
    return { file: `epas-${s.participant.code}.json`, code: s.participant.code, state: s, research: s.participant.research, exportedAt: parsed.bundle.exportedAt }
  })
  const groups = groupByStudent(files)
  // As `forExport` in src/routes/Teacher.tsx.
  const table = classTable(includedStudents(groups).map(g => ({
    code: g.code,
    state: g.newest.state,
    from: { inStudy: 'yes', exportedAt: g.newest.exportedAt, filesFromStudent: g.files.length },
  })))

  // The student's two files come from the Progress screen's own code (task 5.2), so a
  // change to what that screen saves fails the snapshot. `downloadJson` and
  // `downloadCsv` (src/ui/download.ts) add the indentation and the byte order mark.
  return {
    bundle: JSON.stringify(dataFile(AGREED, EXPORTED_AT).bundle, null, 2),
    studentCsv: toCsv(spreadsheetFile(AGREED, EXPORTED_AT).rows),
    classCsv: toCsv(table.rows),
    unreadable: table.unreadable,
    codebookCsv: toCsv(codebookRows()),
    rubricCsv: toCsv(rubricRows(markingList(groups))),
  }
}
