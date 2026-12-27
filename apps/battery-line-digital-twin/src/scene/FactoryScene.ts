import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraPreset, LineSnapshot, StationMode } from '../sim/types.ts'

const STATION_X = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]
const MODE_COLOR: Record<StationMode, number> = {
  IDLE: 0x64748b,
  WORKING: 0x38bdf8,
  BLOCKED: 0xf59e0b,
  STARVED: 0xf59e0b,
  FAULT: 0xef4444,
  REWORK: 0xa78bfa,
}
const TONE_COLOR = {
  normal: 0x22c55e,
  queued: 0xf59e0b,
  rework: 0xa78bfa,
  completed: 0x38bdf8,
}

interface StationRig {
  group: THREE.Group
  arm: THREE.Group
  forearm: THREE.Group
  lamp: THREE.Mesh
  ring: THREE.Mesh
  hit: THREE.Mesh
}

export class FactoryScene {
  readonly renderer: THREE.WebGLRenderer
  readonly canvas: HTMLCanvasElement
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly controls: OrbitControls
  private readonly stations: StationRig[] = []
  private readonly packs = new Map<number, THREE.Mesh>()
  private readonly beltMarks: THREE.Mesh[] = []
  private snapshot: LineSnapshot | null = null
  private selected = 1
  private raf = 0
  private disposed = false
  onSelect: ((index: number) => void) | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x0b1220, 1)
    this.renderer.shadowMap.enabled = true
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = Math.PI * 0.48
    this.controls.minDistance = 8
    this.controls.maxDistance = 42
    this.buildWorld()
    this.applyPreset('iso')
    canvas.addEventListener('pointerdown', this.onPointer)
    this.resize()
    this.loop()
  }

  setSnapshot(snapshot: LineSnapshot): void {
    this.snapshot = snapshot
  }

  setSelected(index: number): void {
    this.selected = index
  }

  applyPreset(preset: CameraPreset): void {
    const bottleneck = this.snapshot?.bottleneckIndex ?? 1
    switch (preset) {
      case 'iso':
        this.camera.position.set(14, 13.5, 17)
        this.controls.target.set(0, 0.5, -0.6)
        break
      case 'top':
        this.camera.position.set(0.01, 32, 0.02)
        this.controls.target.set(0, 0, 0)
        break
      case 'bottleneck':
        this.camera.position.set(STATION_X[bottleneck] + 6.5, 8.2, 11)
        this.controls.target.set(STATION_X[bottleneck], 0.8, -0.4)
        break
      default: {
        const exhaustive: never = preset
        throw new Error(`unknown preset ${exhaustive}`)
      }
    }
    this.controls.update()
  }

  resize(): void {
    const parent = this.canvas.parentElement
    const width = parent?.clientWidth ?? 960
    const height = parent?.clientHeight ?? 540
    this.camera.aspect = width / Math.max(height, 1)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  projectStations(): Array<{ x: number; y: number; visible: boolean }> {
    const width = this.canvas.clientWidth
    const height = this.canvas.clientHeight
    return STATION_X.map((x) => {
      const v = new THREE.Vector3(x, 4.6, -1.2)
      v.project(this.camera)
      return {
        x: (v.x * 0.5 + 0.5) * width,
        y: (-v.y * 0.5 + 0.5) * height,
        visible: v.z < 1,
      }
    })
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener('pointerdown', this.onPointer)
    this.controls.dispose()
    this.renderer.dispose()
  }

  private buildWorld(): void {
    this.scene.fog = new THREE.Fog(0x0b1220, 28, 62)
    this.scene.add(new THREE.AmbientLight(0xdbe7f5, 1.15))
    const key = new THREE.DirectionalLight(0xffffff, 1.8)
    key.position.set(8, 16, 10)
    key.castShadow = true
    this.scene.add(key)
    const fill = new THREE.DirectionalLight(0x38bdf8, 0.25)
    fill.position.set(-10, 8, -6)
    this.scene.add(fill)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)

    const grid = new THREE.GridHelper(48, 48, 0x1e293b, 0x162032)
    grid.position.y = 0.01
    this.scene.add(grid)

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(32, 0.18, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 }),
    )
    belt.position.set(0, 0.28, 0)
    belt.receiveShadow = true
    this.scene.add(belt)

    for (let i = 0; i < 28; i += 1) {
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.04, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x334155 }),
      )
      mark.position.set(-14 + i * 1.05, 0.39, 0)
      this.beltMarks.push(mark)
      this.scene.add(mark)
    }

    STATION_X.forEach((x, index) => {
      this.stations.push(this.buildStation(x, index))
    })
  }

  private buildStation(x: number, index: number): StationRig {
    const group = new THREE.Group()
    group.position.set(x, 0, -2.35)
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.7, 0.35, 18),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.4 }),
    )
    base.position.y = 0.2
    base.castShadow = true
    group.add(base)

    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 1.3, 14),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.35 }),
    )
    column.position.y = 1
    group.add(column)

    const arm = new THREE.Group()
    arm.position.y = 1.65
    arm.scale.setScalar(1.45)
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 1.35),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.45, roughness: 0.3 }),
    )
    upper.position.z = 0.6
    arm.add(upper)
    const forearm = new THREE.Group()
    forearm.position.z = 1.2
    const lower = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 1.05),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.45, roughness: 0.3 }),
    )
    lower.position.z = 0.5
    forearm.add(lower)
    const tool = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.12, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc }),
    )
    tool.position.z = 1.05
    forearm.add(tool)
    arm.add(forearm)
    group.add(arm)

    const cell = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.08, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    )
    cell.position.set(0, 0.04, 1.1)
    group.add(cell)

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8 }),
    )
    lamp.position.set(0.7, 2.15, 0)
    group.add(lamp)

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.045, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, 2.55, 0.2)
    group.add(ring)

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.8, 3.4),
      new THREE.MeshBasicMaterial({ visible: false }),
    )
    hit.position.set(0, 1.3, 1)
    hit.userData.stationIndex = index
    group.add(hit)

    this.scene.add(group)
    return { group, arm, forearm, lamp, ring, hit }
  }

  private onPointer = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect()
    const mouse = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    )
    const ray = new THREE.Raycaster()
    ray.setFromCamera(mouse, this.camera)
    const hits = ray.intersectObjects(this.stations.map((s) => s.hit))
    const index = hits[0]?.object.userData.stationIndex
    if (typeof index === 'number') this.onSelect?.(index)
  }

  private loop = (): void => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    this.controls.update()
    this.sync()
    this.renderer.render(this.scene, this.camera)
  }

  private sync(): void {
    const snap = this.snapshot
    const t = performance.now() / 1000
    this.beltMarks.forEach((mark, i) => {
      mark.position.x = -14 + ((i * 1.05 + (snap && !snap.paused ? t * snap.speed * 0.35 : 0)) % 29.4)
    })
    if (!snap) return
    snap.stations.forEach((station, i) => {
      const rig = this.stations[i]
      const color = MODE_COLOR[station.mode]
      const lampMat = rig.lamp.material as THREE.MeshStandardMaterial
      lampMat.color.setHex(color)
      lampMat.emissive.setHex(color)
      const pulse = station.mode === 'FAULT' ? 0.7 + Math.sin(t * 8) * 0.5 : 0.85
      lampMat.emissiveIntensity = pulse
      const ringMat = rig.ring.material as THREE.MeshStandardMaterial
      ringMat.color.setHex(color)
      ringMat.emissive.setHex(color)
      rig.ring.scale.setScalar(0.7 + station.cycleProgress * 0.55)
      const working = station.mode === 'WORKING' || station.mode === 'REWORK'
      const swing = working ? Math.sin(t * (1.6 + station.cycleProgress)) * 0.55 : 0.15
      rig.arm.rotation.y = swing
      rig.forearm.rotation.x = working ? -0.4 + Math.sin(t * 2.2) * 0.25 : -0.15
      rig.group.position.y = i === this.selected ? 0.04 : 0
    })

    const seen = new Set<number>()
    snap.packs.forEach((pack) => {
      seen.add(pack.id)
      let mesh = this.packs.get(pack.id)
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.42, 0.78),
          new THREE.MeshStandardMaterial({ color: TONE_COLOR[pack.tone], metalness: 0.2, roughness: 0.45 }),
        )
        mesh.castShadow = true
        this.packs.set(pack.id, mesh)
        this.scene.add(mesh)
      }
      const mat = mesh.material as THREE.MeshStandardMaterial
      mat.color.setHex(TONE_COLOR[pack.tone])
      const x = -14.2 + pack.along * 28.4
      mesh.position.set(x, 0.62, 0)
    })
    for (const [id, mesh] of this.packs) {
      if (!seen.has(id)) {
        this.scene.remove(mesh)
        mesh.geometry.dispose()
        ;(mesh.material as THREE.Material).dispose()
        this.packs.delete(id)
      }
    }
  }
}

export function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
