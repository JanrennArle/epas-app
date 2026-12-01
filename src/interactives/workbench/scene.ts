import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Appliance, MaterialKey, Vec3 } from '../../lib/workbench'
import { IDLE_TAP, nearestMarker, stepTap } from '../../lib/pick'
import type { PointerKind, TapState } from '../../lib/pick'
import { buildGeometry, buildOutlineGeometry } from './shapes'
import { createMaterials } from './materials'

/** `highlight` marks the part in play in every mode: selected in Explore, next in Take
 * apart, the revealed answer in Find the part. Only one of those shows at a time, so one
 * colour is unambiguous, and the plate yellow reads on light and dark parts in both themes. */
export interface SceneTheme { background: string; highlight: string; danger: string }

export interface SceneState {
  selected: string | null
  /** The part the take-apart step wants next. */
  next: string | null
  /** The right answer, shown after a wrong first tap in Find the part. */
  reveal: string | null
  removed: string[]
  explode: number
  seeThrough: boolean
  /** Part id to marker number, shown only in Find the part. */
  markers: Record<string, number> | null
  /** Draw the red outline on danger parts. Off in Find the part: every danger part is
   * also the answer to one of its questions, so the red would point at an answer. */
  showDanger: boolean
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
  /** The part under a mouse pointer, or null; called only when it changes. Never on touch. */
  onHover?: (partId: string | null) => void
  onContextLost: () => void
  /** A touch screen: bigger number markers. */
  coarse?: boolean
  /** CSS px at the top of the canvas covered by the screen's own strip, read at every fit so
   * the model is framed in the part of the view a student can actually see. */
  insetTop?: () => number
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
  /** The number the marker shows, so a renumbered run rebuilds it rather than keeping the old one. */
  markerNumber: number | null
  centre: THREE.Vector3
  /** The part's own assembled bounds (explode 0), used to fit the camera at explode 1. */
  box: THREE.Box3
  /** The eight corners of each of the part's shapes' own boxes, assembled. The fit
   * projects these rather than one box round everything, which for a pointed,
   * domed appliance reaches far past its silhouette and under-fills the view. */
  corners: THREE.Vector3[]
}

/** A faint lift in the highlight colour, so a highlighted part keeps its own colour (a blue
 * cover stays blue, a dark handle stays dark grey) and the outline does the marking. */
const HIGHLIGHT_EMISSIVE = 0.02
/** The highlight outline's width as a share of the appliance's largest dimension, so it
 * reads the same on a small board as on a long iron at the fitted distance. */
const FOCUS_OUTLINE = 0.0065
/** The safety outline's width, scaled the same way. A little thinner than the highlight, so
 * on a selected danger part the red ring shows inside the yellow one rather than fighting it. */
const DANGER_OUTLINE = 0.0052
/** Extra breathing room so a fresh fit never touches the canvas edge. */
const FIT_MARGIN = 1.08
/** The share of the view the larger of the projected width and height fills. */
const FIT_FILL = 0.85
const MIN_ZOOM_FACTOR = 0.35
const MAX_ZOOM_FACTOR = 3

const REMOVED_FACTOR = 1.7
/** A number marker's diameter on screen, in CSS px, whatever the zoom: a marker that shrank
 * with the model was a 12px target on a phone. Bigger where a finger taps. */
const MARKER_PX_FINE = 24
const MARKER_PX_COARSE = 30
/** How far the camera may orbit, from straight down (0): a little past level with the bench
 * (PI / 2) and no further. Under the bench is only the back of the contact shadow, and a
 * student who lands there has lost the model. */
const MAX_POLAR = Math.PI * 0.6
/** Adaptive resolution: over this many moving frames, an average slower than SLOW_FRAME
 * seconds drops the pixel ratio a step, never below 1, so a cheap phone turns the model
 * smoothly rather than sharply and in jerks. It never steps back up within a session, so
 * it cannot oscillate. */
const FRAME_WINDOW = 30
const SLOW_FRAME = 1 / 36
const RATIO_STEP = 0.25

/** Pushes vertices out along their normals: an outline drawn from the back faces. The
 * width is a uniform (`userData.thickness.value`), so it can follow the appliance's size. */
function outlineMaterial(color: string, thickness: number, name: string, depthTest = true): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, depthTest })
  const uniform = { value: thickness }
  m.userData.thickness = uniform
  m.onBeforeCompile = shader => {
    shader.uniforms.outlineThickness = uniform
    shader.vertexShader = 'uniform float outlineThickness;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n transformed += normal * outlineThickness;',
    )
  }
  // Three keys a compiled program on onBeforeCompile.toString(), which is identical for
  // every material built by this function. A distinct key per outline gives each its own
  // program, so each binds its own thickness uniform rather than sharing the first one's.
  m.customProgramCacheKey = () => `outline:${name}:${depthTest}`
  return m
}

function markerSprite(n: number, size: number, partId: string): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = 96
  c.height = 96
  const g = c.getContext('2d')
  if (g) {
    // A light rim, so a dark disc over a dark part still has an edge.
    g.fillStyle = '#F2F3EE'
    g.beginPath()
    g.arc(48, 48, 47, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#141816'
    g.beginPath()
    g.arc(48, 48, 42, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#F2F3EE'
    g.font = 'bold 50px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(n), 48, 51)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  // Size attenuation off: `size` is a share of the view, not world units, so the marker
  // keeps the same size on screen however far the camera is (see markerScale).
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false }))
  s.renderOrder = 10
  s.scale.set(size, size, size)
  // A tap must score the numbered part, not whatever mesh the ray happens to hit next.
  s.userData.markerFor = partId
  return s
}

/**
 * A soft contact shadow: a dark core where the appliance meets the bench inside
 * a wide, faint falloff, drawn once into a small canvas. Sized and centred by the
 * caller to the appliance's footprint, so it sits under the appliance, not the origin.
 */
function contactShadow(width: number, depth: number): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(0,0,0,0.5)')
    grad.addColorStop(0.55, 'rgba(0,0,0,0.4)')
    grad.addColorStop(0.8, 'rgba(0,0,0,0.13)')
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
  return m
}

function boxCorners(b: THREE.Box3): THREE.Vector3[] {
  const { min, max } = b
  return [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z))
}

const v = (p: Vec3 | undefined, fallback = 0) => new THREE.Vector3(p?.[0] ?? fallback, p?.[1] ?? fallback, p?.[2] ?? fallback)

export function createScene(canvas: HTMLCanvasElement, opts: Options): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.lowPower, powerPreference: 'default' })
  let pixelRatio = Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.5 : 2)
  renderer.setPixelRatio(pixelRatio)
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
  /** A scratch camera the fit projects through, so fitting never disturbs the live one. */
  const probe = new THREE.PerspectiveCamera(35, 1, 0.1, 500)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !opts.reducedMotion
  controls.dampingFactor = 0.1
  // A wheel or a pinch zooms toward the point under the pointer, so a small part (the
  // thermal fuse, a capacitor) can be brought up close without zooming and then panning.
  controls.zoomToCursor = true
  controls.maxPolarAngle = MAX_POLAR
  const markerPx = opts.coarse ? MARKER_PX_COARSE : MARKER_PX_FINE

  const base = createMaterials(opts.lowPower)
  let theme = opts.theme
  let root = new THREE.Group()
  scene.add(root)
  let nodes: PartNode[] = []
  let state: SceneState = { selected: null, next: null, reveal: null, removed: [], explode: 0, seeThrough: false, markers: null, showDanger: true }
  let home = { position: new THREE.Vector3(20, 15, 20), target: new THREE.Vector3() }
  let cameraGoal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let radius = 10
  let raf = 0
  let last = 0
  /** Moving frames timed toward the adaptive pixel ratio, and their total seconds. */
  let timed = 0
  let timedSum = 0
  let disposed = false
  let lost = false
  let shellIds = new Set<string>()
  /** The authored camera.position minus camera.target, as a viewing direction only.
   * Fixed per appliance; every fit reuses it with a freshly computed distance and target. */
  let camDir = new THREE.Vector3(0, 0, 1)
  /** Whether the student has rotated or zoomed since the last fit. Tracked so a resize
   * or a layout change only refits a camera the student has not moved (see onChange). */
  let moved = false
  /** The explode amount and removed parts last laid out, so only a real change refits. */
  let lastLayout = ''
  /** Set while setAppliance lays out a fresh appliance, which snaps its own fit after. */
  let fitting = false

  // A normal, depth-tested inverted-hull outline: the enlarged backfaces are hidden
  // behind the part's own front faces except at the silhouette. An earlier depthTest:false
  // version drew the whole backface hull on top regardless of depth, painting the entire
  // part a flat colour instead of outlining it. It still reads through a see-through shell
  // in Find the part because a ghosted shell sets depthWrite false, so the depth buffer has
  // no occluder for it to be tested against. The danger outline stays depth-tested as before,
  // it is not meant to show through walls.
  const focusMaterial = outlineMaterial(theme.highlight, 0.2, 'focus', true)
  // Its width is set per appliance in setAppliance, from DANGER_OUTLINE.
  const dangerMaterial = outlineMaterial(theme.danger, 0.06, 'danger', true)
  // A danger part's highlight is pushed out further by the danger outline's width, so the
  // full yellow band sits outside the red ring instead of the red hull covering it.
  const dangerFocusMaterial = outlineMaterial(theme.highlight, 0.26, 'focus-danger', true)

  function schedule() {
    if (!raf && !disposed && !lost) raf = requestAnimationFrame(frame)
  }

  function frame(t: number) {
    raf = 0
    const raw = last ? (t - last) / 1000 : 0
    const dt = last ? Math.min(0.05, raw) : 1 / 60
    // Only a frame that follows a frame counts, and a stall (a shader compiling, the tab
    // coming back) is left out rather than averaged in, so a one-off hitch never lowers
    // the ratio.
    if (last && raw < 0.05) {
      timed++
      timedSum += raw
      if (timed >= FRAME_WINDOW) {
        if (timedSum / timed > SLOW_FRAME && pixelRatio > 1) {
          pixelRatio = Math.max(1, pixelRatio - RATIO_STEP)
          renderer.setPixelRatio(pixelRatio)
          renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false)
        }
        timed = 0
        timedSum = 0
      }
    }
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
    else {
      last = 0
      timed = 0
      timedSum = 0
    }
  }

  function clearAppliance() {
    root.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        if (o instanceof THREE.Mesh && (!o.userData.hull || o.userData.ownGeometry)) o.geometry.dispose()
        const m = o.material as THREE.Material | THREE.Material[]
        for (const mat of Array.isArray(m) ? m : [m]) {
          if (mat === focusMaterial || mat === dangerMaterial || mat === dangerFocusMaterial) continue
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
    /** Where the appliance stands: the base parts' footprint, which never moves. */
    const footing = new THREE.Box3()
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
        // A fluted or grooved surface is outlined from its smooth envelope instead: pushed
        // out along the normals, groove walls cross and poke through the part as stripes.
        const envelope = buildOutlineGeometry(inst.shape)
        const hullGeometry = envelope ?? geometry
        const hull = new THREE.Mesh(hullGeometry, p.danger ? dangerFocusMaterial : focusMaterial)
        hull.userData.hull = true
        // Only a hull with a geometry of its own disposes it; the rest share the part's.
        if (envelope) hull.userData.ownGeometry = true
        hull.raycast = () => {}
        hull.visible = false
        mesh.add(hull)
        focus.push(hull)
        if (p.danger) {
          const d = new THREE.Mesh(hullGeometry, dangerMaterial)
          d.userData.hull = true
          d.raycast = () => {}
          mesh.add(d)
          dangerHull.push(d)
        }
      }
      root.add(group)
      group.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(group)
      const corners: THREE.Vector3[] = []
      for (const child of group.children) corners.push(...boxCorners(new THREE.Box3().setFromObject(child)))
      bounds.union(box)
      if (p.base) footing.union(box)
      nodes.push({
        id: p.id, group, explode: v(p.explode), target: new THREE.Vector3(), shell: !!p.shell,
        materials, focus, dangerHull, marker: null, markerNumber: null, centre: box.getCenter(new THREE.Vector3()), box, corners,
      })
    }
    const size = bounds.getSize(new THREE.Vector3())
    radius = Math.max(size.x, size.y, size.z)
    ;(focusMaterial.userData.thickness as { value: number }).value = radius * FOCUS_OUTLINE
    ;(dangerMaterial.userData.thickness as { value: number }).value = radius * DANGER_OUTLINE
    ;(dangerFocusMaterial.userData.thickness as { value: number }).value = radius * (FOCUS_OUTLINE + DANGER_OUTLINE)
    // Centred under the base parts (the soleplate, for the iron) and a little larger
    // than them, so it reads as the appliance standing on the bench. An appliance
    // with no base part falls back to its whole assembled footprint.
    const foot = footing.isEmpty() ? bounds : footing
    const footSize = foot.getSize(new THREE.Vector3())
    const footCentre = foot.getCenter(new THREE.Vector3())
    const shadow = contactShadow(footSize.x * 1.3 + 2, footSize.z * 1.45 + 2)
    shadow.position.set(footCentre.x, bounds.min.y - 0.02, footCentre.z)
    root.add(shadow)
    shellIds = new Set(nodes.filter(n => n.shell).map(n => n.id))

    // The authored camera.position minus camera.target supplies only a viewing
    // direction now; every fit computes its own distance and target from whatever is
    // actually on screen (see computeFit, below).
    const rawPosition = v(a.camera.position)
    const rawTarget = v(a.camera.target)
    camDir = rawPosition.clone().sub(rawTarget)
    if (camDir.lengthSq() < 1e-8) camDir.set(0, 0, 1)
    camDir.normalize()

    // update() sets every node's target (explode/removed applied) before the first
    // fit reads them, so a fresh appliance fits its assembled layout, not zero vectors.
    lastLayout = ''
    fitting = true
    // `state` still belongs to the appliance just cleared, and part ids repeat across
    // appliances (fuse, cord, screws), so its id-keyed fields would mark the wrong parts
    // here: a marker numbered from the old run, a highlight, a part set aside. The new
    // appliance's own state arrives in the next update.
    update({ ...state, selected: null, next: null, reveal: null, removed: [], markers: null })
    fitting = false
    applyFit(true)
  }

  /** The bounds of every part at its *current* target position (after explode and
   * removals), centred: a fit frames whatever is actually on screen, not a fixed
   * worst case, and is recomputed every time it is called rather than cached.
   * A bounding sphere starts the fit; it under-fills a long, low appliance, so box
   * corners are then projected through the camera and the distance and target
   * refined until the larger of the projected width and height fills FIT_FILL of the
   * view, centred. The corners are each shape's own box, not one box round the lot:
   * every shape lies inside its box, so nothing can be cut off, and together they
   * hug the silhouette far more closely than a single box does. */
  function computeFit(): { position: THREE.Vector3; target: THREE.Vector3; distance: number } {
    const combined = new THREE.Box3()
    for (const n of nodes) combined.union(n.box.clone().translate(n.target))
    if (combined.isEmpty()) combined.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(1, 1, 1))
    const sphere = combined.getBoundingSphere(new THREE.Sphere())
    const sphereRadius = Math.max(sphere.radius, 1e-3)
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const aspect = camera.aspect || 1
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    // The narrower of the two: on a tall, narrow canvas the horizontal FOV is the
    // tighter fit, and on a wide one the vertical FOV is, so the smaller always wins.
    const fitFov = Math.min(vFov, hFov)
    let distance = (sphereRadius / Math.sin(fitFov / 2)) * FIT_MARGIN
    const target = sphere.center.clone()

    const corners: THREE.Vector3[] = []
    for (const n of nodes) for (const c of n.corners) corners.push(c.clone().add(n.target))
    if (!corners.length) corners.push(...boxCorners(combined))
    probe.fov = camera.fov
    probe.aspect = aspect
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const p = new THREE.Vector3()
    // The strip over the top of the view: frame the model in what is left below it. `cover`
    // is the share of the view's height it takes (never more than 40%), so the free band
    // runs from -1 to 1 - 2 cover in normalised device y, centred on -cover.
    const cover = Math.min(0.4, Math.max(0, (opts.insetTop?.() ?? 0) / (canvas.clientHeight || 1)))
    const yMid = -cover
    const yHalf = 1 - cover
    // A few passes: perspective makes the near corners grow faster than the far ones
    // as the camera closes in, so one proportional step lands close and the next
    // ones settle it. Never closer than just outside the bounding sphere.
    for (let pass = 0; pass < 3; pass++) {
      probe.position.copy(target).addScaledVector(camDir, distance)
      probe.near = Math.max(0.01, distance / 200)
      probe.far = distance * 10
      probe.lookAt(target)
      probe.updateMatrixWorld()
      probe.updateProjectionMatrix()
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const c of corners) {
        p.copy(c).project(probe)
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x)
        y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
      }
      // Recentre: slide the target across the view by the projected box's offset.
      right.setFromMatrixColumn(probe.matrixWorld, 0)
      up.setFromMatrixColumn(probe.matrixWorld, 1)
      const halfH = distance * Math.tan(vFov / 2)
      target.addScaledVector(right, ((x0 + x1) / 2) * halfH * aspect).addScaledVector(up, ((y0 + y1) / 2 - yMid) * halfH)
      const extent = Math.max((x1 - x0) / 2, (y1 - y0) / 2 / yHalf)
      if (!(extent > 0) || !Number.isFinite(extent)) break
      distance = Math.max(distance * (extent / FIT_FILL), sphereRadius * 1.05)
    }
    return { position: target.clone().add(camDir.clone().multiplyScalar(distance)), target, distance }
  }

  /** Fits the current layout: `setAppliance` (assembled), `resetView` (whatever mode
   * and explode state is live right now) and a mode or appliance change (via
   * `resetSignal` in Workbench.tsx) all call this, and so does a layout change (the
   * Explode slider, a part set aside) but only while the student has not moved the
   * camera since the last fit. `snap`
   * jumps the live camera there (nothing to animate from, on first load); otherwise it
   * goes through the same damped `cameraGoal` lerp Reset view has always used. */
  function applyFit(snap: boolean) {
    const f = computeFit()
    home = { position: f.position, target: f.target }
    controls.minDistance = f.distance * MIN_ZOOM_FACTOR
    controls.maxDistance = f.distance * MAX_ZOOM_FACTOR
    camera.near = Math.max(0.01, f.distance / 200)
    camera.far = f.distance * 10
    camera.updateProjectionMatrix()
    if (snap) {
      camera.position.copy(home.position)
      controls.target.copy(home.target)
      cameraGoal = null
    } else {
      cameraGoal = { position: home.position.clone(), target: home.target.clone() }
    }
    moved = false
    schedule()
  }

  function update(s: SceneState) {
    const layout = `${s.explode}|${[...s.removed].sort().join(',')}`
    const relayout = layout !== lastLayout
    lastLayout = layout
    state = s
    const markerSize = markerScale()
    const markerLift = radius * 0.072
    for (const n of nodes) {
      const removed = s.removed.includes(n.id)
      n.target.copy(n.explode).multiplyScalar(removed ? REMOVED_FACTOR : s.explode)
      const see = s.seeThrough && n.shell
      const lit = s.selected === n.id || s.reveal === n.id || s.next === n.id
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
        // A highlighted part lifts faintly in the highlight colour, never enough to change
        // what it looks like; the outline does the marking. A material that glows on its
        // own (the LED) keeps its own glow untouched. Restoring the material's own baseline
        // (not black) is what puts every part back exactly as it was.
        const glows = (m.userData.baseEmissiveIntensity as number) > 0
        if (lit && !glows) {
          m.emissive.set(theme.highlight)
          m.emissiveIntensity = HIGHLIGHT_EMISSIVE
        } else {
          m.emissive.copy(m.userData.baseEmissive as THREE.Color)
          m.emissiveIntensity = m.userData.baseEmissiveIntensity as number
        }
      }
      // With the red hidden, a danger part's highlight goes back to the ordinary width, so a
      // revealed answer in Find the part is outlined exactly like any other part.
      const dangerShown = s.showDanger && n.dangerHull.length > 0
      for (const h of n.dangerHull) h.visible = s.showDanger
      for (const h of n.focus) {
        h.visible = lit
        if (n.dangerHull.length > 0) h.material = dangerShown ? dangerFocusMaterial : focusMaterial
      }
      // A new run renumbers the parts (Try again, a fresh mode, another appliance), so a
      // marker whose number changed is rebuilt, not kept: a kept one would disagree with
      // the chips.
      const number = s.markers?.[n.id]
      if (n.marker && n.markerNumber !== number) {
        n.group.remove(n.marker)
        n.marker.material.map?.dispose()
        n.marker.material.dispose()
        n.marker = null
        n.markerNumber = null
      }
      if (number !== undefined && !n.marker) {
        n.marker = markerSprite(number, markerSize, n.id)
        n.marker.position.copy(n.centre).add(new THREE.Vector3(0, markerLift, 0))
        n.group.add(n.marker)
        n.markerNumber = number
      }
    }
    // The fit fills most of the view, so a layout that spreads out (the Explode slider,
    // a part set aside in Take apart) would run off the edge. While the student has not
    // moved the camera, it follows the layout with the same damped glide as Reset view;
    // once they have, it stays exactly where they put it.
    if (relayout && !moved && !fitting && nodes.length) applyFit(false)
    schedule()
  }

  function setTheme(t: SceneTheme) {
    theme = t
    scene.background = new THREE.Color(t.background)
    dangerMaterial.color.set(t.danger)
    focusMaterial.color.set(t.highlight)
    dangerFocusMaterial.color.set(t.highlight)
    update(state)
  }

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const projected = new THREE.Vector3()

  /** The part at a point on the canvas (client px), or null. */
  function partAt(clientX: number, clientY: number): string | null {
    const r = canvas.getBoundingClientRect()
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hits = raycaster.intersectObjects(root.children, true)
    // Marker sprites render with depthTest off so they always show on top, but the ray
    // intersects them at their real depth, which can sort behind the part they label.
    // A marker hit always wins, and is never shell-filtered: a marker is a deliberate
    // Find-the-part target (q6's answer is the cover itself, a shell) regardless of
    // whether see-through happens to be showing something else behind it.
    const markerHit = hits.find(h => typeof h.object.userData.markerFor === 'string')
    if (markerHit) return markerHit.object.userData.markerFor as string
    const partHits = hits.filter(h => typeof h.object.userData.partId === 'string')
    if (state.seeThrough) {
      // See-through lets a tap reach a shell's interior, so the nearest part that is not
      // a shell wins first (the thermostat behind a ghosted cover). Only when the ray
      // hits nothing but shell parts does the nearest shell hit win, so the cover and the
      // handle stay pickable where nothing sits behind them.
      const nonShell = partHits.find(h => !shellIds.has(h.object.userData.partId as string))
      const hit = nonShell ?? partHits[0]
      if (hit) return hit.object.userData.partId as string
    } else if (partHits[0]) {
      return partHits[0].object.userData.partId as string
    }
    // Nothing under the point: a tap just off a number marker still means that marker.
    // Only here, on empty ground, so a tap that lands on a part is never moved onto a
    // neighbour's number.
    const markers: Array<{ id: string; x: number; y: number }> = []
    for (const n of nodes) {
      if (!n.marker) continue
      n.marker.getWorldPosition(projected).project(camera)
      if (projected.z > 1) continue
      markers.push({ id: n.id, x: r.left + ((projected.x + 1) / 2) * r.width, y: r.top + ((1 - projected.y) / 2) * r.height })
    }
    return nearestMarker(markers, clientX, clientY, markerPx * 0.9)
  }

  // Every pointer event goes through the tap machine (src/lib/pick.ts). A tap scores in
  // Put it back and Find the part, so a turn, a pinch or a right-button pan must never
  // become one.
  let tapState: TapState = IDLE_TAP
  const kindOf = (e: PointerEvent): PointerKind => (e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType : 'mouse')
  function feed(type: 'down' | 'move' | 'up' | 'cancel', e: PointerEvent) {
    const r = stepTap(tapState, { type, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, kind: kindOf(e), button: e.button })
    tapState = r.state
    if (r.tap) opts.onPick(partAt(r.tap.x, r.tap.y))
  }

  // Hover, for a mouse only: the cursor shows that a click would pick something, and the
  // screen may name it. One raycast a frame at most, and none while a button is held.
  let hovered: string | null = null
  let hoverAt: { x: number; y: number } | null = null
  let hoverRaf = 0
  function setHover(id: string | null) {
    canvas.style.cursor = id ? 'pointer' : ''
    if (id === hovered) return
    hovered = id
    opts.onHover?.(id)
  }
  function hoverFrame() {
    hoverRaf = 0
    if (!hoverAt || disposed || lost) return
    setHover(partAt(hoverAt.x, hoverAt.y))
  }

  const onDown = (e: PointerEvent) => {
    feed('down', e)
    if (e.pointerType !== 'mouse') setHover(null)
  }
  const onUp = (e: PointerEvent) => feed('up', e)
  const onCancel = (e: PointerEvent) => feed('cancel', e)
  const onMove = (e: PointerEvent) => {
    feed('move', e)
    if (e.pointerType !== 'mouse') return
    if (e.buttons) {
      hoverAt = null
      setHover(null)
      return
    }
    hoverAt = { x: e.clientX, y: e.clientY }
    if (!hoverRaf) hoverRaf = requestAnimationFrame(hoverFrame)
  }
  const onLeave = () => {
    hoverAt = null
    setHover(null)
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; opts.onContextLost() }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('pointerleave', onLeave)
  canvas.addEventListener('webglcontextlost', onLost)
  controls.addEventListener('change', schedule)
  // Once the student has turned or zoomed the camera, a resize or a layout change
  // leaves it alone rather than pulling it back to a fit. 'start' alone is not proof:
  // OrbitControls fires it on every pointerdown, so a plain tap to pick a part would
  // count, and the next Explode would run the model off the edge of a camera that
  // never moved. Only a 'change' between 'start' and 'end' (a drag, a pinch, a wheel
  // step) marks it moved; inertia after 'end' continues a move already counted.
  let interacting = false
  const onStart = () => { interacting = true }
  const onEnd = () => { interacting = false }
  const onChange = () => { if (interacting) moved = true }
  controls.addEventListener('start', onStart)
  controls.addEventListener('end', onEnd)
  controls.addEventListener('change', onChange)

  /** A marker's sprite scale for `markerPx` on the canvas as it is sized now. With size
   * attenuation off, a scale of s spans s / (2 tan(fov / 2)) of the view's height. */
  function markerScale(): number {
    const h = canvas.clientHeight || 1
    return (markerPx / h) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
  }

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const size = markerScale()
    for (const n of nodes) n.marker?.scale.set(size, size, size)
    // Only a camera the student has not touched since its last fit gets refit for the
    // new aspect; one they have moved keeps exactly where they left it.
    if (!moved) applyFit(true)
    schedule()
  }

  setTheme(theme)
  resize()

  return {
    setAppliance,
    update,
    setTheme,
    resetView() { applyFit(false) },
    resize,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      cancelAnimationFrame(hoverRaf)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('webglcontextlost', onLost)
      controls.removeEventListener('change', schedule)
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('end', onEnd)
      controls.removeEventListener('change', onChange)
      controls.dispose()
      clearAppliance()
      // The brushed grain is one texture shared by the base material and every clone of it.
      for (const m of Object.values(base)) {
        m.roughnessMap?.dispose()
        m.dispose()
      }
      focusMaterial.dispose()
      dangerMaterial.dispose()
      dangerFocusMaterial.dispose()
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
