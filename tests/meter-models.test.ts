import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'
import { METER_SHAPES } from '../src/interactives/meter/model'
import { buildPart } from '../src/interactives/meter/parts'
import { CONDITIONS, KINDS, VALUES, VARIANTS, lookOf, makeSample, variantAllowed } from '../src/lib/samples'
import { readFileSync } from 'node:fs'

const tris = (shapes: { inst: { shape: Parameters<typeof buildGeometry>[0] } }[]) =>
  shapes.reduce((n, s) => n + triangleCount(buildGeometry(s.inst.shape)), 0)

describe('multimeter models', () => {
  it('keeps the meter under 30,000 triangles', () => {
    expect(tris(METER_SHAPES)).toBeLessThanOrEqual(30_000)
  })
  it('keeps every part model under 5,000 triangles', () => {
    for (const kind of KINDS) for (const variant of VARIANTS[kind]) {
      const nominal = VALUES[kind].find(v => variantAllowed(kind, v, variant))!
      expect(tris(buildPart(lookOf(makeSample('S1', { kind, nominal, variant, fault: 'good' }, 1))).shapes), `${kind} ${variant}`).toBeLessThanOrEqual(5_000)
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
  it('keeps the part builder blind to the fault', () => {
    const src = readFileSync('src/interactives/meter/parts.ts', 'utf8')
    for (const word of ['fault', 'actual', 'charge', 'deviceOf']) expect(src, word).not.toMatch(new RegExp(`\\b${word}\\b`))
  })
})
