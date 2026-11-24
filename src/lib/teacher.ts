import { classTable, codebookRows, parseBundle, rubricRows, type Cell, type ClassStudent } from './export'
import {
  excludedStudents, exportKey, groupByStudent, includedStudents, markingList,
  type LoadedFile, type StudentGroup,
} from './merge'

/**
 * The Teacher screen's glue (screens/teacher.md), moved out of `Teacher.tsx` in task 5.4
 * so that tests/fixtures/characterise/export-store.ts runs the screen's own code and the
 * export snapshot holds the class table byte for byte, the same way src/lib/progress.ts
 * holds the student's two files.
 *
 * `merge.ts` owns the consent rule. Nothing here decides who is in the study: every
 * function below asks `includedStudents`, `excludedStudents` or `markingList`. The consent
 * promise broke three times in glue like this, never in the rule, which is why the glue
 * is here, under test, and not in a component.
 */

export interface Rejected {
  file: string
  reason: string
}

// ---------------------------------------------------------------------------
// The PIN. It keeps a student who wanders in from seeing the screen; it is not a
// password and protects nothing else (the screen says so).
// ---------------------------------------------------------------------------

export const PIN_TOO_SHORT = 'Choose at least four characters.'
export const PIN_WRONG = 'That does not match the PIN set on this device.'

export type PinResult =
  | { ok: true; /** A PIN to store: only on a device that had none. */ set?: string }
  | { ok: false; error: string }

/** What "Set this PIN" or "Unlock" does with what was typed. */
export function checkPin(stored: string | undefined, entered: string): PinResult {
  if (stored === undefined) {
    if (entered.length < 4) return { ok: false, error: PIN_TOO_SHORT }
    return { ok: true, set: entered }
  }
  return entered === stored ? { ok: true } : { ok: false, error: PIN_WRONG }
}

// ---------------------------------------------------------------------------
// Reading the files handed in.
// ---------------------------------------------------------------------------

export const NOT_READ_FROM_DISK = 'This file could not be read from the disk.'

export type ReadResult =
  | { ok: true; file: LoadedFile }
  | { ok: false; rejected: Rejected }

/** One handed-in file, as text, turned into what merge.ts groups. */
export function readExport(name: string, text: string): ReadResult {
  const result = parseBundle(text)
  if (!result.ok) return { ok: false, rejected: { file: name, reason: result.reason } }
  const state = result.bundle.state
  return {
    ok: true,
    file: {
      file: name,
      code: state.participant.code,
      state,
      research: state.participant.research,
      exportedAt: result.bundle.exportedAt,
    },
  }
}

/**
 * The "Could not be read" list after another selection: a failure is replaced by a
 * newer failure of the same name, and dropped once a file of that name has been read.
 * This list is only ever shown; nothing read is ever evicted by a name (merge.ts,
 * `addLoaded`).
 */
export function foldRejected(previous: Rejected[], ok: LoadedFile[], bad: Rejected[]): Rejected[] {
  const failedNames = bad.map(b => b.file)
  return [
    ...previous.filter(p => !failedNames.includes(p.file) && !ok.some(o => o.file === p.file)),
    ...bad,
  ]
}

// ---------------------------------------------------------------------------
// What the screen shows about the class.
// ---------------------------------------------------------------------------

export interface MergeView {
  groups: StudentGroup[]
  /** In the class table. */
  included: StudentGroup[]
  /** Left out on purpose, each with `whyLeftOut`. */
  excluded: StudentGroup[]
  /** Everyone who handed in: the blank marking grid. */
  marking: { code: string }[]
  /** Students with more than one file. */
  repeated: StudentGroup[]
}

export function mergeView(loaded: LoadedFile[]): MergeView {
  const groups = groupByStudent(loaded)
  return {
    groups,
    included: includedStudents(groups),
    excluded: excludedStudents(groups),
    // Who the blank marking grid covers is a consent question, so merge.ts decides it,
    // next to the filter the class table uses.
    marking: markingList(groups),
    repeated: groups.filter(g => g.files.length > 1),
  }
}

export interface FileRow {
  key: string
  file: string
  /** Blank for a file that could not be read. */
  code: string
  /** "Yes", "No" or "No answer" (a file from before the choice existed); blank when unread. */
  takingPart: string
  /** "Yes", "No, a newer file is used", "No, left out" or "Could not be read". */
  inTable: string
}

function takingPart(research: boolean | undefined): string {
  if (research === true) return 'Yes'
  if (research === false) return 'No'
  return 'No answer'
}

/**
 * The per-file table: every file the teacher selected, in the order read, then every
 * file that could not be read. "Yes" means this very file is the one a row of the class
 * table is built from, which is exactly a file that is its included student's newest.
 */
export function fileRows(loaded: LoadedFile[], rejected: Rejected[]): FileRow[] {
  const groups = groupByStudent(loaded)
  const included = new Set(includedStudents(groups).map(g => g.code))
  const newest = new Set(groups.map(g => exportKey(g.newest)))
  return [
    ...loaded.map((f): FileRow => ({
      key: `read|${exportKey(f)}`,
      file: f.file,
      code: f.code,
      takingPart: takingPart(f.research),
      inTable: !included.has(f.code) ? 'No, left out' : newest.has(exportKey(f)) ? 'Yes' : 'No, a newer file is used',
    })),
    ...rejected.map((r): FileRow => ({
      key: `unread|${r.file}`,
      file: r.file,
      code: '',
      takingPart: '',
      inTable: 'Could not be read',
    })),
  ]
}

// ---------------------------------------------------------------------------
// The three files the screen saves. `downloadCsv` (src/ui/download.ts) adds the
// byte order mark; everything else in the file is decided here.
// ---------------------------------------------------------------------------

export interface CsvFile {
  name: string
  rows: Cell[][]
}

/** What `classTable` needs from a merged student, and nothing more. */
export function forExport(g: StudentGroup): ClassStudent {
  return {
    code: g.code,
    state: g.newest.state,
    from: {
      inStudy: 'yes',
      exportedAt: g.newest.exportedAt,
      filesFromStudent: g.files.length,
    },
  }
}

/**
 * "Save the class table". It takes every group and filters them itself, through
 * `includedStudents`, so a caller cannot hand it a list that skipped the consent rule.
 */
export function classFile(groups: StudentGroup[]): CsvFile & { unreadable: string[] } {
  const table = classTable(includedStudents(groups).map(forExport))
  return { name: 'epas-class.csv', rows: table.rows, unreadable: table.unreadable }
}

/** "Save the codebook". */
export function codebookFile(): CsvFile {
  return { name: 'epas-codebook.csv', rows: codebookRows() }
}

/** "Save the rubric scoring sheet": everyone who handed in (merge.ts, `markingList`, says why). */
export function rubricFile(groups: StudentGroup[]): CsvFile {
  return { name: 'epas-rubric-sheet.csv', rows: rubricRows(markingList(groups)) }
}
