import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowCounterClockwise, MagnifyingGlassPlus, Warning } from '@phosphor-icons/react'
import { CONTROL_INFO, PART_INFO, SAFETY_TEXT, infoFor } from '../../content/meter'
import type { Info } from '../../content/meter'
import { complete, deviceFor, dischargeSample, evidenceOf, newRun, observe, runStarted, scoreRun, setAnswer } from '../../lib/bench'
import type { Answer, Run, RunResult as Result } from '../../lib/bench'
import { dialPosition, probesOn, read } from '../../lib/meter'
import type { Display, MeterState } from '../../lib/meter'
import { hintFor } from '../../lib/meterHints'
import { applyPick, clearClips, initialMeter } from '../../lib/meterInput'
import type { Armed, InputState } from '../../lib/meterInput'
import {
  CONDITIONS, FAULT_LABEL, KINDS, KIND_LABEL, LEADS, VALUES, VARIANTS, deviceOf, generateRun, leadOrder, lookOf, makeSample, valueLabel, variantAllowed,
} from '../../lib/samples'
import type { Fault, PartKind, Sample, SampleSpec } from '../../lib/samples'
import { recordSim } from '../../lib/store'
import type { InteractiveProps } from '../types'
import { AnalogMode } from './AnalogMode'
import { AnswerPanel, EMPTY_DRAFT } from './AnswerPanel'
import type { Draft } from './AnswerPanel'
import { ControlList, JACK_LABEL, positionName } from './ControlList'
import { FlatMeter } from './FlatMeter'
import { RunResult, sampleName } from './RunResult'
import type { MeterSceneState } from './scene'

const Scene3D = lazy(() => import('./Scene3D'))

type Mode = 'free' | 'practice' | 'test' | 'analog'
const MODE_LABEL: Record<Mode, string> = { free: 'Free look', practice: 'Practice', test: 'Test the parts', analog: 'Read the analog meter' }

/** Which modes a lesson preset shows: Free look alone, a graded run alone, or all of them in Labs. */
function modesFor(preset: unknown): Mode[] {
  if (preset === 'identify') return ['free']
  if (preset === 'test') return ['test']
  return ['free', 'practice', 'test', 'analog']
}
/** A lesson's graded run is 5 samples; the Labs run is 8. */
const sizeFor = (preset: unknown): 5 | 8 => (preset === 'test' ? 5 : 8)

/** Free look's part: a fixed, good 8.2 kΩ resistor, a value no quiz item, bank item or reading uses (6.11). */
const FREE_SAMPLE = makeSample('free', { kind: 'resistor', nominal: 8200, variant: '4-band', fault: 'good' }, 1)
const FIRST_SPEC: SampleSpec = { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }

const BODY_INFO: Info = {
  name: 'DT-9205A digital multimeter',
  text: 'A manual range digital multimeter in a rubber boot. The boot protects it if it is dropped, and the stand at the back tilts it up so the display is easy to read on the bench.',
}

const ARMED_TEXT: Record<Armed, string> = {
  'tip:red': 'Red probe picked up. Tap a lead of the part to clip it on.',
  'tip:black': 'Black probe picked up. Tap a lead of the part to clip it on.',
  'plug:red': 'Red plug picked up. Tap a jack to plug it in.',
  'plug:black': 'Black plug picked up. Tap a jack to plug it in.',
  part: 'Part picked up. Tap the Cx slot to put it in.',
}

/** What Free look still lets the student do: turn the dial, plug in and clip on. */
const FREE_ACTS = /^(dial|plug|jack|tip|lead)(:|$)/

function canUseWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function specFor(kind: PartKind): SampleSpec {
  const values = VALUES[kind]
  const nominal = kind === 'resistor' ? 4700 : values[Math.floor(values.length / 2)] ?? values[0] ?? 0
  const variant = VARIANTS[kind].find(v => variantAllowed(kind, nominal, v)) ?? VARIANTS[kind][0] ?? ''
  return { kind, nominal, variant, fault: 'good' }
}

/** One graded run: its seed and samples, which sample is on the mat, what has been typed, and the result once submitted. */
interface TestState {
  /** Unique per run on this screen, so a run is recorded at most once. */
  token: number
  seed: number
  run: Run
  current: number
  drafts: Record<string, Draft>
  submitted: Result | null
}
let runTokens = 0
function freshTest(size: 5 | 8): TestState {
  const seed = newSeed()
  return { token: ++runTokens, seed, run: newRun(generateRun(seed, size)), current: 0, drafts: {}, submitted: null }
}

const sampleDone = (run: Run, s: Sample) => complete({ ...run, samples: [s] })

/** Catches a failure loading or running the 3D scene and falls back, as the Workbench does. */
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

/** The LCD reading in HTML: large for a phone, and announced to screen readers once it settles. */
function Readout({ shown }: { shown: Display }) {
  const spoken = shown.text === '' ? 'Display blank'
    : shown.unstable ? 'The digits keep changing'
      : !shown.settled ? 'The reading is changing'
        : shown.overload ? 'Display shows 1 at the left: over range'
          : `Display reads ${shown.text}${shown.unit ? ` ${shown.unit}` : ''}${shown.beep ? ', and the buzzer sounds' : ''}`
  return (
    <div>
      <div
        aria-hidden
        style={{
          display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 8, minHeight: 56, padding: '6px 14px',
          background: '#B9C4A8', color: '#1C211E', borderRadius: 4, border: '3px solid #202427',
          fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span style={{ fontSize: '2rem', fontWeight: 700, letterSpacing: '0.04em' }}>{shown.text || ' '}</span>
        <span style={{ fontSize: '1.05rem', fontWeight: 700, minWidth: '2.2em' }}>{shown.unit}</span>
        {shown.beep && <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>BEEP</span>}
      </div>
      <p className="sr-only" aria-live="polite">{spoken}</p>
    </div>
  )
}

/**
 * The multimeter lab. Keyed on the lesson's preset, so a preset that changes under a
 * mounted lab gives a whole new lab rather than one mode's state under another's name.
 */
export function MeterLab(props: InteractiveProps) {
  return <Lab key={String(props.config?.preset ?? '')} {...props} />
}

function Lab({ moduleId, config, onEvent }: InteractiveProps) {
  const preset = config?.preset
  const modes = modesFor(preset)
  const size = sizeFor(preset)
  // The mode is derived: whatever was chosen, if this preset offers it, else the preset's first.
  const [chosen, setChosen] = useState<Mode | null>(null)
  const mode: Mode = chosen !== null && modes.includes(chosen) ? chosen : modes[0] ?? 'free'

  const [meter, setMeter] = useState<MeterState>(initialMeter)
  const [input, setInput] = useState<InputState>({ armed: null })
  // Mirrors of meter and input, written in the same breath as the state. Several picks can
  // arrive before React renders (a fast drag round the dial sends a step per detent from one
  // pointer move), and each must start from the last one's result, not from the last render.
  const liveMeter = useRef(meter)
  const liveInput = useRef(input)
  const [spec, setSpec] = useState<SampleSpec>(FIRST_SPEC)
  const [seed, setSeed] = useState(newSeed)
  const [discharged, setDischarged] = useState(false)
  const [test, setTest] = useState<TestState>(() => freshTest(size))
  const [clock, setClock] = useState(() => ({ start: now(), now: now() }))
  const [simple, setSimple] = useState(() => !canUseWebGL())
  const [info, setInfo] = useState<Info | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [hints, setHints] = useState(true)
  const [resetSignal, setResetSignal] = useState(0)
  const [focusSignal, setFocusSignal] = useState(0)
  const recorded = useRef<number | null>(null)
  /** A view switch or a lost 3D context threw away an unsubmitted run; say so until the next run starts another way. */
  const [restarted, setRestarted] = useState(false)

  function putMeter(m: MeterState) {
    liveMeter.current = m
    setMeter(m)
  }
  function putInput(i: InputState) {
    liveInput.current = i
    setInput(i)
  }

  const practiceSample = useMemo(() => makeSample('practice', spec, seed), [spec, seed])
  const testSample: Sample = test.run.samples[test.current] ?? test.run.samples[0] ?? FREE_SAMPLE
  const sample: Sample = mode === 'free' ? FREE_SAMPLE : mode === 'practice' ? practiceSample : testSample
  const look = useMemo(() => lookOf(sample), [sample])
  const device = mode === 'test' ? deviceFor(test.run, testSample.id) : deviceOf(sample, discharged)
  const t = (clock.now - clock.start) / 1000
  const shown = read(meter, device, t)
  const onPart = probesOn(meter, device)

  // The display only needs a clock while it is still moving: a climbing reading, or
  // wandering digits. A settled display costs nothing.
  useEffect(() => {
    if (shown.settled) return
    const id = window.setInterval(() => setClock(c => ({ ...c, now: now() })), 100)
    return () => window.clearInterval(id)
  }, [shown.settled])

  // A graded run logs what the meter shows on each sample: on every meter change and on
  // every tick of a moving display. observe returns the same run when nothing new was
  // seen, and then nothing is stored and nothing re-renders.
  const observing = mode === 'test' && !test.submitted ? testSample.id : null
  useEffect(() => {
    if (observing === null) return
    setTest(prev => {
      if (prev.submitted) return prev
      const next = observe(prev.run, observing, meter, t)
      return next === prev.run ? prev : { ...prev, run: next }
    })
  }, [observing, test.token, meter, t])

  function restartClock() {
    const t0 = now()
    setClock({ start: t0, now: t0 })
  }

  /** A fresh graded run: new seed, new samples, the meter back to its box. The old run, unsubmitted, leaves no record. */
  function startRun() {
    setRestarted(false)
    setTest(freshTest(size))
    putMeter(initialMeter())
    putInput({ armed: null })
    setNote(null)
    restartClock()
    setResetSignal(n => n + 1)
  }

  /**
   * Entering a mode from another starts it from the beginning; entering Test the parts
   * starts a new run. Tapping the mode already on does nothing, so a stray tap on its
   * chip can never throw away a run in progress.
   */
  function reset(next: Mode) {
    if (next === mode) return
    setChosen(next)
    setRestarted(false)
    putMeter(initialMeter())
    putInput({ armed: null })
    setDischarged(false)
    setInfo(null)
    setNote(null)
    restartClock()
    setResetSignal(n => n + 1)
    if (next === 'test') setTest(freshTest(size))
  }

  function describe(id: string | null): Info | null {
    if (id === null) return null
    if (id === 'body') return BODY_INFO
    if (id === 'part' || id.startsWith('lead:')) return PART_INFO[sample.kind]
    return infoFor(id)
  }

  function pick(ids: (string | null)[]) {
    const start = liveMeter.current
    let m = start
    let inp = liveInput.current
    let n: string | null = null
    let shownInfo: Info | null | undefined
    for (const id of ids) {
      if (mode === 'free') {
        shownInfo = describe(id)
        if (id === null || !FREE_ACTS.test(id)) {
          inp = { armed: null }
          continue
        }
      } else if (id === 'hold') {
        n = 'HOLD freezes the reading on the display. Nothing on this bench needs it.'
        continue
      } else if (id === 'hfe') {
        n = 'The hFE socket tests small transistors. The parts on this bench are not tested this way.'
        continue
      }
      // A part standing in the Cx slot covers the slot itself, so tapping the part takes it out.
      const r = applyPick(inp, m, id === 'part' && m.cx ? 'cx' : id, LEADS[sample.kind])
      m = r.meter
      inp = r.input
      n = r.note
    }
    if (m !== start) {
      putMeter(m)
      restartClock()
    }
    putInput(inp)
    setNote(n)
    if (shownInfo !== undefined) setInfo(shownInfo)
  }

  function discharge() {
    if (mode === 'test') {
      const id = testSample.id
      setTest(prev => ({ ...prev, run: dischargeSample(prev.run, id) }))
    } else {
      setDischarged(true)
    }
    restartClock()
    setNote('The capacitor has been discharged through a resistor.')
  }

  function changeSpec(next: SampleSpec) {
    setSpec(next)
    setSeed(newSeed())
    setDischarged(false)
    putMeter(clearClips(liveMeter.current))
    putInput({ armed: null })
    setNote(null)
    restartClock()
  }

  /** Previous and Next: the probes come off the part, the dial and the plugs stay as they are. */
  function moveTo(index: number) {
    setTest(prev => ({ ...prev, current: Math.max(0, Math.min(prev.run.samples.length - 1, index)) }))
    putMeter(clearClips(liveMeter.current))
    putInput({ armed: null })
    setNote(null)
    restartClock()
  }

  function answer(patch: Partial<Answer>) {
    const id = testSample.id
    setTest(prev => (prev.submitted ? prev : { ...prev, run: setAnswer(prev.run, id, patch) }))
  }
  function draft(d: Draft) {
    const id = testSample.id
    setTest(prev => (prev.submitted ? prev : { ...prev, drafts: { ...prev.drafts, [id]: d } }))
  }

  function submit() {
    if (test.submitted || !complete(test.run) || recorded.current === test.token) return
    recorded.current = test.token
    const result = scoreRun(test.run)
    const evidence = evidenceOf(test.run, result, test.seed)
    recordSim({ simId: 'multimeter', moduleId, score: result.score, at: new Date().toISOString(), evidence })
    onEvent?.({ type: 'complete', score: result.score, evidence })
    setTest(prev => ({ ...prev, submitted: result }))
  }

  /**
   * The 3D and flat views show the same meter. In Free look and Practice switching keeps
   * the meter as it is (plugs, clips, dial) and only the camera starts over. In Test the
   * parts, switching by hand or by the fallback abandons an unsubmitted run and starts a
   * fresh one, with no record, as the Workbench does. The restart note only appears when
   * something was actually lost: a run abandoned before the student took a reading or
   * entered any answer is indistinguishable from one that just started.
   */
  function switchView(next: boolean) {
    setSimple(next)
    putInput({ armed: null })
    if (mode === 'test' && !test.submitted) {
      const hadProgress = runStarted(test.run)
      startRun()
      if (hadProgress) setRestarted(true)
    }
  }

  const sceneState: MeterSceneState = useMemo(
    () => ({ meter, shown, look, armed: input.armed }),
    // `shown` is rebuilt every render; only these of its fields reach the scene.
    [meter, look, input.armed, shown.text, shown.unit, shown.beep, shown.glow, shown.overload],
  )

  const pos = dialPosition(meter.dial)
  const values = VALUES[spec.kind]
  const hasValues = values.length > 1 || valueLabel(spec.kind, values[0] ?? 0) !== ''
  const variants = VARIANTS[spec.kind].filter(v => variantAllowed(spec.kind, spec.nominal, v))
  const selectStyle = { minHeight: 44, padding: '0 10px', font: 'inherit', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3, width: '100%' }
  const samples = test.run.samples
  const answered = samples.filter(s => sampleDone(test.run, s)).length
  const currentAnswer: Answer = test.run.answers[testSample.id] ?? { reading: null, verdict: null, fault: null }

  return (
    <section aria-label="Multimeter Trainer" className="workbench-lab">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        {modes.length > 1 ? (
          <div className="wb-chips" role="group" aria-label="Mode">
            {modes.map(m => (
              <button key={m} type="button" className="wb-chip" aria-pressed={m === mode} onClick={() => reset(m)}>
                {MODE_LABEL[m]}
              </button>
            ))}
          </div>
        ) : <span className="label">{MODE_LABEL[mode]}</span>}
        {mode !== 'analog' && (
          <button type="button" className="wb-link" onClick={() => switchView(!simple)}>
            {simple ? 'Try 3D' : 'Use simple view'}
          </button>
        )}
      </div>

      {/* The analog face is a reading exercise with no part and no probes, so the bench's
          capacitor warning does not apply to it. It keeps its own state: leaving the mode
          unmounts it, and an unfinished run leaves no record. */}
      {mode === 'analog' ? <AnalogMode moduleId={moduleId} onEvent={onEvent} /> : (
        <>
          <div className="callout callout--safety" role="note" style={{ margin: 0, maxWidth: 'none' }}>
            <strong><Warning weight="fill" aria-hidden />Safety</strong>
            {SAFETY_TEXT}
          </div>

          <div className="workbench">
            {simple ? (
              <div className="wb-view" style={{ aspectRatio: 'auto' }}>
                <FlatMeter meter={meter} shown={shown} look={look} armed={input.armed} onPick={id => pick([id])} />
              </div>
            ) : (
              <div className="wb-view" style={{ aspectRatio: 'auto', height: 'min(76vh, 660px, 130vw)', minHeight: 380 }}>
                <Suspense fallback={<p className="wb-loading">Loading the 3D view</p>}>
                  <SceneBoundary onFail={() => switchView(true)}>
                    <Scene3D look={look} state={sceneState} onPick={id => pick([id])} onFail={() => switchView(true)} resetSignal={resetSignal} focusSignal={focusSignal} />
                  </SceneBoundary>
                </Suspense>
                <button type="button" className="plate plate--quiet wb-reset" aria-label="Reset view" onClick={() => setResetSignal(n => n + 1)}>
                  <ArrowCounterClockwise weight="bold" aria-hidden /><span className="wb-reset-label">Reset view</span>
                </button>
                <button type="button" className="plate plate--quiet wb-reset" style={{ left: 8, right: 'auto', top: 'auto', bottom: 8 }} aria-label="Look at the part" onClick={() => setFocusSignal(n => n + 1)}>
                  <MagnifyingGlassPlus weight="bold" aria-hidden /><span className="wb-reset-label">Look at the part</span>
                </button>
              </div>
            )}

            <div className="wb-panel">
              <Readout shown={shown} />
              <div className="sign" style={{ display: 'grid', gap: 10 }}>
                {mode === 'free' && (
                  info ? (
                    <div>
                      <h3 className="label" style={{ fontSize: '1.2rem', color: 'var(--ink)', margin: '0 0 6px' }}>{info.name}</h3>
                      <p style={{ margin: 0 }}>{info.text}</p>
                      {info === CONTROL_INFO.dial && pos && (
                        <p style={{ margin: '6px 0 0' }}>It is on {positionName(pos)} now.</p>
                      )}
                    </div>
                  ) : (
                    <p style={{ margin: 0 }}>
                      Tap any part of the meter to see what it is and what it is for. The dial, the jacks and the probes still work, so you can try them.
                      {simple ? '' : ' Drag to turn the view, pinch or scroll to zoom.'}
                    </p>
                  )
                )}

                {mode === 'practice' && (
                  <>
                    <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
                      <label style={{ display: 'grid', gap: 4 }}>
                        <span className="label">Part</span>
                        <select style={selectStyle} value={spec.kind} onChange={e => changeSpec(specFor(e.target.value as PartKind))}>
                          {KINDS.map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                        </select>
                      </label>
                      {hasValues && (
                        <label style={{ display: 'grid', gap: 4 }}>
                          <span className="label">Value</span>
                          <select
                            style={selectStyle}
                            value={String(spec.nominal)}
                            onChange={e => {
                              const nominal = Number(e.target.value)
                              const variant = variantAllowed(spec.kind, nominal, spec.variant) ? spec.variant
                                : VARIANTS[spec.kind].find(v => variantAllowed(spec.kind, nominal, v)) ?? spec.variant
                              changeSpec({ ...spec, nominal, variant })
                            }}
                          >
                            {values.map(v => <option key={v} value={String(v)}>{valueLabel(spec.kind, v)}</option>)}
                          </select>
                        </label>
                      )}
                      <label style={{ display: 'grid', gap: 4 }}>
                        <span className="label">Type</span>
                        <select style={selectStyle} value={spec.variant} onChange={e => changeSpec({ ...spec, variant: e.target.value })}>
                          {variants.map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                      </label>
                      <label style={{ display: 'grid', gap: 4 }}>
                        <span className="label">Condition</span>
                        <select style={selectStyle} value={spec.fault} onChange={e => changeSpec({ ...spec, fault: e.target.value as Fault })}>
                          {CONDITIONS[spec.kind].map(f => <option key={f} value={f}>{FAULT_LABEL[f]}</option>)}
                        </select>
                      </label>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, justifyContent: 'space-between' }}>
                      <p aria-live="polite" style={{ margin: 0, minHeight: '3em' }}>
                        {hints ? hintFor(meter, shown, onPart) : ''}
                      </p>
                      <button type="button" className="wb-link" aria-pressed={hints} onClick={() => setHints(h => !h)} style={{ flex: 'none' }}>
                        {hints ? 'Hide hints' : 'Show hints'}
                      </button>
                    </div>
                  </>
                )}

                {mode === 'test' && (test.submitted ? (
                  <RunResult run={test.run} result={test.submitted} onNewRun={startRun} />
                ) : (
                  <>
                    {restarted && (
                      <p role="status" style={{ margin: 0, color: 'var(--caution)', fontWeight: 700 }}>
                        The view changed, so the run started again with new parts.
                      </p>
                    )}
                    <p style={{ margin: 0 }}>
                      Read each part&apos;s markings and measure it. Type the reading you took, then judge the part. Nothing is marked until you submit the run.
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                      <h3 className="label" style={{ fontSize: '1.2rem', color: 'var(--ink)', margin: 0 }} aria-live="polite">
                        {sampleName(testSample.id)} of {samples.length}
                      </h3>
                      <div className="wb-chips">
                        <button type="button" className="wb-chip" disabled={test.current === 0} onClick={() => moveTo(test.current - 1)}>Previous</button>
                        <button type="button" className="wb-chip" disabled={test.current >= samples.length - 1} onClick={() => moveTo(test.current + 1)}>Next</button>
                      </div>
                    </div>
                    <AnswerPanel
                      key={`${test.token}:${testSample.id}`}
                      label={sampleName(testSample.id)}
                      kind={testSample.kind}
                      answer={currentAnswer}
                      draft={test.drafts[testSample.id] ?? EMPTY_DRAFT}
                      onDraft={draft}
                      onAnswer={answer}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', borderTop: '2px solid var(--line)', paddingTop: 10 }}>
                      <p style={{ margin: 0 }} aria-live="polite">{answered} of {samples.length} answered</p>
                      <button type="button" className="plate plate--primary" disabled={!complete(test.run)} onClick={submit}>Submit</button>
                    </div>
                  </>
                ))}

                {(input.armed || note) && (
                  <p role="status" style={{ margin: 0, color: 'var(--ink-2)' }}>
                    {input.armed ? ARMED_TEXT[input.armed] : note}
                  </p>
                )}
                <p className="sr-only">
                  Black plug {meter.black.jack ? `in ${JACK_LABEL[meter.black.jack]}` : 'not plugged in'}. Red plug {meter.red.jack ? `in ${JACK_LABEL[meter.red.jack]}` : 'not plugged in'}.
                </p>
              </div>
              <ControlList meter={meter} kind={sample.kind} leads={leadOrder(look)} onPicks={pick} onDischarge={discharge} />
            </div>
          </div>
        </>
      )}
    </section>
  )
}
