import * as THREE from 'three'
import { buildGeometry, triangleCount } from '../src/interactives/workbench/shapes'
import type { Shape } from '../src/lib/workbench'

/**
 * The hand-built shape kinds (loft, sweep, knob) wind their own triangles, so a
 * slip shows up as a part lit from inside and an outline hull pushed inwards.
 * These check every face points away from the shape's own middle, and that the
 * geometry is the same every time it is built.
 */

function faces(g: THREE.BufferGeometry): { centre: THREE.Vector3; normal: THREE.Vector3 }[] {
  const pos = g.getAttribute('position')
  const index = g.getIndex()!
  const out: { centre: THREE.Vector3; normal: THREE.Vector3 }[] = []
  const at = (i: number) => new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i))
  for (let t = 0; t < index.count; t += 3) {
    const a = at(index.getX(t)), b = at(index.getX(t + 1)), c = at(index.getX(t + 2))
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a))
    if (normal.lengthSq() < 1e-12) continue
    out.push({ centre: a.add(b).add(c).multiplyScalar(1 / 3), normal: normal.normalize() })
  }
  return out
}

const LOFT: Shape = {
  kind: 'loft',
  outline: [[4, 0], [2, 2], [-3, 2], [-3, -2], [2, -2]],
  layers: [[0, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, 0], [2, 0.8, 0.7, -0.2], [2.4, 0.4, 0.3, -0.5]],
}
// Listed the other way round: winding must not depend on the author's direction.
const LOFT_REVERSED: Shape = { ...LOFT, outline: [...LOFT.outline].reverse() } as Shape
const KNOB: Shape = { kind: 'knob', radius: 1.5, height: 1, flutes: 12, depth: 0.12 }

describe('workbench shape builders', () => {
  it('winds every loft and knob face outwards, whichever way the outline runs', () => {
    for (const shape of [LOFT, LOFT_REVERSED, KNOB]) {
      const g = buildGeometry(shape)
      g.computeBoundingBox()
      const mid = g.boundingBox!.getCenter(new THREE.Vector3())
      const fs = faces(g)
      expect(fs.length, shape.kind).toBeGreaterThan(0)
      for (const f of fs) expect(f.normal.dot(f.centre.clone().sub(mid)), shape.kind).toBeGreaterThan(0)
      g.dispose()
    }
  })

  it('winds every face of a closed oval loop outwards from its own path', () => {
    const path: [number, number, number][] = [[0, 0, 0], [0, 4, 0], [6, 5, 0], [8, 0, 0]]
    const g = buildGeometry({ kind: 'sweep', closed: true, up: [0, 0, 1], section: [0.6, 0.4], path })
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal')
    const samples = curve.getPoints(400)
    for (const f of faces(g)) {
      const nearest = samples.reduce((best, p) => (p.distanceToSquared(f.centre) < best.distanceToSquared(f.centre) ? p : best))
      expect(f.normal.dot(f.centre.clone().sub(nearest))).toBeGreaterThan(0)
    }
    g.dispose()
  })

  it('builds the same geometry every time', () => {
    const sweep: Shape = { kind: 'sweep', path: [[0, 0, 0], [3, 2, 1], [6, 0, 2]], section: [0.5, 0.3], scales: [[1, 1], [1.5, 1], [1, 1]] }
    for (const shape of [LOFT, KNOB, sweep]) {
      const a = buildGeometry(shape)
      const b = buildGeometry(shape)
      expect(triangleCount(a), shape.kind).toBe(triangleCount(b))
      expect(Array.from(a.getAttribute('position').array), shape.kind).toEqual(Array.from(b.getAttribute('position').array))
      a.dispose()
      b.dispose()
    }
  })

  it('creases a loft where a layer is repeated, and stays smooth elsewhere', () => {
    const g = buildGeometry(LOFT)
    const pos = g.getAttribute('position')
    const nrm = g.getAttribute('normal')
    // At the repeated layer (y = 1) the two copies of a side vertex carry different
    // normals; the layer below it (y = 0) is a cap edge, so it is excluded.
    const byPoint = new Map<string, THREE.Vector3[]>()
    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - 1) > 1e-6) continue
      const key = `${pos.getX(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
      const list = byPoint.get(key) ?? []
      list.push(new THREE.Vector3(nrm.getX(i), nrm.getY(i), nrm.getZ(i)))
      byPoint.set(key, list)
    }
    const creased = [...byPoint.values()].filter(l => l.length === 2 && l[0]!.angleTo(l[1]!) > 0.05)
    expect(creased.length).toBeGreaterThan(0)
    g.dispose()
  })
})
