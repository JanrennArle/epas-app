import { useEffect, useRef } from 'react'
import type { Appliance } from '../../lib/workbench'
import { createScene } from './scene'
import type { SceneHandle, SceneState, SceneTheme } from './scene'

function readTheme(canvas: HTMLCanvasElement): SceneTheme {
  const css = getComputedStyle(canvas.parentElement ?? document.documentElement)
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return {
    background: get('--surface', '#EEF2EF'),
    highlight: get('--plate', '#F2C230'),
    danger: get('--danger', '#B3372A'),
  }
}

/**
 * The canvas. Loaded with React.lazy by Workbench.tsx, so three.js lands in its
 * own chunk that only this lab ever fetches.
 */
export default function Scene3D({ appliance, state, onPick, onHover, insetTop, onFail, resetSignal }: {
  appliance: Appliance
  state: SceneState
  onPick: (partId: string | null) => void
  onHover?: (partId: string | null) => void
  /** CSS px covered at the top of the view, read at every camera fit. */
  insetTop?: () => number
  onFail: () => void
  resetSignal: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handle = useRef<SceneHandle | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const hover = useRef(onHover)
  hover.current = onHover
  const inset = useRef(insetTop)
  inset.current = insetTop
  const fail = useRef(onFail)
  fail.current = onFail

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let h: SceneHandle
    try {
      h = createScene(canvas, {
        onPick: id => pick.current(id),
        onHover: id => hover.current?.(id),
        coarse: matchMedia('(pointer: coarse)').matches,
        insetTop: () => inset.current?.() ?? 0,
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

  useEffect(() => { handle.current?.setAppliance(appliance) }, [appliance])
  useEffect(() => { handle.current?.update(state) }, [state])
  useEffect(() => { if (resetSignal > 0) handle.current?.resetView() }, [resetSignal])

  return <canvas ref={canvasRef} aria-hidden className="wb-canvas" />
}
