import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { CameraPreset, DisplayMode } from '../domain/types.ts'

interface ViewportProps {
  glb: Uint8Array | null
  mode: DisplayMode
  cameraPreset: CameraPreset
  cameraNonce: number
}

export function Viewport({ glb, mode, cameraPreset, cameraNonce }: ViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef<ViewportState | null>(null)
  const cameraRef = useRef(cameraPreset)

  useEffect(() => {
    cameraRef.current = cameraPreset
  }, [cameraPreset])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const state = createState(host)
    stateRef.current = state
    const onResize = () => resize(state)
    const observer = new ResizeObserver(onResize)
    observer.observe(host)
    resize(state)
    let frame = 0
    const tick = () => {
      state.controls.update()
      state.renderer.render(state.scene, state.camera)
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      disposeState(state)
      stateRef.current = null
    }
  }, [])

  useEffect(() => {
    const state = stateRef.current
    if (!state) return
    void loadGlb(state, glb, mode, cameraRef.current)
  }, [glb, mode])

  useEffect(() => {
    const state = stateRef.current
    if (!state) return
    applyCamera(state, cameraPreset)
  }, [cameraPreset, cameraNonce, glb])

  return <div ref={hostRef} className="viewport-host" data-testid="viewport" />
}

interface ViewportState {
  host: HTMLDivElement
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  root: THREE.Group
  grid: THREE.GridHelper
  loadId: number
}

function createState(host: HTMLDivElement): ViewportState {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  host.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#10151c')

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 4000)
  camera.position.set(180, 140, 180)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.target.set(0, 20, 0)

  scene.add(new THREE.HemisphereLight('#d7e4f2', '#2a241c', 1.05))
  const key = new THREE.DirectionalLight('#fff4de', 1.35)
  key.position.set(120, 180, 80)
  scene.add(key)
  const fill = new THREE.DirectionalLight('#9bb7d4', 0.45)
  fill.position.set(-140, 60, -90)
  scene.add(fill)

  const grid = new THREE.GridHelper(280, 28, '#3b4654', '#232b35')
  scene.add(grid)
  const axes = new THREE.AxesHelper(36)
  scene.add(axes)

  const root = new THREE.Group()
  scene.add(root)

  return { host, renderer, scene, camera, controls, root, grid, loadId: 0 }
}

function resize(state: ViewportState): void {
  const width = state.host.clientWidth
  const height = state.host.clientHeight
  state.camera.aspect = width / Math.max(height, 1)
  state.camera.updateProjectionMatrix()
  state.renderer.setSize(width, height, false)
}

async function loadGlb(
  state: ViewportState,
  glb: Uint8Array | null,
  mode: DisplayMode,
  cameraPreset: CameraPreset,
): Promise<void> {
  const loadId = ++state.loadId
  clearRoot(state.root)
  if (!glb) return
  const copy = new Uint8Array(glb.byteLength)
  copy.set(glb)
  const loader = new GLTFLoader()
  const gltf = await loader.parseAsync(copy.buffer, '')
  if (loadId !== state.loadId) return
  // Sculta writes glTF in metres. The studio works in millimetres.
  gltf.scene.scale.setScalar(1000)
  gltf.scene.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    const material = node.material
    const materials = Array.isArray(material) ? material : [material]
    for (const item of materials) {
      applyMode(item, mode)
    }
    if (mode === 'wire') {
      const wire = new THREE.Mesh(
        node.geometry,
        new THREE.MeshBasicMaterial({ color: '#d7b36a', wireframe: true }),
      )
      wire.position.copy(node.position)
      wire.quaternion.copy(node.quaternion)
      wire.scale.copy(node.scale)
      node.visible = false
      node.parent?.add(wire)
    }
  })
  state.root.add(gltf.scene)
  applyCamera(state, cameraPreset)
}

function applyMode(material: THREE.Material, mode: DisplayMode): void {
  material.side = THREE.DoubleSide
  if (mode === 'xray') {
    material.transparent = true
    material.opacity = 0.38
    material.depthWrite = false
  } else {
    material.transparent = false
    material.opacity = 1
    material.depthWrite = true
  }
  material.needsUpdate = true
}

function applyCamera(state: ViewportState, preset: CameraPreset): void {
  const box = new THREE.Box3().setFromObject(state.root)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  if (!Number.isFinite(center.x) || size.length() === 0) {
    center.set(0, 16, 0)
    size.set(80, 40, 80)
  }
  const radius = Math.max(size.x, size.y, size.z, 20)
  state.controls.target.copy(center)
  switch (preset) {
    case 'iso':
      state.camera.position.set(center.x + radius * 1.15, center.y + radius * 0.85, center.z + radius * 1.15)
      break
    case 'top':
      state.camera.position.set(center.x, center.y + radius * 1.7, center.z + 0.01)
      break
    case 'front':
      state.camera.position.set(center.x, center.y + radius * 0.2, center.z + radius * 1.55)
      break
    case 'fit':
      state.camera.position.set(center.x + radius * 1.05, center.y + radius * 0.8, center.z + radius * 1.05)
      break
    default: {
      const exhaustive: never = preset
      throw new Error(`неизвестный вид камеры ${exhaustive}`)
    }
  }
  state.camera.near = Math.max(radius / 200, 0.05)
  state.camera.far = radius * 40
  state.camera.updateProjectionMatrix()
  state.controls.update()
}

function clearRoot(root: THREE.Group): void {
  while (root.children.length > 0) {
    const child = root.children[0]
    root.remove(child)
    child.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose()
        const material = node.material
        if (Array.isArray(material)) material.forEach((item) => item.dispose())
        else material.dispose()
      }
    })
  }
}

function disposeState(state: ViewportState): void {
  clearRoot(state.root)
  state.controls.dispose()
  state.renderer.dispose()
  state.renderer.domElement.remove()
}
