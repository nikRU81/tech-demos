import * as T from 'three'
import { disposeTree, mix, smooth } from './materials'

const tau = Math.PI * 2
const gores = 32

// Each gore runs from the skirt to the vent. The narrow open rows let
// the sky show through the lower rings even when viewed from underneath.
function canopy(main: boolean) {
  const rows = [
    0, 0.025, 0.047, 0.06, 0.098, 0.111, 0.155, 0.17, 0.213, 0.234, 0.299, 0.34, 0.352, 0.395, 0.46, 0.52,
    0.58, 0.64, 0.7, 0.76, 0.81, 0.86, 0.915, 0.97, 1,
  ]
  const slit = new Set([2, 4, 6, 8, 11])
  const red = new T.Color(main ? '#e72b30' : '#f86522')
  const white = new T.Color('#fff7e9')
  const open: number[] = []
  const reefed: number[] = []
  const color: number[] = []
  const faces: number[] = []
  const across = [0, 0.044, 0.24, 0.5, 0.76, 0.956, 1]
  for (let i = 0; i < gores; i++) {
    const stripe = i % 8 < 4
    for (const [j, v] of rows.entries()) {
      const arc = v * 1.711 - 0.23
      const dye = j === 0 || j >= rows.length - 2 || (j > 2 && stripe) ? red : white
      for (const [k, u] of across.entries()) {
        const index = open.length / 3
        const a = ((i + u) * tau) / gores
        const bulge = Math.sin(u * Math.PI)
        const panel = Math.cos(arc) * (0.945 + 0.055 * bulge)
        const y = 0.69 * (Math.sin(arc) + Math.sin(0.23)) + bulge * (0.021 + 0.03 * (1 - v) ** 9)
        open.push(Math.sin(a) * panel, y, Math.cos(a) * panel)
        const fold = panel * (0.123 + 0.26 * Math.sin(v * Math.PI))
        reefed.push(Math.sin(a) * fold, 1.31 * v + 0.02 * bulge, Math.cos(a) * fold)
        const shade = (0.7 + 0.3 * bulge) * (0.69 + 0.31 * smooth(v, 0, 0.65))
        color.push(dye.r * shade, dye.g * shade, dye.b * shade)
        // The narrow edge tapes carry each suspension line across the vents.
        if (j === rows.length - 1 || k === across.length - 1) continue
        if (slit.has(j) && k !== 0 && k !== across.length - 2) continue
        const next = index + across.length
        faces.push(index, index + 1, next, next, index + 1, next + 1)
      }
    }
  }
  const geometry = (position: number[]) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    g.setIndex(faces)
    g.computeVertexNormals()
    return g
  }
  const cloth = geometry(open)
  const pack = geometry(reefed)
  cloth.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  cloth.morphAttributes.position = [pack.attributes.position]
  cloth.morphAttributes.normal = [pack.attributes.normal]
  return cloth
}

function suspension() {
  const points: number[] = []
  const colors: number[] = []
  const lower = new T.Color('#b08d61')
  const upper = new T.Color('#fff3cd')
  for (let i = 0; i < gores; i++) {
    const a = (i * tau) / gores
    const b = ((Math.floor(i / 4) + 0.375) * tau) / 8
    const x = Math.sin(b) * 0.046
    const z = Math.cos(b) * 0.046
    if (i % 4 === 0) {
      points.push(0, 0, 0, x, 0.4, z)
      colors.push(...lower, ...lower)
    }
    points.push(x, 0.4, z, Math.sin(a), 1, Math.cos(a))
    colors.push(...lower, ...upper)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return g
}

function assemble(parent: T.Group, lines: T.BufferGeometry, main: boolean) {
  const cloth = canopy(main)
  return Array.from({ length: main ? 4 : 2 }, (_, index) => {
    const harness = new T.Group()
    harness.name = (main ? 'Main ' : 'Drogue ') + (index + 1)
    const sail = new T.Mesh(
      cloth,
      new T.MeshLambertMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        transparent: true,
        emissive: 0x290d07,
      }),
    )
    const cords = new T.LineSegments(
      lines,
      new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    )
    cords.renderOrder = 1
    harness.add(sail, cords)
    parent.add(harness)
    const delay = main ? [0.08, 0.18, 0.24, 0][index] : 0.085 * index
    const theta = main ? 0.38 + (tau * index) / 4 : 1.72 + index * Math.PI
    const radius = main ? 1.38 : 0.68
    const length = main ? [6.05, 5.76, 6.17, 5.67][index] : 3.1 + 0.045 * index
    const tilt = main ? (index % 2 === 0 ? 0.355 : 0.415) : 0.316
    return (age: number, released: number) => {
      const t = age - delay
      const free = smooth(released - delay, 0, main ? 2.75 : 1.6)
      harness.visible = t >= 0 && free < 1
      if (!harness.visible) return

      const pull = smooth(t, 0, main ? 1.15 : 0.68)
      const u = main ? t : t * 1.97
      const reef = smooth(u, 0.61, 1.66)
      const fill = 0.27 * reef + 0.3 * smooth(u, 1.65, 2.63) + 0.43 * smooth(u, 2.62, 3.8)
      const taut = Math.max(0, u - 3.8)
      const rebound = Math.sin(taut * 5.8) * Math.exp(-1.6 * taut)
      const sway = Math.sin(t * 1.43 + theta)
      const yaw = theta + 0.035 * Math.sin(t * 0.93 + theta)
      const radial = 0.132 + (main ? 0.85 : 1.3) * free
      harness.position.set(
        radial * Math.sin(yaw) + free * (main ? 1.92 : 0.53),
        0.32 + (main ? 0 : 1.4) * free,
        radial * Math.cos(yaw),
      )
      harness.rotation.set(
        tilt * (0.42 + 0.58 * reef) + sway * 0.021 + free * (main ? 0.71 : 0.19),
        yaw,
        0.028 * Math.cos(t * 0.94),
        'YXZ',
      )

      const reach = length * pull * (1 + 0.008 * rebound - 0.005 * sway) * (1 - (main ? 0.64 : 0.12) * free)
      const width = radius * pull * (0.41 + 0.59 * reef + rebound * 0.054 + 0.013 * sway)
      const inflate = fill * (1 - free * 0.83)
      sail.position.y = reach
      sail.morphTargetInfluences![0] = 1 - inflate
      sail.scale.set(width, radius * pull * (0.41 + 0.59 * reef - 0.046 * rebound), width)
      const skirt = width * 0.945 * mix(0.123, 1, inflate)
      const cut = smooth(released - delay, 0, main ? 1.85 : 0.95)
      cords.position.y = reach * cut * 0.91
      cords.scale.set(skirt, reach - cords.position.y, skirt)
      sail.material.opacity = 1 - smooth(free, 0.48, 1)
      cords.material.opacity = 0.59 * (1 - cut)
    }
  })
}

export class Parachutes {
  root = new T.Group()
  private readonly lines = suspension()
  private readonly drogues = assemble(this.root, this.lines, false)
  private readonly mains = assemble(this.root, this.lines, true)

  constructor() {
    this.root.name = 'Dragon parachutes'
    this.update(-1, -1, -1)
  }

  // Derive every pose from elapsed flight seconds so seeking a replay in
  // either direction never carries momentum over from a different frame.
  update(drogueAge: number, mainAge: number, splashAge: number) {
    for (const render of this.drogues) render(drogueAge, mainAge)
    for (const render of this.mains) render(mainAge, splashAge)
  }

  dispose() {
    this.root.removeFromParent()
    disposeTree(this.root)
  }
}
