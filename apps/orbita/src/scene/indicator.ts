import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, disposeTree, Parts, smooth } from './materials'

const suit = '#faf4f0'
const gasket = '#202039'
const mint = '#5bfdef'
const coral = '#ff655b'
const length = 1.1

// Use a convex mirror for the visor so window glints move with the viewer.
function visor() {
  const glass = new T.Mesh(
    new T.SphereGeometry(1, 36, 24),
    new T.ShaderMaterial({
      vertexShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying vec3 eye;
      varying vec3 n;
      void main() {
        vec3 N=normalize(n), V=normalize(eye);
        vec3 r=reflect(-V,N);
        float horizon=r.y+.12*r.x;
        vec3 c=mix(vec3(.085,.012,.02),vec3(.90,.23,.012),smoothstep(-.92,-.15,horizon));
        c=mix(c,vec3(1.,.72,.128),smoothstep(-.15,.06,horizon));
        c=mix(c,vec3(.17,.043,.015),smoothstep(.06,.89,horizon));
        c+=vec3(.5,.53,.2)*exp(-23.*abs(horizon-.025));
        float window=(1.-smoothstep(.30,.34,abs(r.x+.28)))*
                     (1.-smoothstep(.115,.16,abs(horizon-.49)));
        window*=smoothstep(.016,.04,abs(r.x+.20));
        c=mix(c,vec3(1.,.96,.79),window*max(0.,r.z)*1.3);
        c+=vec3(.1,.79,1.)*pow(max(0.,dot(r,normalize(vec3(-.92,.17,.23)))),19.);
        c+=vec3(1.,.91,.54)*pow(max(0.,dot(r,normalize(vec3(.59,.17,.77)))),54.);
        c+=vec3(.98,.4,.03)*pow(1.-clamp(dot(N,V),0.,1.),3.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  glass.scale.set(0.254, 0.188, 0.169)
  glass.position.set(0, 0.204, 0.163)
  return glass
}

function astronaut(body: T.Group) {
  const p = new Parts()
  function oval(parts: Parts, x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    parts.add(new T.SphereGeometry(1, 20, 14).scale(w, h, d), c, x, y, z, 'rubber')
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, r: number, c: string) {
    p.add(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, 'rubber')
  }
  p.add(new T.TorusGeometry(0.04, 0.012, 8, 18), '#c4cce6', 0, 0.51, 0)
  p.add(new T.CylinderGeometry(0.048, 0.065, 0.044, 16), gasket, 0, 0.485, 0)
  oval(p, 0, 0.217, 0, 0.313, 0.283, 0.264, suit)
  oval(p, 0, 0.203, 0.134, 0.284, 0.215, 0.178, gasket)
  oval(p, 0, 0.204, 0.15, 0.265, 0.196, 0.171, '#cb8230')
  body.add(visor())

  box(0, -0.18, -0.099, 0.382, 0.338, 0.186, 0.06, gasket)
  box(0, -0.18, -0.17, 0.339, 0.312, 0.127, 0.046, suit)
  box(0, -0.172, 0, 0.348, 0.344, 0.288, 0.107, suit)
  p.add(new T.CylinderGeometry(0.192, 0.184, 0.061, 30), gasket, 0, -0.044, 0)
  p.add(new T.CylinderGeometry(0.19, 0.188, 0.017, 30), coral, 0, -0.072, 0, 'lit')
  box(0, -0.175, 0.137, 0.226, 0.139, 0.058, 0.022, gasket)
  p.box(-0.033, -0.157, 0.169, 0.108, 0.031, 0.011, mint, 'lit')
  p.box(0.056, -0.157, 0.169, 0.035, 0.031, 0.011, coral, 'lit')
  p.box(0, -0.204, 0.169, 0.141, 0.02, 0.011, '#cbd2e9')
  box(0, -0.296, 0, 0.35, 0.059, 0.289, 0.028, gasket)
  box(0, -0.296, 0.147, 0.089, 0.059, 0.03, 0.008, '#ffb260')

  const arms: T.Group[] = []
  for (const sign of [-1, 1]) {
    const accent = sign < 0 ? mint : coral
    for (const [x, r, c] of [
      [0.301, 0.097, gasket],
      [0.316, 0.075, suit],
      [0.333, 0.046, accent],
    ] as const) {
      p.add(
        new T.CylinderGeometry(r, r, 0.028, 18),
        c,
        x * sign,
        0.182,
        0,
        c === accent ? 'lit' : 'rubber',
        0,
        0,
        Math.PI / 2,
      )
    }
    const hip = sign * 0.1
    oval(p, hip, -0.367, 0, 0.087, 0.104, 0.09, suit)
    p.add(new T.CylinderGeometry(0.086, 0.089, 0.032, 20), accent, hip, -0.39, 0, 'lit')
    box(hip, -0.451, 0.03, 0.171, 0.12, 0.233, 0.051, suit)
    box(hip, -0.491, 0.035, 0.171, 0.053, 0.233, 0.023, gasket)

    const arm = new T.Group(),
      sleeve = new Parts()
    arm.position.set(sign * 0.16, -0.131, 0)
    oval(sleeve, 0.068 * sign, 0, 0, 0.132, 0.076, 0.083, suit)
    for (const [x, c] of [
      [0.059, accent],
      [0.14, gasket],
    ] as const) {
      sleeve.add(
        new T.CylinderGeometry(0.08, 0.08, 0.037, 18),
        c,
        x * sign,
        0,
        0,
        c === accent ? 'lit' : 'rubber',
        0,
        0,
        Math.PI / 2,
      )
    }
    oval(sleeve, sign * 0.204, 0, 0.012, 0.075, 0.069, 0.073, suit)
    oval(sleeve, sign * 0.178, 0.055, 0.041, 0.039, 0.036, 0.041, suit)
    sleeve.assemble(arm)
    arms.push(arm)
    body.add(arm)
  }
  p.assemble(body)
  return arms
}

function makeCord() {
  const geometry = new T.CylinderGeometry(0.013, 0.013, 1, 8, 16, true)
  const positions = geometry.getAttribute('position')
  const colors = new T.BufferAttribute(new Float32Array(positions.count * 3), 3)
  for (let i = 0; i < positions.count; i++) {
    const v = Math.floor(i / 9)
    const c = new T.Color(v === 1 || v === 15 ? coral : v === 2 || v === 14 ? mint : gasket)
    colors.setXYZ(i, c.r, c.g, c.b)
  }
  geometry.setAttribute('color', colors)
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, -0.55, 0), 1.2)
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }))
}

export class Indicator {
  root = new T.Group()
  private hook = new T.Group()
  private cord = makeCord()
  private arms: T.Group[]
  private time = 0
  private swing = 0.035
  private angularSpeed = 0
  private slack = 0
  private recoil = 0
  private wave = 0
  private load = 1

  constructor() {
    this.root.name = 'Индикатор невесомости'
    const body = new T.Group()
    body.position.y = -0.55
    this.arms = astronaut(body)
    this.hook.add(body)
    this.root.add(this.cord, this.hook)
    this.pose(0)
  }

  tap() {
    this.angularSpeed = clamp(this.angularSpeed + (this.swing > 0 ? -1.95 : 1.95), -2.7, 2.7)
    this.recoil = 0.62
    this.wave = 1
  }

  update(dt: number, g: number, side: number, motion: boolean) {
    if (!motion) {
      this.slack = this.swing = this.angularSpeed = this.recoil = this.wave = 0
      this.time = 0
      this.load = g
      this.pose(0)
      return
    }
    const gravity = clamp(g, 0, 5)
    const floating = 1 - smooth(gravity, 0.012, 0.5)
    // A small jolt as the line goes slack gives the toy residual motion after cutoff.
    this.recoil += clamp(this.load - gravity, 0, 2) * 0.24
    this.load = gravity
    const seconds = clamp(dt, 0, 0.15)
    const count = Math.ceil(seconds * 100)
    for (let i = 0; i < count; i++) {
      const step = seconds / count
      this.time += step
      const breeze = 0.23 * Math.sin(this.time * 1.52) + 0.08 * Math.sin(this.time * 4.4)
      const accel =
        -(1.4 + gravity * 16) * Math.sin(this.swing) -
        1.38 * this.angularSpeed -
        clamp(side, -1, 1) * 4.7 +
        breeze +
        floating * 0.33 * Math.cos(this.time)
      this.angularSpeed += accel * step
      this.swing += this.angularSpeed * step
      if (Math.abs(this.swing) > 0.66) {
        this.swing = Math.sign(this.swing) * 0.66
        this.angularSpeed *= -0.2
      }
      const rest = floating * (0.32 + 0.094 * Math.sin(this.time * 1.36))
      this.recoil += ((rest - this.slack) * (6 + gravity * 26) - this.recoil * 3.4) * step
      this.slack = clamp(this.slack + this.recoil * step, 0, 0.54)
      if (this.slack === 0 && this.recoil < 0) this.recoil = 0
      this.wave = Math.max(0, this.wave - step * 0.84)
    }
    this.pose(floating)
  }

  private pose(floating: number) {
    const waving = Math.sin(this.wave * Math.PI)
    const z = Math.sin(this.time * 1.7) * (0.018 + 0.13 * floating)
    const drop = Math.sqrt((length - this.slack) ** 2 - z * z)
    const end = this.hook.position.set(Math.sin(this.swing) * drop, -Math.cos(this.swing) * drop, z)
    // A slack tether forms a bowed path while keeping both endpoints attached.
    const bend = 0.45 * Math.sqrt(Math.max(0, length ** 2 - end.lengthSq()))
    const points = this.cord.geometry.getAttribute('position')
    const normal = this.cord.geometry.getAttribute('normal')
    for (let i = 0; i < points.count; i++) {
      const t = Math.floor(i / 9) / 16
      const sag = bend * Math.sin(t * Math.PI)
      points.setXYZ(
        i,
        t * end.x - sag * 0.84 + normal.getX(i) * 0.013,
        t * end.y,
        t * end.z + sag * 0.54 + normal.getZ(i) * 0.013,
      )
    }
    points.needsUpdate = true
    this.hook.rotation.set(
      0.16 + 0.075 * Math.sin(this.time * 1.97),
      -0.35 + 0.13 * Math.sin(this.time * 0.73) - waving * 0.09,
      this.swing * 0.72 - this.angularSpeed * 0.04 + floating * 0.25 * Math.cos(this.time * 1.69),
    )
    this.arms[0].rotation.z = 0.82 - this.swing * 0.34 - 0.74 * floating
    this.arms[1].rotation.y = -0.16 - waving * 0.5
    this.arms[1].rotation.z =
      -0.49 + this.swing * 0.31 + 0.17 * floating + waving * (0.95 + 0.235 * Math.sin(this.wave * 24))
  }

  dispose() {
    this.root.removeFromParent()
    disposeTree(this.root)
    this.root.clear()
  }
}
