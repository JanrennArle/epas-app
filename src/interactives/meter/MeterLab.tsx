import { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowCounterClockwise, MagnifyingGlassPlus, Warning } from '@phosphor-icons/react'
import { CONTROL_INFO, PART_INFO, SAFETY_TEXT, infoFor } from '../../content/meter'
import type { Info } from '../../content/meter'
import { dialPosition, probesOn, read } from '../../lib/meter'
import type { Display, MeterState } from '../../lib/meter'
import { hintFor } from '../../lib/meterHints'
import { applyPick, clearClips, initialMeter } from '../../lib/meterInput'
import type { Armed, InputState } from '../../lib/meterInput'
import {
  CONDITIONS, FAULT_LABEL, KINDS, KIND_LABEL, LEADS, VALUES, VARIANTS, deviceOf, lookOf, makeSample, valueLabel, variantAllowed,
} from '../../lib/samples'
import type { Fault, PartKind, Sample, SampleSpec } from '../../lib/samples'
import type { InteractiveProps } from '../types'
import { ControlList, JACK_LABEL, positionName } from './ControlList'
import type { MeterSceneState } from './scene'

const Scene3D = lazy(() => import('./Scene3D'))

type Mode = 'free' | 'practice'
const MODE_LABEL: Record<Mode, string> = { free: 'Free look', practice: 'Practice' }

/** Free look's part: a fixed, good 4.7 kΩ resistor. */
const FREE_SAMPLE = makeSample('free', { kind: 'resistor', nominal: 4700, variant: '4-band', fault: 'good' }, 1)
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
        <span style={{ fontSize: '2rem', fontWeight: 700, letterSpacing: '0.04em' }}>{shown.text || ' '}</span>
        <span style={{ fontSize: '1.05rem', fontWeight: 700, minWidth: '2.2em' }}>{shown.unit}</span>
        {shown.beep && <span style={{ fontSize: '0.9rem', fontWeight: 700 }}>BEEP</span>}
      </div>
      <p className="sr-only" aria-live="polite">{spoken}</p>
    </div>
  )
}

export function MeterLab({ config }: InteractiveProps) {
  const preset = config?.preset
  // Task 7 turns 'test' into a graded run of 5 samples. Until then it opens Practice.
  const modes: Mode[] = preset === 'identify' ? ['free'] : preset === 'test' ? ['practice'] : ['free', 'practice']
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'free')
  const [meter, setMeter] = useState<MeterState>(initialMeter)
  const [input, setInput] = useState<InputState>({ armed: null })
  const [spec, setSpec] = useState<SampleSpec>(FIRST_SPEC)
  const [seed, setSeed] = useState(newSeed)
  const [discharged, setDischarged] = useState(false)
  const [clock, setClock] = useState(() => ({ start: now(), now: now() }))
  const [simple, setSimple] = useState(() => !canUseWebGL())
  const [info, setInfo] = useState<Info | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [hints, setHints] = useState(true)
  const [resetSignal, setResetSignal] = useState(0)
  const [focusSignal, setFocusSignal] = useState(0)

  const practiceSample = useMemo(() => makeSample('practice', spec, seed), [spec, seed])
  const sample: Sample = mode === 'free' ? FREE_SAMPLE : practiceSample
  const look = useMemo(() => lookOf(sample), [sample])
  const device = useMemo(() => deviceOf(sample, discharged), [sample, discharged])
  const shown = read(meter, device, (clock.now - clock.start) / 1000)
  const onPart = probesOn(meter, device)

  // The display only needs a clock while it is still moving: a climbing reading, or
  // wandering digits. A settled display costs nothing.
  useEffect(() => {
    if (shown.settled) return
    const id = window.setInterval(() => setClock(c => ({ ...c, now: now() })), 100)
    return () => window.clearInterval(id)
  }, [shown.settled])

  function restartClock() {
    const t = now()
    setClock({ start: t, now: t })
  }

  function reset(next: Mode) {
    setMode(next)
    setMeter(initialMeter())
    setInput({ armed: null })
    setDischarged(false)
    setInfo(null)
    setNote(null)
    restartClock()
    setResetSignal(n => n + 1)
  }

  function describe(id: string | null): Info | null {
    if (id === null) return null
    if (id === 'body') return BODY_INFO
    if (id === 'part' || id.startsWith('lead:')) return PART_INFO[sample.kind]
    return infoFor(id)
  }

  function pick(ids: (string | null)[]) {
    let m = meter
    let inp = input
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
    if (m !== meter) {
      setMeter(m)
      restartClock()
    }
    setInput(inp)
    setNote(n)
    if (shownInfo !== undefined) setInfo(shownInfo)
  }

  function discharge() {
    setDischarged(true)
    restartClock()
    setNote('The capacitor has been discharged through a resistor.')
  }

  function changeSpec(next: SampleSpec) {
    setSpec(next)
    setSeed(newSeed())
    setDischarged(false)
    setMeter(m => clearClips(m))
    setInput({ armed: null })
    setNote(null)
    restartClock()
  }

  function switchView(next: boolean) {
    setSimple(next)
    reset(mode)
  }

  const sceneState: MeterSceneState = useMemo(
    () => ({ meter, shown, look, armed: input.armed }),
    // `shown` is rebuilt every render; only these of its fields reach the scene.
    [meter, look, input.armed, shown.text, shown.unit, shown.beep, shown.glow],
  )

  const pos = dialPosition(meter.dial)
  const values = VALUES[spec.kind]
  const hasValues = values.length > 1 || valueLabel(spec.kind, values[0] ?? 0) !== ''
  const variants = VARIANTS[spec.kind].filter(v => variantAllowed(spec.kind, spec.nominal, v))
  const selectStyle = { minHeight: 44, padding: '0 10px', font: 'inherit', color: 'var(--ink)', background: 'var(--surface)', border: '2px solid var(--line)', borderRadius: 3, width: '100%' }

  const controls = (
    <ControlList meter={meter} kind={sample.kind} onPicks={pick} onDischarge={discharge} />
  )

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
        <button type="button" className="wb-link" onClick={() => switchView(!simple)}>
          {simple ? 'Try 3D' : 'Use simple view'}
        </button>
      </div>

      <div className="callout callout--safety" role="note" style={{ margin: 0, maxWidth: 'none' }}>
        <strong><Warning weight="fill" aria-hidden />Safety</strong>
        {SAFETY_TEXT}
      </div>

      <div className="workbench">
        {simple ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <p style={{ margin: 0 }}>Simple view: work the meter with the buttons below.</p>
            <Readout shown={shown} />
            {controls}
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
          {!simple && <Readout shown={shown} />}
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
                  Drag to turn the view, pinch or scroll to zoom.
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

            {(input.armed || note) && (
              <p role="status" style={{ margin: 0, color: 'var(--ink-2)' }}>
                {input.armed ? ARMED_TEXT[input.armed] : note}
              </p>
            )}
            <p className="sr-only">
              Black plug {meter.black.jack ? `in ${JACK_LABEL[meter.black.jack]}` : 'not plugged in'}. Red plug {meter.red.jack ? `in ${JACK_LABEL[meter.red.jack]}` : 'not plugged in'}.
            </p>
          </div>
          {!simple && controls}
        </div>
      </div>
    </section>
  )
}
