import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, LockSimple } from '@phosphor-icons/react'
import { MODULES, getModule } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import { competencyGains, gradeForm } from '../lib/assess'
import { moduleOutline, testView, type TestPhase } from '../lib/course'
import { attemptsFor, hasTaken, moduleFacts, newRunId, recordAttempt } from '../lib/store'
import type { AttemptContext } from '../lib/store'
import { useTestMode } from '../ui/chrome'
import { Button, ButtonLink, Callout, Card, ProgressBar } from '../ui/kit'
import { NotFound } from '../ui/NotFound'

const PHASES = {
  pre: { form: 'A', context: 'pretest', title: 'Pre-test' },
  post: { form: 'B', context: 'posttest', title: 'Post-test' },
} as const

/** The Before card's three lines (screens/test-runner.md). None names a subject's answer. */
const INTRO: Record<TestPhase, string[]> = {
  pre: [
    'This test shows what you already know before the lessons. It is fine not to know an answer.',
    'There is no feedback. You will not be told which answers were right.',
    'The lessons in this module open when you submit it.',
  ],
  post: [
    'This test matches the pre-test, with one question on each competency in this module.',
    'There is no feedback. You will not be told which answers were right.',
    'Take it after the lessons, so that it shows what you have learned.',
  ],
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * The pre-test and post-test (screens/test-runner.md, design-system.md 7.11). This is the
 * research instrument, so the redesign changed its clothes and nothing else: the items
 * served, their order, the grading, one `recordAttempt` per item under one `runId` written
 * exactly once, the retake rule and the score line are as they were, held by
 * `tests/test-runner.test.tsx`. Nothing here imports the practice quiz or draws its
 * feedback: there is no rationale and no right or wrong mark, before or after submit.
 *
 * Three states: Before (app chrome, a card and "Start"), Sitting (test mode: the shell
 * shows the test bar alone, and Leave asks first), After (app chrome, the score line and
 * the module's scale). The whole sitting stays in React state until Submit; leaving loses
 * it, as it always did. A post-test before the pre-test is locked and mounts nothing.
 */
export default function Assessment() {
  const { moduleId = '', phase = '' } = useParams()
  // Keyed so the form remounts whenever the route changes. React Router keeps
  // the same component mounted when only the params move, so without this the
  // answers and the finished result of one test carry into the next: going
  // from a completed pre-test to the post-test showed it already finished,
  // reporting the pre-test's score while recording no post-test at all.
  return <AssessmentForm key={`${moduleId}/${phase}`} moduleId={moduleId} phase={phase} />
}

type Stage = 'before' | 'sitting' | 'after'

function AssessmentForm({ moduleId, phase }: { moduleId: string; phase: string }) {
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>('before')
  const [responses, setResponses] = useState<Record<string, number>>({})
  const [done, setDone] = useState<{ correct: number; total: number; firstSitting: boolean } | null>(null)
  // The test's own tick lands once, after a pointer Submit only (design-system.md 5).
  const [landed, setLanded] = useState(false)
  const [leaving, setLeaving] = useState(false)
  // A ref rather than `done`, because two clicks landing in the same tick both
  // read the old state and would each write a run. This sitting is one row in
  // the teacher's data, so it must be written exactly once.
  const written = useRef(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  const spec = phase === 'pre' || phase === 'post' ? PHASES[phase] : undefined
  const module = getModule(moduleId)
  const items = spec && module ? bankFor(moduleId, spec.form) : []
  const view = spec && module
    ? testView(module, MODULES, moduleOutline(module, TASKS, bankFor(module.id, 'A').length), moduleFacts(module.id),
      phase as TestPhase, items.length, { landed, firstSitting: done?.firstSitting ?? true })
    : null

  // Test mode only while the questions are on screen; app chrome before Start and after Submit.
  useTestMode(stage === 'sitting' && view ? view.name : null, () => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setLeaving(true)
  })

  // A new stage starts at the top, with focus on its heading (the Start and Submit buttons
  // it was on have gone). Not on first arrival, which keeps the browser's own focus start.
  const shown = useRef(stage)
  useEffect(() => {
    if (shown.current === stage) return
    shown.current = stage
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [stage])

  // "Keep going": focus goes back where Leave was pressed, once the dialog has gone and stopped
  // holding focus (returning it while the dialog still traps focus pulls it straight back in).
  useEffect(() => {
    if (leaving || !returnFocus.current) return
    returnFocus.current.focus()
    returnFocus.current = null
  }, [leaving])

  if (!spec || !module || !view) return <NotFound module={module} />

  if (items.length === 0) {
    return (
      <div className="test">
        <div className="reading">
          <h1>{view.name}</h1>
          <p className="item-meta">This module has no test yet.</p>
        </div>
      </div>
    )
  }

  const answered = items.filter(i => responses[i.id] !== undefined).length
  const ready = answered === items.length
  const retake = hasTaken(moduleId, spec.context as AttemptContext)

  function submit(e: MouseEvent) {
    if (written.current) return
    written.current = true
    const firstSitting = !hasTaken(moduleId, spec!.context as AttemptContext)
    const runId = newRunId()
    const at = new Date().toISOString()
    for (const item of items) {
      recordAttempt({
        itemId: item.id,
        moduleId,
        competency: item.competency,
        correct: responses[item.id] === item.answer,
        at,
        context: spec!.context as AttemptContext,
        runId,
      })
    }
    setLanded(e.detail > 0)
    setDone({ ...gradeForm(items, responses), firstSitting })
    setStage('after')
  }

  if (stage === 'after' && done) {
    // Only the post-test has something to compare against. `measured` counts
    // the competencies the student actually sat on both sides, so a partly
    // completed pair reports honestly instead of counting a missing pre-test
    // as a competency not yet held.
    const gains = phase === 'post'
      ? competencyGains(attemptsFor(moduleId, 'pretest'), attemptsFor(moduleId, 'posttest'))
      : []
    const gained = gains.filter(g => g.gained).length
    const measured = gains.filter(g => g.ordered && g.pre !== null && g.post !== null).length
    const number = MODULES.indexOf(module) + 1

    return (
      <div className="test">
        <div className="reading recorded">
          <h1 ref={headingRef} tabIndex={-1}>{spec.title} recorded</h1>
          <p className="item-meta">Test • Done</p>
          <p role="status" className="score num">You answered {done.correct} of {done.total} correctly.</p>

          {phase === 'pre' && (
            <>
              <p className="opened">The lessons in Module {number} are now open.</p>
              <p className="test-note">
                The answers are not shown, because you will sit a matching test on the same
                competencies after the module and seeing them now would change the result.
              </p>
            </>
          )}

          {phase === 'post' && measured > 0 && (
            <p className="opened">
              {gained === 0
                ? `Comparing this with your pre-test, none of the ${measured} competencies moved from wrong to right.`
                : `Comparing this with your pre-test, ${gained} of the ${measured} competencies moved from wrong to right.`}
            </p>
          )}

          {phase === 'post' && measured === 0 && (
            <p className="test-note">There is no pre-test on this module to compare this with.</p>
          )}

          <ProgressBar ticks={view.ticks} size="large" label="Module progress" />
          <p className="lead-words num">{view.words}</p>
          <ButtonLink variant="primary" large to={view.after.to}>
            {view.after.label}
            {view.after.label === 'Start the first lesson' && <ArrowRight className="fwd" aria-hidden="true" />}
          </ButtonLink>
        </div>
      </div>
    )
  }

  if (stage === 'sitting') {
    return (
      <div className="test">
        <div className="reading" inert={leaving}>
          <h1 ref={headingRef} tabIndex={-1} className="vh">{view.name}</h1>
          {items.map((item, n) => (
            <fieldset key={item.id} className="q">
              <legend><span className="qn">Question {n + 1} of {items.length}</span></legend>
              <p className="stem">{item.stem}</p>
              <div className="options">
                {item.options.map((opt, i) => (
                  <label key={i} className="option">
                    <input type="radio" name={item.id}
                      checked={responses[item.id] === i}
                      onChange={() => setResponses(r => ({ ...r, [item.id]: i }))} />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="nextbar test-foot" inert={leaving}>
          <div className="nextbar-inner">
            <span className="answered num">{answered} of {items.length} answered</span>
            <button type="button" className="btn btn--primary btn--lg" onClick={submit} disabled={!ready}>Submit</button>
          </div>
        </div>
        {leaving && (
          <LeaveDialog
            onKeep={() => setLeaving(false)}
            onLeave={() => navigate(`/m/${moduleId}`)}
          />
        )}
      </div>
    )
  }

  return (
    <div className="test">
      <div className="reading">
        <Link className="back" to={`/m/${moduleId}`}>
          <ArrowLeft weight="bold" aria-hidden="true" />Module {MODULES.indexOf(module) + 1}
        </Link>
        <h1>{view.name}</h1>
        <p className="item-meta">{view.meta}</p>
        {view.locked ? (
          <Card className="lock-card">
            <LockSimple size={28} aria-hidden="true" />
            <p>Take the pre-test first</p>
            <ButtonLink variant="primary" to={`/m/${moduleId}/test/pre`}>Take the pre-test</ButtonLink>
          </Card>
        ) : (
          <Card className="test-intro">
            <ul className="test-list">
              {INTRO[phase as TestPhase].map(line => <li key={line}>{line}</li>)}
            </ul>
            {retake && (
              <Callout tone="caution">
                <p>You have taken this before. Submitting again replaces your earlier result.</p>
              </Callout>
            )}
            {view.left > 0 && (
              <Callout tone="caution">
                <p>You have {view.left} of {view.total} items left in this module. You can still take the post-test now.</p>
              </Callout>
            )}
            <Button variant="primary" large onClick={() => setStage('sitting')}>Start the {phase}-test</Button>
          </Card>
        )}
      </div>
    </div>
  )
}

/**
 * "Leave the test?" (design-system.md 7.11). A modal confirmation: focus starts on "Keep
 * going", stays inside while it is open, and Escape is "Keep going". Leaving loses the
 * sitting, as the browser's back button always did; nothing is kept of a half sitting.
 */
function LeaveDialog({ onKeep, onLeave }: { onKeep: () => void; onLeave: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    keepRef.current?.focus()
    document.body.classList.add('dialog-open')
    const keepInside = (e: FocusEvent) => {
      if (dialog && e.target instanceof Node && !dialog.contains(e.target)) keepRef.current?.focus()
    }
    document.addEventListener('focusin', keepInside)
    return () => {
      document.removeEventListener('focusin', keepInside)
      document.body.classList.remove('dialog-open')
    }
  }, [])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onKeep()
      return
    }
    if (e.key !== 'Tab' || !dialogRef.current) return
    const stops = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    const first = stops[0]
    const last = stops[stops.length - 1]
    if (!first || !last) return
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="dialog-scrim">
      <div ref={dialogRef} className="dialog" role="alertdialog" aria-modal="true"
        aria-labelledby="leave-title" aria-describedby="leave-text" onKeyDown={onKeyDown}>
        <h2 id="leave-title">Leave the test?</h2>
        <p id="leave-text">Your answers so far will not be saved.</p>
        <div className="dialog-actions">
          <button ref={keepRef} type="button" className="btn btn--primary" onClick={onKeep}>Keep going</button>
          <button type="button" className="btn btn--secondary" onClick={onLeave}>Leave</button>
        </div>
      </div>
    </div>
  )
}
