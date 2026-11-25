import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CheckCircle, Warning } from '@phosphor-icons/react'
import { getTask } from '../content/tasks'
import { itemsDone, markItemDone, setTaskProgress, taskProgress } from '../lib/store'
import type { PerformanceTask } from '../lib/types'
import { Button, ButtonLink } from '../ui/kit'

/**
 * Resolving the task is all this does. The sheet below is keyed on the task
 * id, so moving from one sheet to the next mounts a fresh one rather than
 * reusing the old one's state: the router keeps a component alive when only
 * the params change, and without the key t1's ticks and notes would appear on
 * t2 and then be written under t2. The same defect shipped on the assessment
 * route and is fixed there the same way.
 *
 * The split also keeps every hook out of the component that can return early.
 * Hooks called past a conditional return break the rules of hooks; the
 * valid-to-unknown transition was expected to throw "Rendered fewer hooks
 * than expected" and does not, neither in the browser nor in jsdom on React
 * 19, so the reason to keep them out is the rule rather than a crash anyone
 * has seen. `tests/task-sheet.test.tsx` holds the transition either way.
 */
export default function TaskSheet({ onMarked }: { onMarked?: () => void } = {}) {
  const { taskId = '' } = useParams()
  const task = getTask(taskId)

  if (!task) {
    return <p style={{ fontSize: 15, color: 'var(--ink-3)' }}>That task sheet does not exist.</p>
  }

  return <Sheet key={task.id} task={task} onMarked={onMarked} />
}

/** `/tasks/:taskId`: the same sheet in the reading column, outside the player. */
export function TaskSheetPage() {
  return <div className="reading"><TaskSheet /></div>
}

/** A task's row lives in its home module, the last of `modules` (R17), whichever route opened the sheet. */
function homeModule(task: PerformanceTask): string {
  return task.modules[task.modules.length - 1] ?? ''
}

function Sheet({ task, onMarked }: { task: PerformanceTask; onMarked?: () => void }) {
  const [progress, setProgress] = useState(() => taskProgress(task.id))
  const home = homeModule(task)
  const itemKey = `task/${task.id}`
  const [done, setDone] = useState(() => Object.prototype.hasOwnProperty.call(itemsDone(home), itemKey))
  const doneRef = useRef<HTMLParagraphElement>(null)
  const markedHere = useRef(false)

  // The button unmounts when it is pressed; keep the keyboard where it was by moving to the line that replaces it.
  useEffect(() => {
    if (done && markedHere.current) doneRef.current?.focus()
  }, [done])

  function markDone() {
    markItemDone(home, itemKey)
    markedHere.current = true
    setDone(true)
    onMarked?.()
  }

  // Opening a sheet and reading it is not progress. Nothing is written until
  // the student ticks a step or types a note, so a sheet that was only looked
  // at leaves no record at all. The export reports 0 of n either way, which is
  // the deliberate choice made when those columns were added; what this buys
  // is that `state.tasks` holds only sheets the student actually worked on,
  // so the JSON a teacher collects says which sheets were opened in earnest.
  // Nothing reads the stored `at` yet.
  const touched = useRef(false)

  const total = task.rubric.reduce((n, r) => n + r.points, 0)

  function toggle(i: number) {
    const checked = progress.checked.includes(i)
      ? progress.checked.filter(n => n !== i)
      : [...progress.checked, i]
    const next = { ...progress, checked }
    touched.current = true
    setProgress(next)
    setTaskProgress(task.id, next)
  }

  function note(text: string) {
    touched.current = true
    setProgress(p => ({ ...p, notes: text }))
  }

  // Typed text is written a short moment after typing stops. Writing on every
  // keystroke serialises the whole store per character, which on the low end
  // Android phones these students use shows as typing lag; writing only when
  // the field is left loses text whenever the page goes without a focus change
  // first, which is what the back button, a closed tab and the phone
  // backgrounding the app all do. This is the same conclusion the evaluation
  // survey reached, for the same reason.
  useEffect(() => {
    if (!touched.current) return
    const t = setTimeout(() => setTaskProgress(task.id, progress), 600)
    return () => clearTimeout(t)
  }, [progress, task.id])

  const latest = useRef(progress)
  latest.current = progress
  useEffect(() => () => {
    if (touched.current) setTaskProgress(task.id, latest.current)
  }, [task.id])

  return (
    <div className="task-sheet">
      <h1>{task.title}</h1>
      <p className="item-meta">{`Bench task • ${task.kind === 'group' ? 'Group' : 'Individual'}`}</p>

      <blockquote className="task-brief">
        <p className="task-brief-source">From the Budget of Work</p>
        <p>{task.brief}</p>
      </blockquote>

      <div role="note" aria-label="Safety" className="callout callout--safety">
        <strong><Warning weight="fill" aria-hidden />Safety</strong>
        <ul>
          {task.safety.map(s => <li key={s}>{s}</li>)}
        </ul>
      </div>

      {task.lab && (
        <p>
          <ButtonLink variant="secondary" to={`/labs/${task.lab}`}>Lay out the board on your phone</ButtonLink>
        </p>
      )}

      <h2>How you are marked</h2>
      <p className="task-help">
        Your teacher scores this by watching you work. It is here before the steps so you know
        what you are aiming at, out of {total}.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {['What is marked', 'What full marks looks like', 'Points'].map(h => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {task.rubric.map(r => (
              <tr key={r.criterion}>
                <td>{r.criterion}</td>
                <td>{r.descriptor}</td>
                <td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Steps</h2>
      <p className="task-help">
        Tick these as you go. They are your own record of what you did; your teacher marks
        the work itself, not the ticks.
      </p>
      <ol className="task-steps">
        {task.steps.map((s, i) => (
          <li key={s}>
            <label className="task-step">
              <input type="checkbox" checked={progress.checked.includes(i)} onChange={() => toggle(i)} />
              <span><strong>{i + 1}.</strong> {s}</span>
            </label>
          </li>
        ))}
      </ol>

      <h2 id={`notes-${task.id}`}>Your notes</h2>
      <textarea
        className="task-notes"
        aria-labelledby={`notes-${task.id}`}
        value={progress.notes ?? ''}
        onChange={e => note(e.target.value)}
        rows={5}
        placeholder="What you measured, what you found, what you changed" />

      <p className="task-help">
        Saved on this device as you go. It reaches your teacher when you hand in from{' '}
        <Link to="/progress">Progress</Link>.
      </p>

      {done ? (
        <p ref={doneRef} tabIndex={-1} role="status" className="task-done">
          <CheckCircle weight="fill" aria-hidden />Marked as done
        </p>
      ) : (
        <Button variant="secondary" onClick={markDone}>I have done this task</Button>
      )}
    </div>
  )
}
