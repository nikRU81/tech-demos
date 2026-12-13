import { tv } from '../../game/platform'
import { preparedMap } from '../prepared'
import { Mesh, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, type Group } from 'three'
import { clamp, randomStream } from '@/kit/math'
import { Structure } from '@/kit/structures'
import { canvasMap } from '../materials'

type Point = [number, number]
type Lot = [number, number, number, number]

const farms: Point[] = [
  [-89, -72],
  [85, -91],
  [-162, 18],
]
const sheds: Lot[] = [
  [-75, 75, 58, 29],
  [-142, 84, 44, 38],
  [104, -11, 42, 37],
  [158, -70, 36, 26],
  [138, 78, 54, 31],
  [-176, -103, 51, 23],
]
const steel = 0x899298
const grey = 0x515b62
const pale = 0xc7c7bf
const dark = 0x29353b
const oxide = 0xb26041
const pipe = 0x70969f
const width = 736

function expand(u: number) {
  const v = Math.abs(u)
  return (
    u * width * 0.5 +
    Math.sign(u) * (1200 * Math.max(0, (v - 0.6) / 0.4) ** 3 + 22000 * Math.max(0, (v - 0.9) * 10) ** 5)
  )
}

export function terrain(seed: number) {
  const random = randomStream(seed + 1780)
  const field = Float32Array.from({ length: 128 * 128 }, random)
  function noise(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y)
    const u = x - a,
      v = y - b
    const left = a & 127,
      right = (a + 1) & 127
    const top = (b & 127) * 128,
      bottom = ((b + 1) & 127) * 128
    return (
      ((1 - u) * field[top + left] + u * field[top + right]) * (1 - v) +
      ((1 - u) * field[bottom + left] + u * field[bottom + right]) * v -
      0.5
    )
  }
  function coast(x: number, z: number) {
    const shore = z + 294 + 108 * Math.sin(x / 950) + 33 * noise(x / 270, z / 270)
    const bay = 451 + 137 * Math.sin(x / 400) - z + 224 * noise(x / 320, z / 210)
    const tidal = Math.min(shore, bay) + 43 * noise(x / 69, z / 42) + 17 * noise(x / 24, z / 16)
    return Math.max(tidal, Math.min(255 - Math.abs(x), 169 - Math.abs(z)))
  }
  const plane = new PlaneGeometry(2, 2, 72, 72).rotateX(-Math.PI / 2)
  const pos = plane.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = expand(pos.getX(i)),
      z = expand(pos.getZ(i))
    const edge = Math.max(Math.abs(x) - 210, Math.abs(z) - 128)
    const dune = 2.1 + 4.5 * noise(x / 33, z / 27) + 2 * noise(x / 14, z / 11)
    const y = Math.min(dune, Math.max(-2.5, 0.22 * coast(x, z) - 2.5))
    pos.setXYZ(i, x, y * clamp(edge / 45, 0, 1) - (x * x + z * z) / 12742000, z)
  }
  plane.computeVertexNormals()
  const map =
    preparedMap('coast') ??
    canvasMap(1024, 1024, (ctx) => {
      const size = 384
      const base = document.createElement('canvas')
      base.width = base.height = size
      const paint = base.getContext('2d')!
      const image = paint.createImageData(size, size)
      const coords = Float32Array.from({ length: size }, (_, i) => expand((2 * i + 1) / size - 1))
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          const x = coords[col],
            z = coords[row]
          const dist = coast(x, z)
          const grain = 28 * noise(x / 13, z / 8) + 23 * (random() - 0.5)
          const p = (row * size + col) * 4
          if (dist < 0) {
            const surf = 112 * Math.max(0, 1 + dist / 6)
            const shallow = Math.max(0, 1 + dist / 185) + 0.11 * noise(x / 71, z / 28)
            const foam = surf + grain * 0.39
            image.data[p] = 24 + 23 * shallow + foam
            image.data[p + 1] = 71 + 76 * shallow + foam
            image.data[p + 2] = 95 + 56 * shallow + foam
          } else {
            const sand = clamp(1.38 - dist / 55 + noise(x / 66, z / 40) * 0.56, 0, 1)
            const grass = grain + 87 * noise(x / 43, z / 30) + 33 * noise(x / 141, z / 115)
            image.data[p] = 93 + grass + 113 * sand
            image.data[p + 1] = 97 + 0.74 * grass + 85 * sand
            image.data[p + 2] = 60 + 0.46 * grass + 77 * sand
          }
          image.data[p + 3] = 255
        }
      }
      paint.putImageData(image, 0, 0)
      ctx.drawImage(base, 0, 0, 1024, 1024)
      ctx.translate(512, 512)
      ctx.scale(1024 / width, 1024 / width)
      const lots: Lot[] = [[0, -11, 106, 87]]
      for (const [x, z] of farms) lots.push([x, z, 67, 61])
      for (const [x, z, w, d] of sheds) lots.push([x, z, w + 15, d + 14])
      for (const [x, z, w, d] of lots) {
        const l = x - w / 2,
          t = z - d / 2
        ctx.fillStyle = '#7a725f'
        ctx.fillRect(l - 3, t - 3, w + 6, d + 6)
        ctx.fillStyle = '#554f47'
        ctx.fillRect(l, t, w, d)
        for (let i = 0; i < w; i += 5) {
          for (let j = 0; j < d; j += 6) {
            const n = Math.round(125 + 27 * random())
            ctx.fillStyle = 'rgb(' + n + ',' + (n - 5) + ',' + (n - 12) + ')'
            ctx.fillRect(l + i, t + j, Math.min(4.84, w - i), Math.min(5.8, d - j))
          }
        }
        ctx.strokeStyle = '#d2c49c'
        ctx.lineWidth = 0.44
        ctx.strokeRect(l + 2, t + 2, w - 4, d - 4)
      }
      const roads: Point[][] = [
        [
          [-361, 69],
          [-238, 68],
          [-196, 37],
          [166, 37],
          [197, 26],
          [260, 13],
          [363, 18],
        ],
        [
          [-36, 37],
          [-36, -104],
          [-63, -129],
          [-203, -129],
          [-223, -104],
          [-223, 47],
        ],
        [
          [59, 37],
          [59, -37],
          [78, -51],
          [134, -51],
          [146, -36],
          [146, 37],
        ],
        [
          [-113, 37],
          [-126, 23],
          [-126, -68],
          [-150, -84],
          [-199, -84],
          [-223, -68],
        ],
        [
          [-191, 37],
          [-191, 108],
          [-177, 121],
          [-28, 121],
          [-11, 101],
          [-11, 37],
        ],
        [
          [87, 37],
          [87, 103],
          [100, 119],
          [173, 119],
          [187, 106],
          [187, 32],
        ],
      ]
      ctx.lineJoin = 'round'
      for (const path of roads) {
        ctx.beginPath()
        for (const [x, z] of path) ctx.lineTo(x, z)
        for (const [stroke, color] of [
          [13, '#978c71'],
          [10, '#47494a'],
          [8.8, '#b7af98'],
          [8.1, '#545453'],
        ] as const) {
          ctx.strokeStyle = color
          ctx.lineWidth = stroke
          ctx.stroke()
        }
        ctx.setLineDash([4, 5])
        ctx.strokeStyle = '#efe1a2'
        ctx.lineWidth = 0.42
        ctx.stroke()
        ctx.setLineDash([])
      }
      for (const [x, z, w, d] of sheds) {
        ctx.fillStyle = 'rgba(20,24,26,.48)'
        ctx.fillRect(x - w / 2 - 6, z - d / 2 - 5, w + 7, d + 6)
      }
      ctx.fillStyle = 'rgba(22,24,24,.43)'
      ctx.fillRect(-12, -41, 23, 22)
      for (const [u, v] of farms) {
        for (let i = 0; i < 8; i++) {
          const x = u - 21 + (i % 4) * 14,
            z = v + (i < 4 ? -10 : 9)
          ctx.beginPath()
          ctx.ellipse(x - 4.2, z - 3, 11.7, 6, 0.61, 0, 2 * Math.PI)
          ctx.fill()
        }
      }
      for (let i = 0; i < 5200; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(30,23,17,.16)' : 'rgba(222,208,177,.2)'
        ctx.fillRect((random() - 0.5) * 470, (random() - 0.5) * 300, 0.6 + random() * 2, 0.83)
      }
    })
  map.anisotropy = 2
  const earth = new Mesh(
    plane,
    tv ? new MeshBasicMaterial({ map }) : new MeshStandardMaterial({ map, roughness: 0.98 }),
  )
  earth.material.transparent = true
  earth.material.depthWrite = false
  earth.renderOrder = -2
  earth.material.onBeforeCompile = (shader) => {
    if (tv) {
      shader.vertexShader =
        'varying float viewRange;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nviewRange=length(mvPosition.xyz);',
        )
      shader.fragmentShader =
        'varying float viewRange;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          'diffuseColor.a *= 1.0-smoothstep(470.0,4200.0,viewRange);\n#include <opaque_fragment>',
        )
      return
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a *= 1.0-smoothstep(470.0,4200.0,length(vViewPosition));\n#include <opaque_fragment>',
    )
  }
  earth.name = 'Boca Chica'
  return earth
}

export function texasCoast(root: Group, fixed: Structure, seed: number) {
  root.add(terrain(seed))
  const random = randomStream(seed + 1039)
  const tanks = new Structure()
  for (const [cx, cz] of farms) {
    fixed.box([cx, 0.31, cz], [60, 0.76, 48], grey)
    fixed.box([cx, 0.73, cz], [59, 0.19, 47], 0xada69a)
    for (let i = 0; i < 8; i++) {
      const x = cx - 21 + (i % 4) * 14,
        z = cz + (i < 4 ? -10 : 9)
      const h = (i < 4 ? 21 : 12) + random() * 7
      const r = 4.8 + random() * 0.82
      tanks.cylinder([x, h / 2, z], r, h, i % 3 ? 0xe3dfd4 : 0xb4bfc2)
      tanks.cylinder([x, 2, z], r + 0.26, 3.5, grey)
      tanks.cylinder([x, h - 0.91, z], r + 0.23, 1.28, i % 3 ? steel : oxide)
      tanks.cylinder([x, h + 0.21, z], r * 0.96, 0.47, pale)
      tanks.cylinder([x, h + 0.81, z], r * 0.74, 0.82, 0xe6e3d7)
      tanks.cylinder([x, h + 1.48, z], r * 0.29, 0.63, steel)
      for (const k of [0.37, 0.73]) tanks.cylinder([x, h * k, z], r + 0.09, 0.28, steel)
      fixed.cylinder([x, h * 0.5, z + r], 0.28, h + 0.87, steel)
      fixed.box([x + 0.81, h * 0.5, z + r], [0.42, h + 0.83, 0.36], pipe)
      fixed.span([x, 3.1, z + r], [x, 3.1, z + r + 2.7], 0.56, steel, true)
    }
    for (let j = 0; j < 3; j++) {
      fixed.span(
        [cx - 28, 3.1 + j * 0.67, cz + 17],
        [cx + 28, 3.1 + j * 0.67, cz + 17],
        0.59,
        j === 2 ? oxide : steel,
        true,
      )
    }
    for (let i = -2; i <= 2; i++) fixed.box([cx + 12 * i, 2, cz + 17], [0.55, 3.5, 1.3], dark)
  }
  tanks.build(root, 0.21, 0.68, false, 14)
  for (let i = 0; i < 4; i++) {
    const x = 11.8 + i,
      z = -73 - i,
      color = [steel, pipe, oxide, pale][i]
    fixed.span([x, 5.6, -8], [x, 5.6, z], 0.72, color, true)
    fixed.span([x, 5.6, z], [68, 5.6, z], 0.72, color, true)
    fixed.span([x, 5.6, -8], [7.1, 11, -5.1], 0.72, color, true)
  }
  for (let i = 0; i < 6; i++) {
    const x = 17 + 8 * i,
      z = -12 - 11 * i
    fixed.box([13.3, 5, z], [5.4, 0.52, 0.98], dark)
    fixed.box([13.3, 2.46, z], [1.39, 4.94, 0.89], steel)
    fixed.box([x, 5, -74.5], [0.97, 0.52, 5.4], dark)
    fixed.box([x, 2.46, -74.5], [0.89, 4.94, 1.4], steel)
  }
  for (const [x, z, w, d] of sheds) {
    const h = 9 + 9 * random()
    fixed.box([x, h / 2, z], [w, h, d], random() > 0.5 ? 0x8a867d : 0x70777c)
    fixed.box([x, h, z], [w + 1, 0.55, d + 1], pale)
    fixed.box([x, 0.86, z], [w + 0.74, 1.74, d + 0.74], grey)
    for (const side of [-1, 1]) {
      const u = x + side * w * 0.22,
        face = z + d / 2
      fixed.box([u, h * 0.35, face], [w * 0.29, h * 0.7, 0.88], dark)
      fixed.box([u, h * 0.33, face + 0.53], [w * 0.26, h * 0.65, 0.29], grey)
      fixed.box([u, h * 0.73, face + 0.94], [w * 0.31, 0.52, 2.1], oxide)
      fixed.box([u, h + 0.67, z], [4.51, 0.83, d * 0.57], steel)
      fixed.box([u, h + 1.15, z], [4.16, 0.2, d * 0.52], pipe)
      fixed.box([x + (side * w) / 2, h * 0.78, z], [0.26, 1.9, d - 2], dark)
      for (let i = -3; i <= 3; i++) {
        fixed.box([x + (side * w) / 2, h / 2, z + (i * d) / 7], [0.66, h, 0.42], steel)
        fixed.box([u, h * 0.33 + i * 0.08 * h, face + 0.74], [w * 0.26, 0.19, 0.18], steel)
      }
    }
  }
  for (const [x, z] of [
    [-44, -17],
    [45, -43],
    [110, -121],
    [-129, 8],
  ]) {
    fixed.cylinder([x, 17, z], 0.32, 34, steel)
    fixed.cylinder([x, 1.45, z], 1.31, 3, grey)
    fixed.box([x, 34, z], [5.9, 2.4, 0.81], dark)
    for (let i = -2; i <= 2; i++) fixed.box([x + i * 1.09, 34, z + 0.46], [0.94, 1.82, 0.23], 0xfff0cc)
    for (const side of [-1, 1]) fixed.span([x, 30, z], [x + side * 2.67, 33, z], 0.19, steel)
  }
}
