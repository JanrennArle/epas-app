import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyEdit, restoreBoard } from '../src/lib/pcb'
import { checkBoard } from '../src/lib/pcbCheck'
import { autoRouted, withAutoRoute } from '../src/lib/pcbAuto'
import { AUTO_ROUTES, psu12AutoRoute } from '../src/pcb-auto/psu12'
import { psu12Board } from './fixtures/pcb/psu12'

/**
 * The auto route is a deliberate exception to the standing rule that no
 * finished layout lives under src/ (CLAUDE.md). The teacher asked for it to
 * teach routing and etching with the 12 V and 5 V supply. These tests hold the
 * exception to its size: one circuit, one importer (the PCB-only teaching file),
 * and a check of an auto-routed board never recorded.
 */

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...sourceFiles(p))
    else if (/\.(ts|tsx)$/.test(name)) out.push(p.replace(/\\/g, '/'))
  }
  return out
}

/** Any import, re-export, dynamic import or require whose path reaches the pcb-auto folder. */
const reachesAuto = new RegExp(String.raw`(?:from|import|require)\s*\(?\s*['"][^'"]*pcb-auto[/'"]`)

describe('the auto route exception stays narrow', () => {
  it('the guard itself sees each way of reaching the folder', () => {
    expect(reachesAuto.test("import { AUTO_ROUTES } from './pcb-auto/psu12'")).toBe(true)
    expect(reachesAuto.test("export { psu12AutoRoute } from '../../pcb-auto/psu12'")).toBe(true)
    expect(reachesAuto.test("const m = await import('../pcb-auto/psu12')")).toBe(true)
    expect(reachesAuto.test("const m = require('./pcb-auto')")).toBe(true)
    expect(reachesAuto.test("import { autoRouted } from '../lib/pcbAuto'")).toBe(false)
  })

  it('only the PCB-only teaching file imports a layout, so the app, site and APK carry none', () => {
    const importers = sourceFiles('src')
      .filter(f => !f.startsWith('src/pcb-auto/'))
      .filter(f => reachesAuto.test(readFileSync(f, 'utf8')))
    expect(importers).toEqual(['src/pcb-main.tsx'])
  })

  it('the teaching file is not the app entry, and the app entry never names it', () => {
    expect(readFileSync('index.html', 'utf8')).not.toMatch(/pcb-main/)
    expect(readFileSync('pcb.html', 'utf8')).toMatch(/src\/pcb-main\.tsx/)
  })

  it('the engine holds no layout and imports none', () => {
    const engine = readFileSync('src/lib/pcbAuto.ts', 'utf8')
    expect(reachesAuto.test(engine)).toBe(false)
    expect(engine).not.toMatch(/placements:\s*\[\s*\{/)
  })

  it('only the 12 V and 5 V supply has an auto route', () => {
    expect(Object.keys(AUTO_ROUTES)).toEqual(['psu12'])
    expect(AUTO_ROUTES.psu12).toBe(psu12AutoRoute)
  })
})

describe('the psu12 auto route', () => {
  it('is the routed fixture, corner for corner, with auto- trace ids', () => {
    expect(psu12AutoRoute.circuit).toBe('psu12')
    expect(psu12AutoRoute.placements).toEqual(psu12Board.placements)
    expect(psu12AutoRoute.traces.map(t => t.id)).toEqual(psu12Board.traces.map(t => `auto-${t.id}`))
    expect(psu12AutoRoute.traces.map(t => [t.width, t.points])).toEqual(psu12Board.traces.map(t => [t.width, t.points]))
    expect(psu12AutoRoute.passed).toBe(false)
  })

  it('passes the board check with no warnings, so the student can print it after a Check', () => {
    const r = checkBoard(withAutoRoute(psu12AutoRoute))
    expect(r.errors).toEqual([])
    expect(r.passed).toBe(true)
  })

  it('withAutoRoute hands out an unpassed copy that shares nothing with the layout', () => {
    const b = withAutoRoute({ ...psu12AutoRoute, passed: true })
    expect(b.passed).toBe(false)
    expect(b).toEqual({ ...psu12AutoRoute, passed: false })
    expect(b.placements[0]).not.toBe(psu12AutoRoute.placements[0])
    expect(b.traces[0]?.points[0]).not.toBe(psu12AutoRoute.traces[0]?.points[0])
  })
})

describe('autoRouted', () => {
  const auto = psu12AutoRoute

  it('is true for the auto-routed board, and still after a save and reload', () => {
    const b = withAutoRoute(auto)
    expect(autoRouted(b, auto)).toBe(true)
    expect(autoRouted(restoreBoard(JSON.parse(JSON.stringify(b)), 'psu12'), auto)).toBe(true)
  })

  it('stays true while any one auto trace is left, even with new ids', () => {
    const b = withAutoRoute(auto)
    const keep = b.traces[5]
    if (!keep) throw new Error('no trace')
    const one = { ...b, traces: [{ ...keep, id: 'student-7' }] }
    expect(autoRouted(one, auto)).toBe(true)
  })

  it('is false once every auto trace is gone, so a board the student routes is theirs', () => {
    let b = withAutoRoute(auto)
    for (const t of auto.traces) b = applyEdit(b, { kind: 'deleteTrace', id: t.id })
    expect(b.traces).toEqual([])
    expect(autoRouted(b, auto)).toBe(false)
    // Routing it again by hand along different corners is not the auto route.
    const own = applyEdit(b, { kind: 'addTrace', trace: { id: 'mine', width: 1.5, points: [{ x: 5.08, y: 7.62 }, { x: 12.7, y: 7.62 }, { x: 12.7, y: 7.0 }] } })
    expect(autoRouted(own, auto)).toBe(false)
  })

  it('is false with no auto route and for another circuit', () => {
    expect(autoRouted(withAutoRoute(auto), undefined)).toBe(false)
    expect(autoRouted({ ...withAutoRoute(auto), circuit: 'psu' }, auto)).toBe(false)
  })
})
