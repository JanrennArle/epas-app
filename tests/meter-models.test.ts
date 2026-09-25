import * as THREE from 'three'
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'
import { PART_FINISHES } from '../src/interactives/workbench/materials'
import { CABLE, METER_SHAPES } from '../src/interactives/meter/model'
import { buildPart } from '../src/interactives/meter/parts'
import { CONDITIONS, KINDS, VALUES, VARIANTS, lookOf, makeSample, variantAllowed } from '../src/lib/samples'
import { initialMeter } from '../src/lib/meterInput'
import { FlatMeter } from '../src/interactives/meter/FlatMeter'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'

const tris = (shapes: { inst: { shape: Parameters<typeof buildGeometry>[0] } }[]) =>
  shapes.reduce((n, s) => n + triangleCount(buildGeometry(s.inst.shape)), 0)

/** One lead's cable as the scene builds it: a tube from plug to probe with the segment counts in CABLE. */
function cableTris(): number {
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1, 0), new THREE.Vector3(3, 0.2, 2), new THREE.Vector3(8, 0.2, 5)])
  return triangleCount(new THREE.TubeGeometry(curve, CABLE.tubular, CABLE.radius, CABLE.radial, false))
}

/** Hue in degrees of a 0xRRGGBB colour. */
function hue(c: number): number {
  const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(v => v / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d === 0) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (h * 60 + 360) % 360
}
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

describe('multimeter models', () => {
  it('keeps the meter and both of its leads under 30,000 triangles', () => {
    expect(cableTris()).toBeGreaterThan(0)
    expect(tris(METER_SHAPES) + 2 * cableTris()).toBeLessThanOrEqual(30_000)
  })
  it('keeps every part model under 5,000 triangles', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) for (const fault of CONDITIONS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      expect(tris(buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault }, 1))).shapes), `${kind} ${variant} ${fault}`).toBeLessThanOrEqual(5_000)
    }
  })
  it('builds the same model for every condition, except a blown glass fuse', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      const models = CONDITIONS[kind].map(fault => JSON.stringify(buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault }, 1)))))
      if (kind === 'fuse' && variant === 'glass') continue
      for (const m of models) expect(m, `${kind} ${variant}`).toBe(models[0])
    }
  })
  it('draws the same flat part for every condition, except a blown glass fuse', () => {
    const shown = { text: '', unit: '', overload: false, beep: false, glow: false, unstable: false, settled: true }
    const draw = (look: ReturnType<typeof lookOf>) =>
      renderToStaticMarkup(createElement(FlatMeter, { meter: initialMeter(), shown, look, armed: null, onPick: () => {} }))
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      const drawings = CONDITIONS[kind].map(fault => draw(lookOf(makeSample('S1', { kind, nominal, variant, fault }, 1))))
      if (kind === 'fuse' && variant === 'glass') {
        // The one deliberate difference: the broken wire of a blown glass fuse.
        expect(drawings[1], 'blown glass fuse').not.toBe(drawings[0])
        continue
      }
      for (const d of drawings) expect(d, `${kind} ${variant}`).toBe(drawings[0])
    }
  })
  it('gives every part both its leads, each ending on or beside the mat', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      const model = buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault: 'good' }, 1)))
      const ends = Object.values(model.leadEnds)
      expect(ends.length, `${kind} ${variant}`).toBe(2)
      // The first lead lies toward -x and the second toward +x, as the scene's clips expect.
      expect(ends[0]![0], `${kind} ${variant}`).toBeLessThan(0)
      expect(ends[1]![0], `${kind} ${variant}`).toBeGreaterThan(0)
    }
  })
  it('keeps the part builder and the flat view blind to the fault', () => {
    for (const file of ['src/interactives/meter/parts.ts', 'src/interactives/meter/FlatMeter.tsx']) {
      const src = readFileSync(file, 'utf8')
      for (const word of ['fault', 'actual', 'charge', 'deviceOf', 'deviceFor']) expect(src, `${file}: ${word}`).not.toMatch(new RegExp(`\\b${word}\\b`))
    }
  })
  it('keeps every part finish but the red LED away from the safety red', () => {
    const danger = hue(0xb3372a)
    for (const [key, colour] of Object.entries(PART_FINISHES)) {
      if (key === 'led-red') continue
      expect(hueGap(hue(colour!), danger), key).toBeGreaterThanOrEqual(20)
    }
    expect(Object.keys(PART_FINISHES).sort()).toEqual(['ceramic-disc', 'electrolytic-sleeve', 'glass-diode', 'led-green', 'led-red', 'led-yellow'])
  })
})
