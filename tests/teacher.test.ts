import { describe, expect, it } from 'vitest'
import { classTable, codebookRows, parseBundle, rubricRows, toBundle } from '../src/lib/export'
import { groupByStudent, includedStudents, markingList, type LoadedFile } from '../src/lib/merge'
import type { StoreV1 } from '../src/lib/store'
import {
  PIN_TOO_SHORT, PIN_WRONG, checkPin, classFile, codebookFile, fileRows, foldRejected, forExport,
  mergeView, readExport, rubricFile,
} from '../src/lib/teacher'
import { AGREED, DECLINED, LEGACY } from './fixtures/characterise/export-store'

/**
 * Task 5.4: the Teacher screen's glue, moved out of `Teacher.tsx` so the export
 * snapshot runs the screen's own code (tests/fixtures/characterise/export-store.ts)
 * and so it is held here. The consent rule itself is `merge.ts`'s and is held in
 * tests/merge.test.ts; what this file holds is that the glue calls it, and calls it
 * on the right thing.
 */

function text(state: StoreV1, exportedAt: string): string {
  return JSON.stringify(toBundle(state, exportedAt), null, 2)
}

function loaded(state: StoreV1, exportedAt: string, name = `epas-${state.participant.code}.json`): LoadedFile {
  const r = readExport(name, text(state, exportedAt))
  if (!r.ok) throw new Error(r.rejected.reason)
  return r.file
}

const withResearch = (s: StoreV1, research: boolean | undefined): StoreV1 => {
  const participant = { ...s.participant }
  if (research === undefined) delete participant.research
  else participant.research = research
  return { ...s, participant }
}

describe('checkPin', () => {
  it('on a device with no PIN, sets one of four characters or more', () => {
    expect(checkPin(undefined, '1234')).toEqual({ ok: true, set: '1234' })
    expect(checkPin(undefined, 'abcdefgh')).toEqual({ ok: true, set: 'abcdefgh' })
  })

  it('on a device with no PIN, refuses one shorter than four, with the screen\'s words', () => {
    expect(checkPin(undefined, '123')).toEqual({ ok: false, error: PIN_TOO_SHORT })
    expect(checkPin(undefined, '')).toEqual({ ok: false, error: PIN_TOO_SHORT })
    expect(PIN_TOO_SHORT).toBe('Choose at least four characters.')
  })

  it('with a PIN set, unlocks on an exact match only and never sets another', () => {
    expect(checkPin('2468', '2468')).toEqual({ ok: true })
    expect(checkPin('2468', '246')).toEqual({ ok: false, error: PIN_WRONG })
    expect(checkPin('2468', '24680')).toEqual({ ok: false, error: PIN_WRONG })
    expect(checkPin('2468', ' 2468')).toEqual({ ok: false, error: PIN_WRONG })
    expect(PIN_WRONG).toBe('That does not match the PIN set on this device.')
  })
})

describe('readExport', () => {
  it('turns a good file into what merge.ts reads: name, code, state, the consent answer and when it was saved', () => {
    const r = readExport('handed-in.json', text(AGREED, '2026-11-11T09:00:00.000Z'))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const parsed = parseBundle(text(AGREED, '2026-11-11T09:00:00.000Z'))
    if (!parsed.ok) throw new Error('fixture did not parse')
    expect(r.file).toEqual({
      file: 'handed-in.json',
      code: 'EPAS-FIX2A3',
      state: parsed.bundle.state,
      research: true,
      exportedAt: '2026-11-11T09:00:00.000Z',
    })
  })

  it('reads the consent answer from the file: declined is false, a file older than the choice is undefined', () => {
    const d = readExport('d.json', text(DECLINED, '2026-11-12T09:00:00.000Z'))
    expect(d.ok && d.file.research).toBe(false)
    const old = readExport('o.json', text(withResearch(AGREED, undefined), '2026-11-12T09:00:00.000Z'))
    expect(old.ok).toBe(true)
    if (old.ok) expect(old.file.research).toBeUndefined()
  })

  it('rejects a file parseBundle rejects, with parseBundle\'s reason and the file\'s name', () => {
    const bad = parseBundle('{not json')
    expect(bad.ok).toBe(false)
    const r = readExport('broken.json', '{not json')
    expect(r).toEqual({ ok: false, rejected: { file: 'broken.json', reason: bad.ok ? '' : bad.reason } })
  })
})

describe('foldRejected', () => {
  it('replaces a failure of the same name, drops a failure whose file has now been read, keeps the rest', () => {
    const prev = [
      { file: 'a.json', reason: 'old a' },
      { file: 'b.json', reason: 'old b' },
      { file: 'c.json', reason: 'old c' },
    ]
    const ok = [loaded(AGREED, '2026-11-11T09:00:00.000Z', 'b.json')]
    const bad = [{ file: 'a.json', reason: 'new a' }]
    expect(foldRejected(prev, ok, bad)).toEqual([
      { file: 'c.json', reason: 'old c' },
      { file: 'a.json', reason: 'new a' },
    ])
  })
})

describe('the class table the screen saves', () => {
  const files = [
    loaded(AGREED, '2026-11-11T09:00:00.000Z'),
    loaded(DECLINED, '2026-11-12T09:00:00.000Z'),
    loaded(LEGACY, '2026-11-13T09:00:00.000Z'),
  ]
  const groups = groupByStudent(files)

  it('is named epas-class.csv and holds exactly the students merge.ts includes, in load order', () => {
    const f = classFile(groups)
    expect(f.name).toBe('epas-class.csv')
    const expected = classTable(includedStudents(groups).map(forExport))
    expect(f.rows).toEqual(expected.rows)
    expect(f.unreadable).toEqual(expected.unreadable)
    expect(f.rows.slice(1).map(r => r[0])).toEqual(['EPAS-FIX2A3', 'EPAS-FIX4C5'])
  })

  it('never carries a student who declined, even when every group is handed to it', () => {
    const f = classFile(groups)
    expect(JSON.stringify(f.rows)).not.toContain('EPAS-FIX3B4')
  })

  it('leaves out both of a student whose files disagree, and a file older than the consent choice', () => {
    const conflicted = groupByStudent([
      loaded(AGREED, '2026-11-11T09:00:00.000Z'),
      loaded(withResearch(AGREED, false), '2026-11-12T09:00:00.000Z'),
      loaded(withResearch(LEGACY, undefined), '2026-11-13T09:00:00.000Z'),
    ])
    expect(classFile(conflicted).rows).toHaveLength(1)
  })

  it('reports from the newest file of a student, whatever order they were read in, and says how many files they handed in', () => {
    const older = { ...AGREED, participant: { ...AGREED.participant, name: 'Older Name' } }
    for (const order of [[0, 1], [1, 0]]) {
      const pair = [loaded(older, '2026-11-11T09:00:00.000Z'), loaded(AGREED, '2026-11-12T09:00:00.000Z')]
      const twice = groupByStudent(order.map(i => pair[i]!))
      const [header, row] = classFile(twice).rows
      expect(row![header!.indexOf('exported_at')]).toBe('2026-11-12T09:00:00.000Z')
      expect(row![header!.indexOf('name')]).toBe('Test Student')
      expect(row![header!.indexOf('files_from_student')]).toBe(2)
    }
  })

  it('forExport passes the newest file, marks the row as in the study, and counts the files', () => {
    const g = groups[0]!
    expect(forExport(g)).toEqual({
      code: g.code,
      state: g.newest.state,
      from: { inStudy: 'yes', exportedAt: g.newest.exportedAt, filesFromStudent: g.files.length },
    })
  })

  it('the codebook and the rubric sheet: their names, and the rubric covers everyone who handed in', () => {
    expect(codebookFile()).toEqual({ name: 'epas-codebook.csv', rows: codebookRows() })
    const r = rubricFile(groups)
    expect(r).toEqual({ name: 'epas-rubric-sheet.csv', rows: rubricRows(markingList(groups)) })
    expect(JSON.stringify(r.rows)).toContain('EPAS-FIX3B4')
  })
})

describe('mergeView', () => {
  it('splits the class the way merge.ts does, and names the students who handed in more than once', () => {
    const files = [
      loaded(AGREED, '2026-11-11T09:00:00.000Z'),
      loaded(DECLINED, '2026-11-12T09:00:00.000Z'),
      loaded(AGREED, '2026-11-13T09:00:00.000Z'),
    ]
    const v = mergeView(files)
    expect(v.groups).toEqual(groupByStudent(files))
    expect(v.included.map(g => g.code)).toEqual(['EPAS-FIX2A3'])
    expect(v.excluded.map(g => g.code)).toEqual(['EPAS-FIX3B4'])
    expect(v.marking).toEqual([{ code: 'EPAS-FIX2A3' }, { code: 'EPAS-FIX3B4' }])
    expect(v.repeated.map(g => g.code)).toEqual(['EPAS-FIX2A3'])
  })
})

describe('fileRows: the per-file table', () => {
  it('one row per file read, then one per file that could not be read, each saying whether it reaches the table', () => {
    const files = [
      loaded(AGREED, '2026-11-11T09:00:00.000Z', 'first.json'),
      loaded(DECLINED, '2026-11-12T09:00:00.000Z'),
      loaded(AGREED, '2026-11-13T09:00:00.000Z', 'second.json'),
      loaded(withResearch(LEGACY, undefined), '2026-11-14T09:00:00.000Z'),
    ]
    const rows = fileRows(files, [{ file: 'broken.json', reason: 'whatever' }])
    expect(rows.map(r => [r.file, r.code, r.takingPart, r.inTable])).toEqual([
      ['first.json', 'EPAS-FIX2A3', 'Yes', 'No, a newer file is used'],
      ['epas-EPAS-FIX3B4.json', 'EPAS-FIX3B4', 'No', 'No, left out'],
      ['second.json', 'EPAS-FIX2A3', 'Yes', 'Yes'],
      ['epas-EPAS-FIX4C5.json', 'EPAS-FIX4C5', 'No answer', 'No, left out'],
      ['broken.json', '', '', 'Could not be read'],
    ])
    expect(new Set(rows.map(r => r.key)).size).toBe(rows.length)
  })

  it('says "Yes" for a file exactly when its student is included and it is the file reported from', () => {
    const files = [
      loaded(AGREED, '2026-11-11T09:00:00.000Z'),
      loaded(withResearch(AGREED, false), '2026-11-12T09:00:00.000Z'),
      loaded(LEGACY, '2026-11-13T09:00:00.000Z'),
    ]
    const rows = fileRows(files, [])
    const included = includedStudents(groupByStudent(files))
    const inTable = rows.filter(r => r.inTable === 'Yes').map(r => r.code)
    expect(inTable).toEqual(included.map(g => g.code))
    expect(inTable).toEqual(['EPAS-FIX4C5'])
  })

  it('consent is decided per student: the agreeing file of a student whose files disagree is left out, even when it is the newest', () => {
    const rows = fileRows([
      loaded(withResearch(AGREED, false), '2026-11-11T09:00:00.000Z', 'refused.json'),
      loaded(AGREED, '2026-11-12T09:00:00.000Z', 'agreed-later.json'),
    ], [])
    expect(rows.map(r => [r.file, r.takingPart, r.inTable])).toEqual([
      ['refused.json', 'No', 'No, left out'],
      ['agreed-later.json', 'Yes', 'No, left out'],
    ])
  })
})
