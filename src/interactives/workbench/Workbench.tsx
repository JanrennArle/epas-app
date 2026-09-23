import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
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

interface FindState { run: FindQuestion[]; index: number; taps: Record<string, string>; answered: boolean; done: boolean }
interface RebuildState { placed: string[]; wrongSteps: string[]; done: boolean }
type Message = { tone: 'note' | 'caution' | 'pass'; text: string } | null

const newFind = (a: Appliance): FindState => ({ run: findRun(a, Math.floor(Math.random() * 2 ** 31)), index: 0, taps: {}, answered: false, done: false })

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

  // A new appliance or a new mode starts that mode from the beginning.
  useEffect(() => {
    setSelected(null)
    setExplode(0)
    setSeeThrough(false)
    setApart({ safetyDone: false, removed: [] })
    setFind(appliance ? newFind(appliance) : null)
    setRebuild({ placed: [], wrongSteps: [], done: false })
    setMessage(null)
  }, [applianceId, mode, appliance])

  const steps = useMemo(() => (appliance ? reassemblyOrder(appliance) : []), [appliance])

  if (!appliance) {
    return <p style={{ color: 'var(--ink-3)' }}>This activity is not available yet.</p>
  }

  const question = find && !find.done ? find.run[find.index] : undefined
  const markers = mode === 'find'
    ? Object.fromEntries(appliance.parts.map((p, i) => [p.id, i + 1]))
    : null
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
        if (step && !rebuild.wrongSteps.includes(step.id)) setRebuild({ ...rebuild, wrongSteps: [...rebuild.wrongSteps, step.id] })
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
      const s = scoreFind(find.run, find.taps)
      record('find', s.score, s.wrong)
      setFind({ ...find, done: true, answered: false })
      setMessage({ tone: s.wrong.length ? 'note' : 'pass', text: `You found ${find.run.length - s.wrong.length} of ${find.run.length}.` })
      return
    }
    setFind({ ...find, index, answered: false })
    setMessage(null)
  }

  const part = selected ? partById(appliance, selected) : undefined
  const step = mode === 'apart' ? currentTakeApartStep(appliance, apart) : null

  return (
    <section aria-label={`3D workbench, ${appliance.name}`} className="workbench-lab">
      <div className="wb-chips" role="group" aria-label="Appliance">
        {APPLIANCE_ORDER.map(id => (
          <button key={id} type="button" className="wb-chip" aria-pressed={id === applianceId} onClick={() => setApplianceId(id)}>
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
            <button key={m.id} type="button" className="wb-chip" aria-pressed={m.id === mode} onClick={() => setMode(m.id)} disabled={simple}>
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
              <Scene3D appliance={appliance} state={sceneState} onPick={tap} onFail={() => setSimple(true)} resetSignal={resetSignal} />
            </Suspense>
            <button type="button" className="plate plate--quiet wb-reset" onClick={() => setResetSignal(n => n + 1)}>
              <ArrowCounterClockwise weight="bold" aria-hidden />Reset view
            </button>
          </div>

          <div className="wb-panel">
            <div className="sign" aria-live="polite">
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
                    <p style={{ margin: '0 0 10px', fontWeight: 700 }}>{question.prompt}</p>
                    {find.answered && <PlateButton variant="primary" onClick={nextQuestion}>Next</PlateButton>}
                  </>
                ) : null
              )}

              {mode === 'rebuild' && (
                rebuild.done ? (
                  <p style={{ margin: 0 }}><strong>Last step.</strong> {appliance.reassemblyFinish}</p>
                ) : (
                  <>
                    <p className="label" style={{ margin: '0 0 4px' }}>{rebuild.placed.length} of {removableParts(appliance).length} parts back</p>
                    <p style={{ margin: 0 }}>Tap the part that goes back next.</p>
                  </>
                )
              )}

              {message && (
                <p role="status" style={{ margin: '10px 0 0', color: message.tone === 'caution' ? 'var(--caution)' : message.tone === 'pass' ? 'var(--pass)' : 'var(--ink)' }}>
                  {message.text}
                </p>
              )}
            </div>

            <ul className="wb-parts" aria-label="Parts">
              {appliance.parts.map((p, i) => (
                <li key={p.id}>
                  <button type="button" className="wb-chip" aria-pressed={mode === 'explore' && selected === p.id} onClick={() => tap(p.id)}>
                    {mode === 'find' ? `Part ${i + 1}` : p.name}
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
