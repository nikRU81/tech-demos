import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { canvasMap, Parts } from './materials'
import { makeSeat } from './seat'

const steel = '#73798b',
  graphite = '#161923',
  strap = '#2d303c',
  amber = '#eda357'
const led = '#effffc'
const p = Math.PI
const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

function sticker(
  g: T.Group,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  inverse = false,
) {
  const img = canvasMap(1024, 180, (c) => {
    c.fillStyle = inverse ? '#dce4ef' : '#18232d'
    c.font = '700 103px monospace'
    c.textAlign = 'center'
    c.fillText(text, 512, 117, 976)
  })
  const decal = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: img, transparent: true }),
  )
  decal.position.set(x, y, z)
  g.add(decal)
}
function box(
  m: Parts,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r: number,
  c: string,
  lit = false,
) {
  m.add(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, lit ? 'lamp' : 'rubber')
}
function hatch(m: Parts, x: number, y: number, z: number, r: number, clr: string) {
  for (const [k, d, color] of [
    [1.14, 0.033, clr],
    [1.06, 0.021, steel],
    [1, 0.035, graphite],
    [0.96, 0.008, '#0e111a'],
  ] as const) {
    m.add(new T.TorusGeometry(r * k, d, 8, 56), color, x, y, z + 0.03, 'rubber')
  }
  for (let i = 0; i < 16; i++) {
    const a = (2 * p * i) / 16,
      rad = r * 1.065
    m.add(
      new T.CylinderGeometry(0.008, 0.01, 0.009, 8),
      graphite,
      x + rad * Math.sin(a),
      y + rad * Math.cos(a),
      z + 0.05,
      'metal',
      p / 2,
    )
  }
}
function lightbar(m: Parts, x: number, y: number, z: number, w: number, vertical = false) {
  const a = vertical ? p * 0.5 : 0
  m.add(new RoundedBoxGeometry(w, 0.071, 0.058, 2, 0.024), graphite, x, y, z, 'rubber', 0, 0, a)
  m.add(new RoundedBoxGeometry(w - 0.048, 0.033, 0.016, 2, 0.008), led, x, y, z + 0.033, 'lamp', 0, 0, a)
}
function grab(m: Parts, x: number, y: number, z: number, len: number, clr = graphite) {
  const half = len * 0.5
  m.rod(point(x - half, y, z + 0.077), point(x + half, y, z + 0.077), 0.017, clr, 'rubber')
  for (const s of [-1, 1]) {
    const px = x + s * half
    m.rod(point(px - 0.03 * s, y, z), point(px, y, z + 0.077), 0.014, steel)
    m.add(new T.SphereGeometry(0.017, 12, 8), clr, px, y, z + 0.077)
    box(m, px - 0.03 * s, y, z, 0.076, 0.056, 0.04, 0.013, strap)
  }
}
function curvedSlot(color: string, parent: T.Group, sign: number, width: number, front: string) {
  const part = new T.Group()
  part.position.set(sign * width, 0, 1.04)
  part.rotation.y = (-sign * p) / 2
  parent.add(part)
  const m = new Parts(),
    x = -sign * 0.31,
    r = 0.297,
    y = 0.021
  const side = new T.Shape()
  side.moveTo(-1.6, -1.16)
  side.lineTo(1.6, -1.16)
  side.lineTo(1.6, 0.79)
  side.lineTo(-1.6, 0.79)
  side.closePath()
  const window = new T.Path()
  window.absarc(x, y, r, 0, 2 * p, false)
  side.holes.push(window)
  m.add(
    new T.ExtrudeGeometry(side, { depth: 0.038, curveSegments: 56, bevelEnabled: false }),
    color,
    0,
    0,
    -0.038,
    'rubber',
  )
  hatch(m, x, y, 0, r, front)
  grab(m, x, y - 0.417, 0.012, 0.38)
  sticker(part, sign === 1 ? 'STARBOARD   02' : 'PORT   01', x, y - 0.53, 0.01, 0.275, 0.046)
  for (const s of [-1, 1]) {
    const xx = x + s * 0.48
    box(m, xx, 0, 0.0, 0.043, 1.57, 0.038, 0.014, steel)
    box(m, xx, 0, 0.017, 0.024, 1.57, 0.029, 0.012, '#393c4d')
    for (let i = 0; i < 6; i++) box(m, xx, -0.59 + i * 0.222, 0.038, 0.036, 0.034, 0.018, 0.006, graphite)
  }
  for (let j = 0; j < 2; j++) {
    const dx = (0.49 + j * 0.67) * sign
    box(m, dx, -0.1, 0.023, 0.618, 1.38, 0.066, 0.04, steel)
    box(m, dx, -0.1, 0.058, 0.595, 1.355, 0.067, 0.039, front)
    for (let i = 0; i < 3; i++) {
      const by = 0.32 - i * 0.442
      box(m, dx, by, 0.114, 0.535, 0.385, 0.093, 0.05, color)
      box(m, dx, by, 0.164, 0.5, 0.296, 0.029, 0.022, front)
      box(m, dx, by, 0.197, 0.55, 0.036, 0.026, 0.008, strap)
      box(m, dx, by, 0.217, 0.078, 0.062, 0.025, 0.01, steel)
      box(m, dx, by, 0.235, 0.05, 0.032, 0.016, 0.006, graphite)
      box(m, dx + 0.015, by, 0.243, 0.012, 0.029, 0.006, 0.003, amber)
    }
  }
  lightbar(m, x, 0.46, 0, 0.614)
  box(m, -sign * 1.026, -0.09, 0.046, 0.342, 1.32, 0.128, 0.03, front)
  box(m, -sign * 1.026, -0.082, 0.114, 0.287, 0.82, 0.039, 0.022, graphite)
  for (let i = 0; i < 14; i++) {
    const py = 0.234 - 0.049 * i
    box(m, -sign * 1.014, py, 0.142, 0.16, 0.031, 0.018, 0.006, strap)
    m.box(-sign * 1.134, py, 0.144, 0.024, 0.009, 0.009, i % 3 ? '#5fedff' : amber, 'lit')
    for (let j = 0; j < 4; j++) m.box(-sign * (0.962 + 0.034 * j), py, 0.153, 0.015, 0.003, 0.008, steel)
  }
  sticker(part, 'AUX  /  ' + (sign === 1 ? '2' : '1'), -sign * 1.026, 0.298, 0.137, 0.17, 0.036, true)
  m.assemble(part)
}

export function buildInterior(parent: T.Object3D, w: number, h: number, day: boolean) {
  const interior = new T.Group()
  const width = Math.max(1.155, (0.54 * w) / h)
  const shell = day ? '#c3c4d2' : '#515366'
  const face = day ? '#e1e2e4' : '#888b9c'
  interior.scale.setScalar(h)
  parent.add(interior)
  for (const s of [-1, 1]) curvedSlot(shell, interior, s, width, face)
  const back = new T.Group()
  back.position.z = 2.42
  back.rotation.y = Math.PI
  interior.add(back)
  const wall = new Parts()
  box(wall, 0, -0.2, 0, 2 * width + 0.45, 2, 0.12, 0.04, shell)
  for (const s of [-1, 1]) {
    box(wall, s * (width + 0.46) * 0.5, -0.21, 0.076, width - 0.5, 1.8, 0.12, 0.041, face)
    lightbar(wall, s * 0.543, 0.056, 0.142, 0.84, true)
    for (let j = 0; j < 8; j++) wall.box(s * 0.75, 0.42 - j * 0.024, 0.151, 0.208, 0.011, 0.036, graphite)
    box(wall, s * 0.759, 0.055, 0.137, 0.28, 0.272, 0.034, 0.017, graphite)
    box(wall, s * 0.759, 0.055, 0.161, 0.236, 0.234, 0.026, 0.008, steel)
    for (const sy of [-1, 1])
      box(wall, s * 0.759, 0.06 + 0.05 * sy, 0.179, 0.159, 0.023, 0.011, 0.004, graphite)
    grab(wall, s * 0.76, -0.22, 0.14, 0.322)
  }
  const r = 0.374
  hatch(wall, 0, 0.069, 0.094, r, face)
  wall.add(new T.CylinderGeometry(r * 0.93, r * 0.93, 0.039, 56), face, 0, 0.069, 0.095, 'rubber', p / 2)
  wall.add(new T.TorusGeometry(0.119, 0.013, 8, 36), steel, 0, 0.066, 0.147)
  for (let i = 0; i < 4; i++) {
    const a = p * 0.5 * i + 0.66
    wall.rod(
      point(0, 0.066, 0.15),
      point(0.124 * Math.cos(a), 0.066 + 0.124 * Math.sin(a), 0.15),
      0.012,
      strap,
    )
  }
  wall.add(new T.CylinderGeometry(0.035, 0.035, 0.041, 16), amber, 0, 0.066, 0.147, 'rubber', p / 2)
  lightbar(wall, 0, 0.585, 0.06, 0.697)
  sticker(back, 'CABIN  /  01', 0, 0.318, 0.124, 0.297, 0.058)
  wall.assemble(back)

  const roof = new Parts()
  box(roof, 0, 0.79, 1, 2 * width + 0.08, 0.176, 3.54, 0.06, face)
  box(roof, 0, -1.16, 1, 2 * width + 0.1, 0.134, 3.38, 0.034, strap)
  for (const s of [-1, 1]) {
    const section = new T.Group()
    interior.add(section)
    section.position.set(s * (width - 0.117), 0.601, 1.06)
    section.rotation.z = (-s * p) / 4
    const border = new Parts()
    box(border, 0, 0, 0, 0.49, 0.108, 2.795, 0.033, shell)
    box(border, 0, -0.049, 0, 0.46, 0.033, 2.789, 0.013, graphite)
    box(border, 0, -0.062, 0, 0.4, 0.049, 2.77, 0.013, face)
    for (let i = 0; i < 6; i++)
      box(border, 0.13 * s, -0.09, i * 0.459 - 1.153, 0.024, 0.02, 0.359, 0.009, led, true)
    border.assemble(section)
    box(roof, s * 0.352, 0.67, 1, 0.053, 0.141, 3.12, 0.016, steel)
    box(roof, s * 0.352, 0.612, 1, 0.052, 0.045, 3.1, 0.016, graphite)
    box(roof, s * 0.647, 0.648, 1, 0.45, 0.133, 2.669, 0.045, shell)
    for (let i = 0; i < 9; i++) {
      box(roof, s * 0.63, 0.562, 0.023 + 0.319 * i, 0.42, 0.056, 0.272, 0.026, face)
      box(roof, s * 0.63, 0.533, 0.023 + 0.319 * i, 0.31, 0.012, 0.02, 0.006, steel)
    }
    for (let i = 0; i < 5; i++)
      box(roof, s * 0.32, -1.07, 0.204 + i * 0.456, 0.141, 0.064, 0.43, 0.018, steel)
  }
  for (let i = 0; i < 5; i++) {
    const z = 0.126 + i * 0.462
    box(roof, 0, 0.637, z, 0.627, 0.142, 0.423, 0.034, graphite)
    box(roof, 0, 0.566, z, 0.574, 0.033, 0.37, 0.017, strap)
    box(roof, 0, 0.54, z, 0.506, 0.018, 0.062, 0.006, led, true)
    for (let j = 0; j < 12; j++) roof.box(-0.219 + j * 0.039, 0.541, z + 0.116, 0.017, 0.014, 0.078, steel)
  }
  roof.assemble(interior)
  const seat = makeSeat()
  for (const s of [-1, 1]) {
    const side = seat.clone()
    side.position.set(s * 0.722, -1.088, 1.12)
    side.rotation.y = s * 0.148
    interior.add(side)
    const rear = seat.clone()
    rear.position.set(s * 0.348, -1.07, 1.838)
    rear.rotation.y = -s * 0.065
    interior.add(rear)
  }
  // The head camera is just forward of the central headrest.
  const cushion = new Parts()
  box(cushion, 0, -0.78, 1, 0.65, 0.14, 0.82, 0.065, graphite)
  for (const s of [-1, 1]) {
    box(cushion, s * 0.17, -0.573, 0.756, 0.267, 0.287, 0.656, 0.11, face)
    box(cushion, s * 0.17, -0.574, 0.68, 0.276, 0.297, 0.09, 0.032, strap)
    box(cushion, s * 0.17, -0.6, 0.519, 0.258, 0.278, 0.215, 0.099, face)
    box(cushion, s * 0.17, -0.807, 0.501, 0.204, 0.48, 0.256, 0.068, face)
    box(cushion, s * 0.17, -1.001, 0.431, 0.198, 0.16, 0.353, 0.059, graphite)
    box(cushion, s * 0.165, -0.438, 0.962, 0.293, 0.035, 0.084, 0.013, graphite)
    box(cushion, s * 0.349, -0.478, 0.892, 0.093, 0.092, 0.402, 0.031, strap)
    box(cushion, s * 0.349, -0.442, 0.793, 0.087, 0.052, 0.178, 0.017, graphite)
    box(cushion, s * 0.349, -0.415, 0.796, 0.045, 0.009, 0.124, 0.004, '#090e15')
  }
  cushion.assemble(interior)
  addKneeBoard(interior)
}

function addKneeBoard(parent: T.Group) {
  const panel = new Parts()
  for (const sign of [-1, 1]) {
    const x = sign * 0.17
    box(panel, x, -0.43, 0.687, 0.266, 0.017, 0.108, 0.008, strap)
    for (const sign of [-1, 1]) {
      const edgeX = x + sign * 0.118
      box(panel, edgeX, -0.416, 0.685, 0.014, 0.025, 0.113, 0.005, graphite)
      for (let j = 0; j < 4; j++)
        box(panel, edgeX, -0.402, 0.65 + 0.022 * j, 0.014, 0.005, 0.006, 0.002, steel)
    }
    box(panel, x, -0.42, 0.687, 0.105, 0.017, 0.084, 0.008, steel)
    box(panel, x, -0.414, 0.687, 0.09, 0.021, 0.063, 0.006, graphite)
    box(panel, x, -0.401, 0.687, 0.066, 0.007, 0.041, 0.002, '#b65143')
    for (const dir of [-1, 1]) {
      box(panel, x, -0.415, 0.962 + dir * 0.028, 0.263, 0.012, 0.002, 0.001, steel)
      box(panel, x + dir * 0.11, -0.423, 0.84, 0.005, 0.006, 0.132, 0.002, steel)
    }
  }
  // Lap buckle and straps converge at the centre of the seat.
  box(panel, 0, -0.416, 1.076, 0.64, 0.029, 0.099, 0.009, strap)
  for (const s of [-1, 1]) {
    box(panel, 0.092 * s, -0.402, 1.076, 0.125, 0.023, 0.08, 0.008, steel)
    for (const z of [1.035, 1.117]) box(panel, 0.214 * s, -0.4, z, 0.213, 0.002, 0.003, 0.001, '#979da9')
    box(panel, 0.12 * s, -0.389, 1.076, 0.019, 0.008, 0.062, 0.002, graphite)
  }
  for (const [r, y, c] of [
    [0.075, -0.402, graphite],
    [0.067, -0.387, steel],
    [0.057, -0.378, strap],
    [0.041, -0.372, '#b34a3b'],
  ] as const)
    panel.add(new T.CylinderGeometry(r, r, 0.017, 28), c, 0, y, 1.076, 'rubber')
  box(panel, 0, -0.36, 1.076, 0.049, 0.008, 0.012, 0.004, '#e1e3e7')
  box(panel, -0.17, -0.41, 0.84, 0.178, 0.026, 0.267, 0.009, graphite)
  box(panel, -0.17, -0.396, 0.84, 0.16, 0.01, 0.242, 0.003, steel)
  box(panel, -0.17, -0.391, 0.703, 0.109, 0.032, 0.018, 0.006, strap)
  const sheet = canvasMap(384, 576, (c) => {
    c.fillStyle = '#efece5'
    c.fillRect(0, 0, 384, 576)
    c.fillStyle = '#0b1930'
    c.fillRect(15, 18, 354, 56)
    c.fillStyle = '#ffffff'
    c.font = 'bold 30px monospace'
    c.textAlign = 'left'
    c.fillText('ORBITA  /  FLIGHT', 36, 55)
    c.fillStyle = '#141b2a'
    c.font = 'bold 21px monospace'
    c.fillText('ПАМЯТКА     01 / 01', 20, 114)
    c.font = 'bold 21px monospace'
    const items = [
      'W S  ТЯГА',
      'A D  НАКЛОН',
      'P    АВТОПИЛОТ',
      'B    ВОЗВРАТ СТУПЕНИ',
      'C    КАМЕРА',
      'M    КАРТА',
      'F    ФИКСАЦИЯ ВЗГЛЯДА',
      'R    К ПУЛЬТУ',
    ]
    items.forEach((v, i) => {
      const y = 159 + i * 47
      c.fillText(v, 23, y)
      c.fillStyle = '#414854'
      c.fillRect(18, y + 12, 345, 1)
    })
    c.fillStyle = '#bc4331'
    c.fillRect(18, 527, 344, 31)
    c.fillStyle = 'white'
    c.font = 'bold 19px monospace'
    c.fillText('ПРОБЕЛ   ПОДТВЕРЖДЕНИЕ', 45, 548)
  })
  const note = new T.Mesh(
    new T.PlaneGeometry(0.154, 0.235),
    new T.MeshStandardMaterial({ map: sheet, roughness: 0.7, emissiveMap: sheet, emissive: 0x555566 }),
  )
  note.rotation.x = -p / 2
  note.position.set(-0.17, -0.389, 0.84)
  parent.add(note)
  panel.add(new T.CylinderGeometry(0.087, 0.091, 0.012, 54), strap, 0.17, -0.424, 0.848, 'rubber')
  const emblem = canvasMap(384, 384, (c) => {
    c.fillStyle = '#14223d'
    c.fillRect(0, 0, 384, 384)
    c.lineWidth = 7
    c.strokeStyle = '#e6dfbb'
    c.beginPath()
    c.arc(192, 192, 179, 0, 2 * p)
    c.stroke()
    c.save()
    c.beginPath()
    c.arc(192, 192, 110, 0, 2 * p)
    c.clip()
    const colors = c.createLinearGradient(0, 78, 0, 304)
    colors.addColorStop(0, '#ffb25d')
    colors.addColorStop(1, '#da477a')
    c.fillStyle = colors
    c.fillRect(0, 0, 384, 384)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = '#0f1f3b'
      c.fillRect(60, 185 + i * 21, 257, i * 2.35)
    }
    c.restore()
    c.strokeStyle = '#6beae9'
    c.lineWidth = 8
    c.beginPath()
    c.moveTo(40, 255)
    c.bezierCurveTo(56, 300, 335, 118, 323, 119)
    c.stroke()
    c.fillStyle = '#fff9de'
    c.font = 'bold 29px monospace'
    c.textAlign = 'center'
    c.fillText('ОРБИТА', 192, 60)
    c.fillText('✦  ✦  ✦', 192, 346)
  })
  const patch = new T.Mesh(
    new T.CircleGeometry(0.084, 54),
    new T.MeshStandardMaterial({ map: emblem, roughness: 0.8, emissiveMap: emblem, emissive: 0x777777 }),
  )
  patch.rotation.x = -p / 2
  patch.position.set(0.17, -0.414, 0.848)
  parent.add(patch)
  panel.assemble(parent)
}
