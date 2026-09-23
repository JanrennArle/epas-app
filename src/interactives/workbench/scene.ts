import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Appliance, MaterialKey, Vec3 } from '../../lib/workbench'
import { buildGeometry } from './shapes'
import { createMaterials } from './materials'

export interface SceneTheme { background: string; select: string; next: string; danger: string }

export interface SceneState {
  selected: string | null
  /** The part the take-apart step wants next: the plate-yellow outline. */
  next: string | null
  /** The right answer, shown after a wrong first tap in Find the part. */
  reveal: string | null
  removed: string[]
  explode: number
  seeThrough: boolean
  /** Part id to marker number, shown only in Find the part. */
  markers: Record<string, number> | null
}

export interface SceneHandle {
  setAppliance(a: Appliance): void
  update(s: SceneState): void
  setTheme(t: SceneTheme): void
  resetView(): void
  resize(): void
  dispose(): void
}

interface Options {
  onPick: (partId: string | null) => void
  onContextLost: () => void
  reducedMotion: boolean
  lowPower: boolean
  theme: SceneTheme
}

interface PartNode {
  id: string
  group: THREE.Group
  explode: THREE.Vector3
  target: THREE.Vector3
  shell: boolean
  materials: THREE.MeshStandardMaterial[]
  focus: THREE.Mesh[]
  dangerHull: THREE.Mesh[]
  marker: THREE.Sprite | null
  centre: THREE.Vector3
  /** The part's own assembled bounds (explode 0), used to fit the camera at explode 1. */
  box: THREE.Box3
}

const HIGHLIGHT_EMISSIVE = 0.55
/** Extra breathing room so the fitted appliance never touches the canvas edge. */
const FIT_MARGIN = 1.12
const MIN_ZOOM_FACTOR = 0.32
const MAX_ZOOM_FACTOR = 2.4

const REMOVED_FACTOR = 1.7
const PICK_SLOP = 6

/** Pushes vertices out along their normals: an outline drawn from the back faces. */
function outlineMaterial(color: string, thickness: number, depthTest = true): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, depthTest })
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normal * ${thickness.toFixed(4)};`,
    )
  }
  // Three keys a compiled program on onBeforeCompile.toString(), which is identical for
  // every material built by this function. Without a distinct cache key the second
  // material to compile reuses the first one's program, so one thickness wins for both.
  m.customProgramCacheKey = () => `outline:${thickness.toFixed(4)}:${depthTest}`
  return m
}

function markerSprite(n: number, size: number, partId: string): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')
  if (g) {
    g.fillStyle = '#141816'
    g.beginPath()
    g.arc(32, 32, 30, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#F2F3EE'
    g.font = 'bold 34px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(n), 32, 34)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }))
  s.renderOrder = 10
  s.scale.set(size, size, size)
  // A tap must score the numbered part, not whatever mesh the ray happens to hit next.
  s.userData.markerFor = partId
  return s
}

function contactShadow(width: number, depth: number): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,0.35)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  }
  const tex = new THREE.CanvasTexture(c)
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = -0.02
  return m
}

const v = (p: Vec3 | undefined, fallback = 0) => new THREE.Vector3(p?.[0] ?? fallback, p?.[1] ?? fallback, p?.[2] ?? fallback)

export function createScene(canvas: HTMLCanvasElement, opts: Options): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.lowPower, powerPreference: 'default' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.5 : 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const env = pmrem.fromScene(roomEnv, 0.04).texture
  roomEnv.dispose()
  scene.environment = env
  const key = new THREE.DirectionalLight(0xffffff, 1.4)
  key.position.set(12, 20, 10)
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.25))

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !opts.reducedMotion
  controls.dampingFactor = 0.12

  const base = createMaterials()
  let theme = opts.theme
  let root = new THREE.Group()
  scene.add(root)
  let nodes: PartNode[] = []
  let state: SceneState = { selected: null, next: null, reveal: null, removed: [], explode: 0, seeThrough: false, markers: null }
  let home = { position: new THREE.Vector3(20, 15, 20), target: new THREE.Vector3() }
  let cameraGoal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let radius = 10
  let raf = 0
  let last = 0
  let disposed = false
  let lost = false
  let shellIds = new Set<string>()
  /** The union of assembled bounds and every part's bounds moved by its full explode
   * vector: what the home camera must fit, computed once per appliance and reused on resize. */
  let fit: { target: THREE.Vector3; dir: THREE.Vector3; radius: number } | null = null

  // A normal, depth-tested inverted-hull outline: the enlarged backfaces are hidden
  // behind the part's own front faces except at the silhouette. An earlier depthTest:false
  // version drew the whole backface hull on top regardless of depth, painting the entire
  // part a flat colour instead of outlining it. It still reads through a see-through shell
  // in Find the part because a ghosted shell sets depthWrite false, so the depth buffer has
  // no occluder for it to be tested against. The danger outline stays depth-tested as before,
  // it is not meant to show through walls.
  const focusMaterial = outlineMaterial(theme.select, 0.12, true)
  const dangerMaterial = outlineMaterial(theme.danger, 0.06, true)

  function schedule() {
    if (!raf && !disposed && !lost) raf = requestAnimationFrame(frame)
  }

  function frame(t: number) {
    raf = 0
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60
    last = t
    let moving = false
    const k = 1 - Math.exp(-dt * 12)
    for (const n of nodes) {
      if (opts.reducedMotion) n.group.position.copy(n.target)
      else if (n.group.position.distanceToSquared(n.target) > 1e-5) {
        n.group.position.lerp(n.target, k)
        moving = true
      } else n.group.position.copy(n.target)
    }
    if (cameraGoal) {
      if (opts.reducedMotion) {
        camera.position.copy(cameraGoal.position)
        controls.target.copy(cameraGoal.target)
        cameraGoal = null
      } else {
        camera.position.lerp(cameraGoal.position, k)
        controls.target.lerp(cameraGoal.target, k)
        if (camera.position.distanceToSquared(cameraGoal.position) < 1e-4) cameraGoal = null
        moving = true
      }
    }
    const changed = controls.update()
    renderer.render(scene, camera)
    if (moving || changed || cameraGoal) schedule()
    else last = 0
  }

  function clearAppliance() {
    root.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        if (o instanceof THREE.Mesh && !o.userData.hull) o.geometry.dispose()
        const m = o.material as THREE.Material | THREE.Material[]
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (mat === focusMaterial || mat === dangerMaterial) continue
          if (mat instanceof THREE.SpriteMaterial || mat instanceof THREE.MeshBasicMaterial) mat.map?.dispose()
          mat.dispose()
        }
      }
    })
    scene.remove(root)
    root = new THREE.Group()
    scene.add(root)
    nodes = []
  }

  function setAppliance(a: Appliance) {
    clearAppliance()
    const bounds = new THREE.Box3()
    for (const p of a.parts) {
      const group = new THREE.Group()
      const materials: THREE.MeshStandardMaterial[] = []
      const focus: THREE.Mesh[] = []
      const dangerHull: THREE.Mesh[] = []
      for (const inst of p.shapes) {
        const geometry = buildGeometry(inst.shape)
        const material = base[inst.material as MaterialKey].clone()
        // Remembered so a highlight's emissive tint can be removed cleanly, restoring
        // a material (like the LED's own baseline glow) to exactly what it had before.
        material.userData.baseEmissive = material.emissive.clone()
        material.userData.baseEmissiveIntensity = material.emissiveIntensity
        materials.push(material)
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.copy(v(inst.position))
        if (inst.rotation) mesh.rotation.set(...inst.rotation)
        if (inst.scale) mesh.scale.set(...inst.scale)
        mesh.userData.partId = p.id
        group.add(mesh)
        const hull = new THREE.Mesh(geometry, focusMaterial)
        hull.userData.hull = true
        hull.raycast = () => {}
        hull.visible = false
        mesh.add(hull)
        focus.push(hull)
        if (p.danger) {
          const d = new THREE.Mesh(geometry, dangerMaterial)
          d.userData.hull = true
          d.raycast = () => {}
          mesh.add(d)
          dangerHull.push(d)
        }
      }
      root.add(group)
      group.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(group)
      bounds.union(box)
      nodes.push({
        id: p.id, group, explode: v(p.explode), target: new THREE.Vector3(), shell: !!p.shell,
        materials, focus, dangerHull, marker: null, centre: box.getCenter(new THREE.Vector3()), box,
      })
    }
    const size = bounds.getSize(new THREE.Vector3())
    radius = Math.max(size.x, size.y, size.z)
    root.add(contactShadow(size.x * 1.5, size.z * 1.9))
    shellIds = new Set(nodes.filter(n => n.shell).map(n => n.id))

    // What the home camera must fit: the assembled shape, plus every part pushed all the
    // way out along its own explode vector. This is Explode-at-1 in Explore, and it is
    // exactly the view Find the part uses (exploded and see-through), so it is the shape
    // a clipped-marker regression would show up in first.
    const combined = bounds.clone()
    for (const n of nodes) {
      if (n.explode.lengthSq() > 0) combined.union(n.box.clone().translate(n.explode))
    }
    const sphere = combined.getBoundingSphere(new THREE.Sphere())
    const rawPosition = v(a.camera.position)
    const rawTarget = v(a.camera.target)
    const dir = rawPosition.clone().sub(rawTarget)
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1)
    dir.normalize()
    fit = { target: sphere.center.clone(), dir, radius: Math.max(sphere.radius, 1e-3) }

    applyFraming(true)
    update(state)
  }

  /** Recomputes the home distance from `fit` and the camera's current vertical FOV and
   * aspect, so the whole appliance (see `fit`, above) fits the canvas exactly. Called after
   * `setAppliance` (snap true, jumps the live camera there) and on every resize (snap
   * false, only updates where "home" is and the zoom limits, since the aspect ratio just
   * changed but the student's own rotate/zoom should not be undone under them). */
  function applyFraming(snap: boolean) {
    if (!fit) return
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const aspect = camera.aspect || 1
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const distV = fit.radius / Math.sin(vFov / 2)
    const distH = fit.radius / Math.sin(hFov / 2)
    const distance = Math.max(distV, distH) * FIT_MARGIN
    home = { position: fit.target.clone().add(fit.dir.clone().multiplyScalar(distance)), target: fit.target.clone() }
    controls.minDistance = distance * MIN_ZOOM_FACTOR
    controls.maxDistance = distance * MAX_ZOOM_FACTOR
    camera.near = Math.max(0.01, fit.radius / 50)
    camera.far = (distance + fit.radius) * 4
    camera.updateProjectionMatrix()
    if (snap) {
      camera.position.copy(home.position)
      controls.target.copy(home.target)
      cameraGoal = null
    } else {
      // Keep the live camera where the student left it, only pulled back inside the new
      // zoom limits (an aspect change can move them) rather than snapped to home.
      const curDistance = camera.position.distanceTo(controls.target)
      const clamped = THREE.MathUtils.clamp(curDistance, controls.minDistance, controls.maxDistance)
      if (clamped !== curDistance && curDistance > 1e-6) {
        const away = camera.position.clone().sub(controls.target).normalize()
        camera.position.copy(controls.target.clone().add(away.multiplyScalar(clamped)))
      }
    }
  }

  function update(s: SceneState) {
    state = s
    const markerSize = radius * 0.06
    for (const n of nodes) {
      const removed = s.removed.includes(n.id)
      n.target.copy(n.explode).multiplyScalar(removed ? REMOVED_FACTOR : s.explode)
      const see = s.seeThrough && n.shell
      const colour = s.selected === n.id ? theme.select : s.reveal === n.id ? theme.select : s.next === n.id ? theme.next : null
      for (const m of n.materials) {
        const clear = m.userData.clear ?? (m.userData.clear = m.transparent && m.opacity < 1)
        const transparent = see || clear
        // Recompiling a program on every explode-slider tick is wasteful; only a real
        // flip of the transparent flag needs one.
        if (m.transparent !== transparent) {
          m.transparent = transparent
          m.needsUpdate = true
        }
        m.opacity = see ? 0.12 : clear ? 0.35 : 1
        m.depthWrite = !see
        // The outline alone can be thin at a distance, so a highlighted part also glows
        // faintly in the highlight colour, on top of (never instead of) its own material.
        // Restoring the material's own baseline (not black) matters for a part like the
        // LED, which is meant to glow on its own even when nothing is highlighted.
        if (colour) {
          m.emissive.set(colour)
          m.emissiveIntensity = Math.max(m.userData.baseEmissiveIntensity as number, HIGHLIGHT_EMISSIVE)
        } else {
          m.emissive.copy(m.userData.baseEmissive as THREE.Color)
          m.emissiveIntensity = m.userData.baseEmissiveIntensity as number
        }
      }
      for (const h of n.focus) h.visible = colour !== null
      if (colour) focusMaterial.color.set(colour)
      const number = s.markers?.[n.id]
      if (number !== undefined && !n.marker) {
        n.marker = markerSprite(number, markerSize, n.id)
        n.marker.position.copy(n.centre).add(new THREE.Vector3(0, markerSize * 1.2, 0))
        n.group.add(n.marker)
      } else if (number === undefined && n.marker) {
        n.group.remove(n.marker)
        n.marker.material.map?.dispose()
        n.marker.material.dispose()
        n.marker = null
      }
    }
    schedule()
  }

  function setTheme(t: SceneTheme) {
    theme = t
    scene.background = new THREE.Color(t.background)
    dangerMaterial.color.set(t.danger)
    update(state)
  }

  let down: { x: number; y: number } | null = null
  const raycaster = new THREE.Raycaster()
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > PICK_SLOP) { down = null; return }
    down = null
    const r = canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hits = raycaster.intersectObjects(root.children, true)
    // Marker sprites render with depthTest off so they always show on top, but the ray
    // intersects them at their real depth, which can sort behind the part they label.
    // A marker hit always wins, and is never shell-filtered: a marker is a deliberate
    // Find-the-part target (q6's answer is the cover itself, a shell) regardless of
    // whether see-through happens to be showing something else behind it.
    const markerHit = hits.find(h => typeof h.object.userData.markerFor === 'string')
    if (markerHit) {
      opts.onPick(markerHit.object.userData.markerFor as string)
      return
    }
    const partHits = hits.filter(h => typeof h.object.userData.partId === 'string')
    if (state.seeThrough) {
      // See-through lets a tap reach a shell's interior, so the nearest part that is not
      // a shell wins first (the thermostat behind a ghosted cover). Only when the ray
      // hits nothing but shell parts does the nearest shell hit win, so the cover and the
      // handle stay pickable where nothing sits behind them.
      const nonShell = partHits.find(h => !shellIds.has(h.object.userData.partId as string))
      const hit = nonShell ?? partHits[0]
      opts.onPick(hit ? (hit.object.userData.partId as string) : null)
      return
    }
    const hit = partHits[0]
    opts.onPick(hit ? (hit.object.userData.partId as string) : null)
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; opts.onContextLost() }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('webglcontextlost', onLost)
  controls.addEventListener('change', schedule)

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // The aspect ratio just changed, so the distance needed to fit the appliance changed
    // with it (a narrow canvas needs more distance to keep the same width in frame).
    applyFraming(false)
    schedule()
  }

  setTheme(theme)
  resize()

  return {
    setAppliance,
    update,
    setTheme,
    resetView() { cameraGoal = { position: home.position.clone(), target: home.target.clone() }; schedule() },
    resize,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('webglcontextlost', onLost)
      controls.removeEventListener('change', schedule)
      controls.dispose()
      clearAppliance()
      for (const m of Object.values(base)) m.dispose()
      focusMaterial.dispose()
      dangerMaterial.dispose()
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
