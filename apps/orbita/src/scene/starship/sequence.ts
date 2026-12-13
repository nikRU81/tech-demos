import { boosterHeight, shipHeight, support, hatch } from './dimensions'
import * as T from 'three'
import { tv } from '../../game/platform'
import { clamp, radians } from '@/kit/math'
import { sample, type Track } from '@/kit/timeline'
import { boosterPose, catchBooster, catchShip, ease, releaseInterval } from '../../game/starship'
import type { Session } from '../../game/session'
import type { Planet } from '../planet'
import { disposeTree, mix } from '../materials'
import { createStack } from './stack'
import { createFlightFx } from './fx'
import { createTrain } from './payload'
import { createStarbase } from './starbase'

const seed = 1841
const vertical = new T.Vector3(0, 1, 0)
const half = Math.PI * 0.5

function rig(rows: number[][]): Track {
  return {
    base: {},
    keys: rows.map(([frame, azimuth, elevation, range]) => ({
      frame,
      curve: 'spline',
      values: { azimuth, elevation, range },
    })),
  }
}
const ascent = rig([
  [-10, -0.46, -0.29, 221],
  [0, -0.67, -0.23, 212],
  [5, -0.74, -0.13, 219],
  [11, -0.68, 0.11, 245],
  [18, -0.48, 0.41, 275],
  [32, 0.12, -0.28, 249],
  [47, 0.38, -0.05, 174],
  [52, 0.33, 0.12, 166],
  [56, 0.18, 0.09, 202],
  [64, -0.27, -0.09, 102],
  [100, -0.65, -0.38, 125],
  [155, -0.52, 0.2, 98],
  [183, 0.26, -0.18, 101],
])
const recovery = rig([
  [4, 0.18, 0.11, 198],
  [9, 0.4, 0.16, 143],
  [18, 0.87, -0.26, 162],
  [27, 1.42, 0.05, 151],
  [42, 2.2, 0.31, 140],
  [57, 3.6, -0.26, 145],
  [70, 5.16, 0.18, 151],
  [77, 5.49, 0.74, 226],
  [85, 5.63, 0.52, 198],
  [89, 5.7, 0.17, 169],
  [94, 5.54, 0.08, 129],
  [96, 5.47, 0.055, 119],
  [101, 5.18, 0.02, 123],
])
const descent = rig([
  [0, -1.13, 0.31, 99],
  [10, -0.46, -0.17, 126],
  [19, -0.82, -0.41, 121],
  [27, -1.08, -0.51, 101],
  [39, -0.16, -0.12, 129],
  [50, 0.63, 0.34, 117],
  [61, 1.47, 0.55, 109],
  [68, 0.86, 0.26, 137],
  [73, 0.44, -0.16, 158],
  [77, 0.28, 0.1, 161],
  [81, 0.49, 0.46, 172],
  [85, 0.73, 0.32, 145],
  [89, 0.81, 0.1, 103],
  [91, 0.86, 0.04, 98],
  [99, 1.36, 0.02, 86],
])

function horizon() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const c = canvas.getContext('2d')!
  const gradient = c.createLinearGradient(0, 0, 0, 128)
  for (const [u, colour] of [
    [0, '#37558c'],
    [0.32, '#81b1ee'],
    [0.46, '#ffdcc0'],
    [0.505, '#ffc697'],
    [0.516, '#3c4057'],
    [0.61, '#1a2936'],
    [1, '#50637b'],
  ] as const)
    gradient.addColorStop(u, colour)
  c.fillStyle = gradient
  c.fillRect(0, 0, 256, 128)
  for (const x of [42, 57, 70, 138, 200, 226]) {
    const shadow = c.createLinearGradient(x - 7, 0, x + 7, 0)
    shadow.addColorStop(0, '#0b204600')
    shadow.addColorStop(0.5, '#0b204680')
    shadow.addColorStop(1, '#0b204600')
    c.fillStyle = shadow
    c.fillRect(x - 7, 37, 14, 40)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.mapping = T.EquirectangularReflectionMapping
  return tex
}

function miniature(stage: T.Group) {
  const model = new T.Group()
  for (const part of stage.children) {
    if (part.name === 'shell' || part.children.some((child) => child.name.endsWith('-flap')))
      model.add(part.clone())
  }
  return model
}

export class StarshipScene {
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(45, 1, 0.27, 29000)
  private stack = createStack(seed)
  private train = createTrain()
  private site = createStarbase(seed)
  private fx = createFlightFx(seed)
  private rim = new T.DirectionalLight(0x99cfff, 2.25)
  private sun = new T.DirectionalLight(0xffd2a0, 3.2)
  private fill = new T.HemisphereLight(0xc3dcff, 0x7088ab, 1.38)
  private glow = new T.PointLight(0xff9f4c, 0, 144, 1.75)
  private mist = new T.FogExp2(0xe8af9d, 0.00041)
  private env = horizon()
  private center = new T.Vector3()
  private origin = new T.Vector3()
  private eye = new T.Vector3()
  private aim = new T.Vector3()
  private direction = new T.Vector3()
  private monitor = new T.Group()
  private smallShip = miniature(this.stack.ship)
  private smallBooster = miniature(this.stack.booster)

  constructor(gl: T.WebGLRenderer) {
    const { booster, ship } = this.stack
    if (tv) {
      this.site.root.traverse((part) => {
        if (
          !(part instanceof T.Mesh) ||
          !(part.material instanceof T.MeshStandardMaterial) ||
          part.material.map
        )
          return
        const { color, vertexColors, side } = part.material
        part.material = new T.MeshLambertMaterial({ color, vertexColors, side })
      })
    }
    this.scene.add(this.site.root, booster, ship, this.fx.cloud, this.sun, this.rim, this.fill, this.glow)
    this.scene.fog = this.mist
    if (
      gl.extensions.has('EXT_color_buffer_float') ||
      (!tv && gl.extensions.has('EXT_color_buffer_half_float'))
    )
      this.scene.environment = this.env
    this.sun.position.set(-4, 3, -6)
    this.rim.position.set(6, 3, 4)
    booster.add(this.fx.boosterJet)
    ship.add(this.fx.shipJet, this.fx.plasma, this.train.root)
    this.monitor.add(this.smallShip, this.smallBooster)
    if (tv) gl.compile(this.scene, this.camera)
  }

  render(
    gl: T.WebGLRenderer,
    planet: Planet,
    session: Session,
    panel: T.Group,
    aspect: number,
    yaw: number,
    pitch: number,
    shake: number,
  ) {
    const { booster, ship } = this.stack
    const s = session.flight
    const q = s?.starship
    const t = (s?.time ?? -10) + session.afterEnd
    const visualTime = s ? t : session.clock
    const attached = !q || q.splitAt < 0
    const first = s?.focus === 'booster'
    const age = !q || attached ? -1 : t - q.splitAt
    const returning = !!q && q.returnAt >= 0
    const flightAge = returning ? t - q.returnAt : -1
    const pilot = session.view === 'pilot'
    const ground = session.view === 'ground'
    const active = first ? s!.booster : s
    const height = active?.altitude ?? 0
    const capture = first || returning
    const arrival = first ? age - catchBooster : flightAge - catchShip
    const captured = first ? s?.booster.status === 'landed' : q?.shipCaught
    const missed = capture && !captured && arrival >= 0
    const damp = captured
      ? ease(0, 1.5, arrival) * 1.3 + Math.exp(-2 * arrival) * Math.sin(4 * arrival) * 0.46
      : 0
    const rail = (first ? 101 : 94) - damp
    const grip = q ? (first ? q.boosterGrip : q.grip) : 0
    const x = (q ? (first ? s!.booster.offset : q.offset) : 0) * (1 - ease(0.78, 0.99, grip))
    const pad = height < 5 && (attached || capture)
    const failureShift = missed ? Math.sign(x || -1) * 35 * ease(0, 2, arrival) : 0
    const platform = capture ? rail - (first ? support.booster : support.ship) : 15
    const y = platform + Math.min(height * 1000, 5400)
    this.site.root.visible = pad
    if (pad) this.site.pose(visualTime, rail, grip, ease(-3, 0, t), capture, !first)
    this.mist.density = pad ? 0.00019 : 0

    this.monitor.visible = pilot
    if (pilot) {
      if (this.monitor.parent !== panel) panel.add(this.monitor)
      this.smallBooster.visible = first || attached
      this.smallShip.visible = !first
      this.smallBooster.position.y = attached ? -(boosterHeight + shipHeight) / 2 : -boosterHeight / 2
      this.smallShip.position.y = attached ? (boosterHeight - shipHeight) / 2 : -shipHeight / 2
      this.monitor.scale.setScalar(
        10 / (attached ? boosterHeight + shipHeight : first ? boosterHeight : shipHeight),
      )
      this.monitor.rotation.y = Math.sin(visualTime * 0.37) * 0.65 + 0.36
    }
    this.stack.pose(
      visualTime,
      ease(1, 7, age),
      returning ? ease(12, 24, flightAge) * (1 - ease(72, 83, flightAge)) * 0.9 : 0,
      first ? clamp((s?.booster.drift ?? 0) * 0.3, -1, 1) : (q?.bank ?? 0),
      q?.hatch ?? 0,
    )
    booster.visible = attached || first || age < 9
    ship.visible = !first || age < 9
    const angle = radians(s?.angle ?? 0)
    const orient = -angle
    const focus = first ? booster : ship
    const spread = Math.max(0, age)
    const tiltB = attached ? orient : -radians(boosterPose(age).attitude)
    const roll = returning
      ? -half * ease(4, 21, flightAge) * (1 - ease(75, 83, flightAge)) +
        (q?.bank ?? 0) * 0.65 * (1 - ease(82, 87, flightAge))
      : 0
    ship.rotation.set(0, roll, orient, 'ZXY')
    booster.rotation.set(0, 0, tiltB, 'ZXY')
    this.direction.set(Math.sin(angle), Math.cos(angle), 0)
    const aim = this.center.set(0, y, 0)
    if (attached) {
      booster.position.copy(aim)
      ship.position.copy(aim).addScaledVector(this.direction, boosterHeight)
      aim.addScaledVector(this.direction, (boosterHeight + shipHeight) / 2)
    } else if (age < 9) {
      this.origin.copy(aim)
      const gap = 1.2 * spread + 1.64 * spread * spread
      ship.position.copy(this.origin).addScaledVector(this.direction, gap * 0.47)
      this.eye.copy(this.origin).addScaledVector(this.direction, -boosterHeight / 2 - gap * 0.53)
      booster.position
        .copy(this.eye)
        .addScaledVector(this.aim.copy(vertical).applyQuaternion(booster.quaternion), -boosterHeight / 2)
      aim.lerpVectors(this.eye, ship.position, 0.5).addScaledVector(this.direction, 12)
      if (first) aim.lerp(this.eye, ease(4.5, 8.8, age))
      else
        aim.lerp(
          this.origin.copy(ship.position).addScaledVector(this.direction, shipHeight / 2),
          ease(4.5, 8.8, age),
        )
    } else {
      const halfBody = (first ? boosterHeight : shipHeight) / 2
      aim.x = x + failureShift
      aim.y += halfBody
      if (capture) {
        aim.z = (first ? 48 : 110) * (1 - ease(first ? 68 : 73, first ? 91 : 86, first ? age : flightAge))
        if (missed) aim.z += 21 * ease(0, 1.25, arrival)
      }
      focus.position
        .copy(aim)
        .addScaledVector(this.eye.copy(vertical).applyQuaternion(focus.quaternion), -halfBody)
    }
    if (capture) aim.y += (first ? 9 : 1) * ease(-10, -1, arrival)

    const releasing = !!s && !!q && (s.phase === 'dispensing' || s.phase === 'transfer')
    const releaseAge = q?.releaseAge ?? 0
    this.train.pose(visualTime, releasing ? q!.released : 0, releaseAge, releaseInterval)
    const climbT = (s?.progress ?? 0) * 180
    const current = attached ? Math.min(t, climbT) : age < 12 ? 52 + age : climbT
    const boosterPower = attached
      ? s?.stageReady
        ? 0.13
        : (s?.throttle ?? 0)
      : booster.visible
        ? (s?.booster.throttle ?? 0)
        : 0
    const shipPower = attached
      ? s?.stageReady
        ? ease(0, 0.88, s.waiting)
        : 0
      : ship.visible
        ? (s?.throttle ?? 0)
        : 0
    const approach = capture && height < 4
    const dust = pad ? (capture ? (1 - ease(0.07, 0.55, height)) * (1 - ease(0, 3, arrival)) : 1) : 0
    this.fx.pose(
      visualTime,
      boosterPower,
      shipPower,
      Math.exp(-height / 9.5),
      q?.heat ?? 0,
      dust,
      first || approach || returning,
      t,
    )
    this.glow.position.copy(boosterPower > shipPower ? booster.position : ship.position)
    this.glow.position.y -= 3.8
    this.glow.intensity = 290 * Math.max(boosterPower, shipPower) * (0.97 + 0.03 * Math.sin(visualTime * 41))
    const scale = 1 - ease(6, 21, height)
    this.scene.environmentIntensity = 0.58 + scale * 0.48
    this.fill.intensity = 1.07 + 0.69 * scale
    this.sun.color.setHex(0xffd1a4).lerp(new T.Color(0xfff6ee), 1 - scale)
    this.rim.color.setHex(0x99cfff).lerp(new T.Color(0xff592b), Math.min(1, q?.heat ?? 0))
    this.rim.intensity = 2.12 + 3 * (q?.heat ?? 0)
    const cam = this.camera
    cam.aspect = aspect
    let {
      azimuth: az,
      elevation: el,
      range,
    } = first ? sample(recovery, age) : returning ? sample(descent, flightAge) : sample(ascent, current)
    if (releasing) {
      const age = Math.max(0, releaseAge)
      const widen = ease(7, 42, age)
      const ext = ease(0, 2, s.time - q!.phaseAt)
      const sequence = s.phase === 'transfer' ? 1 : ext
      az = mix(az, 0.91 + 0.64 * widen, sequence)
      el = mix(el, 0.35 - 0.2 * widen, sequence)
      range = mix(range, 45 + 125 * widen + Math.max(0, age - 44) * 4, sequence)
      aim.z += (8 + 85 * widen + Math.max(0, age - 43) * 4) * sequence
      aim.y += 4 * widen
      aim.x += mix(hatch.center - shipHeight / 2, 13, widen) * sequence
    } else if (s && !returning && (s.phase === 'insertion' || s.phase === 'orbit' || s.phase === 'depart')) {
      const u = ease(489, 2100, q?.met ?? 0)
      az += 0.52 * u
      el += 0.37 * u
      range += 7 * u
      if (s.phase === 'depart') {
        az = -1.13
        el = 0.31
      }
    }
    if (ground && !releasing) {
      const high = ease(0, 6, height)
      az = 0.56 + 0.1 * high
      range = capture ? 208 + 60 * high : 260 + 50 * high
      el = mix(-Math.atan2(aim.y - 3, range), -0.78, high)
      if (height < 1.15) range /= Math.max(0.2, Math.cos(el))
    }
    if (pilot) {
      range *= 1.68
      aim.y -= range * 0.152
      if (pad && !capture) el = mix(-0.023, el, ease(0, 0.2, height))
    } else {
      az += yaw
      el = clamp(el + pitch, -1.45, 1.45)
      if (aspect < 1.3) range *= mix(1, 1.3 / aspect, ease(6, 65, height))
      range /= session.look.zoom
    }
    const horizontal = Math.cos(el) * range
    cam.position.set(Math.sin(az) * horizontal, Math.sin(el) * range, Math.cos(az) * horizontal).add(aim)
    if (pad) cam.position.y = Math.max(2, cam.position.y)
    cam.lookAt(aim)
    if (pilot) {
      cam.rotateY(yaw)
      cam.rotateX(pitch)
    }
    cam.rotateZ(shake * 0.58)
    cam.updateProjectionMatrix()
    planet.render(gl, session, yaw, pitch, shake, cam)
    this.sun.intensity = 1.8 + 1.7 * planet.daylight
    gl.clearDepth()
    gl.render(this.scene, cam)
  }

  hideMonitor() {
    this.monitor.visible = false
  }

  dispose() {
    this.monitor.removeFromParent()
    disposeTree(this.scene)
    this.env.dispose()
  }
}
