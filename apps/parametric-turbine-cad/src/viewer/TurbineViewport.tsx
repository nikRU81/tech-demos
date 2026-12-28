import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { AssemblyModel, CutawayPreset } from '@/cad/types'

export type ViewportHandle = {
  focusPart: (partId: string | null) => void
}

type Props = {
  model: AssemblyModel
  cutaway: number
  explode: number
  spinning: boolean
  rpm: number
  rotorOnly: boolean
  selectedPartId: string | null
  preset: CutawayPreset
}

function meshFromSolid(positions: Float32Array, indices: Uint32Array): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  return geometry
}

function clippingPlanes(cutaway: number, preset: CutawayPreset, radius: number): THREE.Plane[] {
  if (preset === 'rotor' || preset === 'full' || cutaway <= 0.001) return []
  if (preset === 'quarter' || cutaway >= 0.92) {
    return [
      new THREE.Plane(new THREE.Vector3(0, 0, -1), 0),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), 0),
    ]
  }
  if (preset === 'half' || cutaway >= 0.5) {
    return [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)]
  }
  const z = radius * (1 - cutaway / 0.5)
  return [new THREE.Plane(new THREE.Vector3(0, 0, -1), z)]
}

export function TurbineViewport({
  model,
  cutaway,
  explode,
  spinning,
  rpm,
  rotorOnly,
  selectedPartId,
  preset,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef({
    cutaway,
    explode,
    spinning,
    rpm,
    rotorOnly,
    selectedPartId,
    preset,
    model,
  })
  stateRef.current = {
    cutaway,
    explode,
    spinning,
    rpm,
    rotorOnly,
    selectedPartId,
    preset,
    model,
  }

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0c1218)

    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40)
    camera.position.set(2.35, 1.45, 3.05)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.localClippingEnabled = true
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    host.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.target.set(0, 0, 0)
    controls.maxDistance = 10
    controls.minDistance = 0.8

    scene.add(new THREE.HemisphereLight(0xd7e4f2, 0x1a140e, 0.85))
    const key = new THREE.DirectionalLight(0xfff1dc, 1.55)
    key.position.set(3.2, 4.4, 2.2)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0x7fb0ff, 0.55)
    rim.position.set(-3, 1.2, -2.4)
    scene.add(rim)
    const fill = new THREE.PointLight(0xff8a3a, 0.55, 8)
    fill.position.set(0.4, 0.2, 0.8)
    scene.add(fill)

    const grid = new THREE.GridHelper(8, 24, 0x2a3846, 0x1a242e)
    grid.position.y = -1.15
    scene.add(grid)

    const root = new THREE.Group()
    scene.add(root)
    const rotor = new THREE.Group()
    root.add(rotor)

    type Node = {
      object: THREE.Object3D
      id: string
      partId: string
      role: string
      explodeX: number
      explodeY: number
      spin: boolean
      material: THREE.MeshStandardMaterial
    }
    let nodes: Node[] = []

    const rebuild = (assembly: AssemblyModel) => {
      for (const node of nodes) {
        node.object.parent?.remove(node.object)
        node.material.dispose()
        const mesh = node.object as THREE.Mesh
        mesh.geometry?.dispose()
      }
      nodes = []
      rotor.clear()
      while (root.children.length > 1) {
        const child = root.children[1]
        if (child) root.remove(child)
      }

      for (const solid of assembly.solids) {
        const geometry = meshFromSolid(solid.mesh.positions, solid.mesh.indices)
        const material = new THREE.MeshStandardMaterial({
          color: solid.color,
          metalness: solid.metalness,
          roughness: solid.roughness,
          emissive: solid.emissive,
          emissiveIntensity: solid.emissiveIntensity,
          side: solid.role === 'housing' ? THREE.DoubleSide : THREE.FrontSide,
          flatShading: solid.role !== 'housing',
          clipShadows: false,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        })
        let object: THREE.Object3D
        if (solid.instances) {
          const count = solid.instances.length / 16
          const instanced = new THREE.InstancedMesh(geometry, material, count)
          const matrix = new THREE.Matrix4()
          for (let i = 0; i < count; i += 1) {
            matrix.fromArray(solid.instances, i * 16)
            instanced.setMatrixAt(i, matrix)
          }
          instanced.instanceMatrix.needsUpdate = true
          object = instanced
        } else {
          object = new THREE.Mesh(geometry, material)
        }
        object.userData.partId = solid.partId
        if (solid.spin) rotor.add(object)
        else root.add(object)
        nodes.push({
          object,
          id: solid.id,
          partId: solid.partId,
          role: solid.role,
          explodeX: solid.explodeX,
          explodeY: solid.explodeY,
          spin: solid.spin,
          material,
        })
      }
    }

    rebuild(stateRef.current.model)
    let built = stateRef.current.model

    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      camera.aspect = width / Math.max(height, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let frame = 0
    let last = performance.now()
    let framedExplode = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const view = stateRef.current
      if (Math.abs(view.explode - framedExplode) > 0.002) {
        const scale = 1 + (view.explode - framedExplode) * 0.9
        camera.position.sub(controls.target).multiplyScalar(scale).add(controls.target)
        framedExplode = view.explode
      }
      if (view.model !== built) {
        rebuild(view.model)
        built = view.model
      }
      const planes = clippingPlanes(view.cutaway, view.preset, view.model.radiusM)
      renderer.clippingPlanes = planes
      for (const node of nodes) {
        const nextPlanes = node.role === 'housing' && planes.length > 0 ? planes : null
        if (node.material.clippingPlanes !== nextPlanes) {
          node.material.clippingPlanes = nextPlanes
          node.material.needsUpdate = true
        }
        const hideHousing = view.rotorOnly && node.role === 'housing'
        const hideNearShell =
          !view.rotorOnly &&
          view.cutaway >= 0.45 &&
          (node.id === 'casing-upper' || node.id.startsWith('flange-'))
        node.object.visible = !hideHousing && !hideNearShell
        const selected = view.selectedPartId === node.partId
        node.material.emissiveIntensity = selected
          ? Math.max(node.material.emissiveIntensity, 0.45)
          : node.material.emissive.getHex() === 0
            ? 0
            : node.material.emissiveIntensity
        if (selected) {
          node.material.emissive.setHex(0x3d7cff)
          node.material.emissiveIntensity = 0.42
        }
        node.object.position.x = node.explodeX * view.explode * 1.35
        node.object.position.y = node.explodeY * view.explode * 1.35
      }
      if (view.spinning) {
        rotor.rotation.x += ((view.rpm / 60) * Math.PI * 2 * dt) / 18
      }
      if (view.selectedPartId) {
        const partSolids = view.model.solids.filter((solid) => solid.partId === view.selectedPartId)
        const x = partSolids[0]?.stationX ?? 0
        controls.target.lerp(new THREE.Vector3(x + (partSolids[0]?.explodeX ?? 0) * view.explode, 0, 0), 0.08)
      } else {
        controls.target.lerp(new THREE.Vector3(0, 0, 0), 0.06)
      }
      controls.update()
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={hostRef} className="absolute inset-0" data-testid="turbine-viewport" />
}
