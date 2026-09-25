import * as THREE from 'three'
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'
import { PART_FINISHES } from '../src/interactives/workbench/materials'
import { CABLE, METER_SHAPES } from '../src/interactives/meter/model'
import { buildPart } from '../src/interactives/meter/parts'
import { CONDITIONS, KINDS, LEADS, POLAR, VALUES, VARIANTS, leadOrder, lookOf, makeSample, variantAllowed } from '../src/lib/samples'
import type { PartLook } from '../src/lib/samples'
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
  /** Every kind and variant, each way round it can lie. */
  const everyLook = (): PartLook[] => KINDS.flatMap(kind => VARIANTS[kind].flatMap(variant => {
    const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
    const look = lookOf(makeSample('S1', { kind, nominal, variant, fault: 'good' }, 1))
    return POLAR[kind] ? [{ ...look, flipped: false }, { ...look, flipped: true }] : [look]
  }))
  const flat = (look: PartLook) => renderToStaticMarkup(createElement(FlatMeter, {
    meter: initialMeter(), shown: { text: '', unit: '', overload: false, beep: false, glow: false, unstable: false, settled: true }, look, armed: null, onPick: () => {},
  }))

  it('puts each lead where its label says, in the model and in the flat view', () => {
    for (const look of everyLook()) {
      const name = `${look.kind} ${look.variant}${look.flipped ? ' flipped' : ''}`
      const [left, right] = leadOrder(look)
      const model = buildPart(look)
      expect(Object.keys(model.leadEnds).sort(), name).toEqual([left, right].sort())
      // Lead 1 is the left lead in 3D ...
      expect(model.leadEnds[left!]![0], name).toBeLessThan(0)
      expect(model.leadEnds[right!]![0], name).toBeGreaterThan(0)
      // ... and in the flat view, where each lead's tap target and its label sit together.
      const ends = [...flat(look).matchAll(/data-pick="lead:(\w+)"><circle cx="([\d.]+)"[^]*?>(Lead \d)<\/text>/g)]
        .map(m => ({ lead: m[1], x: Number(m[2]), label: m[3] }))
      expect(ends.map(e => [e.lead, e.label]), name).toEqual([[left, 'Lead 1'], [right, 'Lead 2']])
      expect(ends[0]!.x, name).toBeLessThan(200)
      expect(ends[1]!.x, name).toBeGreaterThan(200)
    }
  })
  it('moves the band, stripe or longer leg when a polar part lies the other way round', () => {
    for (const look of everyLook().filter(l => POLAR[l.kind] && !l.flipped)) {
      const other = { ...look, flipped: true }
      expect(JSON.stringify(buildPart(other)), look.kind).not.toBe(JSON.stringify(buildPart(look)))
      expect(flat(other), look.kind).not.toBe(flat(look))
    }
  })
  it('draws the polarity marking on the side of the lead it marks', () => {
    for (const look of everyLook().filter(l => POLAR[l.kind])) {
      const name = `${look.kind} ${look.variant}${look.flipped ? ' flipped' : ''}`
      // The band, the stripe and the anvil all mark the second lead in LEADS: the cathode or the minus.
      const marked = LEADS[look.kind][1]!
      const side = Math.sign(buildPart(look).leadEnds[marked]![0])
      const model = buildPart(look)
      const marks = [
        ...model.shapes.filter(x => x.polarity).map(x => x.inst.position?.[0] ?? 0),
        ...model.prints.filter(p => p.polarity).map(p => Math.sin(p.rotation?.[1] ?? 0)),
      ]
      expect(marks.length, name).toBe(1)
      expect(Math.sign(marks[0]!), name).toBe(side)
      const drawn = [...flat(look).matchAll(/<rect x="([\d.-]+)"[^>]*width="([\d.]+)"[^>]*data-polarity=""/g)]
      expect(drawn.length, name).toBe(1)
      expect(Math.sign(Number(drawn[0]![1]) + Number(drawn[0]![2]) / 2 - 200), name).toBe(side)
    }
  })
  it('never names a lead by its polarity', () => {
    // The words a student reads (text nodes and titles), not the pick ids underneath.
    const words = (markup: string) => [...markup.matchAll(/>([^<]+)</g)].map(m => m[1]).join(' ')
    for (const look of everyLook()) expect(words(flat(look)), look.kind).not.toMatch(/Anode|Cathode|[+-] lead/i)
    expect(readFileSync('src/interactives/meter/ControlList.tsx', 'utf8')).not.toMatch(/'(Anode|Cathode|[+-] lead)'/)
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
