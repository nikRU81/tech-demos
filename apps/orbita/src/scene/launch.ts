import * as T from 'three'
import { Surface } from './surface'
import { Parts, glowMap, randomSeed, smooth, canvasMap, disposeTree } from './materials'

// Foreground structures pass below the windows at lift-off.
export class Site {
  root = new T.Group()
  surface = new Surface()
  pad = this.surface.root
  tower = new T.Group()
  arm = new T.Group()
  lamps: T.Sprite[] = []
  dust: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private glow = glowMap()
  constructor() {
    this.root.add(this.pad, this.tower, this.arm)
    const p = new Parts()
    const rail = '#616978',
      bright = '#c1b6ab',
      dark = '#343444',
      clamp = '#ef956b'
    const line = (a: number[], b: number[], d: number, c: string) => {
      p.rod(new T.Vector3(...a), new T.Vector3(...b), d, c)
    }
    const lamp = (x: number, y: number, z: number, red = false) => {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: this.glow,
          color: red ? 0xff2746 : 0xffe6a3,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      sprite.position.set(x, y, z)
      sprite.scale.setScalar(red ? 0.56 : 0.4)
      this.lamps.push(sprite)
      this.tower.add(sprite)
      p.box(x, y, z, 0.082, 0.046, 0.06, red ? '#ff3e42' : '#fff4c8', 'lit')
    }
    const a = 0.43
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        p.box(a * sx, 5.55, a * sz, 0.092, 11.1, 0.092, rail)
        line([sx * 0.25, 0, 0.24 * sz], [sx * 0.25, 11, 0.24 * sz], 0.045, bright)
        for (let j = 0; j < 10; j++) {
          const y = j * 1.1
          line([sx * a, y, sz * a], [-sx * a, y + 1.1, sz * a], 0.022, rail)
          line([sx * a, y, sz * a], [sx * a, y + 1.1, -sz * a], 0.022, rail)
        }
      }
    p.box(0, 5.5, -0.05, 0.34, 11, 0.34, dark)
    for (let j = 0; j <= 10; j++) {
      const y = j * 1.1
      p.box(0, y, 0, 1.14, 0.083, 1.04, rail)
      if (j % 2 === 0 || j === 9) {
        for (const z of [-0.51, 0.51]) {
          for (const d of [0.1, 0.19]) p.box(0, y + d, z, 1.14, 0.014, 0.014, clamp)
          for (let k = 0; k < 7; k++) p.box(-0.55 + k * 0.184, y + 0.1, z, 0.013, 0.21, 0.013, bright)
        }
        lamp(0.57, y + 0.16, 0.52, j % 4 === 2)
        lamp(-0.57, y + 0.16, 0.52)
      }
      if (j % 2 === 0) p.box(-0.27, y + 0.23, 0.02, 0.45, 0.46, 0.56, '#9b5b54')
      if (j === 8 || j === 10) p.box(0, y - 0.09, 0.52, 0.79, 0.026, 0.03, '#ffb25e', 'lit')
    }
    p.box(-0.34, 11.69, 0, 0.03, 1.38, 0.03, rail)
    p.box(0.31, 11.34, 0, 0.019, 0.78, 0.019, rail)
    lamp(-0.34, 12.41, 0, true)
    lamp(0.31, 11.73, 0, true)
    for (let i = 0; i < 6; i++) {
      line([-0.55 - i * 0.045, 0.1, 0.19], [-0.55 - i * 0.045, 10.94, 0.19], 0.012, bright)
    }
    line([-0.32, 11.75, 0], [-5, 0, 0.7], 0.007, dark)
    line([-0.32, 11.75, 0], [-6, 0, 1.2], 0.006, dark)
    p.assemble(this.tower)
    for (let j = 0; j < 2; j++) {
      const y = 5.8 + j * 2.35
      p.box(0.74, y, 0, 1.55, 0.085, 0.32, rail)
      p.box(0.73, y + 0.28, 0, 1.5, 0.04, 0.32, bright)
      for (let k = 0; k < 6; k++)
        p.box(0.12 + k * 0.24, y + 0.15, 0, 0.037, 0.31, 0.29, rail, 'metal', 0.32 * (k % 2 ? 1 : -1))
    }
    p.assemble(this.arm)

    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2
      p.box(Math.cos(a) * 3.05, 0.018, Math.sin(a) * 3.05, 0.12, 0.08, 0.105, '#ffd093', 'lit')
    }
    for (const x of [-0.55, 0.55]) {
      p.box(x, -0.05, 0.3, 0.22, 0.46, 0.34, rail)
      p.box(x, -0.05, -0.3, 0.22, 0.46, 0.34, rail)
    }
    p.assemble(this.pad)
    const ring = new T.Mesh(new T.RingGeometry(1.76, 1.85, 72), new T.MeshBasicMaterial({ color: 0xe4805d }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.013
    this.pad.add(ring)
    const rand = randomSeed(147)
    const smoke = canvasMap(128, 128, (c) => {
      for (let i = 0; i < 100; i++) {
        const x = 64 + (rand() - 0.5) * 68,
          y = 64 + (rand() - 0.5) * 68
        const g = c.createRadialGradient(x, y, 0, x, y, 10 + rand() * 22)
        g.addColorStop(0, '#fff3')
        g.addColorStop(1, '#fff0')
        c.fillStyle = g
        c.fillRect(0, 0, 128, 128)
      }
    })
    this.dust = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: smoke,
        color: 0xffede9,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      58,
    )
    this.dust.frustumCulled = false
    this.root.add(this.dust)
  }

  update(
    pilot: boolean,
    landing: boolean,
    altitude: number,
    t: number,
    clock: number,
    offset: number,
    sea: boolean,
    descent: number,
  ) {
    this.root.visible = altitude < 3
    if (!this.root.visible) return
    const lift = altitude * (landing ? 67 : 105)
    this.surface.update(clock, sea, altitude)
    const armAngle = smooth(t, -5, -0.1)
    this.tower.visible = this.arm.visible = !landing
    this.tower.position.set(pilot ? -2.95 : -1.85, 0, pilot ? -8.8 : -0.49)
    this.arm.rotation.y = armAngle * 1.46
    this.arm.position.copy(this.tower.position)
    this.lamps.forEach(
      (s, i) => (s.material.opacity = 0.62 + 0.29 * Math.sin(clock * (i % 2 === 0 ? 1.6 : 4.7))),
    )
    this.root.position.set(landing ? -offset * 3.5 : 0, -lift, 0)
    if (pilot && landing) this.root.position.z = -0.2 * descent
    this.pad.visible = landing || !pilot
    this.dust.visible = !landing && t > -0.7 && t < 12
    if (!this.dust.visible) return
    const m = new T.Object3D()
    for (let i = 0; i < 58; i++) {
      const u = (clock * 0.54 + i * 0.12) % 1
      const scale = (1 + u * 5) * Math.sin(Math.PI * u)
      const a = i * 3.9
      m.position.set(Math.sin(a) * u * 6, 0.07 + u * (pilot ? 8 : 3.3), Math.cos(a) * u * 6)
      m.rotation.z = i + u
      m.scale.set(scale, scale, scale)
      m.updateMatrix()
      this.dust.setMatrixAt(i, m.matrix)
    }
    this.dust.instanceMatrix.needsUpdate = true
    this.dust.material.opacity = 0.6 * smooth(t, -0.7, 0.1)
  }
  dispose() {
    this.dust.dispose()
    disposeTree(this.root)
  }
}
