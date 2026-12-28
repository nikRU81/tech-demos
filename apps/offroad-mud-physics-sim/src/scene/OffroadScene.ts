import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { TerrainField } from '../physics/terrain.ts'
import type { CameraMode, SimSnapshot, WeatherId, WheelId } from '../physics/types.ts'

const BIOME_COLOR: Record<number, THREE.Color> = {
  0: new THREE.Color('#a3844e'),
  1: new THREE.Color('#6d5340'),
  2: new THREE.Color('#5c3d2c'),
  3: new THREE.Color('#7a7670'),
  4: new THREE.Color('#2f4a52'),
}

interface WheelRig {
  group: THREE.Group
  spinner: THREE.Group
  arm: THREE.Mesh
}

export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export class OffroadScene {
  readonly renderer: THREE.WebGLRenderer
  readonly canvas: HTMLCanvasElement
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly controls: OrbitControls
  private readonly hemi: THREE.HemisphereLight
  private readonly sun: THREE.DirectionalLight
  private readonly fill: THREE.AmbientLight
  private terrainMesh: THREE.Mesh | null = null
  private terrainField: TerrainField | null = null
  private lastRevision = -1
  private readonly vehicle = new THREE.Group()
  private readonly chassis = new THREE.Group()
  private readonly wheels = new Map<WheelId, WheelRig>()
  private readonly winchLine: THREE.Line
  private readonly rain: THREE.Points
  private readonly spray: THREE.Points
  private readonly headlights: THREE.SpotLight[] = []
  private readonly brakeMats: THREE.MeshStandardMaterial[] = []
  private snapshot: SimSnapshot | null = null
  private cameraMode: CameraMode = 'chase'
  private appliedCamera: CameraMode | null = null
  private raf = 0
  private disposed = false
  private readonly chasePos = new THREE.Vector3(0, 3.2, -23)
  private readonly look = new THREE.Vector3(0, 0.8, -14)

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.08, 220)
    this.camera.position.set(0, 3.4, -24)
    this.camera.lookAt(0, 0.8, -16)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = Math.PI * 0.49
    this.controls.minDistance = 2.2
    this.controls.maxDistance = 70
    this.hemi = new THREE.HemisphereLight(0xc5ddff, 0x6a4a32, 1.05)
    this.sun = new THREE.DirectionalLight(0xfff1d6, 1.35)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.near = 2
    this.sun.shadow.camera.far = 90
    this.sun.shadow.camera.left = -28
    this.sun.shadow.camera.right = 28
    this.sun.shadow.camera.top = 28
    this.sun.shadow.camera.bottom = -28
    this.fill = new THREE.AmbientLight(0xd6c2a8, 0.38)
    this.scene.add(this.hemi, this.sun, this.fill)
    this.buildVehicle()
    this.winchLine = this.buildWinch()
    this.rain = this.buildRain()
    this.spray = this.buildSpray()
    this.scene.add(this.vehicle, this.winchLine, this.rain, this.spray)
    this.applyWeather('clear')
    this.resize()
    this.loop()
  }

  setTerrain(field: TerrainField): void {
    this.terrainField = field
    this.rebuildTerrain()
    this.rebuildAnchors(field)
  }

  setSnapshot(snapshot: SimSnapshot): void {
    this.snapshot = snapshot
    if (this.terrainField && snapshot.terrainRevision !== this.lastRevision) {
      this.updateTerrainHeights()
    }
    this.syncVehicle(snapshot)
    this.applyWeather(snapshot.weather)
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode
    this.controls.enabled = mode === 'orbit'
  }

  resize(): void {
    const parent = this.canvas.parentElement
    const width = parent?.clientWidth ?? 960
    const height = parent?.clientHeight ?? 540
    this.camera.aspect = width / Math.max(height, 1)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.controls.dispose()
    this.renderer.dispose()
  }

  private loop = (): void => {
    if (this.disposed) return
    this.updateCamera()
    this.animateWeather()
    if (this.cameraMode === 'orbit') this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(this.loop)
  }

  private buildVehicle(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.42, metalness: 0.18 })
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.7, metalness: 0.15 })
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.55,
    })
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.52, 3.55), bodyMat)
    body.position.y = 0.18
    body.castShadow = true
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.62, 1.55), bodyMat)
    cabin.position.set(0, 0.68, -0.18)
    cabin.castShadow = true
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.42), glassMat)
    glass.position.set(0, 0.74, -0.16)
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 0.22), darkMat)
    bumperF.position.set(0, 0.02, 1.82)
    const bumperR = bumperF.clone()
    bumperR.position.z = -1.82
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 1.2), darkMat)
    rack.position.set(0, 1.02, -0.2)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), bodyMat)
    tail.position.set(0, 0.42, -1.72)
    const spare = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.9 }),
    )
    spare.rotation.x = Math.PI / 2
    spare.position.set(0, 0.42, -1.86)
    this.chassis.add(body, cabin, glass, bumperF, bumperR, rack, tail, spare)

    const lampMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fde68a',
      emissiveIntensity: 0.4,
    })
    const brakeMat = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: 0.15,
    })
    this.brakeMats.push(brakeMat)
    for (const x of [-0.62, 0.62]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.08), lampMat)
      lamp.position.set(x, 0.22, 1.8)
      this.chassis.add(lamp)
      const brake = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.06), brakeMat)
      brake.position.set(x, 0.22, -1.8)
      this.chassis.add(brake)
      const spot = new THREE.SpotLight(0xfff4d2, 0, 28, 0.48, 0.35, 1.1)
      spot.position.set(x, 0.28, 1.78)
      spot.target.position.set(x, -0.2, 8)
      this.chassis.add(spot, spot.target)
      this.headlights.push(spot)
    }

    this.vehicle.add(this.chassis)
    const ids: WheelId[] = ['FL', 'FR', 'RL', 'RR']
    for (const id of ids) {
      const rig = this.buildWheel()
      this.wheels.set(id, rig)
      this.vehicle.add(rig.group, rig.arm)
    }
  }

  private buildWheel(): WheelRig {
    const group = new THREE.Group()
    const spinner = new THREE.Group()
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 0.28, 22),
      new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.92 }),
    )
    tire.rotation.z = Math.PI / 2
    tire.castShadow = true
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: '#a8a29e', metalness: 0.55, roughness: 0.35 }),
    )
    rim.rotation.z = Math.PI / 2
    spinner.add(tire, rim)
    for (let i = 0; i < 10; i += 1) {
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.05, 0.08),
        new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.95 }),
      )
      const a = (i / 10) * Math.PI * 2
      tread.position.set(0, Math.cos(a) * 0.37, Math.sin(a) * 0.37)
      tread.rotation.x = a
      spinner.add(tread)
    }
    group.add(spinner)
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.55),
      new THREE.MeshStandardMaterial({ color: '#44403c', metalness: 0.4, roughness: 0.45 }),
    )
    arm.castShadow = true
    return { group, spinner, arm }
  }

  private buildWinch(): THREE.Line {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#fbbf24' }))
    line.visible = false
    return line
  }

  private buildRain(): THREE.Points {
    const count = 1400
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 50
      positions[i * 3 + 1] = Math.random() * 18
      positions[i * 3 + 2] = (Math.random() - 0.5) * 50
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const mat = new THREE.PointsMaterial({ color: '#cbd5e1', size: 0.045, transparent: true, opacity: 0 })
    return new THREE.Points(geo, mat)
  }

  private buildSpray(): THREE.Points {
    const count = 220
    const positions = new Float32Array(count * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const mat = new THREE.PointsMaterial({ color: '#5b4634', size: 0.09, transparent: true, opacity: 0.0 })
    return new THREE.Points(geo, mat)
  }

  private rebuildTerrain(): void {
    const field = this.terrainField
    if (!field) return
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh)
      this.terrainMesh.geometry.dispose()
    }
    const geo = new THREE.BufferGeometry()
    const vertCount = field.res * field.res
    const positions = new Float32Array(vertCount * 3)
    const colors = new Float32Array(vertCount * 3)
    const indices: number[] = []
    const half = field.size * 0.5
    const cell = field.size / (field.res - 1)
    for (let iz = 0; iz < field.res; iz += 1) {
      for (let ix = 0; ix < field.res; ix += 1) {
        const i = iz * field.res + ix
        positions[i * 3] = -half + ix * cell
        positions[i * 3 + 1] = field.heights[i]
        positions[i * 3 + 2] = -half + iz * cell
      }
    }
    for (let iz = 0; iz < field.res - 1; iz += 1) {
      for (let ix = 0; ix < field.res - 1; ix += 1) {
        const a = iz * field.res + ix
        const b = a + 1
        const c = a + field.res
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 }),
    )
    mesh.receiveShadow = true
    this.terrainMesh = mesh
    this.scene.add(mesh)
    this.updateTerrainHeights()
  }

  private updateTerrainHeights(): void {
    const field = this.terrainField
    const mesh = this.terrainMesh
    if (!field || !mesh) return
    const pos = mesh.geometry.getAttribute('position')
    const col = mesh.geometry.getAttribute('color')
    for (let i = 0; i < field.heights.length; i += 1) {
      pos.setY(i, field.heights[i])
      const base = BIOME_COLOR[field.biomes[i]] ?? BIOME_COLOR[0]
      const wet = field.wetnessPaint[i]
      const neighbor = field.heights[Math.min(field.heights.length - 1, i + 1)]
      const slope = Math.min(0.16, Math.abs(field.heights[i] - neighbor) * 1.1)
      const shade = 1 - wet * 0.58 - slope
      col.setXYZ(i, base.r * shade, base.g * shade, base.b * shade)
    }
    pos.needsUpdate = true
    col.needsUpdate = true
    mesh.geometry.computeVertexNormals()
    this.lastRevision = field.revision
  }

  private rebuildAnchors(field: TerrainField): void {
    const stale = this.scene.getObjectByName('anchors')
    if (stale) this.scene.remove(stale)
    const group = new THREE.Group()
    group.name = 'anchors'
    for (const anchor of field.anchors) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.8 }),
      )
      const y = this.heightGuess(field, anchor.x, anchor.z)
      post.position.set(anchor.x, y + 1.2, anchor.z)
      post.castShadow = true
      group.add(post)
    }
    this.scene.add(group)
  }

  private heightGuess(field: TerrainField, x: number, z: number): number {
    const half = field.size * 0.5
    const u = ((x + half) / field.size) * (field.res - 1)
    const v = ((z + half) / field.size) * (field.res - 1)
    const ix = Math.max(0, Math.min(field.res - 1, Math.round(u)))
    const iz = Math.max(0, Math.min(field.res - 1, Math.round(v)))
    return field.heights[iz * field.res + ix]
  }

  private syncVehicle(snapshot: SimSnapshot): void {
    this.vehicle.position.set(snapshot.position.x, snapshot.position.y, snapshot.position.z)
    this.vehicle.quaternion.set(
      snapshot.rotation.x,
      snapshot.rotation.y,
      snapshot.rotation.z,
      snapshot.rotation.w,
    )
    for (const wheel of snapshot.wheels) {
      const rig = this.wheels.get(wheel.id)
      if (!rig) continue
      const local = this.vehicle.worldToLocal(new THREE.Vector3(wheel.contact.x, wheel.contact.y + 0.39, wheel.contact.z))
      rig.group.position.copy(local)
      rig.group.rotation.y = wheel.id === 'FL' || wheel.id === 'FR' ? snapshot.steer * 0.48 : 0
      rig.spinner.rotation.x -= wheel.omega * 0.05
      const mountY = 0.05
      rig.arm.position.set(local.x * 0.55, (local.y + mountY) * 0.5, local.z)
      rig.arm.lookAt(local.x, local.y, local.z)
    }
    const braking = snapshot.speedKmh < 1.2
    for (const mat of this.brakeMats) mat.emissiveIntensity = braking ? 0.9 : 0.18
    if (snapshot.winch.engaged && snapshot.winchAnchor) {
      this.winchLine.visible = true
      const positions = this.winchLine.geometry.getAttribute('position')
      positions.setXYZ(0, snapshot.position.x, snapshot.position.y + 0.1, snapshot.position.z + 1.7)
      positions.setXYZ(1, snapshot.winchAnchor.x, snapshot.winchAnchor.y, snapshot.winchAnchor.z)
      positions.needsUpdate = true
    } else {
      this.winchLine.visible = false
    }
    this.updateSpray(snapshot)
  }

  private updateSpray(snapshot: SimSnapshot): void {
    const positions = this.spray.geometry.getAttribute('position')
    const mat = this.spray.material as THREE.PointsMaterial
    let intensity = 0
    snapshot.wheels.forEach((wheel, index) => {
      const muddy = wheel.biome === 'mud' || wheel.biome === 'clay' || wheel.biome === 'ford'
      if (muddy) intensity += wheel.slipPct
      for (let k = 0; k < 40; k += 1) {
        const i = index * 40 + k
        const jitter = (k / 40) * 0.8
        positions.setXYZ(
          i,
          wheel.contact.x + (Math.random() - 0.5) * 0.4,
          wheel.contact.y + 0.15 + jitter * (wheel.slipPct / 80),
          wheel.contact.z - 0.2 - jitter,
        )
      }
    })
    positions.needsUpdate = true
    mat.opacity = Math.min(0.85, intensity / 280)
  }

  private applyWeather(weather: WeatherId): void {
    const rainMat = this.rain.material as THREE.PointsMaterial
    switch (weather) {
      case 'clear':
        this.scene.background = new THREE.Color('#87a4c4')
        this.scene.fog = new THREE.Fog('#87a4c4', 42, 110)
        this.hemi.intensity = 0.9
        this.sun.intensity = 1.4
        this.sun.color.set('#fff1d6')
        this.sun.position.set(18, 28, 10)
        rainMat.opacity = 0
        for (const lamp of this.headlights) lamp.intensity = 0
        break
      case 'rain':
        this.scene.background = new THREE.Color('#6b7c8d')
        this.scene.fog = new THREE.Fog('#6b7c8d', 24, 78)
        this.hemi.intensity = 0.55
        this.sun.intensity = 0.55
        this.sun.color.set('#dbe4ee')
        this.sun.position.set(10, 22, 6)
        rainMat.opacity = 0.55
        for (const lamp of this.headlights) lamp.intensity = 1.4
        break
      case 'storm':
        this.scene.background = new THREE.Color('#3f4a56')
        this.scene.fog = new THREE.FogExp2('#4a5562', 0.016)
        this.hemi.intensity = 0.48
        this.sun.intensity = 0.38
        this.sun.color.set('#94a3b8')
        this.sun.position.set(6, 16, 4)
        rainMat.opacity = 0.9
        for (const lamp of this.headlights) lamp.intensity = 2.6
        break
      case 'dusk':
        this.scene.background = new THREE.Color('#c47a4a')
        this.scene.fog = new THREE.Fog('#8a4e38', 30, 95)
        this.hemi.intensity = 0.4
        this.sun.intensity = 0.85
        this.sun.color.set('#fb923c')
        this.sun.position.set(-16, 8, 12)
        rainMat.opacity = 0
        for (const lamp of this.headlights) lamp.intensity = 2.1
        break
      default: {
        const exhaustive: never = weather
        throw new Error(exhaustive)
      }
    }
  }

  private animateWeather(): void {
    const snap = this.snapshot
    if (!snap) return
    this.rain.position.set(snap.position.x, 0, snap.position.z)
    const positions = this.rain.geometry.getAttribute('position')
    const speed = snap.weather === 'storm' ? 0.55 : snap.weather === 'rain' ? 0.32 : 0
    if (speed === 0) return
    for (let i = 0; i < positions.count; i += 1) {
      let y = positions.getY(i) - speed
      if (y < 0) y = 16
      positions.setY(i, y)
    }
    positions.needsUpdate = true
  }

  private updateCamera(): void {
    const snap = this.snapshot
    if (!snap) return
    const pos = new THREE.Vector3(snap.position.x, snap.position.y, snap.position.z)
    const quat = new THREE.Quaternion(
      snap.rotation.x,
      snap.rotation.y,
      snap.rotation.z,
      snap.rotation.w,
    )
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat)
    const switched = this.appliedCamera !== this.cameraMode
    this.appliedCamera = this.cameraMode
    switch (this.cameraMode) {
      case 'chase': {
        const desired = pos
          .clone()
          .addScaledVector(forward, -6.4)
          .addScaledVector(right, 2.1)
          .add(new THREE.Vector3(0, 2.7, 0))
        const aim = pos.clone().addScaledVector(forward, 0.4).add(new THREE.Vector3(0, 0.45, 0))
        if (switched) {
          this.chasePos.copy(desired)
          this.look.copy(aim)
        } else {
          this.chasePos.lerp(desired, 0.12)
          this.look.lerp(aim, 0.16)
        }
        this.camera.position.copy(this.chasePos)
        this.camera.lookAt(this.look)
        break
      }
      case 'wheel': {
        const wheel = snap.wheels[2]
        const target = new THREE.Vector3(wheel.contact.x, wheel.contact.y + 0.28, wheel.contact.z)
        const desired = target
          .clone()
          .addScaledVector(right, -2.05)
          .addScaledVector(forward, -0.85)
          .add(new THREE.Vector3(0, 0.72, 0))
        if (switched) this.camera.position.copy(desired)
        else this.camera.position.lerp(desired, 0.28)
        this.camera.lookAt(target)
        break
      }
      case 'tactical': {
        this.camera.position.lerp(pos.clone().add(new THREE.Vector3(0, 22, 0.1)), 0.1)
        this.camera.lookAt(pos)
        break
      }
      case 'orbit': {
        if (switched) this.controls.target.copy(pos)
        else this.controls.target.lerp(pos, 0.08)
        break
      }
      default: {
        const exhaustive: never = this.cameraMode
        throw new Error(exhaustive)
      }
    }
  }
}
