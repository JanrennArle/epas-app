import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Display, MeterState } from '../../lib/meter'
import type { Armed } from '../../lib/meterInput'
import type { PartLook } from '../../lib/samples'
import type { MaterialKey, ShapeInstance, Vec3 } from '../../lib/workbench'
import { buildGeometry, buildOutlineGeometry } from '../workbench/shapes'
import { createMaterials } from '../workbench/materials'
import {
  CABLE, CLIP_BITE, CLIP_PITCH, CLIP_YAW, CX_AT, DIAL_CENTRE, FACE, FACE_AT, FACE_NORMAL, JACK_AT, LCD, LCD_AT, LEGEND,
  LEGEND_AT, MAT, METER_SHAPES, PART_ORIGIN, PLUG_LENGTH, REST, REST_AIM, TILT, TIP_LENGTH, dialAngle,
} from './model'
import type { Probe } from './model'
import { buildPart } from './parts'
import type { PartPrint } from './parts'
import { dialLegend, displayTexture, faceLabels, printTexture } from './textures'

export interface MeterTheme { background: string; highlight: string }

export interface MeterSceneState {
  meter: MeterState
  shown: Display
  look: PartLook | null
  armed: Armed | null
}

export interface MeterSceneHandle {
  setPart(look: PartLook | null): void
  update(s: MeterSceneState): void
  setTheme(t: MeterTheme): void
  resetView(): void
  /** Glides in close to the part on the mat, which at true size is small next to the meter. */
  lookAtPart(): void
  resize(): void
  dispose(): void
}

interface Options {
  onPick: (id: string | null) => void
  onContextLost: () => void
  reducedMotion: boolean
  lowPower: boolean
  theme: MeterTheme
}

const PROBES: Probe[] = ['red', 'black']
/** The highlight outline's width, in cm: the armed plug, probe or part. */
const OUTLINE = 0.05
const PICK_SLOP = 6
/** One detent of the dial per this much drag round its middle. */
const DETENT = (25 * Math.PI) / 180
const FIT_FILL = 0.9
/** How close the student may zoom, as a share of the fitted distance: close enough to read a resistor's bands. */
const MIN_ZOOM_FACTOR = 0.05
const MAX_ZOOM_FACTOR = 2.5
/** The authored viewing direction: in front, a little to the right, looking down onto the mat. */
const VIEW_DIR = new THREE.Vector3(0.3, 0.62, 1).normalize()
const CABLE_R = CABLE.radius
/** The bench mat: an anti-static mat's blue grey, matte. */
const MAT_COLOUR = 0x4d6572
const LED_GLOW = 1.4
/** The LED bodies: each carries its own emissive colour, lit only while the diode test makes it glow. */
const LED_KEYS: ReadonlySet<MaterialKey> = new Set<MaterialKey>(['led', 'led-red', 'led-green', 'led-yellow'])

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2])

/** Pushes vertices out along their normals: an outline drawn from the back faces. Copied from the
 * Workbench's scene rather than imported, so neither scene reaches into the other's internals. */
function outlineMaterial(color: string, thickness: number, name: string): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide })
  const uniform = { value: thickness }
  m.userData.thickness = uniform
  m.onBeforeCompile = shader => {
    shader.uniforms.outlineThickness = uniform
    shader.vertexShader = 'uniform float outlineThickness;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n transformed += normal * outlineThickness;',
    )
  }
  // Three keys a compiled program on onBeforeCompile.toString(), the same for every outline
  // this function builds; a distinct key gives each its own program and its own uniform.
  m.customProgramCacheKey = () => `meter-outline:${name}`
  return m
}

/** A soft contact shadow drawn once into a small canvas: a dark core inside a wide, faint falloff. */
function contactShadow(width: number, depth: number, strength: number): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, `rgba(0,0,0,${0.5 * strength})`)
    grad.addColorStop(0.55, `rgba(0,0,0,${0.4 * strength})`)
    grad.addColorStop(0.8, `rgba(0,0,0,${0.13 * strength})`)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  }
  const tex = new THREE.CanvasTexture(c)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  m.rotation.x = -Math.PI / 2
  m.raycast = () => {}
  return m
}

/** A canvas texture on a plane lying on the tilted face, just proud of it. */
function facePlane(canvas: HTMLCanvasElement, w: number, h: number, at: Vec3, transparent: boolean): THREE.Mesh {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent, roughness: transparent ? 0.7 : 0.42, metalness: 0,
    depthWrite: !transparent, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
  m.position.copy(v3(at))
  m.rotation.set(TILT, 0, 0)
  return m
}

/** A part's printing: a flat plane, or a strip of a cylinder wrapped round a round body. */
function printMesh(p: PartPrint, mat: THREE.Material): THREE.Mesh {
  const [w, h] = p.size
  const geometry = p.wrap
    ? new THREE.CylinderGeometry(p.wrap, p.wrap, h, 24, 1, true, -w / p.wrap / 2, w / p.wrap)
    : new THREE.PlaneGeometry(w, h)
  const m = new THREE.Mesh(geometry, mat)
  m.position.copy(v3(p.at))
  if (p.rotation) m.rotation.set(...p.rotation)
  m.raycast = () => {}
  return m
}

export function createMeterScene(canvas: HTMLCanvasElement, opts: Options): MeterSceneHandle {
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
  const key = new THREE.DirectionalLight(0xffffff, 1.3)
  key.position.set(-8, 30, 22)
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.25))

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500)
  const probeCam = new THREE.PerspectiveCamera(35, 1, 0.1, 500)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = !opts.reducedMotion
  controls.dampingFactor = 0.12
  controls.zoomToCursor = true
  // Never under the bench.
  controls.maxPolarAngle = Math.PI / 2 - 0.06

  const base = createMaterials(opts.lowPower)
  let theme = opts.theme
  const outline = outlineMaterial(theme.highlight, OUTLINE, 'armed')
  const hidden = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })

  const root = new THREE.Group()
  scene.add(root)
  /** Every mesh a tap can land on, each carrying userData.pick. */
  const pickables: THREE.Mesh[] = []
  /** The meter's own meshes, for the camera fit. */
  const meterMeshes: THREE.Mesh[] = []
  const owned: THREE.Material[] = []

  function material(key: MaterialKey, colour?: string): THREE.MeshStandardMaterial {
    const m = base[key].clone()
    if (colour) m.color.set(colour)
    owned.push(m)
    return m
  }

  function meshOf(inst: ShapeInstance, mat: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(buildGeometry(inst.shape), mat)
    if (inst.position) mesh.position.copy(v3(inst.position))
    if (inst.rotation) mesh.rotation.set(...inst.rotation)
    if (inst.scale) mesh.scale.set(...inst.scale)
    return mesh
  }

  /** An inverted-hull outline on a mesh, hidden until its group is armed. */
  function hull(mesh: THREE.Mesh, inst: ShapeInstance): THREE.Mesh {
    const envelope = buildOutlineGeometry(inst.shape)
    const h = new THREE.Mesh(envelope ?? mesh.geometry, outline)
    h.userData.hull = true
    if (envelope) h.userData.ownGeometry = true
    h.raycast = () => {}
    h.visible = false
    mesh.add(h)
    return h
  }

  // ---------- the bench ----------
  const matMaterial = material('rubber')
  matMaterial.color.setHex(MAT_COLOUR)
  matMaterial.roughness = 0.92
  const mat = new THREE.Mesh(new THREE.BoxGeometry(MAT.size[0], MAT.thickness, MAT.size[1]), matMaterial)
  mat.position.set(PART_ORIGIN[0], -MAT.thickness / 2, PART_ORIGIN[2])
  mat.userData.pick = null
  root.add(mat)
  const matShadow = contactShadow(MAT.size[0] * 1.08, MAT.size[1] * 1.1, 0.8)
  matShadow.position.set(PART_ORIGIN[0], -MAT.thickness - 0.02, PART_ORIGIN[2])
  root.add(matShadow)
  const meterShadow = contactShadow(11.5, 10.5, 1)
  meterShadow.position.set(0, 0.012, -2.4)
  root.add(meterShadow)

  // ---------- the meter ----------
  const dialPivot = new THREE.Group()
  dialPivot.position.copy(v3(DIAL_CENTRE))
  dialPivot.rotation.set(TILT, 0, 0)
  root.add(dialPivot)
  dialPivot.updateMatrixWorld(true)
  const knob: THREE.Mesh[] = []

  const probeGroups = { tip: {} as Record<Probe, THREE.Group>, plug: {} as Record<Probe, THREE.Group> }
  const probeHulls: Record<string, THREE.Mesh[]> = {}
  for (const p of PROBES) {
    for (const kind of ['tip', 'plug'] as const) {
      const g = new THREE.Group()
      probeGroups[kind][p] = g
      probeHulls[`${kind}:${p}`] = []
      root.add(g)
    }
  }

  for (const s of METER_SHAPES) {
    const [kind, arg] = s.pick.split(':') as [string, string | undefined]
    if ((kind === 'tip' || kind === 'plug') && (arg === 'red' || arg === 'black')) {
      const mesh = meshOf(s.inst, material(s.inst.material))
      mesh.userData.pick = s.pick
      probeGroups[kind][arg].add(mesh)
      probeHulls[s.pick]?.push(hull(mesh, s.inst))
      pickables.push(mesh)
      continue
    }
    const mesh = meshOf(s.inst, s.hit ? hidden : material(s.inst.material))
    mesh.userData.pick = s.pick
    if (s.hit) mesh.userData.hit = true
    pickables.push(mesh)
    if (s.pick === 'dial') {
      mesh.updateMatrixWorld(true)
      dialPivot.attach(mesh)
      knob.push(mesh)
    } else {
      root.add(mesh)
    }
    if (!s.hit) meterMeshes.push(mesh)
  }

  // The printing and the LCD, drawn in code.
  const lcdCanvas = displayTexture({ text: '', unit: '', overload: false, beep: false, glow: false, unstable: false, settled: true })
  const lcd = facePlane(lcdCanvas, LCD.width, LCD.height, LCD_AT, false)
  lcd.userData.pick = 'display'
  pickables.push(lcd)
  root.add(lcd)
  const legend = facePlane(dialLegend(), LEGEND.half * 2, LEGEND.half * 2, LEGEND_AT, true)
  legend.raycast = () => {}
  root.add(legend)
  const labels = facePlane(faceLabels(), FACE.width, FACE.height, FACE_AT, true)
  labels.raycast = () => {}
  root.add(labels)
  let lcdKey = ''

  // ---------- the part ----------
  let part = new THREE.Group()
  root.add(part)
  let partMeshes: THREE.Mesh[] = []
  let partHulls: THREE.Mesh[] = []
  let partLeds: THREE.MeshStandardMaterial[] = []
  let partMaterials: THREE.Material[] = []
  let leadEnds: Record<string, Vec3> = {}
  let bite = CLIP_BITE

  // ---------- the cables ----------
  const cables: Record<Probe, THREE.Mesh | null> = { red: null, black: null }
  const cableKeys: Record<Probe, string> = { red: '', black: '' }
  const cableMat: Record<Probe, THREE.MeshStandardMaterial> = { red: material('lead-red'), black: material('lead-black') }

  let state: MeterSceneState | null = null
  let raf = 0
  let disposed = false
  let lost = false
  let moved = false
  let cameraGoal: { position: THREE.Vector3; target: THREE.Vector3 } | null = null

  function schedule() {
    if (!raf && !disposed && !lost) raf = requestAnimationFrame(frame)
  }

  function frame() {
    raf = 0
    let moving = false
    if (cameraGoal) {
      if (opts.reducedMotion) {
        camera.position.copy(cameraGoal.position)
        controls.target.copy(cameraGoal.target)
        cameraGoal = null
      } else {
        camera.position.lerp(cameraGoal.position, 0.2)
        controls.target.lerp(cameraGoal.target, 0.2)
        if (camera.position.distanceToSquared(cameraGoal.position) < 1e-4) cameraGoal = null
        moving = true
      }
    }
    const changed = controls.update()
    renderer.render(scene, camera)
    if (moving || changed || cameraGoal) schedule()
  }

  function disposeMesh(o: THREE.Object3D) {
    o.traverse(n => {
      if (!(n instanceof THREE.Mesh)) return
      if (!n.userData.hull || n.userData.ownGeometry) n.geometry.dispose()
    })
  }

  function setPart(look: PartLook | null) {
    root.remove(part)
    disposeMesh(part)
    for (const m of partMaterials) {
      if (m instanceof THREE.MeshStandardMaterial) m.map?.dispose()
      m.dispose()
    }
    for (const m of partMeshes) {
      const i = pickables.indexOf(m)
      if (i >= 0) pickables.splice(i, 1)
    }
    part = new THREE.Group()
    root.add(part)
    partMeshes = []
    partHulls = []
    partLeds = []
    partMaterials = []
    leadEnds = {}
    bite = CLIP_BITE
    if (look) {
      const model = buildPart(look)
      leadEnds = model.leadEnds
      bite = model.bite ?? CLIP_BITE
      for (const s of model.shapes) {
        const m = base[s.inst.material].clone()
        if (s.colour) m.color.set(s.colour)
        if (LED_KEYS.has(s.inst.material)) {
          m.emissiveIntensity = 0
          partLeds.push(m)
        }
        partMaterials.push(m)
        const mesh = meshOf(s.inst, m)
        mesh.userData.pick = s.pick
        part.add(mesh)
        partMeshes.push(mesh)
        pickables.push(mesh)
        partHulls.push(hull(mesh, s.inst))
      }
      // Each lead end gets a tap target far bigger than the wire, so a thumb can hit it.
      for (const [id, end] of Object.entries(model.leadEnds)) {
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), hidden)
        hit.position.copy(v3(end))
        hit.userData.pick = `lead:${id}`
        hit.userData.hit = true
        part.add(hit)
        partMeshes.push(hit)
        pickables.push(hit)
      }
      for (const p of model.prints) {
        const tex = new THREE.CanvasTexture(printTexture(p.art, p.size))
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 4
        const pm = new THREE.MeshStandardMaterial({
          map: tex, transparent: true, depthWrite: false, roughness: 0.6,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        })
        partMaterials.push(pm)
        part.add(printMesh(p, pm))
      }
    }
    placePart()
    cableKeys.red = ''
    cableKeys.black = ''
    if (state) update(state)
    if (!moved) applyFit(true)
    schedule()
  }

  function placePart() {
    if (state?.meter.cx) {
      // Standing in the Cx slot: the leads, which point down to the mat, point into the face.
      part.position.copy(v3(CX_AT))
      part.rotation.set(TILT + Math.PI / 2, 0, 0)
    } else {
      part.position.copy(v3(PART_ORIGIN))
      part.rotation.set(0, 0, 0)
    }
    part.updateMatrixWorld(true)
  }

  /** Aims a group's own +z along `dir`. */
  function aim(g: THREE.Object3D, dir: THREE.Vector3) {
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize())
  }

  function placeProbes(meter: MeterState) {
    for (const p of PROBES) {
      const plugGroup = probeGroups.plug[p]
      const jack = meter[p].jack
      if (jack) {
        plugGroup.position.copy(v3(JACK_AT[jack]))
        aim(plugGroup, v3(FACE_NORMAL))
      } else {
        plugGroup.position.copy(v3(REST.plug[p]))
        aim(plugGroup, v3(REST_AIM.plug[p]))
      }
      const tipGroup = probeGroups.tip[p]
      const clip = meter[p].clip
      const end = clip && !meter.cx ? leadEnds[clip] : undefined
      if (end) {
        const e = v3(end)
        const side = Math.sign(e.x) || 1
        // The jaws bite the wire a little in from its end; a second probe on the same lead
        // bites further in, so the two clips sit side by side rather than inside each other.
        const other = p === 'red' ? meter.black.clip : meter.red.clip
        const along = bite + (p === 'black' && other === clip ? Math.min(0.75, bite * 0.8) : 0)
        const local = e.clone().add(new THREE.Vector3(-side * along, 0, 0))
        tipGroup.position.copy(part.localToWorld(local))
        const dir = new THREE.Vector3(side * Math.cos(CLIP_YAW) * Math.cos(CLIP_PITCH), Math.sin(CLIP_PITCH), Math.sin(CLIP_YAW) * Math.cos(CLIP_PITCH))
        aim(tipGroup, dir)
      } else {
        tipGroup.position.copy(v3(REST.tip[p]))
        aim(tipGroup, v3(REST_AIM.tip[p]))
      }
      plugGroup.updateMatrixWorld(true)
      tipGroup.updateMatrixWorld(true)
      buildCable(p)
    }
  }

  function buildCable(p: Probe) {
    const plugGroup = probeGroups.plug[p]
    const tipGroup = probeGroups.tip[p]
    const a = plugGroup.localToWorld(new THREE.Vector3(0, 0, PLUG_LENGTH))
    const aDir = new THREE.Vector3(0, 0, 1).applyQuaternion(plugGroup.quaternion)
    const b = tipGroup.localToWorld(new THREE.Vector3(0, 0, TIP_LENGTH))
    const bDir = new THREE.Vector3(0, 0, 1).applyQuaternion(tipGroup.quaternion)
    const key = [a, aDir, b, bDir].map(x => x.toArray().map(n => n.toFixed(3)).join(',')).join('|')
    if (key === cableKeys[p]) return
    cableKeys[p] = key
    const a1 = a.clone().addScaledVector(aDir, 1.8)
    const b1 = b.clone().addScaledVector(bDir, 1.8)
    const span = a1.distanceTo(b1)
    // Out of the plug, down in a gentle sag onto the mat, and up into the back of the probe.
    const mid = a1.clone().add(b1).multiplyScalar(0.5)
    mid.y = Math.max(CABLE_R + 0.05, Math.min(a1.y, b1.y) - span * 0.18)
    for (const q of [a1, b1]) q.y = Math.max(q.y, CABLE_R + 0.05)
    const curve = new THREE.CatmullRomCurve3([a, a1, mid, b1, b], false, 'centripetal')
    const geometry = new THREE.TubeGeometry(curve, CABLE.tubular, CABLE_R, CABLE.radial, false)
    const old = cables[p]
    if (old) {
      old.geometry.dispose()
      old.geometry = geometry
    } else {
      const mesh = new THREE.Mesh(geometry, cableMat[p])
      mesh.raycast = () => {}
      cables[p] = mesh
      root.add(mesh)
    }
  }

  /** The plugs, probes and part as last laid out, so only a real change refits the camera. */
  let lastLayout = ''

  function update(s: MeterSceneState) {
    state = s
    const m = s.meter
    const layout = `${m.red.jack}|${m.black.jack}|${m.red.clip}|${m.black.clip}|${m.cx}`
    const relayout = lastLayout !== '' && layout !== lastLayout
    lastLayout = layout
    const angle = dialAngle(s.meter.dial)
    dialPivot.rotation.set(TILT, 0, -angle)
    placePart()
    placeProbes(s.meter)
    const k = `${s.shown.text}|${s.shown.unit}|${s.shown.beep}|${s.shown.overload}`
    if (k !== lcdKey) {
      lcdKey = k
      displayTexture(s.shown, lcdCanvas)
      const map = (lcd.material as THREE.MeshStandardMaterial).map
      if (map) map.needsUpdate = true
    }
    for (const m of partLeds) m.emissiveIntensity = s.shown.glow ? LED_GLOW : 0
    for (const p of PROBES) {
      for (const kind of ['tip', 'plug'] as const) {
        const id = `${kind}:${p}`
        for (const h of probeHulls[id] ?? []) h.visible = s.armed === id
      }
    }
    for (const h of partHulls) h.visible = s.armed === 'part'
    // A probe clipped on, or a plug moved, can reach past the frame. While the student has
    // not moved the camera it follows with the same glide as Reset view; once they have,
    // it stays where they put it.
    if (relayout && !moved) applyFit(false)
    schedule()
  }

  // ---------- the camera ----------

  function fitCorners(): THREE.Vector3[] {
    const out: THREE.Vector3[] = []
    const add = (o: THREE.Object3D) => {
      o.updateMatrixWorld(true)
      const b = new THREE.Box3().setFromObject(o)
      if (b.isEmpty()) return
      for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z))
    }
    for (const m of meterMeshes) add(m)
    for (const m of partMeshes) if (!m.userData.hit) add(m)
    for (const p of PROBES) {
      add(probeGroups.tip[p])
      add(probeGroups.plug[p])
    }
    return out
  }

  function computeFit(): { position: THREE.Vector3; target: THREE.Vector3; distance: number } {
    const corners = fitCorners()
    const box = new THREE.Box3().setFromPoints(corners)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const sphereRadius = Math.max(sphere.radius, 1e-3)
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const aspect = camera.aspect || 1
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    let distance = sphereRadius / Math.sin(Math.min(vFov, hFov) / 2)
    const target = sphere.center.clone()
    probeCam.fov = camera.fov
    probeCam.aspect = aspect
    const right = new THREE.Vector3()
    const up = new THREE.Vector3()
    const p = new THREE.Vector3()
    // Project the corners and close in until the larger of the width and height fills FIT_FILL
    // of the view, recentring as it goes: perspective needs a few passes to settle.
    for (let pass = 0; pass < 4; pass++) {
      probeCam.position.copy(target).addScaledVector(VIEW_DIR, distance)
      probeCam.near = Math.max(0.01, distance / 200)
      probeCam.far = distance * 10
      probeCam.lookAt(target)
      probeCam.updateMatrixWorld()
      probeCam.updateProjectionMatrix()
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const c of corners) {
        p.copy(c).project(probeCam)
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x)
        y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
      }
      right.setFromMatrixColumn(probeCam.matrixWorld, 0)
      up.setFromMatrixColumn(probeCam.matrixWorld, 1)
      const halfH = distance * Math.tan(vFov / 2)
      target.addScaledVector(right, ((x0 + x1) / 2) * halfH * aspect).addScaledVector(up, ((y0 + y1) / 2) * halfH)
      const extent = Math.max((x1 - x0) / 2, (y1 - y0) / 2)
      if (!(extent > 0) || !Number.isFinite(extent)) break
      distance = Math.max(distance * (extent / FIT_FILL), sphereRadius * 0.6)
    }
    return { position: target.clone().addScaledVector(VIEW_DIR, distance), target, distance }
  }

  function applyFit(snap: boolean) {
    const f = computeFit()
    controls.minDistance = f.distance * MIN_ZOOM_FACTOR
    controls.maxDistance = f.distance * MAX_ZOOM_FACTOR
    camera.near = Math.max(0.05, (f.distance * MIN_ZOOM_FACTOR) / 20)
    camera.far = f.distance * 12
    camera.updateProjectionMatrix()
    if (snap) {
      camera.position.copy(f.position)
      controls.target.copy(f.target)
      cameraGoal = null
    } else {
      cameraGoal = { position: f.position, target: f.target }
    }
    moved = false
    schedule()
  }

  function setTheme(t: MeterTheme) {
    theme = t
    scene.background = new THREE.Color(t.background)
    outline.color.set(t.highlight)
    schedule()
  }

  // ---------- picking and the dial drag ----------

  const raycaster = new THREE.Raycaster()
  function ndcOf(e: PointerEvent): THREE.Vector2 {
    const r = canvas.getBoundingClientRect()
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
  }
  function hitsAt(e: PointerEvent): THREE.Intersection[] {
    raycaster.setFromCamera(ndcOf(e), camera)
    return raycaster.intersectObjects(pickables, false).filter(h => typeof h.object.userData.pick === 'string')
  }
  /** The dial's middle on screen, in client pixels. */
  function dialOnScreen(): { x: number; y: number } {
    const r = canvas.getBoundingClientRect()
    const p = v3(DIAL_CENTRE).project(camera)
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
  }
  const angleOf = (e: PointerEvent, c: { x: number; y: number }) => Math.atan2(e.clientX - c.x, -(e.clientY - c.y))

  function choose(hits: THREE.Intersection[]): string | null {
    const pick = (h: THREE.Intersection | undefined) => (h ? (h.object.userData.pick as string) : null)
    const armed = state?.armed ?? null
    // An armed probe wants a lead; an armed plug wants a jack; an armed part wants the slot.
    // Otherwise a probe or plug wins over an enlarged tap target lying round it (a lead's,
    // a jack's), so a clipped probe or a plugged-in plug can always be picked up again.
    if (armed === 'tip:red' || armed === 'tip:black') {
      const lead = hits.find(h => pick(h)?.startsWith('lead:'))
      if (lead) return pick(lead)
    } else if (armed === 'plug:red' || armed === 'plug:black') {
      const jack = hits.find(h => pick(h)?.startsWith('jack:'))
      if (jack) return pick(jack)
    } else if (hits[0]?.object.userData.hit) {
      const probe = hits.find(h => /^(tip|plug):/.test(pick(h) ?? ''))
      if (probe) return pick(probe)
    }
    return pick(hits[0])
  }

  /**
   * The gesture a pick can come from: set only when a pointer goes down alone. A second
   * pointer (a pinch) clears it, so neither finger's lift can register as a tap.
   */
  let down: { x: number; y: number; id: number } | null = null
  const pointers = new Set<number>()
  let dialDrag: { centre: { x: number; y: number }; last: number; sum: number; turned: boolean } | null = null

  // Capture phase, so it runs before OrbitControls' own pointerdown and can keep a drag
  // that starts on the dial from turning the camera.
  const onDown = (e: PointerEvent) => {
    // A primary pointer starts a new gesture: nothing else can still be down.
    if (e.isPrimary) pointers.clear()
    pointers.add(e.pointerId)
    if (pointers.size > 1) {
      down = null
      if (dialDrag) controls.enabled = true
      dialDrag = null
      return
    }
    down = { x: e.clientX, y: e.clientY, id: e.pointerId }
    dialDrag = null
    if (!e.isPrimary) return
    const first = hitsAt(e)[0]
    if (first && first.object.userData.pick === 'dial') {
      const centre = dialOnScreen()
      dialDrag = { centre, last: angleOf(e, centre), sum: 0, turned: false }
      controls.enabled = false
      try { canvas.setPointerCapture(e.pointerId) } catch { /* not supported */ }
    }
  }
  const onMove = (e: PointerEvent) => {
    if (!dialDrag || !down || e.pointerId !== down.id) return
    const a = angleOf(e, dialDrag.centre)
    let d = a - dialDrag.last
    if (d > Math.PI) d -= Math.PI * 2
    if (d < -Math.PI) d += Math.PI * 2
    dialDrag.last = a
    dialDrag.sum += d
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > PICK_SLOP) dialDrag.turned = true
    while (dialDrag.sum >= DETENT) { dialDrag.sum -= DETENT; opts.onPick('dial:up') }
    while (dialDrag.sum <= -DETENT) { dialDrag.sum += DETENT; opts.onPick('dial:down') }
  }
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    // Only the lift of the pointer that went down alone can pick.
    if (!down || down.id !== e.pointerId) return
    const start = down
    const drag = dialDrag
    down = null
    dialDrag = null
    if (drag) {
      controls.enabled = true
      try { canvas.releasePointerCapture(e.pointerId) } catch { /* already released */ }
    }
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > PICK_SLOP) return
    if (drag?.turned) return
    const id = choose(hitsAt(e))
    if (id === 'dial') {
      // A tap on the knob turns it one detent toward the side that was tapped.
      const c = dialOnScreen()
      opts.onPick(e.clientX >= c.x ? 'dial:up' : 'dial:down')
      return
    }
    opts.onPick(id)
  }
  const onCancel = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    if (dialDrag) controls.enabled = true
    down = null
    dialDrag = null
  }
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; opts.onContextLost() }
  canvas.addEventListener('pointerdown', onDown, { capture: true })
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('webglcontextlost', onLost)
  controls.addEventListener('change', schedule)
  // Only a real drag, pinch or wheel step counts as the student moving the camera (a plain
  // tap fires start and end with no change), so a resize after a tap still refits.
  let interacting = false
  // A turn or a zoom takes over from any glide still running (Reset view, Look at the part).
  const onStart = () => { interacting = true; cameraGoal = null }
  const onEnd = () => { interacting = false }
  const onChange = () => { if (interacting) moved = true }
  controls.addEventListener('start', onStart)
  controls.addEventListener('end', onEnd)
  controls.addEventListener('change', onChange)

  function resize() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (!moved) applyFit(true)
    schedule()
  }

  setTheme(theme)
  placeProbes({ power: true, dial: 'off', red: { jack: null, clip: null }, black: { jack: null, clip: null }, cx: false })
  resize()

  return {
    setPart,
    update,
    setTheme,
    resetView() { applyFit(false) },
    lookAtPart() {
      // The body, not the leads: the markings are on the body, and at true size a 6 mm
      // resistor's bands need the camera close. The leads are the fallback for a part
      // that is all contacts.
      const box = new THREE.Box3()
      for (const m of partMeshes) if (!m.userData.hit && !String(m.userData.pick).startsWith('lead:')) box.expandByObject(m)
      if (box.isEmpty()) for (const m of partMeshes) if (!m.userData.hit) box.expandByObject(m)
      if (box.isEmpty()) return
      const target = box.getCenter(new THREE.Vector3())
      const distance = Math.max(controls.minDistance * 1.05, box.getSize(new THREE.Vector3()).length() * 3)
      cameraGoal = { position: target.clone().addScaledVector(VIEW_DIR, distance), target }
      moved = true
      schedule()
    },
    resize,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', onDown, { capture: true })
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
      canvas.removeEventListener('webglcontextlost', onLost)
      controls.removeEventListener('change', schedule)
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('end', onEnd)
      controls.removeEventListener('change', onChange)
      controls.dispose()
      scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          if (!o.userData.hull || o.userData.ownGeometry) o.geometry.dispose()
          const m = o.material as THREE.Material
          if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshBasicMaterial) m.map?.dispose()
        }
      })
      for (const m of [...owned, ...partMaterials]) m.dispose()
      for (const p of PROBES) cables[p]?.geometry.dispose()
      for (const m of Object.values(base)) {
        m.roughnessMap?.dispose()
        m.dispose()
      }
      for (const o of [lcd, legend, labels, matShadow, meterShadow]) (o.material as THREE.Material).dispose()
      outline.dispose()
      hidden.dispose()
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
    },
  }
}
