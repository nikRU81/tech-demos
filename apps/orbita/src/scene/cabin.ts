import * as T from 'three'
import { tv } from '../game/platform'
import { Overhead } from './overhead'
import { buildInterior } from './interior'
import { pressureShell } from './capsule'
import { cabinBox, Parts, disposeTree } from './materials'

type Panel = { anchor: T.Group; node: HTMLElement; width: number; height: number }

const rubber = '#10121e'
const trim = '#393848'
const cyan = '#5bfdef'
const amber = '#ffae68'
const rose = '#fb517c'
const black = '#090b14'
const grey = '#242738'
// Reject rectangular faces outside one clip plane before sending a CSS
// transform to the browser. At a steep viewing angle a corner can reach w=0.
function outside(m: T.Matrix4, p: Panel, screenWidth: number, screenHeight: number) {
  const e = m.elements
  if (e[15] < 1) return true
  for (const axis of [0, 1]) {
    const half = (axis === 0 ? screenWidth : screenHeight) / 2
    for (const sign of [-1, 1]) {
      const centre = half * e[15] + sign * e[axis + 12]
      const extent =
        (Math.abs(half * e[3] + sign * e[axis]) * p.width) / 2 +
        (Math.abs(half * e[7] + sign * e[axis + 4]) * p.height) / 2
      if (centre + extent < 0) return true
    }
  }
  return false
}

const keySpan = (w: number, u: number) => Math.min(52 * u, (w * 0.68) / 7)

function fittings(parts: Parts, u: number) {
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r: number,
    c: string,
    f = 'metal',
  ) {
    parts.add(cabinBox(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), c, x, y, z, f)
  }
  function screw(x: number, y: number, z: number, r = 3.6 * u) {
    parts.add(new T.CylinderGeometry(r * 1.35, r * 1.35, 1 * u, 12), black, x, y, z, 'rubber', Math.PI / 2)
    parts.add(new T.CylinderGeometry(r, r * 0.9, 1.3 * u, 8), '#676473', x, y, z + u, 'metal', Math.PI / 2)
    parts.box(x, y, z + u * 1.8, r * 1.3, 1.25 * u, u * 0.6, black, 'rubber', 0.61)
  }
  function light(x: number, y: number, z: number, w: number, c: string) {
    block(x, y, z, w + u * 2, 5 * u, u * 3, 1 * u, black)
    parts.box(x, y, z + 2 * u, w, 2 * u, u, c, 'lit')
  }
  function switchRow(x: number, y: number, z: number, n: number, gap: number) {
    block(x, y, z, n * gap + 12 * u, 38 * u, 24 * u, 5 * u, black, 'rubber')
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * gap
      block(px, y, z + 12 * u, gap - 4 * u, 31 * u, 8 * u, 2 * u, i % 4 === 0 ? '#503044' : '#36374b')
      light(px, y + 9 * u, z + 17 * u, 11 * u, [cyan, amber, '#909bba', rose, '#b4e6ed'][i % 5])
      parts.box(px, y - 3 * u, z + 17 * u, 12 * u, 1.3 * u, u, '#a5aac3')
      parts.box(px, y - 7 * u, z + 17 * u, 8 * u, 1.3 * u, u, '#7a7f96')
    }
  }
  return { block, screw, light, switchRow }
}

function bezel(g: T.Group, w: number, h: number, u: number, main: boolean) {
  const p = new Parts()
  const { block, screw, light, switchRow } = fittings(p, u)
  const lip = main ? 24 * u : 20 * u
  block(0, -14 * u, -43 * u, w + lip * 2 + 14 * u, h + 2 * lip + 40 * u, 75 * u, 18 * u, grey)
  block(0, 0, -18 * u, w + lip * 2, h + 2 * lip, 34 * u, 12 * u, '#444455')
  block(0, 0, -8 * u, w + lip * 2 - 4 * u, h + 2 * lip - 4 * u, 17 * u, 8 * u, '#242433', 'rubber')
  block(0, 0, -3 * u, w + 13 * u, h + 13 * u, 11 * u, 4 * u, '#686073')
  block(0, 0, -2 * u, w + 10 * u, h + 10 * u, 11 * u, 5 * u, black, 'rubber')
  block(0, 0, 1.5 * u, w, h, 4.4 * u, 2 * u, '#051121', 'rubber')
  for (const sign of [-1, 1]) {
    for (const sy of [-1, 1]) screw(sign * (w / 2 + lip / 2), sy * (h / 2 + lip / 2), u)
    for (let i = -1; i <= 1; i++)
      block(sign * (w / 2 + lip * 0.56), i * 32 * u, u, 6 * u, 22 * u, 5 * u, 1.6 * u, '#4e4b59')
    for (let i = 0; i < 5; i++)
      p.box(
        sign * (w / 2 - (i + 2) * 7 * u),
        h / 2 + lip * 0.54,
        1.5 * u,
        3 * u,
        7 * u,
        1.2 * u,
        black,
        'rubber',
        -0.49,
      )
  }
  for (let i = -1; i <= 1; i++) light(15 * i * u, h / 2 + lip * 0.55, 1.7 * u, 8 * u, i === 0 ? amber : cyan)
  for (const sign of [-1, 1]) {
    const x = sign * w * 0.41,
      y = -h / 2 - lip - 24 * u
    p.add(new T.CylinderGeometry(21 * u, 21 * u, 19 * u, 28), black, x, y, -9 * u, 'rubber', Math.PI / 2)
    p.add(new T.CylinderGeometry(17 * u, 19 * u, 15 * u, 16), '#68657a', x, y, 1 * u, 'metal', Math.PI / 2)
    p.add(new T.CylinderGeometry(14 * u, 15 * u, 9 * u, 16), grey, x, y, 10 * u, 'rubber', Math.PI / 2)
    p.box(x + 3 * u, y + 9 * u, 15 * u, 2 * u, 7 * u, 1 * u, '#f8eaca', 'lit', -0.4)
  }
  if (main && w / u < 850) {
    const gap = keySpan(w, u)
    block(0, -h / 2 - lip - 24 * u, -12 * u, 7 * gap + 12 * u, 38 * u, 24 * u, 5 * u, black, 'rubber')
    for (let i = -3; i <= 3; i++)
      block(i * gap, -h / 2 - lip - 24 * u, u, gap - 3 * u, 31 * u, 8 * u, 2 * u, '#444252')
  } else switchRow(0, -h / 2 - lip - 31 * u, -12 * u, 6, Math.min(42 * u, (w * 0.68) / 6))
  p.assemble(g)
}

export class Cabin {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(53.130102, 1, 1, 10000)
  panels: Panel[] = []
  shell = new T.Group()
  private furniture: { mesh: T.Mesh; bounds: T.Box3 }[] = []
  private frustum = new T.Frustum()
  monitor = new T.Group()
  overhead = new Overhead()
  w = 0
  h = 0
  mobile = false
  capsule = false
  lamps: T.MeshBasicMaterial[] = []
  ambient = new T.HemisphereLight(0xffcccb, 0x848dcc, 1.18)
  sunlight = new T.DirectionalLight(0xffad6d, 3.8)
  rim = new T.DirectionalLight(0x49d8ff, 2.1)
  face = new T.DirectionalLight(0xfde5e9, 1.1)
  back = new T.DirectionalLight(0xff458b, 1.5)
  sunset = new T.Color(0xffad6d)
  orbitalLight = new T.Color(0xbdd8ff)
  plasma = new T.Color(0xff5118)

  constructor() {
    this.sunlight.position.set(6, 5, -4)
    this.rim.position.set(-6, 0.4, 1)
    this.face.position.set(0.5, 0.3, 2)
    this.back.position.set(1, -2, 0)
    this.scene.add(
      this.shell,
      this.overhead.root,
      this.ambient,
      this.sunlight,
      this.rim,
      this.face,
      this.back,
    )
  }

  illuminate(altitude: number, on: boolean, thrust: number, stress: number, daylight: number, heat: number) {
    const space = T.MathUtils.smoothstep(altitude, 1, 55)
    this.sunlight.color.copy(this.sunset).lerp(this.orbitalLight, space).lerp(this.plasma, heat)
    this.sunlight.intensity =
      (this.capsule ? 2.45 : 3.8) * (1 - space * 0.44) * (0.035 + 0.965 * daylight) + heat * 4
    this.ambient.intensity = (on ? 1.18 : 0.21) * (1 - space * 0.32) * (0.64 + 0.36 * daylight)
    this.rim.color.setHex(0x49d8ff).lerp(this.plasma, heat)
    this.rim.intensity = (on ? 2.1 : 0.82) * (0.55 + 0.45 * daylight) + heat * 3
    this.face.intensity = (on ? 1.1 : 0.2) * (0.75 + 0.25 * daylight)
    for (const light of this.lamps) light.color.setScalar(on ? 1 : 0.044)
    this.back.color.setHex(0xff458b).lerp(this.plasma, heat)
    this.back.intensity =
      (on ? 1.5 : 0.65) * (1 - space * 0.69) + stress * 1.6 + thrust * (1 - space) * 0.77 + heat * 4
  }

  resize(w: number, h: number, root: HTMLElement, capsule: boolean) {
    this.w = w
    this.h = h
    this.capsule = capsule
    this.mobile = w < 740 || w / h < 1.17
    this.monitor.removeFromParent()
    disposeTree(this.shell)
    this.shell.clear()
    this.panels.length = 0
    this.camera.aspect = w / h
    this.camera.far = h * 5
    this.camera.position.z = h
    this.camera.updateProjectionMatrix()
    const u = Math.min(w / 1440, h / 805)
    buildInterior(this.shell, w, h, capsule)
    if (tv) {
      this.furniture.length = 0
      this.shell.updateMatrixWorld(true)
      this.shell.traverse((mesh) => {
        if (mesh instanceof T.Mesh) this.furniture.push({ mesh, bounds: new T.Box3().setFromObject(mesh) })
      })
    }
    this.overhead.resize(w, h)
    const switches = root.querySelector<HTMLElement>('[data-panel="overhead"]')!
    this.panels.push({ anchor: this.overhead.touch, node: switches, width: 480, height: 240 })
    const p = new Parts()
    const { block, light, switchRow } = fittings(p, u)
    const narrow = this.mobile
    if (capsule) pressureShell(this.shell, w, h, narrow)
    else this.canopy(p, w, h, u, narrow)
    this.lamps.length = 0
    this.shell.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material.name === 'lamp') this.lamps.push(obj.material)
    })
    const top = capsule ? (narrow ? 0.361 : 0.297) : narrow ? 0.546 : 0.573
    const centerWidth = narrow ? w * 0.91 : Math.min(w * 0.372, h * 0.785)
    const centerHeight = narrow ? Math.min(h * 0.365, w * 0.68) : h * 0.342
    const sideH = h * 0.28
    const outer = Math.min(w * 0.462, h * 1.08)
    const inner = centerWidth / 2 + u * 57
    const sideW = outer - inner
    const middleY = h * (0.5 - top) - centerHeight / 2
    const panel = (name: string, width: number, height: number, x: number, y: number, yaw: number) => {
      const anchor = new T.Group()
      anchor.position.set(x, y, 0)
      anchor.rotation.y = yaw
      this.shell.add(anchor)
      const node = root.querySelector<HTMLElement>('[data-panel="' + name + '"]')!
      if (name !== 'center' && name !== 'aux' && narrow) return
      node.style.width = width + 'px'
      node.style.height = height + 'px'
      node.style.marginLeft = -width / 2 + 'px'
      node.style.marginTop = -height / 2 + 'px'
      this.panels.push({ anchor, node, width, height })
      if (name === 'aux') return
      bezel(anchor, width, height, u, name === 'center')
      if (name === 'center' && !narrow) {
        const keys = new T.Group()
        keys.position.set(0, -height / 2 - 48 * u, 5 * u)
        anchor.add(keys)
        const row = root.querySelector<HTMLElement>('[data-panel="keys"]')!
        const length = keySpan(width, u) * 7
        row.style.width = length + 'px'
        row.style.height = 31 * u + 'px'
        row.style.marginLeft = -length / 2 + 'px'
        row.style.marginTop = -15.5 * u + 'px'
        this.panels.push({ anchor: keys, node: row, width: length, height: 31 * u })
      }
      if (name === 'right') {
        anchor.add(this.monitor)
        this.monitor.position.set(-width * 0.27, 5 * u, 15 * u)
        this.monitor.scale.setScalar(Math.min(height * 0.056, width * 0.051))
        this.monitor.rotation.z = -0.43
      }
    }
    if (capsule) {
      panel('center', centerWidth, centerHeight, 0, middleY, 0)
      if (!narrow)
        for (const sign of [-1, 1]) {
          panel(
            sign < 0 ? 'left' : 'right',
            sideW,
            h * 0.319,
            sign * (outer + inner) * 0.5,
            middleY,
            -sign * 0.095,
          )
        }
      panel(
        'aux',
        narrow ? w * 0.92 : Math.min(w * 0.531, h * 1.12),
        h * (narrow ? 0.15 : 0.143),
        0,
        -h * (narrow ? 0.353 : 0.317),
        0,
      )
      return
    }
    const edgeY = middleY + centerHeight / 2 + 36 * u
    block(0, edgeY - h * 0.475, -124 * u, w * 2, h * 0.85, 80 * u, 25 * u, grey)
    block(0, edgeY - 52 * u, -75 * u, centerWidth + 109 * u, 107 * u, 78 * u, 22 * u, black)
    block(0, edgeY - 46 * u, -70 * u, centerWidth + 101 * u, 105 * u, 68 * u, 20 * u, '#3e3948')
    block(0, edgeY - 44 * u, -61 * u, centerWidth + 75 * u, 100 * u, 77 * u, 18 * u, rubber)
    for (const s of [-1, 1]) {
      const x = s * (outer + inner) * 0.5
      const base = -h * 0.267
      block(x, base - 100 * u, -103 * u, sideW + 130 * u, sideH + 255 * u, 88 * u, 20 * u, trim)
      block(x, base - 106 * u, -77 * u, sideW + 114 * u, sideH + 261 * u, 62 * u, 20 * u, rubber)
      block(x, base + sideH / 2 + 19 * u, -45 * u, sideW + 66 * u, 22 * u, 27 * u, 7 * u, '#414052')
      for (let j = -4; j <= 4; j++)
        light(x + j * 16 * u, base + sideH / 2 + 19 * u, -30 * u, 11 * u, j === 4 ? rose : cyan)
      if (!narrow) panel(s < 0 ? 'left' : 'right', sideW, sideH, x, base, -s * 0.18)
      for (let i = 0; i < 4; i++) switchRow(s * (outer + u * 90), base - 65 * i * u, -20 * u, 4, 29 * u)
    }
    panel('center', centerWidth, centerHeight, 0, middleY, 0)
    p.assemble(this.shell)
  }

  private canopy(p: Parts, w: number, h: number, u: number, narrow: boolean) {
    const { block, screw, light } = fittings(p, u)
    const frontZ = -h * 0.16
    const xw = w * 1.16,
      yh = h * 1.16
    // The arch is a stepped pressure seal. Two separate front posts frame the side windows.
    const corners = [
      [-0.63, -0.44],
      [-0.5, -0.22],
      [-0.475, 0.018],
      [-0.42, 0.07],
      [-0.255, 0.093],
      [-0.19, 0.079],
      [0, 0.075],
      [0.19, 0.079],
      [0.255, 0.093],
      [0.42, 0.07],
      [0.475, 0.018],
      [0.5, -0.22],
      [0.63, -0.44],
    ]
    const frame = (shift: number, z: number, d: number, col: string, finish = 'metal') => {
      const a = new T.Shape()
      a.moveTo(-0.95 * xw, 0.95 * yh)
      a.lineTo(-0.95 * xw, -0.53 * yh)
      for (const [x, y] of corners) {
        const px = x * xw + (x === 0 ? 0 : Math.sign(x) * shift)
        const py = (y >= 0 ? 0.5 - y : y + 0.5) * yh + shift
        a.lineTo(px, py)
      }
      a.lineTo(0.95 * xw, -0.53 * yh)
      a.lineTo(0.95 * xw, 0.95 * yh)
      a.closePath()
      p.add(
        new T.ExtrudeGeometry(a, {
          depth: d,
          bevelEnabled: true,
          bevelSegments: 2,
          steps: 1,
          bevelThickness: 4 * u,
          bevelSize: 3 * u,
        }),
        col,
        0,
        0,
        z,
        finish,
      )
    }
    frame(-1 * u, frontZ - 22 * u, 9 * u, '#080914', 'rubber')
    frame(6 * u, frontZ - 12 * u, 12 * u, '#716477')
    frame(11 * u, frontZ, 16 * u, '#232332')
    frame(22 * u, frontZ + 17 * u, 18 * u, grey)
    for (const s of [-1, 1]) {
      const x0 = s * xw * (narrow ? 0.43 : 0.315),
        x1 = s * xw * (narrow ? 0.57 : 0.475)
      const y0 = yh * 0.53,
        y1 = -yh * 0.19
      const dx = x1 - x0,
        dy = y1 - y0
      const length = Math.hypot(dx, dy),
        ang = Math.atan2(-dx, dy) + Math.PI
      const mx = (x0 + x1) / 2,
        my = (y0 + y1) / 2
      const bar = (
        offset: number,
        z: number,
        breadth: number,
        depth: number,
        clr: string,
        finish = 'metal',
      ) => {
        const geometry = cabinBox(breadth * u, length, depth * u, 2, Math.min(3, breadth / 2) * u)
        p.add(
          geometry,
          clr,
          mx + Math.cos(ang) * offset * u,
          my + Math.sin(ang) * offset * u,
          frontZ + z * u,
          finish,
          0,
          0,
          ang,
        )
      }
      bar(0, -18, 55, 14, black, 'rubber')
      bar(0, -3, 44, 22, '#604857')
      bar(0, 8, 40, 19, grey)
      bar(-s * 19, 3, 3, 7, '#9b93a3')
      bar(-s * 12, 18, 6, 6, '#0b0b17', 'rubber')
      bar(s * 14, 18, 4, 4, '#605569')
      for (let j = 1; j <= 7; j++) {
        const t = j / 9
        screw(x0 + t * dx, y0 + t * dy, frontZ + 18 * u, 3.8 * u)
        if (j === 3 || j === 6) {
          p.box(
            x0 + t * dx,
            y0 + t * dy + 17 * u,
            frontZ + 20 * u,
            39 * u,
            4 * u,
            6 * u,
            '#3a3546',
            'metal',
            ang,
          )
          p.box(
            x0 + t * dx,
            y0 + t * dy + 24 * u,
            frontZ + 20 * u,
            37 * u,
            2 * u,
            4 * u,
            '#101425',
            'rubber',
            ang,
          )
        }
      }
      for (let j = 0; j < 7; j++) screw(s * xw * (0.04 + j * 0.046), yh * 0.445, frontZ + 36 * u, 3.7 * u)
      for (let j = 0; j < 22; j++)
        p.box(
          s * (xw * 0.25 + j * 5.2 * u),
          yh * 0.47,
          frontZ + 37 * u,
          2.6 * u,
          23 * u,
          3 * u,
          black,
          'rubber',
          -0.4 * s,
        )
    }
    block(0, yh * 0.5, frontZ + 17 * u, 400 * u, 114 * u, 48 * u, 13 * u, trim)
    block(0, yh * 0.5, frontZ + 33 * u, 387 * u, 106 * u, 35 * u, 12 * u, rubber)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        light((s * 113 + i * 14 * s) * u, yh * 0.5 - 40 * u, frontZ + 51 * u, 9 * u, i === 2 ? amber : cyan)
    }
  }

  // Project native buttons onto the three physical displays using the same view as the cockpit.
  pose(yaw: number, pitch: number, shake: number) {
    const cam = this.camera
    cam.rotation.set(pitch + shake * 0.65, yaw + shake * 0.5, shake, 'YXZ')
    cam.updateMatrixWorld()
    const proj = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
    if (tv) {
      this.frustum.setFromProjectionMatrix(proj)
      for (const part of this.furniture) part.mesh.visible = this.frustum.intersectsBox(part.bounds)
    }
    const fromPixels = new T.Matrix4().makeScale(1, -1, 1)
    const toPixels = new T.Matrix4().makeScale(this.w / 2, -this.h / 2, 1)
    for (const p of this.panels) {
      p.anchor.updateWorldMatrix(true, false)
      const m = proj.clone().multiply(p.anchor.matrixWorld).multiply(fromPixels).premultiply(toPixels)
      const hidden =
        outside(m, p, this.w, this.h) || (p.anchor === this.overhead.touch && !this.overhead.root.visible)
      p.node.classList.toggle('behind', hidden)
      if (hidden) continue
      m.multiplyScalar(1 / m.elements[15])
      const e = m.elements
      e[2] = e[6] = e[14] = 0
      e[10] = 1
      const transform = 'matrix3d(' + e.join(',') + ')'
      if (p.node.style.transform !== transform) p.node.style.transform = transform
    }
  }
  dispose() {
    this.overhead.dispose()
    this.monitor.removeFromParent()
    disposeTree(this.shell)
  }
}
