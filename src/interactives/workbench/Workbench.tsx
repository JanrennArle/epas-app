import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowCounterClockwise, Warning } from '@phosphor-icons/react'
import { APPLIANCES, APPLIANCE_ORDER } from '../../content/workbench'
import {
  applyReassemblyTap, applyTakeApartTap, checkTakeApartTap, currentReassemblyStep, currentTakeApartStep,
  findNumbering, findRun, fullyApartMessage, hoverLabel, partById, partsListOrder, reassemblyOrder, rebuildListOrder,
  removableParts, scoreFind, scoreReassembly,
} from '../../lib/workbench'
import type { Appliance, FindQuestion, TakeApartState } from '../../lib/workbench'
import { recordSim } from '../../lib/store'
import { PlateButton } from '../../ui/board/Plate'
import type { InteractiveProps } from '../types'
import type { SceneState } from './scene'
import { SimpleView } from './SimpleView'

const Scene3D = lazy(() => import('./Scene3D'))

type Mode = 'explore' | 'apart' | 'find' | 'rebuild'
const MODES: { id: Mode; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'apart', label: 'Take apart' },
  { id: 'find', label: 'Find the part' },
  { id: 'rebuild', label: 'Put it back' },
]

function canUseWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

interface FindState {
  run: FindQuestion[]
  /**
   * Part ids in the order they are numbered this run, from findNumbering:
   * the 3D markers and the parts list both read their numbers from it, and
   * the list is drawn in this order (partsListOrder), so neither a number
   * nor a list position can be cross-referenced against Explore's list.
   */
  order: string[]
  index: number
  taps: Record<string, string>
  answered: boolean
  done: boolean
}
interface RebuildState {
  placed: string[]
  wrongSteps: string[]
  done: boolean
  /** Seeds rebuildListOrder: a fresh list order every run, never the take-apart order. */
  seed: number
}
type Message = { tone: 'note' | 'caution' | 'pass'; text: string } | null

function newFind(a: Appliance): FindState {
  const seed = Math.floor(Math.random() * 2 ** 31)
  return {
    run: findRun(a, seed),
    order: findNumbering(a, seed),
    index: 0,
    taps: {},
    answered: false,
    done: false,
  }
}

function newRebuild(): RebuildState {
  return { placed: [], wrongSteps: [], done: false, seed: Math.floor(Math.random() * 2 ** 31) }
}

/**
 * Catches a failure loading or running the 3D scene, such as the lazy
 * chunk failing to fetch, and falls back to the simple view the same way
 * Scene3D's own onFail does for a failure inside its effect, rather than
 * crashing the whole lab.
 */
class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function Workbench({ moduleId, config, onEvent }: InteractiveProps) {
  const requested = typeof config?.appliance === 'string' ? config.appliance : ''
  const [applianceId, setApplianceId] = useState(APPLIANCES[requested] ? requested : APPLIANCE_ORDER[0] ?? '')
  const appliance = APPLIANCES[applianceId]
  const [mode, setMode] = useState<Mode>('explore')
  const [simple, setSimple] = useState(() => !canUseWebGL())
  const [selected, setSelected] = useState<string | null>(null)
  const [explode, setExplode] = useState(0)
  const [seeThrough, setSeeThrough] = useState(false)
  const [apart, setApart] = useState<TakeApartState>({ safetyDone: false, removed: [] })
  const [find, setFind] = useState<FindState | null>(null)
  const [rebuild, setRebuild] = useState<RebuildState>(newRebuild)
  const [message, setMessage] = useState<Message>(null)
  const [resetSignal, setResetSignal] = useState(0)
  /** The part under the mouse, from the scene. Named on screen in every mode but Find the part. */
  const [hovered, setHovered] = useState<string | null>(null)
  const questionRef = useRef<HTMLParagraphElement>(null)
  /** The strip's task line over the top of the view. The camera fit frames the model below
   * it; it measures 0 beside the panel (1000px and up), where the CSS hides it. */
  const taskRef = useRef<HTMLDivElement>(null)
  const coveredTop = useRef(() => {
    const el = taskRef.current
    return el && el.offsetParent ? el.offsetTop + el.offsetHeight : 0
  }).current
  const focusNextQuestion = useRef(false)

  // Set only by nextQuestion when it moves to a later question (never on
  // the transition into the done state), so keyboard focus follows onto the
  // new question instead of being dropped when the old one's button and
  // text unmount.
  useEffect(() => {
    if (focusNextQuestion.current) {
      focusNextQuestion.current = false
      // Without scrolling: on a phone, Next is tapped in the strip over the model, and
      // focus scrolling the page down to the panel would take the model away.
      questionRef.current?.focus({ preventScroll: true })
    }
  }, [find?.index])

  const steps = useMemo(() => (appliance ? reassemblyOrder(appliance) : []), [appliance])

  /**
   * A fresh appliance or a fresh mode starts that mode from the beginning.
   * Called from the handlers that change applianceId or mode, rather than
   * from an effect keyed on them: an effect runs after the render that
   * already paired the new appliance or mode with the previous run's
   * state, so a pointer or keyboard event landing in that one render would
   * act on the wrong pairing. Setting every piece of state in the same
   * handler keeps them in one batch, so no render shows a new appliance
   * next to the old one's find run or take-apart progress.
   */
  function resetRun(a: Appliance | undefined) {
    setSelected(null)
    setExplode(0)
    setSeeThrough(false)
    setApart({ safetyDone: false, removed: [] })
    setFind(a ? newFind(a) : null)
    setRebuild(newRebuild())
    setMessage(null)
  }

  /**
   * The simple view lists the take-apart steps (Put it back's key, reversed)
   * and every part's description (Find the part's answers). Switching views,
   * by hand or by the fallback on a lost WebGL context or a failed chunk,
   * abandons the run in progress and starts a fresh one, so a run can never
   * be finished with the simple view's answers in hand. An abandoned run
   * records nothing.
   */
  function switchView(next: boolean) {
    setSimple(next)
    resetRun(appliance)
    setResetSignal(n => n + 1)
  }

  function switchAppliance(id: string) {
    setApplianceId(id)
    resetRun(APPLIANCES[id])
    // Frames the new appliance's assembled layout. Scene3D applies the new sceneState
    // (from the render this triggers) before it sees this signal, so the fit reads the
    // layout the student is about to see, not the one they just left.
    setResetSignal(n => n + 1)
  }

  function switchMode(m: Mode) {
    setMode(m)
    resetRun(appliance)
    // Explore starts assembled, Find the part starts exploded and see-through: each
    // mode wants its own layout framed, not whatever the previous mode last framed.
    setResetSignal(n => n + 1)
  }

  if (!appliance) {
    return <p style={{ color: 'var(--ink-3)' }}>This activity is not available yet.</p>
  }

  const question = find && !find.done ? find.run[find.index] : undefined
  const isLastQuestion = !!find && find.index === find.run.length - 1
  const findNumber = mode === 'find' && find ? new Map(find.order.map((id, i) => [id, i + 1])) : null
  const markers = findNumber ? Object.fromEntries(findNumber) : null
  const removedForScene =
    mode === 'apart' ? apart.removed
      : mode === 'rebuild' ? removableParts(appliance).map(p => p.id).filter(id => !rebuild.placed.includes(id))
        : []
  const nextPart = mode === 'apart' && apart.safetyDone
    ? currentTakeApartStep(appliance, apart)?.remove.find(id => !apart.removed.includes(id)) ?? null
    : null
  // Find the part runs on the exploded view with the casing see-through: the
  // parts it asks about (thermostat, fuse, element) sit under the cover, so
  // on the assembled model they cannot be tapped. The scene already supports
  // this: marker taps return their part, taps pass through see-through
  // shells to the part behind, and a shell is picked only when nothing else
  // is behind the tap.
  const sceneState: SceneState = {
    selected: mode === 'explore' ? selected : null,
    next: nextPart,
    reveal: mode === 'find' && find?.answered && question && find.taps[question.id] !== question.answer ? question.answer : null,
    removed: removedForScene,
    explode: mode === 'explore' ? explode : mode === 'find' ? 1 : 0,
    seeThrough: (mode === 'explore' && seeThrough) || mode === 'find',
    markers,
    // The red danger outline would mark an answer in Find the part; the Safety callouts
    // in the other modes and the take-apart steps still carry the warning.
    showDanger: mode !== 'find',
  }

  function record(modeName: 'find' | 'rebuild', score: number, wrong: string[]) {
    const evidence = { appliance: appliance!.id, mode: modeName, wrong }
    recordSim({ simId: 'workbench', moduleId, score, at: new Date().toISOString(), evidence })
    onEvent?.({ type: 'complete', score, evidence })
  }

  function tap(partId: string | null) {
    if (!partId) { if (mode === 'explore') setSelected(null); return }
    const a = appliance!
    if (mode === 'explore') { setSelected(partId); return }
    if (mode === 'apart') {
      const r = checkTakeApartTap(a, apart, partId)
      if (!r.ok) { setMessage({ tone: 'caution', text: r.reason }); return }
      const next = applyTakeApartTap(apart, partId)
      setApart(next)
      setMessage(currentTakeApartStep(a, next) ? null : { tone: 'pass', text: fullyApartMessage(a) })
      return
    }
    if (mode === 'find' && find && question && !find.answered) {
      const taps = { ...find.taps, [question.id]: partId }
      // The run is recorded the moment its last question is answered, not
      // on a later button press: a student who closes the tab right after
      // answering has still completed the run, and one who never reaches
      // the last question never gets a record for it.
      if (find.index === find.run.length - 1) {
        const s = scoreFind(find.run, taps)
        record('find', s.score, s.wrong)
      }
      setFind({ ...find, taps, answered: true })
      setMessage(partId === question.answer
        ? { tone: 'pass', text: `Right: ${partById(a, partId)?.name ?? ''}.` }
        : { tone: 'caution', text: `Not that one. ${question.reason}` })
      return
    }
    if (mode === 'rebuild' && !rebuild.done) {
      // applyReassemblyTap decides what a wrong tap costs; the blind-tapper
      // guard in tests/workbench-content.test.ts scores runs through it too.
      const { state: next, result } = applyReassemblyTap(a, rebuild, partId)
      if (!result.ok) {
        setMessage({ tone: 'caution', text: result.reason })
        if (next !== rebuild) setRebuild({ ...rebuild, wrongSteps: next.wrongSteps })
        return
      }
      const done = currentReassemblyStep(a, next.placed) === null
      setRebuild({ ...rebuild, placed: next.placed, done })
      setMessage(null)
      if (done) {
        const s = scoreReassembly(steps, next.wrongSteps)
        record('rebuild', s.score, s.wrong)
      }
    }
  }

  function nextQuestion() {
    if (!find) return
    const index = find.index + 1
    if (index >= find.run.length) {
      // Already recorded in tap() when the last question was answered;
      // this just reveals the tally.
      const s = scoreFind(find.run, find.taps)
      setFind({ ...find, done: true, answered: false })
      setMessage({ tone: s.wrong.length ? 'note' : 'pass', text: `You found ${find.run.length - s.wrong.length} of ${find.run.length}.` })
      return
    }
    setFind({ ...find, index, answered: false })
    setMessage(null)
    focusNextQuestion.current = true
  }

  function resetRebuild() {
    setRebuild(newRebuild())
    setMessage(null)
  }

  const part = selected ? partById(appliance, selected) : undefined
  // Put it back never lists authoring order: it follows the take-apart order,
  // so read bottom-up it was the reassembly key.
  const listed = mode === 'rebuild' ? rebuildListOrder(appliance, rebuild.seed)
    : partsListOrder(appliance, mode === 'find' && find ? find.order : null)
  const step = mode === 'apart' ? currentTakeApartStep(appliance, apart) : null

  // The strip inside the view. Below 1000px the panel sits under the canvas, often off
  // screen on a phone, so a student tapping the model saw nothing answer. The strip
  // carries the line they are working to (the question, the step, the count) and the
  // reply to their last tap at the top of the view, and Next as a small button in the
  // corner, so nothing covers the middle of the model, where a revealed answer lights
  // up. The CSS shows it only while the panel is stacked. It is for the eye only: the
  // panel stays the accessible copy, with the live region, so the strip is aria-hidden
  // and its button is out of the tab order.
  //
  // A hovered part is named in every mode but Find the part, where its name is the answer
  // (hoverLabel, guarded in tests/workbench.test.ts).
  const hoverName = hoverLabel(appliance, mode, hovered)
  type Tone = NonNullable<Message>['tone']
  const reply = message ? { text: message.text, tone: message.tone as Tone } : null
  const task: { label: string; text: string; tone?: Tone; reply?: typeof reply } | null =
    mode === 'explore' ? (part ? { label: 'Selected', text: part.name } : null)
      : mode === 'apart' ? (!apart.safetyDone ? { label: 'Safety first', text: 'Read the step below the view.' }
        // The step stays and the reply goes under it: a step is never replaced, since some
        // carry the discharge instruction.
        : step ? { label: `Step ${appliance.takeApart.indexOf(step)} of ${appliance.takeApart.length - 1}`, text: step.text, reply }
          : reply ? { label: 'Done', ...reply } : null)
        : mode === 'find' ? (find && question ? { label: `Question ${find.index + 1} of ${find.run.length}`, ...(find.answered && reply ? reply : { text: question.prompt }) }
          : find?.done && reply ? { label: 'Result', ...reply } : null)
          : !rebuild.done ? { label: `${rebuild.placed.length} of ${removableParts(appliance).length} parts back`, ...(reply ?? { text: 'Tap the part that goes back next.' }) }
            : { label: 'Done', text: `You placed ${steps.length - rebuild.wrongSteps.length} of ${steps.length} steps right first time.` }
  const showNext = mode === 'find' && !!find && !find.done && find.answered

  return (
    <section aria-label={`3D workbench, ${appliance.name}`} className="workbench-lab">
      <div className="wb-chips" role="group" aria-label="Appliance">
        {APPLIANCE_ORDER.map(id => (
          <button key={id} type="button" className="wb-chip" aria-pressed={id === applianceId} onClick={() => switchAppliance(id)}>
            {APPLIANCES[id]?.name}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="wb-chips" role="group" aria-label="Mode">
          {MODES.map(m => (
            <button key={m.id} type="button" className="wb-chip" aria-pressed={m.id === mode} onClick={() => switchMode(m.id)} disabled={simple}>
              {m.label}
            </button>
          ))}
        </div>
        <button type="button" className="wb-link" onClick={() => switchView(!simple)}>
          {simple ? 'Try 3D' : 'Use simple view'}
        </button>
      </div>

      {simple ? (
        <SimpleView appliance={appliance} moduleId={moduleId} />
      ) : (
        <div className="workbench">
          <div className="wb-view">
            <Suspense fallback={<p className="wb-loading">Loading the 3D view</p>}>
              <SceneBoundary onFail={() => switchView(true)}>
                <Scene3D appliance={appliance} state={sceneState} onPick={tap} onHover={setHovered} insetTop={coveredTop} onFail={() => switchView(true)} resetSignal={resetSignal} />
              </SceneBoundary>
            </Suspense>
            <div className="wb-hud" aria-hidden="true">
              {hoverName ? (
                <p className="wb-hud-tag">{hoverName}</p>
              ) : task ? (
                // A take-apart step is never cut short: some carry the discharge instruction.
                <div ref={taskRef} className={`wb-hud-tag wb-hud-task${mode === 'apart' ? ' wb-hud-tag--full' : ''}`}>
                  <span className={`wb-hud-lines${task.tone ? ` wb-hud-tone--${task.tone}` : ''}`}><span className="wb-hud-label">{task.label}</span>{task.text}</span>
                  {task.reply && <span className={`wb-hud-reply wb-hud-tone--${task.reply.tone}`}>{task.reply.text}</span>}
                  {mode === 'explore' && part?.danger && (
                    <span className="wb-hud-safety"><Warning weight="fill" aria-hidden />Safety note below</span>
                  )}
                </div>
              ) : null}
              {showNext && (
                <button type="button" tabIndex={-1} className="btn btn--primary wb-hud-next" onClick={nextQuestion}>
                  {isLastQuestion ? 'See result' : 'Next'}
                </button>
              )}
            </div>
            <button
              type="button"
              className="plate plate--quiet wb-reset"
              aria-label="Reset view"
              onClick={() => setResetSignal(n => n + 1)}
            >
              <ArrowCounterClockwise weight="bold" aria-hidden /><span className="wb-reset-label">Reset view</span>
            </button>
          </div>

          <div className="wb-panel">
            <div className="sign">
              {mode === 'explore' && (
                <>
                  {part ? (
                    <>
                      {part.danger && (
                        <div className="callout callout--safety" role="note"><strong><Warning weight="fill" aria-hidden />Safety</strong>{part.danger}</div>
                      )}
                      <h3 className="label" style={{ fontSize: '1.3rem', color: 'var(--ink)', margin: '0 0 6px' }}>{part.name}</h3>
                      <p style={{ margin: '0 0 6px' }}><strong>What it is.</strong> {part.what}</p>
                      <p style={{ margin: '0 0 6px' }}><strong>What it does.</strong> {part.does}</p>
                      {part.test && (
                        <p style={{ margin: 0 }}>
                          <strong>Where to test.</strong> Unplugged, meter on {part.test.setting}. {part.test.probes} A healthy part reads: {part.test.healthy}
                        </p>
                      )}
                    </>
                  ) : (
                    <p style={{ margin: 0 }}>Tap any part to see what it is and what it does. Drag to turn the {appliance.name.toLowerCase()}, pinch or scroll to zoom.</p>
                  )}
                  <label className="wb-control">
                    <span>Explode</span>
                    <input type="range" min={0} max={1} step={0.01} value={explode} onChange={e => setExplode(Number(e.target.value))} />
                  </label>
                  <label className="wb-control">
                    <input type="checkbox" checked={seeThrough} onChange={e => setSeeThrough(e.target.checked)} />
                    <span>See-through casing</span>
                  </label>
                </>
              )}

              {mode === 'apart' && (
                <>
                  {!apart.safetyDone ? (
                    <div className="callout callout--safety" role="note">
                      <strong><Warning weight="fill" aria-hidden />Safety first</strong>
                      {appliance.takeApart[0]?.text} {appliance.takeApart[0]?.why}
                      <div style={{ marginTop: 10 }}>
                        <PlateButton variant="primary" onClick={() => setApart({ ...apart, safetyDone: true })}>I have done this</PlateButton>
                      </div>
                    </div>
                  ) : step ? (
                    <>
                      <p className="label" style={{ margin: '0 0 4px' }}>Step {appliance.takeApart.indexOf(step)} of {appliance.takeApart.length - 1}</p>
                      <p style={{ margin: '0 0 6px', fontWeight: 700 }}>{step.text}</p>
                      <p style={{ margin: 0, color: 'var(--ink-2)' }}>{step.why}</p>
                    </>
                  ) : null}
                </>
              )}

              {mode === 'find' && find && (
                find.done ? (
                  <PlateButton variant="primary" onClick={() => { setFind(newFind(appliance)); setMessage(null) }}>Try again</PlateButton>
                ) : question ? (
                  <>
                    <p className="label" style={{ margin: '0 0 4px' }}>Question {find.index + 1} of {find.run.length}</p>
                    <p ref={questionRef} tabIndex={-1} style={{ margin: '0 0 10px', fontWeight: 700 }}>{question.prompt}</p>
                    {find.answered && (
                      <PlateButton variant="primary" onClick={nextQuestion}>{isLastQuestion ? 'See result' : 'Next'}</PlateButton>
                    )}
                  </>
                ) : null
              )}

              {mode === 'rebuild' && (
                rebuild.done ? (
                  <>
                    <p style={{ margin: '0 0 6px' }}><strong>Last step.</strong> {appliance.reassemblyFinish}</p>
                    <p style={{ margin: '0 0 10px' }}>You placed {steps.length - rebuild.wrongSteps.length} of {steps.length} steps right first time.</p>
                    <PlateButton variant="primary" onClick={resetRebuild}>Try again</PlateButton>
                  </>
                ) : (
                  <>
                    <p className="label" style={{ margin: '0 0 4px' }}>{rebuild.placed.length} of {removableParts(appliance).length} parts back</p>
                    <p style={{ margin: 0 }}>Tap the part that goes back next.</p>
                  </>
                )
              )}

              {message && (
                <p role="status" aria-live="polite" style={{ margin: '10px 0 0', color: message.tone === 'caution' ? 'var(--caution)' : message.tone === 'pass' ? 'var(--pass)' : 'var(--ink)' }}>
                  {message.text}
                </p>
              )}
            </div>

            <ul className="wb-parts" aria-label="Parts">
              {listed.map(p => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="wb-chip"
                    {...(mode === 'explore' ? { 'aria-pressed': selected === p.id } : {})}
                    onClick={() => tap(p.id)}
                  >
                    {findNumber ? `Part ${findNumber.get(p.id)}` : p.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
