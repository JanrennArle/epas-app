import { useEffect, useRef } from 'react'
import type { PartLook } from '../../lib/samples'
import { createMeterScene } from './scene'
import type { MeterSceneHandle, MeterSceneState, MeterTheme } from './scene'

function readTheme(canvas: HTMLCanvasElement): MeterTheme {
  const css = getComputedStyle(canvas.parentElement ?? document.documentElement)
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    background: get('--surface', '#EEF2EF'),
    highlight: get('--plate', '#F2C230'),
  }
}

/**
 * The canvas. Loaded with React.lazy by MeterLab.tsx, so three.js and the meter
 * model land in their own chunk that only this lab ever fetches.
 */
export default function Scene3D({ look, state, onPick, onFail, resetSignal, focusSignal = 0 }: {
  look: PartLook | null
  state: MeterSceneState
  onPick: (id: string | null) => void
  onFail: () => void
  resetSignal: number
  /** Bumped to glide the camera in to the part. */
  focusSignal?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handle = useRef<MeterSceneHandle | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let h: MeterSceneHandle
    try {
      h = createMeterScene(canvas, {
        onPick: id => pick.current(id),
        onContextLost: () => fail.current(),
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        lowPower: ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4,
        theme: readTheme(canvas),
      })
    } catch {
      fail.current()
      return
    }
    handle.current = h
    const ro = new ResizeObserver(() => h.resize())
    ro.observe(canvas)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => h.setTheme(readTheme(canvas))
    mq.addEventListener('change', onScheme)
    return () => {
      ro.disconnect()
      mq.removeEventListener('change', onScheme)
      h.dispose()
      handle.current = null
    }
  }, [])

  // The part first, so the state that follows places the probes on its leads.
  useEffect(() => { handle.current?.setPart(look) }, [look])
  useEffect(() => { handle.current?.update(state) }, [state])
  // The signals count presses made before this scene existed too; a fresh scene fits itself,
  // so it reacts only to a change it sees after mounting, never to the count it was born with.
  const seen = useRef({ reset: resetSignal, focus: focusSignal })
  useEffect(() => {
    if (resetSignal === seen.current.reset) return
    seen.current.reset = resetSignal
    handle.current?.resetView()
  }, [resetSignal])
  useEffect(() => {
    if (focusSignal === seen.current.focus) return
    seen.current.focus = focusSignal
    handle.current?.lookAtPart()
  }, [focusSignal])

  return <canvas ref={canvasRef} aria-hidden className="wb-canvas" />
}
