import { tv } from '../game/platform'
import * as T from 'three'
import { Cabin } from './cabin'
import { Planet } from './planet'
import { Site } from './launch'
import { buildVehicle, type VehicleModel } from './vehicles'
import { clamp, disposeTree, glowMap, smooth, mix } from './materials'
import { Indicator } from './indicator'
import { PilotHands } from './gloves'
import { Recovery } from './recovery'
import { StarshipScene } from './starship/sequence'
import type { Session } from '../game/session'
import { wrapYaw } from '../game/look'
import type { Flight } from '../game/flight'
import { FrameBudget } from '../game/frameBudget'

const rad = Math.PI / 180

function exhaust() {
  const plume = new T.Group()
  const geo = new T.CylinderGeometry(0.13, 0.5, 1.9, 24, 1, true)
  const mat = new T.ShaderMaterial({
    uniforms: { u: { value: 0 } },
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 vUV;void main(){vUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vUV;uniform float u;
      void main(){
        float intensity=pow(vUV.y,2.);
        float flicker=.8+.2*sin(vUV.x*100.+sin(vUV.y*45.+u)+u);
        gl_FragColor=vec4(mix(vec3(1.,.19,.02),vec3(1.,.97,.78),intensity),intensity*flicker);
      }`,
  })
  const cone = new T.Mesh(geo, mat)
  cone.position.y = -0.94
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: 0xffbd69,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  glow.position.y = -0.26
  glow.scale.set(1.7, 2.2, 1.7)
  const core = cone.clone()
  core.scale.set(0.6, 0.95, 0.6)
  plume.add(cone, glow, core)
  return { plume, mat }
}

function lamps(scene: T.Scene) {
  const warm = new T.DirectionalLight(0xffe6d3, 2.57)
  warm.position.set(6, 4, 7)
  const cold = new T.DirectionalLight(0x5daaff, 3.8)
  cold.position.set(-5, 0.8, -2)
  const blush = new T.DirectionalLight(0xff466e, 1.75)
  blush.position.set(5, -2, -3)
  scene.add(warm, cold, blush, new T.HemisphereLight(0xcbddff, 0xb99cbf, 1.34))
}

function setConfiguration(m: VehicleModel, s: Flight | null, afterEnd: number, monitor: boolean) {
  const returning = s?.focus === 'booster',
    stage = (s?.stage ?? 1) - 1
  const time = (s?.time ?? -10) + afterEnd
  const lastStageTime =
    s?.events
      .slice()
      .reverse()
      .find((e) => e.text.includes('Ступень ') || e.text.includes('Боковые блоки'))?.time ?? -100
  const sideTime = s?.events.find((e) => e.text.startsWith('Боковые'))?.time ?? -100
  const fairingTime = s?.events.find((e) => e.text.startsWith('Обтекатель'))?.time ?? -100
  const d = s?.dragon
  const deployed = s?.phase === 'deployed' || !!d
  const releaseAge = d ? (d.standalone ? 10 : time - d.releasedAt) : afterEnd
  const release = deployed ? smooth(releaseAge, 0, 2.8) : 0
  const burn = d && d.burnAt !== null ? time - d.burnAt : -1
  const detached = smooth(burn, 0, 2.8)
  m.stages.forEach((g, i) => {
    const sep = stage > i && !returning
    // The cockpit monitor depicts only the parts still attached. In the
    // external scene the released stages keep falling away from the ship.
    g.visible = returning
      ? i === 0
      : monitor
        ? !sep && !deployed
        : (!sep && (!deployed || releaseAge < 4.2)) || (i === stage - 1 && time - lastStageTime < 6)
    const drop = sep ? time - lastStageTime : 0
    g.position.set(0, m.stageBases[i] - drop * drop * 0.69 - release * 4, 0)
    g.rotation.z = sep ? drop * -0.12 : 0
  })
  for (const b of m.boosters) {
    b.userData.base ??= b.position.clone()
    const drop = s && !s.sideBoosters ? Math.max(time - sideTime, 0) : 0
    b.visible = monitor ? !s || s.sideBoosters : drop < 5
    b.position.copy(b.userData.base).multiplyScalar(1 + 2 * drop)
    b.position.y -= 0.34 * drop * drop
    b.rotation.x = 0.21 * drop
  }
  m.fairings.forEach((g, i) => {
    const t = s && !s.fairing ? time - fairingTime : 0
    g.userData.base ??= g.position.y
    g.visible = !returning && (monitor ? !s || s.fairing : t < 5)
    g.position.x = (i === 0 ? -1 : 1) * 0.92 * t
    g.position.y = g.userData.base - 0.33 * t * t
    g.rotation.z = (i === 0 ? 1 : -1) * t * 0.4
  })
  m.payload.visible = !returning
  m.payload.rotation.x = d ? 0 : release * 0.36
  if (m.trunk) {
    const age = Math.max(0, burn)
    m.trunk.visible = burn < (monitor ? 0 : 4)
    m.trunk.position.set(-age * age * 0.12, -age * (0.32 + age * 0.3), 0)
    m.trunk.rotation.z = age * 0.18
  }
  m.setPanels(release * (1 - smooth(burn, 11, 14)))
  m.setLegs(returning ? smooth(1 - s.booster.altitude, 0, 0.81) : 0)
  const shrink = monitor ? 1 : smooth(time - lastStageTime, 0.4, 3.85)
  const base = returning ? 0 : mix(m.stageBases[Math.max(0, stage - 1)], m.stageBases[stage], shrink)
  const tip = returning
    ? 6.35
    : s && !s.crew && !s.fairing
      ? mix(10, 9, smooth(time - fairingTime, 0.1, 3))
      : 10
  const center = deployed
    ? mix((tip + base) / 2, m.payload.position.y + (s.crew ? 0.86 + 0.28 * detached : 0.5), release)
    : (tip + base) / 2
  m.root.position.set(0, -center, 0)
  return {
    center,
    height: mix(tip - base, s?.crew ? 2.75 - detached : 4.2, release),
    base: m.stageBases[stage],
    release,
  }
}

export class FlightRenderer {
  gl: T.WebGLRenderer
  cabin = new Cabin()
  planet = new Planet()
  site = new Site()
  recovery?: Recovery
  starship?: StarshipScene
  indicator = new Indicator()
  hands = new PilotHands()
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(53.130102, 1, 0.05, 480)
  pivot = new T.Group()
  model: VehicleModel | null = null
  name = ''
  quality = true
  budget = new FrameBudget()
  width = 0
  height = 0
  flame = exhaust()
  assets = new Map<string, VehicleModel>()
  yaw = 0
  pitch = 0
  shake = 0
  push = 0
  lean = 0
  kick = 0
  lastPower = 0
  lastG = 1
  clock = 0
  root: HTMLElement

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({
      canvas,
      antialias: !tv,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.gl.autoClear = false
    this.gl.setClearColor(0x070c17)
    this.root = canvas.parentElement!
    this.scene.add(this.site.root)
    this.pivot.add(this.flame.plume)
    lamps(this.scene)
    this.cabin.scene.add(this.indicator.root, this.hands.root)
    if (tv) this.gl.compile(this.planet.scene, this.planet.camera)
  }

  resize(session: Session) {
    const w = this.root.clientWidth,
      h = this.root.clientHeight
    if (!w || !h) return
    if (w !== this.width || h !== this.height || session.prefs.quality !== this.quality) {
      this.width = w
      this.height = h
      this.quality = session.prefs.quality
      const limit = tv ? (this.quality ? this.budget.width : 672) / w : this.quality ? 1.72 : 1
      this.gl.setDrawingBufferSize(w, h, Math.min(window.devicePixelRatio, limit))
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
    if (
      session.view !== 'pilot' ||
      (this.cabin.w === w && this.cabin.h === h && this.cabin.capsule === session.inModule)
    )
      return
    this.cabin.resize(w, h, this.root, session.inModule)
    this.hands.root.scale.setScalar(h)
    this.indicator.root.position.set(
      this.cabin.mobile ? w * 0.312 : w * (session.inModule ? 0.298 : 0.229),
      h * (session.inModule ? 0.471 : 0.427),
      -16,
    )
    this.indicator.root.scale.setScalar(Math.min(h * (session.inModule ? 0.073 : 0.083), w * 0.065))
  }

  tap(x: number, y: number) {
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2((2 * x) / this.width - 1, 1 - (2 * y) / this.height), this.cabin.camera)
    if (ray.intersectObject(this.indicator.root, true).length) {
      this.indicator.tap()
      return true
    }
    return false
  }

  draw(session: Session, delta: number) {
    this.resize(session)
    const dt = session.menu || (session.playback && session.speed === 0) ? 0 : delta
    const view = session.view,
      pilot = view === 'pilot',
      map = view === 'map',
      ground = view === 'ground'
    const s = session.flight,
      returning = s?.focus === 'booster'
    const state = returning ? s.booster : s
    const altitude = state?.altitude ?? 0
    const clock = (this.clock += dt)
    const power = state?.throttle ?? 0
    const g = s?.loadG ?? 1
    const tilt = returning ? s.booster.drift * 0.95 : (s?.turn ?? 0) * 0.05
    const motion = session.prefs.shake
    const target = session.look
    const headDt = session.menu ? 0 : delta
    const response = 1 - Math.exp(-headDt * (session.captured ? 21 : 12))
    this.yaw = wrapYaw(this.yaw + wrapYaw(target.x - this.yaw) * response)
    this.pitch = mix(this.pitch, target.y, response)
    this.lean = mix(this.lean, pilot ? 1 - 1 / target.zoom : 0, 1 - Math.exp(-headDt * 9))
    const yaw = this.yaw
    const pitch = pilot ? clamp(this.pitch, -1.35, 1.31) : this.pitch
    if (dt) {
      this.kick =
        Math.min(1, this.kick + Math.abs(power - this.lastPower) * 0.73 + Math.abs(this.lastG - g) * 0.22) *
        Math.exp(-5 * dt)
      this.lastG = g
      this.lastPower = power
      this.push = mix(
        this.push,
        clamp((g - 1) * 0.011 + this.kick * 0.024, -0.009, 0.042),
        1 - Math.exp(-5 * dt),
      )
    }
    const heat = s?.starship?.heat ?? s?.dragon?.heat ?? 0
    const splash = s?.phase === 'splashdown' ? Math.exp(-session.afterEnd * 3) : 0
    const intensity =
      (0.00056 + Math.exp(-altitude * 0.084) * 0.0017) * power +
      0.0026 * this.kick +
      0.0021 * heat +
      splash * 0.009
    this.shake = motion ? (Math.sin(clock * 53) + 0.53 * Math.cos(clock * 81)) * intensity : 0
    this.indicator.update(dt, g, tilt, motion)
    this.gl.clear()
    if (map) {
      this.planet.render(this.gl, session, yaw, pitch, this.shake)
      return
    }
    const t = session.missionTime
    if (session.id === 'starship') {
      this.pivot.visible = false
      this.starship ??= new StarshipScene(this.gl)
      this.starship.render(
        this.gl,
        this.planet,
        session,
        this.cabin.monitor,
        this.width / this.height,
        yaw,
        pitch,
        this.shake,
      )
    } else {
      this.starship?.hideMonitor()
      const key = session.id + Number(session.crew)
      if (key !== this.name || !this.model) {
        this.name = key
        this.model?.root.removeFromParent()
        this.model = this.assets.get(key) ?? buildVehicle(session.id, session.crew)
        this.assets.set(key, this.model)
        this.pivot.add(this.model.root)
      }

      const tail = session.afterEnd
      const model = setConfiguration(this.model, s, tail, pilot)
      const cam = this.camera
      if (tv && session.crew && !s && !this.recovery) {
        this.recovery = new Recovery()
        this.recovery.prepare(this.gl, cam, this.scene, this.model.payload)
      }
      const descent = returning ? 1 - smooth(altitude, 1.35, 3.1) : 0
      if (s?.dragon) this.site.root.visible = false
      else
        this.site.update(
          pilot,
          Boolean(returning),
          altitude,
          t,
          clock,
          s?.booster.offset ?? 0,
          !!returning && session.crew,
          descent,
        )
      this.flame.plume.visible = power > 0.04 && !pilot
      this.flame.plume.position.y = -model.center + (returning ? 0 : model.base)
      this.flame.plume.scale.setScalar((s?.stage === 1 || returning ? 1.7 : 1.04) * (0.35 + power * 0.65))
      this.flame.mat.uniforms.u.value = clock * 41
      if (pilot) {
        if (this.pivot.parent !== this.cabin.monitor) this.cabin.monitor.add(this.pivot)
        this.pivot.visible = !this.cabin.mobile
        this.pivot.scale.setScalar(10 / Math.max(s?.dragon ? 1.65 : 4, model.height))
        this.pivot.position.set(0, 0, 0)
        this.pivot.rotation.set(0, Math.sin(clock * 0.49) * 0.6, 0)
        if (returning) {
          cam.position.set(0, 10.5, 0)
          cam.rotation.set(-1.708 * descent + pitch, yaw, this.shake, 'YXZ')
        } else {
          cam.position.set(0, 9.3, 0)
          cam.rotation.set(pitch, yaw, this.shake, 'YXZ')
        }
      } else {
        if (this.pivot.parent !== this.scene) this.scene.add(this.pivot)
        this.pivot.visible = true
        this.pivot.scale.setScalar(1)
        this.pivot.position.set(0, model.center, 0)
        const roll = returning ? -tilt * 0.3 : -(s?.angle ?? 0) * rad * (1 - model.release)
        this.pivot.rotation.set(0, model.release * (0.26 * Math.sin(clock * 0.34) - 0.48), roll)
        const zoom = session.look.zoom
        const range = ground ? 13 + 72 * smooth(altitude, 0, 150) : model.height * 1.38
        const dist = range / zoom
        const azimuth = yaw + (ground ? -0.29 : 0.12)
        const elevation = ground
          ? -Math.atan2(model.center + altitude * 38, dist)
          : pitch - 0.025 + 0.2 * model.release + descent * 0.38
        const look = this.pivot.position.clone()
        look.y -= model.height * (this.width < this.height ? 0.125 : 0.057)
        const offset = new T.Vector3(
          Math.sin(azimuth) * Math.cos(elevation),
          Math.sin(elevation),
          Math.cos(azimuth) * Math.cos(elevation),
        )
        cam.position.copy(look).addScaledVector(offset, dist)
        cam.lookAt(look)
        cam.rotateZ(this.shake * 0.43)
      }
      if (cam.view?.enabled) cam.clearViewOffset()
      if (s?.dragon) {
        if (!this.recovery) {
          this.recovery = new Recovery()
          this.scene.add(this.recovery.root)
        }
        this.recovery.root.visible = true
        this.recovery.update(session, s, this.pivot, cam, model.center, yaw, pitch, this.shake)
      } else if (this.recovery) this.recovery.root.visible = false
      this.planet.render(this.gl, session, yaw, pitch, this.shake, cam)
      this.gl.clearDepth()
      this.gl.render(this.scene, cam)
    }
    if (pilot) {
      this.gl.clearDepth()
      this.cabin.camera.position.set(
        motion ? tilt * this.height * 0.004 : 0,
        motion ? this.shake * this.height * 0.75 : 0,
        this.height * (motion ? 1 + this.push : 1),
      )
      this.cabin.camera.position.x -= Math.sin(yaw) * this.height * 0.064
      const downward = smooth(-pitch, 0.38, 1.3)
      this.cabin.camera.position.y += this.height * (Math.sin(pitch) * 0.047 + downward * 0.116)
      this.cabin.camera.position.z += this.height * 0.068 * (1 - Math.cos(yaw))
      // Lean from the neck along the direction of gaze. Limit travel near
      // the knees and headrests, leaving the world and instrument scale intact.
      const lean =
        this.height * this.lean * (1 - 0.5 * Math.abs(Math.sin(pitch))) * (0.78 + 0.22 * Math.cos(yaw))
      this.cabin.camera.position.x -= lean * Math.sin(yaw) * Math.cos(pitch)
      this.cabin.camera.position.y += lean * Math.sin(pitch)
      if (!session.inModule)
        this.cabin.camera.position.y -=
          Math.max(0, lean) * 0.37 * Math.max(0, Math.cos(yaw) * Math.cos(pitch))
      this.cabin.camera.position.z -= lean * Math.cos(pitch) * Math.cos(yaw)
      this.hands.root.visible = pitch < -0.08
      if (this.hands.root.visible)
        this.hands.update(dt, clock, t, power, returning ? tilt * 2 : tilt * 1.35, motion)
      const fov = 53.130102 + downward * 23
      if (this.cabin.camera.fov !== fov) {
        this.cabin.camera.fov = fov
        this.cabin.camera.updateProjectionMatrix()
      }
      this.cabin.illuminate(altitude, session.lights, power, s?.stress ?? 0, this.planet.daylight, heat)
      this.cabin.overhead.update(session, pitch, dt)
      this.cabin.pose(yaw, pitch, this.shake)
      this.gl.render(this.cabin.scene, this.cabin.camera)
    }
  }

  dispose() {
    this.pivot.removeFromParent()
    this.hands.dispose()
    this.indicator.dispose()
    this.site.dispose()
    this.recovery?.dispose()
    this.starship?.dispose()
    this.cabin.dispose()
    this.planet.dispose()
    for (const m of this.assets.values()) disposeTree(m.root)
    disposeTree(this.flame.plume)
    this.gl.dispose()
  }
}
