import { useMemo, useRef, useState } from 'react'
import { Warning } from '@phosphor-icons/react'
import { setTeacherPin, teacherPin } from '../lib/store'
import { addLoaded, whyLeftOut, type LoadedFile } from '../lib/merge'
import {
  NOT_READ_FROM_DISK, checkPin, classFile, codebookFile, fileRows, foldRejected, mergeView, readExport,
  rubricFile, type Rejected,
} from '../lib/teacher'
import { downloadCsv } from '../ui/download'
import { Button, Card } from '../ui/kit'

/**
 * Teacher (screens/teacher.md): the PIN, then the merge of a class's files into one CSV.
 * Every decision is src/lib/teacher.ts, which asks merge.ts who is in the study; this
 * screen draws what those return and saves exactly the files they name. The consent rule
 * broke three times in glue like this screen used to hold, so none is left here.
 */
export default function Teacher() {
  const [unlocked, setUnlocked] = useState(false)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [loaded, setLoaded] = useState<LoadedFile[]>([])
  const [rejected, setRejected] = useState<Rejected[]>([])
  // Students whose file was read and accepted but could not be turned into a
  // row. Kept in state so the teacher is told on screen; a table that
  // silently replaced a student with blanks would be found in the analysis,
  // months later, by someone who could no longer ask them to hand in again.
  const [unreadable, setUnreadable] = useState<string[]>([])

  function unlock() {
    const result = checkPin(teacherPin(), pin)
    if (!result.ok) { setPinError(result.error); return }
    if (result.set !== undefined) setTeacherPin(result.set)
    setUnlocked(true)
    setPinError('')
  }

  async function take(files: FileList | null) {
    if (!files || files.length === 0) return
    const ok: LoadedFile[] = []
    const bad: Rejected[] = []
    for (const file of Array.from(files)) {
      let text: string
      try {
        text = await file.text()
      } catch {
        bad.push({ file: file.name, reason: NOT_READ_FROM_DISK })
        continue
      }
      const result = readExport(file.name, text)
      if (result.ok) ok.push(result.file)
      else bad.push(result.rejected)
    }
    setLoaded(prev => addLoaded(prev, ok))
    setRejected(prev => foldRejected(prev, ok, bad))
  }

  const fileInput = useRef<HTMLInputElement>(null)

  function clearAll() {
    setLoaded([])
    setRejected([])
    // Or the gaps panel keeps naming students from the class that just left.
    setUnreadable([])
    // Otherwise the browser keeps showing "3 files" beside an empty screen.
    if (fileInput.current) fileInput.current.value = ''
  }

  const view = useMemo(() => mergeView(loaded), [loaded])
  const { included, excluded, marking, repeated } = view
  const rows = useMemo(() => fileRows(loaded, rejected), [loaded, rejected])
  const anyFiles = loaded.length + rejected.length > 0

  if (!unlocked) {
    const first = teacherPin() === undefined
    return (
      <div className="page tool">
        <h1>Teacher tools</h1>
        <Card className="tool-card">
          <p className="tool-note">
            {first
              ? 'Choose a PIN for this device. It keeps a student who wanders in from seeing this screen. It is not a password and it protects nothing else.'
              : 'Enter the PIN set on this device.'}
          </p>
          <label className="field-label" htmlFor="teacher-pin">PIN</label>
          <input id="teacher-pin" className="input input--text tool-pin" value={pin}
            onChange={e => { setPin(e.target.value); setPinError('') }}
            type="password" inputMode="numeric" autoComplete="off"
            aria-invalid={pinError ? true : undefined}
            aria-describedby={pinError ? 'teacher-pin-error' : undefined} />
          {pinError && <p id="teacher-pin-error" role="alert" className="field-error">{pinError}</p>}
          <div className="tool-actions">
            <Button variant="primary" onClick={unlock}>{first ? 'Set this PIN' : 'Unlock'}</Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="page tool">
      <h1>Merge a class</h1>
      <p className="tool-lede">
        Select the JSON files your students handed in. Everything happens on this device;
        nothing is uploaded. You can select more than once if your files sit in different
        folders. You get one table with a row per student, and a codebook that explains
        what each column means.
      </p>

      <Card className="tool-card">
        <h2 id="teacher-files-h">Files handed in</h2>
        <div className="tool-actions">
          <input ref={fileInput} className="file-input" type="file" accept="application/json,.json" multiple
            aria-labelledby="teacher-files-h"
            onChange={e => { void take(e.target.files) }} />
          {anyFiles && <Button onClick={clearAll}>Start again</Button>}
        </div>
      </Card>

      {anyFiles && (
        <Card className="tool-card" role="group" aria-labelledby="teacher-read-h">
          <h2 id="teacher-read-h">
            {included.length} student{included.length === 1 ? '' : 's'} will be in the table,
            from {loaded.length} file{loaded.length === 1 ? '' : 's'}.
          </h2>

          {excluded.length > 0 && (
            <div className="callout callout--caution">
              <strong><Warning weight="fill" aria-hidden />Left out on purpose</strong>
              <ul>
                {excluded.map(g => (
                  <li key={g.code}>
                    <strong className="code-inline">{g.code}</strong> {whyLeftOut(g)}.{' '}
                    <span className="tool-files">({[...new Set(g.files.map(f => f.file))].join(', ')})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {repeated.length > 0 && (
            <div role="alert" className="callout callout--caution">
              <strong><Warning weight="fill" aria-hidden />Handed in more than once</strong>
              <p>
                {repeated.map(g => g.code).join(', ')} appear{repeated.length === 1 ? 's' : ''} in more
                than one file. Where the files agree, the most recent one is used. Check before you
                analyse: this is usually one student handing in twice, or two students who were never
                given separate codes on a shared machine.
              </p>
            </div>
          )}

          {rejected.length > 0 && (
            <>
              <h3>Could not be read</h3>
              <ul className="tool-list">
                {rejected.map(r => <li key={r.file}>{r.file}. {r.reason}</li>)}
              </ul>
            </>
          )}

          <div className="table-wrap tool-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Student code</th>
                  <th scope="col">Taking part</th>
                  <th scope="col">In the class table</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.key}>
                    <td>{r.file}</td>
                    <td className="code-inline">{r.code}</td>
                    <td>{r.takingPart}</td>
                    <td>{r.inTable}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="tool-card">
        <h2>Files to save</h2>
        <div className="tool-actions">
          <Button
            variant="primary"
            onClick={() => {
              const f = classFile(view.groups)
              setUnreadable(f.unreadable)
              downloadCsv(f.name, f.rows)
            }}
            disabled={included.length === 0}>
            Save the class table
          </Button>
          <Button onClick={() => { const f = codebookFile(); downloadCsv(f.name, f.rows) }}>
            Save the codebook
          </Button>
          <Button
            onClick={() => { const f = rubricFile(view.groups); downloadCsv(f.name, f.rows) }}
            disabled={marking.length === 0}>
            Save the rubric scoring sheet
          </Button>
        </div>

        {marking.length > 0 && (
          <p className="meta tool-foot">
            The class table holds the {included.length === 1 ? 'one student' : `${included.length} students`} who
            agreed to take part. The rubric scoring sheet is a blank marking grid and covers
            all {marking.length}, because a student who declined the study is still a student
            whose performance tasks you mark.
          </p>
        )}

        {unreadable.length > 0 && (
          <div role="status" className="callout callout--caution">
            <strong><Warning weight="fill" aria-hidden />Saved, with gaps</strong>
            <p>
              The table saved, but {unreadable.length === 1 ? 'one student' : `${unreadable.length} students`} could
              not be read into a row. Those rows carry the code and nothing else, so the table is
              still usable. Ask them to export and hand in again.
            </p>
            <ul>
              {unreadable.map(code => <li key={code}>{code}</li>)}
            </ul>
          </div>
        )}
      </Card>
    </div>
  )
}
