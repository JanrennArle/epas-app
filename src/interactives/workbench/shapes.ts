import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Shape } from '../../lib/workbench'

/**
 * Turns the data shape vocabulary into geometry. Every geometry ends with
 * vertex normals, which the outline shader in scene.ts pushes vertices along.
 */
export function buildGeometry(shape: Shape): THREE.BufferGeometry {
  switch (shape.kind) {
    case 'box': {
      const [w, h, d] = shape.size
      const r = shape.radius ?? 0
      return r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d)
    }
    case 'cylinder':
      return new THREE.CylinderGeometry(shape.radiusTop, shape.radiusBottom, shape.height, shape.segments ?? 24)
    case 'lathe':
      return new THREE.LatheGeometry(shape.profile.map(([x, y]) => new THREE.Vector2(x, y)), shape.segments ?? 32)
    case 'extrude': {
      // Outline points are [x, z] in plan view. The shape is drawn in XY with
      // y = -z, extruded along +Z, then rotated so the extrusion runs up +Y.
      const s = new THREE.Shape(shape.outline.map(([x, z]) => new THREE.Vector2(x, -z)))
      const bevel = shape.bevel ?? 0
      const g = new THREE.ExtrudeGeometry(s, {
        depth: shape.depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: 12,
      })
      g.rotateX(-Math.PI / 2)
      g.computeVertexNormals()
      return g
    }
    case 'torus':
      return new THREE.TorusGeometry(shape.radius, shape.tube, 12, 40)
    case 'tube': {
      const curve = new THREE.CatmullRomCurve3(shape.path.map(([x, y, z]) => new THREE.Vector3(x, y, z)))
      return new THREE.TubeGeometry(curve, Math.max(16, shape.path.length * 12), shape.radius, 10, false)
    }
  }
}

export function triangleCount(g: THREE.BufferGeometry): number {
  const index = g.getIndex()
  const position = g.getAttribute('position')
  return Math.floor((index ? index.count : position ? position.count : 0) / 3)
}
