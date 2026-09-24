import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Shape, Vec3 } from '../../lib/workbench'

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
    case 'loft':
      return loft(shape.outline, shape.layers, shape.samples ?? 64)
    case 'sweep':
      return sweep(shape.path, shape.section, shape.up, shape.scales, shape.closed ?? false)
    case 'knob':
      return knob(shape.radius, shape.height, shape.flutes, shape.depth)
  }
}

/**
 * The geometry the highlight outline is drawn from, when it must differ from the shape
 * itself: a fluted knob is outlined from its smooth, unfluted envelope, because pushing
 * narrow grooves out along their normals makes the walls cross and show through the
 * part as stripes. Null means outline the shape as it is.
 */
export function buildOutlineGeometry(shape: Shape): THREE.BufferGeometry | null {
  if (shape.kind === 'knob') return knob(shape.radius, shape.height, shape.flutes, 0)
  return null
}

export function triangleCount(g: THREE.BufferGeometry): number {
  const index = g.getIndex()
  const position = g.getAttribute('position')
  return Math.floor((index ? index.count : position ? position.count : 0) / 3)
}

const vec = ([x, y, z]: Vec3) => new THREE.Vector3(x, y, z)

function centroid(ring: THREE.Vector3[]): THREE.Vector3 {
  const c = new THREE.Vector3()
  for (const p of ring) c.add(p)
  return c.multiplyScalar(1 / Math.max(1, ring.length))
}

function sameRing(a: THREE.Vector3[], b: THREE.Vector3[]): boolean {
  return a.length === b.length && a.every((p, i) => p.distanceToSquared(b[i]!) < 1e-12)
}

/**
 * The one surface builder behind loft, sweep and knob: rings of equal length,
 * each closed around, joined band by band. Consecutive identical rings are not
 * joined, so their vertices stay separate and the shading breaks into a crease.
 * `loop` joins the last ring back to the first (a closed handle); otherwise both
 * ends get a flat cap with vertices of its own, so a cap edge reads crisp.
 * Winding is chosen per band from the geometry itself, so an outline may be
 * listed clockwise or anticlockwise.
 */
function ringSurface(rings: THREE.Vector3[][], loop: boolean): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const m = rings[0]?.length ?? 0
  const starts: number[] = []
  rings.forEach((ring, k) => {
    starts.push(positions.length / 3)
    ring.forEach((p, j) => {
      positions.push(p.x, p.y, p.z)
      uvs.push(j / m, rings.length > 1 ? k / (rings.length - 1) : 0)
    })
  })
  const P = (i: number) => new THREE.Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
  const bands = loop ? rings.length : rings.length - 1
  for (let k = 0; k < bands; k++) {
    const k2 = (k + 1) % rings.length
    const a = rings[k]!
    const b = rings[k2]!
    if (sameRing(a, b)) continue
    const sa = starts[k]!
    const sb = starts[k2]!
    // Outward test on the widest quad of the band: its normal should point away
    // from the band's own axis (the midpoint of the two ring centroids).
    const mid = centroid(a).add(centroid(b)).multiplyScalar(0.5)
    let flip = false
    let best = 0
    for (let j = 0; j < m; j++) {
      const j2 = (j + 1) % m
      const n = new THREE.Vector3().crossVectors(P(sa + j2).sub(P(sa + j)), P(sb + j).sub(P(sa + j)))
      const len = n.lengthSq()
      if (len > best) {
        best = len
        flip = n.dot(P(sa + j).sub(mid)) < 0
      }
    }
    for (let j = 0; j < m; j++) {
      const j2 = (j + 1) % m
      const i0 = sa + j, i1 = sa + j2, i2 = sb + j, i3 = sb + j2
      if (flip) index.push(i0, i2, i1, i1, i2, i3)
      else index.push(i0, i1, i2, i1, i3, i2)
    }
  }
  if (!loop && rings.length > 1) {
    // Each cap faces away from the nearest ring that is not a creased copy of it.
    const away = (end: number, step: number) => {
      const c = centroid(rings[end]!)
      for (let k = end + step; k >= 0 && k < rings.length; k += step) {
        const d = c.clone().sub(centroid(rings[k]!))
        if (d.lengthSq() > 1e-10) return d
      }
      return new THREE.Vector3(0, step > 0 ? -1 : 1, 0)
    }
    cap(rings[0]!, away(0, 1), positions, uvs, index)
    cap(rings[rings.length - 1]!, away(rings.length - 1, -1), positions, uvs, index)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** A flat fan from the ring's centroid, facing `out`. Skipped for a ring shrunk to a point. */
function cap(ring: THREE.Vector3[], out: THREE.Vector3, positions: number[], uvs: number[], index: number[]) {
  const c = centroid(ring)
  if (ring.every(p => p.distanceToSquared(c) < 1e-10)) return
  const s = positions.length / 3
  positions.push(c.x, c.y, c.z)
  uvs.push(0.5, 0.5)
  for (const p of ring) {
    positions.push(p.x, p.y, p.z)
    uvs.push(0.5, 0.5)
  }
  const m = ring.length
  const first = ring[0]!, second = ring[1 % m]!
  const n = new THREE.Vector3().crossVectors(first.clone().sub(c), second.clone().sub(c))
  const flip = n.dot(out) < 0
  for (let j = 0; j < m; j++) {
    const a = s + 1 + j, b = s + 1 + ((j + 1) % m)
    if (flip) index.push(s, b, a)
    else index.push(s, a, b)
  }
}

function loft(outline: [number, number][], layers: [number, number, number, number][], samples: number): THREE.BufferGeometry {
  // A closed centripetal Catmull-Rom curve through the outline points: a point
  // such as an iron's nose stays pointed, while every other corner rounds off.
  const curve = new THREE.CatmullRomCurve3(outline.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal')
  const base = curve.getSpacedPoints(samples).slice(0, samples)
  const rings = layers.map(([y, sx, sz, dx]) => base.map(p => new THREE.Vector3(p.x * sx + dx, y, p.z * sz)))
  return ringSurface(rings, false)
}

function sweep(path: Vec3[], section: [number, number], up: Vec3 | undefined, scales: [number, number][] | undefined, closed: boolean): THREE.BufferGeometry {
  const pts = path.map(vec)
  const n = pts.length
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal')
  const segs = Math.max(24, n * 14)
  const count = closed ? segs : segs + 1
  const sides = 20
  const upHint = up ? vec(up).normalize() : null
  const rings: THREE.Vector3[][] = []
  let prevN: THREE.Vector3 | null = null
  for (let i = 0; i < count; i++) {
    const t = i / segs
    const p = curve.getPoint(t)
    const T = curve.getTangent(t).normalize()
    let B: THREE.Vector3
    let N: THREE.Vector3
    if (upHint) {
      B = upHint.clone().sub(T.clone().multiplyScalar(upHint.dot(T))).normalize()
      N = new THREE.Vector3().crossVectors(B, T).normalize()
    } else {
      // Parallel transport: carry the previous frame along, re-squared to the new
      // tangent, so an oval section does not twist on a curving path.
      if (!prevN) {
        const ax = Math.abs(T.x) <= Math.abs(T.y) && Math.abs(T.x) <= Math.abs(T.z) ? new THREE.Vector3(1, 0, 0)
          : Math.abs(T.y) <= Math.abs(T.z) ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
        prevN = ax.sub(T.clone().multiplyScalar(ax.dot(T))).normalize()
      }
      N = prevN.clone().sub(T.clone().multiplyScalar(prevN.dot(T))).normalize()
      B = new THREE.Vector3().crossVectors(T, N).normalize()
    }
    prevN = N
    // Scales are listed per path point; getPoint's t runs evenly over the points.
    const f = t * (closed ? n : n - 1)
    const k = Math.min(Math.floor(f), closed ? n - 1 : n - 2)
    const w = f - k
    const s0 = scales?.[((k % n) + n) % n] ?? [1, 1]
    const s1 = scales?.[closed ? (k + 1) % n : Math.min(k + 1, n - 1)] ?? [1, 1]
    const sa = s0[0] + (s1[0] - s0[0]) * w
    const sb = s0[1] + (s1[1] - s0[1]) * w
    const ring: THREE.Vector3[] = []
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2
      ring.push(p.clone()
        .add(N.clone().multiplyScalar(Math.cos(a) * section[0] * sa))
        .add(B.clone().multiplyScalar(Math.sin(a) * section[1] * sb)))
    }
    rings.push(ring)
  }
  return ringSurface(rings, closed)
}

function knob(radius: number, height: number, flutes: number, depth: number): THREE.BufferGeometry {
  // Narrow rounded grooves between broad ridges: the groove term is peaked, not a
  // plain sine, so the edge reads as a moulded grip rather than a wavy disc.
  const m = Math.max(3, Math.round(flutes)) * 6
  const outline: [number, number][] = []
  for (let j = 0; j < m; j++) {
    const a = (j / m) * Math.PI * 2
    const g = 0.5 + 0.5 * Math.cos(a * Math.round(flutes))
    const r = radius - depth * g * g
    outline.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  const layers: [number, number][] = [[0, 1], [height * 0.7, 1], [height * 0.84, 0.95], [height * 0.94, 0.84], [height, 0.7]]
  const rings = layers.map(([y, s]) => outline.map(([x, z]) => new THREE.Vector3(x * s, y, z * s)))
  return ringSurface(rings, false)
}
