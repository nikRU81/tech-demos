import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { timecode } from '../game/catalog'
import { Parts, canvasMap, clamp, disposeTree, mix } from './materials'

type Vector = [x: number, y: number, z: number]
type Section = [z: number, halfWidth: number, halfHeight: number, centreY: number]
const fabric = '#dedfe4',
  trim = '#b0b4c3',
  carbon = '#181c2a',
  black = '#0d1018',
  lining = '#363948'
const white = '#fbfaf5',
  orange = '#ff6938',
  metal = '#8a99ad'
const v = (vec: Vector) => new T.Vector3(...vec)

// The hand rests palm-down, fingers curling around a crossbar. +z runs
// from the knuckles towards the pilot's elbow. Sections follow the suit.
function softShell(parts: Parts, sections: Section[], colour: string) {
  const pos: number[] = [],
    triangles: number[] = []
  const n = 28
  const soft = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.73)
  sections.forEach(([z, w, h, y], k) => {
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n
      pos.push(w * soft(Math.cos(t)), y + h * soft(Math.sin(t)), z)
      if (!k) continue
      const a = (k - 1) * n + i,
        b = (k - 1) * n + ((i + 1) % n)
      triangles.push(a, b, a + n, b, b + n, a + n)
    }
  })
  const end = (sections.length - 1) * n
  for (let i = 1; i < n - 1; i++) triangles.push(0, i + 1, i, end, end + i, end + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  parts.add(g, colour, 0, 0, 0, 'rubber')
}

function round(parts: Parts, a: Vector, b: Vector, r: number, colour: string) {
  const d = v(b).sub(v(a))
  const geo = new T.CapsuleGeometry(r, d.length(), 4, 12)
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
  const mid = v(a).lerp(v(b), 0.5)
  parts.add(geo, colour, mid.x, mid.y, mid.z, 'rubber')
}

function pad(parts: Parts, centre: Vector, size: Vector, r: number, colour: string) {
  parts.add(new RoundedBoxGeometry(...size, 2, r), colour, ...centre, 'rubber')
}

function glove(side: number) {
  const root = new T.Group()
  const p = new Parts()
  root.scale.x = side
  // Padding and flexible palm.
  softShell(
    p,
    [
      [-0.026, 0.041, 0.013, 0.008],
      [-0.013, 0.051, 0.023, 0.009],
      [0.01, 0.054, 0.025, 0.008],
      [0.033, 0.051, 0.024, 0.006],
      [0.057, 0.042, 0.026, 0.004],
      [0.084, 0.044, 0.036, 0.002],
    ],
    black,
  )
  softShell(
    p,
    [
      [-0.004, 0.044, 0.014, 0.024],
      [0.006, 0.052, 0.016, 0.021],
      [0.022, 0.052, 0.015, 0.022],
      [0.046, 0.045, 0.014, 0.021],
      [0.071, 0.041, 0.014, 0.017],
    ],
    fabric,
  )
  for (const s of [-1, 1]) {
    round(p, [0.042 * s, 0.021, 0.011], [0.035 * s, 0.023, 0.053], 0.0023, trim)
    round(p, [0.034 * s, 0.035, 0.01], [0.027 * s, 0.033, 0.047], 0.0012, white)
  }
  pad(p, [0, 0.037, 0.026], [0.053, 0.004, 0.025], 0.002, trim)
  pad(p, [0, 0.039, 0.026], [0.048, 0.002, 0.021], 0.001, carbon)
  p.box(0, 0.0406, 0.026, 0.036, 0.001, 0.003, white, 'rubber', 0)
  p.box(-0.011, 0.041, 0.026, 0.004, 0.001, 0.014, orange, 'rubber', 0)

  // Each finger has two articulated bends, an insulating pad and a rubber tip.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.025
    const radius = [0.012, 0.0124, 0.0118, 0.0108][i]
    const end = [-0.052, -0.057, -0.054, -0.043][i]
    const a: Vector = [x, 0.022, 0.003]
    const b: Vector = [x, 0.013, end + 0.009]
    const c: Vector = [x * 0.98, -0.015, end - 0.007]
    const d: Vector = [x * 0.91, -0.042, end + 0.01]
    round(p, a, b, radius, lining)
    round(p, b, c, radius * 0.98, carbon)
    round(p, c, d, radius * 0.98, black)
    round(p, [x, 0.025, 0], [x, 0.021, end + 0.019], radius * 0.91, fabric)
    round(p, [x, 0.014, end + 0.004], [x, -0.007, end - 0.008], radius * 0.92, trim)
    pad(p, [x, 0.033, -0.006], [radius * 1.67, 0.008, 0.015], 0.003, white)
    for (let j = 0; j < 2; j++) {
      const z = -0.021 - j * 0.004
      round(p, [x - radius * 0.73, 0.031, z], [x + radius * 0.73, 0.031, z], 0.001, trim)
    }
  }
  round(p, [-0.034, 0.004, 0.043], [-0.059, 0.001, 0.011], 0.0185, fabric)
  round(p, [-0.058, 0.001, 0.012], [-0.065, -0.005, -0.013], 0.016, trim)
  round(p, [-0.065, -0.005, -0.013], [-0.056, -0.004, -0.027], 0.0145, black)
  round(p, [-0.062, 0.01, 0.004], [-0.065, 0.009, -0.008], 0.009, white)

  // Flexible joint, locking collar and pressure sleeve.
  softShell(
    p,
    [
      [0.061, 0.042, 0.029, 0],
      [0.072, 0.048, 0.036, 0],
      [0.11, 0.048, 0.041, 0],
    ],
    carbon,
  )
  for (let i = 0; i < 4; i++) {
    const z = 0.065 + 0.008 * i
    softShell(
      p,
      [
        [z, 0.044, 0.035, 0],
        [z + 0.003, 0.049, 0.038, 0],
        [z + 0.006, 0.046, 0.036, 0],
      ],
      lining,
    )
  }
  const arm: Section[] = [
    [0.093, 0.048, 0.041, 0],
    [0.1, 0.055, 0.048, 0],
    [0.11, 0.061, 0.052, 0],
    [0.16, 0.062, 0.054, -0.003],
    [0.18, 0.065, 0.055, -0.006],
    [0.194, 0.058, 0.048, -0.008],
    [0.2, 0.065, 0.055, -0.01],
    [0.22, 0.066, 0.059, -0.012],
    [0.269, 0.072, 0.062, -0.018],
    [0.278, 0.069, 0.056, -0.018],
    [0.3, 0.074, 0.064, -0.021],
    [0.417, 0.075, 0.069, -0.019],
    [0.49, 0.085, 0.081, -0.008],
    [0.58, 0.093, 0.092, 0.032],
  ]
  softShell(p, arm, fabric)
  for (const [z, r, d, c] of [
    [0.095, 0.055, 0.013, metal],
    [0.1, 0.056, 0.005, carbon],
    [0.105, 0.056, 0.005, orange],
    [0.11, 0.057, 0.006, black],
  ] as const) {
    p.add(new T.CylinderGeometry(r, r, d, 36).scale(1, 1, 0.92), c, 0, 0, z, 'metal', Math.PI / 2)
  }
  for (const s of [-1, 1]) {
    for (const [angle, r, c] of [
      [0.33, 0.0035, carbon],
      [0.94, 0.0032, trim],
      [1.02, 0.0015, white],
    ] as const) {
      const curve = arm
        .slice(4)
        .map(
          ([z, w, h, y]) =>
            new T.Vector3(s * w * Math.cos(angle) ** 0.73, y + h * Math.sin(angle) ** 0.73, z),
        )
      p.add(new T.TubeGeometry(new T.CatmullRomCurve3(curve), 40, r, 6), c, 0, 0, 0, 'rubber')
    }
  }
  if (side < 0) {
    softShell(
      p,
      [
        [0.115, 0.061, 0.056, -0.001],
        [0.117, 0.064, 0.057, -0.001],
        [0.167, 0.064, 0.058, -0.004],
        [0.17, 0.062, 0.055, -0.004],
      ],
      carbon,
    )
    pad(p, [0, 0.057, 0.142], [0.095, 0.021, 0.055], 0.007, metal)
    pad(p, [0, 0.063, 0.142], [0.092, 0.015, 0.053], 0.006, black)
    pad(p, [-0.048, 0.058, 0.14], [0.007, 0.009, 0.017], 0.002, orange)
  } else {
    pad(p, [0, 0.05, 0.144], [0.065, 0.007, 0.034], 0.003, trim)
    pad(p, [0, 0.054, 0.144], [0.06, 0.005, 0.03], 0.002, carbon)
    for (let i = -1; i <= 1; i++)
      p.box(0.015 * i, 0.057, 0.144, 0.009, 0.001, 0.018, i === 0 ? orange : white, 'rubber')
  }

  // The fictitious game controls share the pose of the hand to maintain contact.
  round(p, [-0.065, -0.016, -0.023], [0.065, -0.016, -0.023], 0.022, carbon)
  p.add(new T.CylinderGeometry(0.019, 0.024, 0.085, 18), black, 0, -0.061, -0.023, 'rubber')
  for (const sign of [-1, 1]) {
    p.add(
      new T.CylinderGeometry(0.019, 0.019, 0.016, 24),
      lining,
      0.079 * sign,
      -0.016,
      -0.023,
      'rubber',
      0,
      0,
      Math.PI / 2,
    )
    p.add(
      new T.CylinderGeometry(0.012, 0.012, 0.007, 18),
      orange,
      0.088 * sign,
      -0.016,
      -0.023,
      'rubber',
      0,
      0,
      Math.PI / 2,
    )
  }
  p.assemble(root)
  return root
}

export class PilotHands {
  root = new T.Group()
  throttle = glove(-1)
  attitude = glove(1)
  dial = canvasMap(384, 176, () => {})
  lastCode = ''
  power = 0
  steering = 0

  constructor() {
    const watch = new T.Mesh(new T.PlaneGeometry(0.082, 0.042), new T.MeshBasicMaterial({ map: this.dial }))
    watch.position.set(0, 0.071, 0.142)
    watch.rotation.x = -Math.PI * 0.5
    watch.scale.x = -1
    this.throttle.add(watch)
    this.root.add(this.throttle, this.attitude)
  }

  update(dt: number, clock: number, t: number, thrust: number, steering: number, motion: boolean) {
    const code = timecode(t)
    if (code !== this.lastCode) {
      this.lastCode = code
      const ctx = (this.dial.image as HTMLCanvasElement).getContext('2d')!
      ctx.fillStyle = '#06101d'
      ctx.fillRect(0, 0, 384, 176)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#84d7e8'
      ctx.font = 'bold 34px monospace'
      ctx.fillText('ВРЕМЯ ПОЛЁТА', 192, 47)
      ctx.fillStyle = '#7affe6'
      ctx.font = 'bold 78px monospace'
      ctx.fillText(code, 192, 132, 364)
      this.dial.needsUpdate = true
    }
    const relax = 1 - Math.exp(-dt * 12)
    this.power = mix(this.power, clamp(thrust, 0, 1), relax)
    this.steering = mix(this.steering, clamp(steering, -1, 1), relax)
    const breath = motion ? Math.sin(clock * 1.45) * 0.0014 : 0
    this.throttle.position.set(-0.349, -0.337 + breath, 0.826 - 0.041 * this.power)
    this.throttle.rotation.set(-0.042 * this.power, 0.032, 0.066)
    this.attitude.position.set(0.349 + 0.017 * this.steering, -0.337 + breath, 0.803)
    this.attitude.rotation.set(0.012, -0.024 - 0.06 * this.steering, -0.066 - 0.126 * this.steering)
  }

  dispose() {
    disposeTree(this.root)
  }
}
