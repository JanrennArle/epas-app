import * as THREE from 'three'
import type { MaterialKey } from '../../lib/workbench'

type Spec = {
  color: number
  metalness: number
  roughness: number
  emissive?: number
  emissiveIntensity?: number
  opacity?: number
  /** A thin glossy coat over the base, as on moulded appliance plastic. */
  clearcoat?: number
  clearcoatRoughness?: number
  /** Grain streaks generated in code, for a brushed metal finish. */
  brushed?: boolean
}

const SPECS: Record<MaterialKey, Spec> = {
  steel: { color: 0x9aa3a8, metalness: 0.9, roughness: 0.35 },
  chrome: { color: 0xeef1f3, metalness: 1, roughness: 0.08 },
  aluminium: { color: 0xc9ced2, metalness: 1, roughness: 0.34, brushed: true },
  brass: { color: 0xc9a54a, metalness: 1, roughness: 0.3 },
  copper: { color: 0xb8733b, metalness: 1, roughness: 0.35 },
  'plastic-dark': { color: 0x2a2e31, metalness: 0, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35 },
  'plastic-light': { color: 0xe4e7e2, metalness: 0, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2 },
  'plastic-colour': { color: 0x1c4f74, metalness: 0, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.12 },
  'plastic-clear': { color: 0xf2f5f4, metalness: 0, roughness: 0.08, opacity: 0.35 },
  rubber: { color: 0x151718, metalness: 0, roughness: 0.82 },
  ceramic: { color: 0xece6d8, metalness: 0, roughness: 0.6 },
  pcb: { color: 0x1f6b3a, metalness: 0.1, roughness: 0.55 },
  chip: { color: 0x131517, metalness: 0.2, roughness: 0.4 },
  glass: { color: 0x2a3238, metalness: 0.2, roughness: 0.06 },
  led: { color: 0xffb347, metalness: 0, roughness: 0.3, emissive: 0xff8a1f, emissiveIntensity: 1.4 },
  'led-white': { color: 0xffffff, metalness: 0, roughness: 0.25, emissive: 0xfff4dc, emissiveIntensity: 1.1 },
  // The multimeter lab. The lead red is a deep crimson PVC with a satin finish, darker and
  // bluer than the --danger token, and nothing but the red test lead uses it.
  'meter-face': { color: 0x34383b, metalness: 0, roughness: 0.6 },
  holster: { color: 0xe8b830, metalness: 0, roughness: 0.8 },
  'lead-red': { color: 0x9e1b1b, metalness: 0, roughness: 0.45 },
  'lead-black': { color: 0x17191b, metalness: 0, roughness: 0.45 },
  lcd: { color: 0xb9c4a8, metalness: 0, roughness: 0.55 },
  'resistor-body': { color: 0xd9c49a, metalness: 0, roughness: 0.7 },
  // The other bench parts, in their real colours. None sits near the --danger hue except
  // the red LED's body, which is the colour of the part. Each LED carries its own emissive
  // colour at zero intensity; the meter scene lights it only when the diode test makes it glow.
  'electrolytic-sleeve': { color: 0x1d3f7a, metalness: 0, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 },
  'ceramic-disc': { color: 0xb5813c, metalness: 0, roughness: 0.55 },
  'glass-diode': { color: 0xd9822a, metalness: 0, roughness: 0.08, opacity: 0.8 },
  'led-red': { color: 0xd8342c, metalness: 0, roughness: 0.14, opacity: 0.82, emissive: 0xff3b2a, emissiveIntensity: 0 },
  'led-green': { color: 0x38b24c, metalness: 0, roughness: 0.14, opacity: 0.82, emissive: 0x4cff6a, emissiveIntensity: 0 },
  'led-yellow': { color: 0xf0c52a, metalness: 0, roughness: 0.14, opacity: 0.82, emissive: 0xffe04a, emissiveIntensity: 0 },
}

/** The finishes the multimeter lab's parts use, for its colour guard. */
export const PART_FINISHES: Readonly<Partial<Record<MaterialKey, number>>> = Object.fromEntries(
  (['electrolytic-sleeve', 'ceramic-disc', 'glass-diode', 'led-red', 'led-green', 'led-yellow'] as const).map(k => [k, SPECS[k].color]),
)

/**
 * Fine streaks for brushed metal, drawn once into a small canvas and used as a
 * roughness map: brighter streaks are rougher. Seeded, so every load is the same.
 */
function brushedRoughness(): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')
  if (!g) return null
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  g.fillStyle = 'rgb(255,255,255)'
  g.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 900; i++) {
    const shade = 180 + Math.floor(rand() * 75)
    g.fillStyle = `rgb(${shade},${shade},${shade})`
    g.fillRect(Math.floor(rand() * 256), Math.floor(rand() * 64), 20 + Math.floor(rand() * 90), 1)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1, 6)
  return tex
}

/**
 * One material per key. Parts clone these so highlighting one part never touches another.
 * A spec with a clearcoat becomes a MeshPhysicalMaterial, still a MeshStandardMaterial to
 * every caller. On a low-power device the coat is left off, which keeps the cheaper
 * standard shader.
 */
export function createMaterials(lowPower = false): Record<MaterialKey, THREE.MeshStandardMaterial> {
  const out = {} as Record<MaterialKey, THREE.MeshStandardMaterial>
  const grain = brushedRoughness()
  for (const [key, s] of Object.entries(SPECS) as [MaterialKey, Spec][]) {
    const params: THREE.MeshStandardMaterialParameters = {
      color: s.color,
      metalness: s.metalness,
      roughness: s.roughness,
      emissive: s.emissive ?? 0x000000,
      emissiveIntensity: s.emissiveIntensity ?? 0,
      transparent: s.opacity !== undefined,
      opacity: s.opacity ?? 1,
    }
    if (s.brushed && grain) params.roughnessMap = grain
    out[key] = s.clearcoat && !lowPower
      ? new THREE.MeshPhysicalMaterial({ ...params, clearcoat: s.clearcoat, clearcoatRoughness: s.clearcoatRoughness ?? 0.2 })
      : new THREE.MeshStandardMaterial(params)
  }
  return out
}
