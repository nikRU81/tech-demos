import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Parts, randomSeed } from './materials'

type Point = [x: number, y: number, z: number]
type Section = [height: number, halfWidth: number, front: number, back: number, wrap?: number]

const pearl = '#ecebf0'
const edge = '#8f949f'
const carbon = '#171a24'
const cloth = '#343845'
const alloy = '#acb5bf'
const orange = '#fd6736'
const ice = '#65dcd7'

// Each section is a rounded rectangle. Its sides can sweep forward around the occupant.
function mould(rings: Section[]) {
  const vertices: number[] = [],
    indices: number[] = []
  const sides = 32
  const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.52
  rings.forEach(([y, width, front, back, wrap = 0], row) => {
    for (let i = 0; i < sides; i++) {
      const theta = (i * 2 * Math.PI) / sides
      const x = round(Math.cos(theta)),
        z = round(Math.sin(theta))
      vertices.push(width * x, y, (front + back + (back - front) * z) / 2 - wrap * x ** 4)
      const a = row * sides + i,
        b = row * sides + ((i + 1) % sides)
      if (row) indices.push(a - sides, a, b - sides, b - sides, a, b)
    }
  })
  const last = (rings.length - 1) * sides
  for (let i = 1; i < sides - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function braid(p: Parts, coords: Point[], width: number, lap = false) {
  const path = new T.CatmullRomCurve3(coords.map((v) => new T.Vector3(...v)))
  const points: number[] = [],
    triangles: number[] = []
  const seams: [T.Vector3[], T.Vector3[]] = [[], []]
  for (let i = 0; i <= 24; i++) {
    const midpoint = path.getPoint(i / 24),
      tangent = path.getTangent(i / 24)
    const across = lap ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)
    across.addScaledVector(tangent, -across.dot(tangent)).normalize()
    const normal = tangent.clone().cross(across)
    if (normal.z > 0) normal.negate()
    for (const [w, d] of [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const v = midpoint
        .clone()
        .addScaledVector(across, (w * width) / 2)
        .addScaledVector(normal, d * 0.003)
      points.push(v.x, v.y, v.z)
      if (d > 0) seams[w < 0 ? 0 : 1].push(v.addScaledVector(across, -w * 0.003))
    }
    if (i > 0)
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j,
          b = i * 4 + ((j + 1) % 4)
        triangles.push(a - 4, a, b - 4, b - 4, a, b)
      }
  }
  const web = new T.BufferGeometry()
  web.setIndex(triangles)
  web.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  web.computeVertexNormals()
  p.add(web, '#171c27', 0, 0, 0, 'web')
  for (const seam of seams) {
    p.add(new T.TubeGeometry(new T.CatmullRomCurve3(seam), 24, 0.0008, 4), '#9ba0a9', 0, 0, 0, 'fabric')
  }
}

function wovenFabric(geometry: T.BufferGeometry, material: T.MeshStandardMaterial) {
  const size = 128,
    seed = randomSeed(730)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const pixel = (x + y * size) * 4
      const value = 155 + seed() * 54 + ((x + 2 * y) % 4 < 2 ? 36 : 0)
      data.set([value, value, value, 255], pixel)
    }
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  const coords = geometry.getAttribute('position')
  const uv = new T.BufferAttribute(new Float32Array(coords.count * 2), 2)
  for (let i = 0; i < coords.count; i++) {
    uv.setXY(i, coords.getX(i) * 8 + coords.getZ(i) * 3, (coords.getY(i) + coords.getZ(i)) * 8)
  }
  geometry.setAttribute('uv', uv)
  material.map = tex
  material.bumpMap = tex
  material.bumpScale = 0.0006
  material.roughness = 0.91
  material.metalness = 0.025
}

/** Empty cabin seat in metres, origin on the deck below the seat pan, facing -Z. */
export function makeSeat(): T.Group {
  const seat = new T.Group()
  seat.name = 'Кресло экипажа'
  const p = new Parts()
  const pad = (at: Point, size: Point, r: number, c: string, finish = 'rubber', roll = 0, pitch = 0) => {
    p.add(new RoundedBoxGeometry(...size, 2, r), c, ...at, finish, pitch, 0, roll)
  }
  const rail = (points: Point[], r: number, c: string, finish = 'metal') => {
    const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
    p.add(new T.TubeGeometry(curve, 24, r, 7), c, 0, 0, 0, finish)
  }
  const bolt = (x: number, y: number, z: number, r = 0.008) => {
    const sign = Math.sign(x)
    p.add(new T.CylinderGeometry(r * 1.35, r * 1.35, 0.004, 16), carbon, x, y, z, 'rubber', 0, 0, Math.PI / 2)
    p.add(new T.CylinderGeometry(r, r, 0.006, 12), alloy, x + sign * 0.003, y, z, 'metal', 0, 0, Math.PI / 2)
    p.add(
      new T.CylinderGeometry(r * 0.44, r * 0.44, 0.003, 6),
      carbon,
      x + sign * 0.006,
      y,
      z,
      'metal',
      0,
      0,
      Math.PI / 2,
    )
  }

  // Head, shoulder and lumbar supports share the inclined shell's coordinate system.
  p.add(
    mould([
      [-0.064, 0.219, -0.03, 0.057, 0.058],
      [-0.021, 0.267, -0.013, 0.11, 0.07],
      [0.138, 0.275, -0.004, 0.113, 0.067],
      [0.314, 0.254, 0.008, 0.102, 0.049],
      [0.484, 0.287, 0.009, 0.101, 0.055],
      [0.556, 0.292, 0.012, 0.099, 0.063],
      [0.592, 0.283, 0.01, 0.095, 0.064],
      [0.674, 0.216, 0.001, 0.083, 0.061],
      [0.704, 0.207, 0.0, 0.08, 0.062],
      [0.855, 0.2, 0.004, 0.076, 0.087],
      [0.9, 0.186, 0.004, 0.063, 0.078],
      [0.929, 0.142, 0.004, 0.054, 0.041],
      [0.939, 0.113, 0.016, 0.041, 0.016],
    ]),
    pearl,
    0,
    0,
    0,
    'shell',
  )
  p.add(
    mould([
      [0, 0.16, -0.02, 0.04],
      [0.045, 0.24, -0.054, 0.02, 0.036],
      [0.142, 0.249, -0.066, 0.022, 0.042],
      [0.32, 0.229, -0.045, 0.02, 0.035],
      [0.494, 0.262, -0.044, 0.025, 0.048],
      [0.547, 0.267, -0.049, 0.021, 0.047],
      [0.625, 0.205, -0.041, 0.024, 0.021],
      [0.662, 0.165, -0.026, 0.018],
    ]),
    carbon,
    0,
    0,
    0,
    'rubber',
  )
  for (const [y, h, z, w] of [
    [0.107, 0.145, -0.057, 0.349],
    [0.245, 0.124, -0.056, 0.34],
    [0.393, 0.157, -0.043, 0.356],
    [0.51, 0.062, -0.045, 0.375],
  ]) {
    pad([0, y, z], [w, h, 0.075], 0.031, cloth, 'fabric')
  }
  pad([0, 0.746, -0.021], [0.345, 0.33, 0.088], 0.043, carbon)
  p.add(
    mould([
      [0.652, 0.112, -0.046, 0.007],
      [0.669, 0.137, -0.078, 0.005, 0.009],
      [0.724, 0.144, -0.088, 0.009, 0.011],
      [0.837, 0.138, -0.089, 0.012, 0.018],
      [0.879, 0.128, -0.073, 0.01, 0.012],
      [0.897, 0.112, -0.045, 0.005],
    ]),
    '#393d48',
    0,
    0,
    0,
    'fabric',
  )
  // Embroidered orbital patch.
  p.add(new T.TorusGeometry(0.026, 0.0023, 6, 36), '#a2aab7', 0, 0.806, -0.094, 'fabric')
  p.add(
    new T.TorusGeometry(0.04, 0.002, 6, 36).scale(1, 0.24, 1),
    ice,
    0,
    0.806,
    -0.096,
    'fabric',
    0,
    0,
    -0.38,
  )

  // Recesses, ribs and cable cover on the exposed reverse of the backrest.
  pad([0, 0.326, 0.104], [0.297, 0.54, 0.017], 0.008, edge, 'shell')
  pad([0, 0.325, 0.115], [0.276, 0.516, 0.02], 0.01, carbon)
  pad([0, 0.327, 0.122], [0.246, 0.474, 0.024], 0.012, '#393c44', 'shell')
  for (let i = 0; i < 9; i++) pad([0, 0.338 + i * 0.021, 0.134], [0.174, 0.011, 0.006], 0.003, carbon)
  pad([0, 0.174, 0.133], [0.117, 0.068, 0.015], 0.007, '#171d26')
  for (let i = -1; i <= 1; i++) p.box(i * 0.025, 0.174, 0.144, 0.012, 0.029, 0.005, i === 0 ? orange : edge)
  pad([0, 0.268, 0.135], [0.164, 0.041, 0.005], 0.002, '#a4aaba')
  for (let n = 0; n < 27; n++)
    p.box((n - 13) * 0.0053, 0.268, 0.138, 0.0013 * (1 + (n % 3)), 0.025, 0.002, carbon)
  for (const s of [-1, 1]) {
    const x = (n: number) => n * s
    p.add(
      mould([
        [0.017, 0.037, -0.077, -0.012],
        [0.078, 0.054, -0.135, -0.013],
        [0.189, 0.048, -0.132, -0.013],
        [0.306, 0.036, -0.104, -0.021],
        [0.447, 0.038, -0.092, -0.018],
        [0.544, 0.047, -0.117, -0.019],
        [0.602, 0.038, -0.092, -0.019],
        [0.636, 0.014, -0.049, -0.022],
      ]),
      '#272c37',
      x(0.211),
      0,
      0,
      'fabric',
    )
    rail(
      [
        [x(0.196), 0.047, -0.111],
        [x(0.186), 0.13, -0.127],
        [x(0.188), 0.315, -0.102],
        [x(0.193), 0.458, -0.096],
        [x(0.195), 0.561, -0.114],
        [x(0.198), 0.61, -0.085],
      ],
      0.0022,
      '#9babb4',
    )
    pad([x(0.16), 0.774, -0.062], [0.068, 0.217, 0.132], 0.032, '#262b34', 'fabric', -s * 0.05)
    pad([x(0.185), 0.777, -0.052], [0.036, 0.227, 0.162], 0.018, pearl, 'shell', -s * 0.05)
    p.add(
      new T.CylinderGeometry(0.046, 0.046, 0.006, 32),
      carbon,
      x(0.204),
      0.8,
      -0.044,
      'rubber',
      0,
      0,
      Math.PI / 2,
    )
    bolt(x(0.207), 0.8, -0.044, 0.023)
    p.add(new T.TorusGeometry(0.037, 0.002, 7, 30), edge, x(0.207), 0.8, -0.044, 'metal', 0, Math.PI / 2)
    rail(
      [
        [x(0.274), 0.522, -0.052],
        [x(0.275), 0.554, -0.049],
        [x(0.26), 0.59, -0.046],
        [x(0.217), 0.63, -0.044],
      ],
      0.0045,
      ice,
    )
    rail(
      [
        [x(0.177), 0.056, 0.098],
        [x(0.174), 0.268, 0.099],
        [x(0.177), 0.486, 0.095],
        [x(0.16), 0.602, 0.086],
        [x(0.083), 0.722, 0.081],
        [x(0.082), 0.862, 0.075],
      ],
      0.0095,
      edge,
      'shell',
    )
    pad([x(0.177), 0.055, 0.1], [0.032, 0.04, 0.021], 0.006, carbon)
    pad([x(0.082), 0.853, 0.078], [0.034, 0.027, 0.02], 0.006, carbon)
    for (const y of [0.098, 0.548]) {
      p.add(new T.CylinderGeometry(0.009, 0.009, 0.006, 10), alloy, x(0.117), y, 0.135, 'metal', Math.PI / 2)
      p.add(new T.CylinderGeometry(0.004, 0.004, 0.004, 6), carbon, x(0.117), y, 0.139, 'metal', Math.PI / 2)
    }
    pad([x(0.126), 0.579, -0.046], [0.134, 0.064, 0.043], 0.019, edge)
    pad([x(0.126), 0.579, -0.065], [0.119, 0.046, 0.017], 0.008, '#10121a')

    braid(
      p,
      [
        [x(0.13), 0.581, -0.059],
        [x(0.134), 0.565, -0.093],
        [x(0.125), 0.43, -0.109],
        [x(0.105), 0.297, -0.111],
        [x(0.086), 0.191, -0.135],
        [x(0.05), 0.102, -0.159],
        [x(0.019), 0.077, -0.181],
      ],
      0.06,
    )
    braid(
      p,
      [
        [x(0.258), 0.06, -0.107],
        [x(0.197), 0.053, -0.16],
        [x(0.083), 0.065, -0.167],
        [x(0.028), 0.071, -0.182],
      ],
      0.047,
      true,
    )
    pad([x(0.115), 0.36, -0.112], [0.074, 0.052, 0.016], 0.006, alloy, 'metal', -s * 0.135)
    pad([x(0.115), 0.36, -0.122], [0.056, 0.037, 0.006], 0.002, carbon, 'rubber', -s * 0.135)
    pad([x(0.115), 0.362, -0.126], [0.061, 0.009, 0.007], 0.003, edge, 'metal', -s * 0.135)
    pad([x(0.108), 0.312, -0.12], [0.045, 0.018, 0.008], 0.003, orange, 'rubber', -s * 0.135)
  }
  for (const [r, z, c] of [
    [0.058, -0.178, carbon],
    [0.049, -0.189, alloy],
    [0.042, -0.198, carbon],
    [0.031, -0.206, orange],
  ] as const) {
    p.add(new T.CylinderGeometry(r, r, 0.017, 32), c, 0, 0.074, z, 'metal', Math.PI / 2)
  }
  pad([0, 0.074, -0.218], [0.044, 0.012, 0.007], 0.003, pearl)
  for (const group of p.parts.values()) {
    for (const geo of group) geo.rotateX(0.264).translate(0, 0.363, 0.16)
  }

  pad([0, 0.255, -0.034], [0.567, 0.099, 0.623], 0.047, carbon, 'rubber', 0, 0.088)
  pad([0, 0.28, -0.037], [0.58, 0.089, 0.605], 0.042, pearl, 'shell', 0, 0.084)
  pad([0, 0.304, -0.056], [0.544, 0.067, 0.582], 0.033, carbon, 'rubber', 0, 0.084)
  pad([0, 0.341, -0.071], [0.446, 0.093, 0.533], 0.046, cloth, 'fabric', 0, 0.086)
  for (const s of [-1, 1]) {
    const x = (n: number) => n * s
    pad([x(0.235), 0.378, -0.05], [0.093, 0.138, 0.513], 0.046, '#262936', 'fabric', 0, 0.089)
    pad([x(0.282), 0.342, -0.053], [0.035, 0.166, 0.516], 0.017, pearl, 'shell', 0, 0.1)
    pad([x(0.285), 0.357, -0.105], [0.032, 0.073, 0.331], 0.016, carbon, 'rubber', 0, 0.1)
    pad([x(0.302), 0.36, -0.109], [0.004, 0.012, 0.208], 0.002, ice, 'shell', 0, 0.1)
    bolt(x(0.297), 0.346, 0.137, 0.037)
    bolt(x(0.298), 0.368, -0.249, 0.011)
    const seam = [new T.Vector3(x(0.169), 0.0465, 0.125), new T.Vector3(x(0.169), 0.0465, -0.137)]
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 12
      seam.push(new T.Vector3(x(0.169), 0.0005 + 0.046 * Math.cos(a), -0.2205 - 0.046 * Math.sin(a)))
    }
    const thread = new T.TubeGeometry(new T.CatmullRomCurve3(seam), 32, 0.00145, 5)
    p.add(thread, '#848b97', 0, 0.341, -0.071, 'fabric', 0.086)

    const leg = x(0.188)
    pad([leg, 0.024, -0.023], [0.103, 0.048, 0.563], 0.016, '#252936', 'metal')
    pad([leg, 0.047, -0.024], [0.054, 0.016, 0.537], 0.008, alloy, 'metal')
    for (const end of [-1, 1]) {
      const z = end * 0.193 - 0.032
      pad([leg, 0.062, z], [0.09, 0.05, 0.083], 0.011, '#3b414c', 'metal')
      p.rod(new T.Vector3(leg, 0.07, z), new T.Vector3(leg, 0.249, -end * 0.124), 0.022, alloy)
      p.rod(new T.Vector3(leg, 0.069, z), new T.Vector3(leg, 0.168, -end * 0.009), 0.033, carbon)
      bolt(x(0.235), 0.062, z, 0.012)
    }
    bolt(x(0.224), 0.165, -0.001, 0.015)
  }
  pad([0, 0.203, -0.041], [0.408, 0.077, 0.321], 0.021, carbon)
  pad([0, 0.026, 0.172], [0.353, 0.04, 0.057], 0.012, edge, 'metal')
  pad([0.026, 0.036, 0.166], [0.065, 0.047, 0.083], 0.011, carbon)
  p.add(new T.CylinderGeometry(0.017, 0.018, 0.009, 14), orange, 0.026, 0.046, 0.195, 'rubber', Math.PI / 2)
  rail(
    [
      [0.108, 0.238, 0.204],
      [0.142, 0.172, 0.252],
      [0.107, 0.079, 0.246],
      [0.026, 0.031, 0.18],
    ],
    0.011,
    '#434657',
    'rubber',
  )
  const finishes = Array.from(p.parts.keys())
  p.assemble(seat)
  seat.children.forEach((obj, i) => {
    const { geometry, material } = obj as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    const finish = finishes[i]
    obj.name = finish
    geometry.scale(1.015, 1.01, 1.055)
    if (finish === 'fabric' || finish === 'web') wovenFabric(geometry, material)
    if (finish === 'web') material.side = T.DoubleSide
    if (finish === 'shell') {
      material.roughness = 0.37
      material.metalness = 0.09
    }
    if (finish === 'metal') {
      material.roughness = 0.26
      material.metalness = 0.61
    }
  })
  return seat
}
