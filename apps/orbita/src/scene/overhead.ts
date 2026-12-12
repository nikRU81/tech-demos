import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { environment } from '../game/environment'
import type { Session } from '../game/session'
import { Parts, canvasMap, clamp, disposeTree } from './materials'

// An optional, fictional analogue instrument pack above the pilot. The whole
// pack, including its click planes, uses one local coordinate system.
const dials = [
  { name: 'ДАВЛЕНИЕ', unit: 'кПа', min: 99, max: 103, divisions: 4, value: 'pressure' },
  { name: 'КАБИНА', unit: '°C', min: 16, max: 26, divisions: 5, value: 'temp' },
  { name: 'НАГРУЗКА', unit: 'g', min: 0, max: 6, divisions: 6, value: 'load' },
  { name: 'ЗАРЯД', unit: '%', min: 0, max: 100, divisions: 5, value: 'battery' },
] as const

const arc = 2.28
const graphite = '#141924',
  frame = '#414652',
  silver = '#a3afbf'
function dialTexture(d: (typeof dials)[number]) {
  return canvasMap(512, 512, (c) => {
    c.translate(256, 256)
    const gradient = c.createRadialGradient(-46, -150, 8, 0, 0, 320)
    gradient.addColorStop(0, '#1c2a3d')
    gradient.addColorStop(1, '#060c15')
    c.fillStyle = gradient
    c.fillRect(-256, -256, 512, 512)
    c.lineWidth = 7
    c.strokeStyle = '#55dbc6'
    c.beginPath()
    c.arc(0, 0, 241, -Math.PI / 2 - arc, -Math.PI / 2 + arc)
    c.stroke()
    if (d.value === 'load' || d.value === 'battery') {
      c.strokeStyle = '#fa637b'
      c.beginPath()
      const a = d.value === 'load' ? 0.63 : 0,
        b = d.value === 'load' ? 1 : 0.2
      c.arc(0, 0, 241, -Math.PI / 2 - arc + 2 * arc * a, -Math.PI / 2 - arc + 2 * arc * b)
      c.stroke()
    }
    const n = d.divisions * 5
    c.font = 'bold 37px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i <= n; i++) {
      const angle = arc * ((2 * i) / n - 1)
      c.save()
      c.rotate(angle)
      c.fillStyle = i % 5 ? '#92acbc' : '#eaffff'
      c.fillRect(i % 5 ? -2 : -3.5, -229, i % 5 ? 4 : 7, i % 5 ? 20 : 34)
      c.restore()
      if (i % 5 === 0) {
        const value = Math.round(d.min + (i * (d.max - d.min)) / n)
        c.fillStyle = '#ebfbff'
        c.fillText(String(value), Math.sin(angle) * 156, -Math.cos(angle) * 156)
      }
    }
    c.fillStyle = '#79f9de'
    c.font = 'bold 43px monospace'
    c.fillText(d.unit, 0, 92)
    c.font = 'bold 29px sans-serif'
    c.fillStyle = '#c1d9e8'
    c.fillText(d.name, 0, 159, 260)
    const gloss = c.createLinearGradient(-230, -160, 190, 154)
    gloss.addColorStop(0, '#cef7ff1a')
    gloss.addColorStop(0.52, '#ddffff04')
    gloss.addColorStop(0.54, '#ffffff00')
    c.fillStyle = gloss
    c.fillRect(-256, -256, 512, 512)
  })
}

export class Overhead {
  root = new T.Group()
  touch = new T.Group()
  hands: T.Group[] = []
  toggles: T.Group[] = []
  lights: T.Mesh<T.BoxGeometry, T.MeshBasicMaterial>[] = []
  constructor() {
    const p = new Parts()
    const block = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r: number,
      color: string,
      finish = 'metal',
    ) => p.add(new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z, finish)
    const drum = (
      x: number,
      y: number,
      z: number,
      r: number,
      deep: number,
      color: string,
      n = 40,
      finish = 'metal',
    ) => p.add(new T.CylinderGeometry(r, r, deep, n), color, x, y, z, finish, Math.PI / 2)
    block(0, 0, -41, 526, 281, 73, 18, graphite, 'rubber')
    block(0, 0, -16, 513, 270, 24, 11, silver)
    block(0, 0, -9, 506, 263, 18, 9, frame)
    block(0, 49, 0, 482, 124, 5, 4, '#282e3a', 'rubber')
    block(0, -69, 0, 482, 98, 5, 4, '#252938', 'rubber')
    for (const sign of [-1, 1]) {
      for (const row of [-1, 0, 1]) {
        const x = sign * 242,
          y = row * 118
        drum(x, y, 1, 6, 3, graphite, 14)
        drum(x, y, 3, 4, 2, silver, 8)
        p.box(x, y, 4.1, 6, 1, 1, graphite, 'rubber', row * 0.47 + 0.6)
      }
      for (let j = 0; j < 20; j++) block(sign * (20 + j * 10), 120, 2, 6, 7, 3, 1, graphite)
    }
    for (const [i, spec] of dials.entries()) {
      const x = (i - 1.5) * 120,
        y = 48
      for (const [z, r, color] of [
        [4, 56, graphite],
        [7, 53, silver],
        [9, 51, graphite],
        [10, 48, '#080e17'],
      ] as const)
        drum(x, y, z, r, 4, color, 64)
      const dial = new T.Mesh(
        new T.CircleGeometry(47, 64),
        new T.MeshBasicMaterial({ map: dialTexture(spec) }),
      )
      dial.position.set(x, y, 12.4)
      this.root.add(dial)
      const hand = new T.Group(),
        needle = new Parts()
      needle.box(0, 15, 0, 2.1, 47, 1.1, '#ff815e', 'lit')
      needle.box(0, 36, 0.5, 2.2, 8, 1.1, '#fff6df', 'lit')
      needle.assemble(hand)
      hand.position.set(x, y, 14)
      this.hands.push(hand)
      this.root.add(hand)
      drum(x, y, 15, 5, 3, silver, 20)
      drum(x, y, 17, 3.8, 3, graphite, 20)
      if (i > 0) block(x - 60, -70, 3, 1.4, 78, 2, 1, '#9babb5')
      const sy = -78
      block(x, sy, 4, 60, 62, 7, 5, graphite, 'rubber')
      for (const edge of [-1, 1]) {
        block(x + edge * 27, sy, 10, 6, 62, 18, 3, '#83899a')
        block(x - edge * 38, sy + edge * 13, 5, 6, 2, 2, 1, silver)
      }
      drum(x, sy, 9, 15, 7, silver, 8)
      drum(x, sy, 13, 11, 5, graphite, 28)
      drum(x, sy, 15, 7, 4, '#626974', 24)
      const toggle = new T.Group(),
        lever = new Parts()
      lever.add(new T.CylinderGeometry(3.2, 4, 26, 16), silver, 0, 0, 13, 'metal', Math.PI / 2)
      lever.add(new RoundedBoxGeometry(21, 11, 14, 2, 3), '#e3e1dd', 0, 0, 26, 'rubber')
      lever.box(0, 0, 33, 12, 2, 1, i === 3 ? '#f9764b' : '#303851')
      lever.assemble(toggle)
      toggle.position.set(x, sy, 16)
      toggle.rotation.x = 0.64
      this.toggles.push(toggle)
      this.root.add(toggle)
      const lamp = new T.Mesh(new T.BoxGeometry(15, 5, 2), new T.MeshBasicMaterial())
      block(x + 39, sy + 20, 4, 20, 10, 3, 2, graphite)
      lamp.position.set(x + 39, sy + 20, 6)
      this.lights.push(lamp)
      this.root.add(lamp)
    }
    p.assemble(this.root)
    this.touch.position.z = 15
    this.root.add(this.touch)
    this.root.rotation.x = 1.145
  }
  resize(w: number, h: number) {
    this.root.position.set(0, h * 0.46, h * 0.807)
    this.root.scale.setScalar(Math.min(h, w * 0.74) / 1000)
  }
  update(game: Session, pitch: number, dt: number) {
    this.root.visible = pitch > 0.21
    if (!this.root.visible) return
    const meters = environment(game.flight)
    const flags = [game.lights, game.sound, game.prefs.tips, game.flight?.auto ?? game.automatic]
    for (const [i, d] of dials.entries()) {
      const amount = clamp((meters[d.value] - d.min) / (d.max - d.min), 0, 1)
      this.hands[i].rotation.z = arc * (1 - 2 * amount)
      const switchArm = this.toggles[i]
      const locked = i === 3 && (game.playback || game.flight?.done)
      this.lights[i].material.color.set(locked ? 0x464657 : flags[i] ? 0x5dffe0 : 0xc88149)
      const target = flags[i] ? -0.64 : 0.64
      switchArm.rotation.x += (target - switchArm.rotation.x) * (1 - Math.exp(-dt * 30))
    }
  }
  dispose() {
    disposeTree(this.root)
  }
}
