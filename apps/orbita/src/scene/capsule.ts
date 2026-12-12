import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Parts, canvasMap } from './materials'

// An interior inspired by the three-display Dragon flight deck, in viewport units.
export function pressureShell(parent: T.Object3D, w: number, h: number, mobile: boolean) {
  const panel = new Parts(),
    u = Math.min(w / 1440, h / 805)
  const white = '#d2d3da',
    mist = '#afb1bf',
    ink = '#11131e',
    handle = '#373a45',
    accent = '#e5fffc'
  const box = (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    r: number,
    c: string,
    angle = 0,
  ) => {
    panel.add(new RoundedBoxGeometry(width, height, depth, 2, r), c, x, y, z, 'rubber', 0, 0, angle)
  }
  const portX = w * (mobile ? 0.344 : 0.425),
    portY = h * (mobile ? 0.39 : 0.36)
  const portW = w * (mobile ? 0.28 : 0.24),
    portH = h * (mobile ? 0.24 : 0.245)
  const ellipse = (rx: number, ry: number) => {
    const shape = new T.Shape()
    shape.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0)
    return shape
  }
  const lip = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    width: number,
    depth: number,
    c: string,
  ) => {
    const profile = ellipse(rx + width, ry + width)
    profile.holes.push(ellipse(rx, ry))
    panel.add(
      new T.ExtrudeGeometry(profile, {
        depth,
        steps: 1,
        bevelSegments: 2,
        bevelSize: 1.75 * u,
        bevelThickness: 2 * u,
        curveSegments: 56,
      }),
      c,
      x,
      y,
      z,
      'rubber',
    )
  }
  const bolt = (x: number, y: number, z: number, c: string) => {
    panel.add(new T.CylinderGeometry(3.75 * u, 4.2 * u, u * 1.8, 8), c, x, y, z, 'metal', Math.PI / 2)
    panel.box(x, y, z + 1.6 * u, 5.7 * u, 1.3 * u, u, ink, 'rubber', -0.72)
  }
  const body = new T.Shape()
  body.moveTo(-w, -h)
  body.lineTo(-w, h)
  body.lineTo(w, h)
  body.lineTo(w, -h)
  body.lineTo(-w, -h)
  const wall = -h * 0.31
  for (const s of [-1, 1]) {
    const x = s * portX,
      y = portY,
      r = portW * 0.5,
      b = portH * 0.5
    const hole = new T.Path()
    hole.absellipse(x, y, r, b, 0, Math.PI * 2, false, 0)
    body.holes.push(hole)
    lip(x, y, wall - 16 * u, r - 18 * u, b - 18 * u, 22 * u, 18 * u, ink)
    lip(x, y, wall + 4 * u, r - 8 * u, b - 8 * u, 22 * u, 16 * u, handle)
    lip(x, y, wall + 17 * u, r + 7 * u, b + 7 * u, 13 * u, 11 * u, mist)
    lip(x, y, wall + 24 * u, r + 19 * u, b + 19 * u, 5 * u, 6 * u, '#656974')
    lip(x, y, wall + 21 * u, r + 25 * u, b + 25 * u, 35 * u, 15 * u, white)
    for (let i = 0; i < 18; i++)
      bolt(
        x + (r + 14 * u) * Math.cos((i * Math.PI) / 9),
        y + (b + 14 * u) * Math.sin((i * Math.PI) / 9),
        wall + 29 * u,
        '#6b7380',
      )
    // Mounts, handholds, air slots and overhead strip lights.
    for (let i = 0; i < 3; i++) {
      const px = s * (portX + portW * 0.84 + i * 12 * u)
      box(px, h * 0.29, wall + 34 * u, 8 * u, h * 0.83, 12 * u, 3 * u, i === 0 ? ink : mist, s * 0.16)
    }
    const a = portX * s
    box(a, h * 0.145, wall + 32 * u, portW * 0.61, 38 * u, 38 * u, 12 * u, '#838490')
    box(a, h * 0.151, wall + 45 * u, portW * 0.55, 27 * u, 32 * u, 12 * u, ink)
    for (let j = -9; j <= 9; j++)
      panel.box(a + j * portW * 0.024, h * 0.15, wall + 62 * u, 2 * u, 22 * u, u, '#5d616c')
    box(x, h * 0.592, wall + 44 * u, portW * 0.93, 45 * u, 40 * u, 17 * u, handle, -s * 0.095)
    panel.add(
      new RoundedBoxGeometry(portW * 0.86, 17 * u, 10 * u, 1, 3 * u),
      accent,
      x,
      h * 0.592,
      wall + 68 * u,
      'lamp',
      0,
      0,
      -s * 0.095,
    )
    const gx = s * (mobile ? w * 0.532 : w * 0.557)
    box(gx, -h * 0.35, wall + 68 * u, 120 * u, h * 0.54, 155 * u, 42 * u, white, s * 0.21)
    box(gx, -h * 0.35, wall + 123 * u, 86 * u, h * 0.46, 95 * u, 22 * u, ink, s * 0.21)
    box(gx, -h * 0.35, wall + 195 * u, 46 * u, h * 0.39, 64 * u, 18 * u, handle, s * 0.21)
    for (const sign of [-1, 1])
      box(
        gx - sign * s * 29 * u,
        -h * 0.35 + sign * h * 0.168,
        wall + 145 * u,
        66 * u,
        46 * u,
        154 * u,
        13 * u,
        ink,
      )
    box(s * w * 0.34, -h * 0.5, wall + 52 * u, w * 0.235, h * 0.43, 90 * u, 35 * u, '#a4a7b5', s * 0.105)
    box(s * w * 0.34, -h * 0.494, wall + 84 * u, w * 0.208, h * 0.38, 43 * u, 19 * u, '#d7dae3', s * 0.105)
    box(s * w * 0.34, -h * 0.48, wall + 118 * u, w * 0.24, 46 * u, 26 * u, 10 * u, handle, s * 0.105)
    box(s * w * 0.34, -h * 0.48, wall + 135 * u, w * 0.059, 64 * u, 25 * u, 7 * u, '#8f939d', s * 0.105)
  }
  panel.add(
    new T.ExtrudeGeometry(body, { bevelEnabled: false, depth: 4 * u, curveSegments: 58 }),
    white,
    0,
    0,
    wall,
    'rubber',
  )
  const core = Math.min(h * 0.279, w * 0.237)
  const hatchY = h * 0.19
  lip(0, hatchY, wall + 22 * u, core, core, 62 * u, 32 * u, ink)
  lip(0, hatchY, wall + 50 * u, core + 17 * u, core + 17 * u, 22 * u, 18 * u, '#b3b3bd')
  lip(0, hatchY, wall + 54 * u, core + 53 * u, core + 53 * u, 26 * u, 15 * u, white)
  panel.add(
    new T.CylinderGeometry(core, core, 27 * u, 88),
    '#b2b4be',
    0,
    hatchY,
    wall + 16 * u,
    'rubber',
    Math.PI / 2,
  )
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2
    bolt((core + 27 * u) * Math.sin(a), hatchY + (core + 27 * u) * Math.cos(a), wall + 69 * u, '#59596c')
  }
  box(0, h * 0.535, wall + 90 * u, w * 0.45, 108 * u, 82 * u, 19 * u, ink)
  box(0, h * 0.54, wall + 131 * u, w * 0.44, 83 * u, 20 * u, 8 * u, '#292d36')
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * w * 0.078
    panel.box(x, h * 0.565, wall + 144 * u, 0.06 * w, 2.1 * u, 3 * u, i === 2 ? '#ff8b67' : '#75ffeb', 'lit')
    for (let j = -5; j <= 5; j++)
      panel.box(x + j * w * 0.0045, h * 0.525, wall + 144 * u, 3 * u, 18 * u, 7 * u, ink)
  }
  const name = canvasMap(1024, 180, (c) => {
    c.fillStyle = '#192136'
    c.font = '600 90px sans-serif'
    c.textAlign = 'center'
    c.fillText('C R E W   D R A G O N', 512, 106, 980)
    c.font = '600 31px monospace'
    c.fillText('E N D E A V O U R     /     D E M O   2', 512, 164)
  })
  const decal = new T.Mesh(
    new T.PlaneGeometry(core * 1.06, core * 0.19),
    new T.MeshBasicMaterial({ map: name, transparent: true }),
  )
  decal.position.set(0, h * 0.335, wall + 35 * u)
  parent.add(decal)
  const y = mobile ? -0.03 * h : 0.02 * h
  box(0, y, -0.09 * h, w * 1.115, h * 0.51, 78 * u, 24 * u, ink)
  box(0, y, -0.061 * h, w * 1.068, h * 0.49, 43 * u, 22 * u, '#292833')
  box(0, y, -0.042 * h, w * 1.04, h * 0.47, 36 * u, 19 * u, ink)
  box(0, -h * 0.37, -0.081 * h, w * 0.58, h * 0.305, 55 * u, 23 * u, handle)
  box(0, -h * 0.37, -0.055 * h, w * 0.56, h * 0.29, 54 * u, 22 * u, ink)
  for (const s of [-1, 1]) {
    box(s * w * 0.475, -h * 0.17, -h * 0.042, 0.104 * w, h * 0.19, 40 * u, 23 * u, ink, s * 0.32)
    box(s * w * 0.2, h * 0.255, -h * 0.071, 58 * u, h * 0.29, 34 * u, 11 * u, '#363846', s * 0.09)
    box(s * w * 0.2, h * 0.255, -h * 0.05, 39 * u, h * 0.27, 20 * u, 7 * u, ink, s * 0.09)
    bolt(s * w * 0.206, h * 0.371, -h * 0.05 + 11 * u, mist)
    box(s * w * 0.17, -h * 0.665, h * 0.123, 0.152 * w, h * 0.55, 182 * u, 67 * u, '#9b9ba8', s * 0.12)
    box(s * w * 0.17, -h * 0.653, h * 0.123, 0.147 * w, h * 0.54, 182 * u, 62 * u, '#c7c7d1', s * 0.12)
    box(s * w * 0.17, -h * 0.49, h * 0.17, 0.14 * w, 0.024 * h, 166 * u, 10 * u, ink, s * 0.12)
  }
  panel.assemble(parent)
}
