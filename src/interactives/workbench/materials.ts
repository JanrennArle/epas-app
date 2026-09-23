import * as THREE from 'three'
import type { MaterialKey } from '../../lib/workbench'

type Spec = { color: number; metalness: number; roughness: number; emissive?: number; emissiveIntensity?: number; opacity?: number }

const SPECS: Record<MaterialKey, Spec> = {
  steel: { color: 0x9aa3a8, metalness: 0.9, roughness: 0.35 },
  chrome: { color: 0xe6eaed, metalness: 1, roughness: 0.14 },
  aluminium: { color: 0xc8cdd1, metalness: 0.85, roughness: 0.45 },
  brass: { color: 0xc9a54a, metalness: 1, roughness: 0.3 },
  copper: { color: 0xb8733b, metalness: 1, roughness: 0.35 },
  'plastic-dark': { color: 0x25292c, metalness: 0, roughness: 0.55 },
  'plastic-light': { color: 0xe8ebe7, metalness: 0, roughness: 0.45 },
  'plastic-colour': { color: 0x2f7fb8, metalness: 0, roughness: 0.4 },
  'plastic-clear': { color: 0xf2f5f4, metalness: 0, roughness: 0.08, opacity: 0.35 },
  rubber: { color: 0x1b1d1e, metalness: 0, roughness: 0.9 },
  ceramic: { color: 0xece6d8, metalness: 0, roughness: 0.7 },
  pcb: { color: 0x1f6b3a, metalness: 0.1, roughness: 0.55 },
  chip: { color: 0x131517, metalness: 0.2, roughness: 0.4 },
  glass: { color: 0x2a3238, metalness: 0.2, roughness: 0.06 },
  led: { color: 0xffb347, metalness: 0, roughness: 0.3, emissive: 0xff8a1f, emissiveIntensity: 1.4 },
  'led-white': { color: 0xffffff, metalness: 0, roughness: 0.25, emissive: 0xfff4dc, emissiveIntensity: 1.1 },
}

/** One material per key. Parts clone these so highlighting one part never touches another. */
export function createMaterials(): Record<MaterialKey, THREE.MeshStandardMaterial> {
  const out = {} as Record<MaterialKey, THREE.MeshStandardMaterial>
  for (const [key, s] of Object.entries(SPECS) as [MaterialKey, Spec][]) {
    out[key] = new THREE.MeshStandardMaterial({
      color: s.color,
      metalness: s.metalness,
      roughness: s.roughness,
      emissive: s.emissive ?? 0x000000,
      emissiveIntensity: s.emissiveIntensity ?? 0,
      transparent: s.opacity !== undefined,
      opacity: s.opacity ?? 1,
    })
  }
  return out
}
