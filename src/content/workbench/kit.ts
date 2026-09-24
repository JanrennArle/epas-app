import type { ShapeInstance, Vec3 } from '../../lib/workbench'

/** Shared building helpers for the appliance files. Pure number data, no three.js. */

export function round(n: number): number {
  return Math.round(n * 1000) / 1000
}

/**
 * A rounded rectangle, half-width a and half-height b, corner radius r: three points on
 * each corner and one in the middle of each side, listed anticlockwise. The loft builder
 * smooths it into a clean rounded outline.
 */
export function roundedRect(a: number, b: number, r: number): [number, number][] {
  const out: [number, number][] = []
  const corners: [number, number][] = [[a - r, b - r], [-(a - r), b - r], [-(a - r), -(b - r)], [a - r, -(b - r)]]
  const mids: [number, number][] = [[a, 0], [0, b], [-a, 0], [0, -b]]
  corners.forEach(([cx, cy], q) => {
    out.push(mids[q]!)
    for (const t of [0, 1, 2]) {
      const ang = ((q * 2 + t) * Math.PI) / 4
      out.push([round(cx + r * Math.cos(ang)), round(cy + r * Math.sin(ang))])
    }
  })
  return out
}

/** Rotations that turn a shape built along +y to face another way. */
export const TO_FRONT: Vec3 = [Math.PI / 2, 0, 0]
export const TO_BACK: Vec3 = [-Math.PI / 2, 0, 0]

/** A small pan-head screw with its slot, head of radius r, facing along +y, -z or +z. */
export function screw(at: Vec3, r: number, facing: 'up' | 'back' | 'front' = 'up'): ShapeInstance[] {
  const [x, y, z] = at
  const rotation: Vec3 | undefined = facing === 'back' ? TO_BACK : facing === 'front' ? TO_FRONT : undefined
  const h = r * 0.7
  const slot: Vec3 = facing === 'back' ? [x, y, z - h] : facing === 'front' ? [x, y, z + h] : [x, y + h, z]
  const slotSize: Vec3 = facing === 'up' ? [r * 1.55, r * 0.28, r * 0.22] : [r * 1.55, r * 0.22, r * 0.28]
  return [
    { shape: { kind: 'lathe', profile: [[0, 0], [r, 0], [r, h * 0.4], [r * 0.75, h * 0.88], [0, h]], segments: 16 }, material: 'chrome', position: at, ...(rotation ? { rotation } : {}) },
    { shape: { kind: 'box', size: slotSize }, material: 'chip', position: slot, rotation: facing === 'up' ? [0, Math.PI / 4, 0] : [0, 0, Math.PI / 4] },
  ]
}
