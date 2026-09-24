import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowCounterClockwise, Warning } from '@phosphor-icons/react'
import { APPLIANCES, APPLIANCE_ORDER } from '../../content/workbench'
import {
  applyTakeApartTap, checkReassemblyTap, checkTakeApartTap, currentTakeApartStep, findRun,
  partById, reassemblyOrder, removableParts, scoreFind, scoreReassembly,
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

/**
 * A small seeded generator, the same algorithm as findRun's in
 * src/lib/workbench.ts. Duplicated rather than exported from there because
 * this is a display concern (Find's part numbering, so the numbers cannot
 * be memorised across runs) and not part of the engine's scoring surface.
 */
function mulberry32(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items]
  const rand = mulberry32(seed)
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}

interface FindState {
  run: FindQuestion[]
  /**
   * Part ids in the order they are numbered this run. Shuffled from the
   * same seed as `run`, so the number on a part cannot be memorised across
   * runs or cross-referenced against Explore's fixed list order, which
   * would otherwise let a student answer by remembering positions rather
   * than reading what each part does.
   */
  order: string[]
  index: number
  taps: Record<string, string>
  answered: boolean
  done: boolean
}
interface RebuildState { placed: string[]; wrongSteps: string[]; done: boolean }
type Message = { tone: 'note' | 'caution' | 'pass'; text: string } | null

function newFind(a: Appliance): FindState {
  const seed = Math.floor(Math.random() * 2 ** 31)
  return {
    run: findRun(a, seed),
    order: shuffled(a.parts.map(p => p.id), seed),
    index: 0,
    taps: {},
    answered: false,
    done: false,
  }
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
  const [rebuild, setRebuild] = useState<RebuildState>({ placed: [], wrongSteps: [], done: false })
  const [message, setMessage] = useState<Message>(null)
  const [resetSignal, setResetSignal] = useState(0)
  const questionRef = useRef<HTMLParagraphElement>(null)
  const focusNextQuestion = useRef(false)

  // Set only by nextQuestion when it moves to a later question (never on
  // the transition into the done state), so keyboard focus follows onto the
  // new question instead of being dropped when the old one's button and
  // text unmount.
  useEffect(() => {
    if (focusNextQuestion.current) {
      focusNextQuestion.current = false
      questionRef.current?.focus()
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
    setRebuild({ placed: [], wrongSteps: [], done: false })
    setMessage(null)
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
      setMessage(currentTakeApartStep(a, next) ? null : { tone: 'pass', text: 'Fully apart. Every part is off except the frame.' })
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
      const r = checkReassemblyTap(a, rebuild.placed, partId)
      const step = steps.find(s => s.place.some(id => !rebuild.placed.includes(id)))
      if (!r.ok) {
        setMessage({ tone: 'caution', text: r.reason })
        const part = partById(a, partId)
        // Only a genuine ordering mistake costs the step: a removable part
        // that is not yet placed and is not what the current step wants.
        // A double tap on a part just placed ("already in place"), or a tap
        // on the soleplate or the element (the only assembled geometry at
        // the start, which "never came off"), is shown its message and
        // costs nothing.
        if (part && !part.base && !rebuild.placed.includes(partId) && step && !step.place.includes(partId)) {
          if (!rebuild.wrongSteps.includes(step.id)) setRebuild({ ...rebuild, wrongSteps: [...rebuild.wrongSteps, step.id] })
        }
        return
      }
      const placed = [...rebuild.placed, partId]
      const done = steps.every(s => s.place.every(id => placed.includes(id)))
      setRebuild({ ...rebuild, placed, done })
      setMessage(null)
      if (done) {
        const s = scoreReassembly(steps, rebuild.wrongSteps)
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
    setRebuild({ placed: [], wrongSteps: [], done: false })
    setMessage(null)
  }

  const part = selected ? partById(appliance, selected) : undefined
  const step = mode === 'apart' ? currentTakeApartStep(appliance, apart) : null

  return (
    <section aria-label={`3D workbench, ${appliance.name}`} className="workbench-lab">
      <div className="wb-chips" role="group" aria-label="Appliance">
        {APPLIANCE_ORDER.map(id => (
          <button key={id} type="button" className="wb-chip" aria-pressed={id === applianceId} onClick={() => switchAppliance(id)}>
            {APPLIANCES[id]?.name}
          </button>
        ))}
      </div>

      {!appliance.teacherReviewed && (
        <div role="status" className="callout callout--caution">
          <strong><Warning weight="bold" aria-hidden />Not yet reviewed</strong>
          The part descriptions and test readings for this appliance have not yet been reviewed by your teacher. Confirm any procedure with them before performing it on real equipment.
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="wb-chips" role="group" aria-label="Mode">
          {MODES.map(m => (
            <button key={m.id} type="button" className="wb-chip" aria-pressed={m.id === mode} onClick={() => switchMode(m.id)} disabled={simple}>
              {m.label}
            </button>
          ))}
        </div>
        <button type="button" className="wb-link" onClick={() => setSimple(s => !s)}>
          {simple ? 'Try 3D' : 'Use simple view'}
        </button>
      </div>

      {simple ? (
        <SimpleView appliance={appliance} moduleId={moduleId} />
      ) : (
        <div className="workbench">
          <div className="wb-view">
            <Suspense fallback={<p className="wb-loading">Loading the 3D view</p>}>
              <SceneBoundary onFail={() => setSimple(true)}>
                <Scene3D appliance={appliance} state={sceneState} onPick={tap} onFail={() => setSimple(true)} resetSignal={resetSignal} />
              </SceneBoundary>
            </Suspense>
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
              {appliance.parts.map(p => (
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
