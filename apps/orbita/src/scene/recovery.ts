import * as T from 'three'
import type { Flight } from '../game/flight'
import type { Session } from '../game/session'
import { EntryEffects } from './entry'
import { Ocean } from './ocean'
import { Parachutes } from './parachutes'
import { clamp, mix, smooth } from './materials'

const rad = Math.PI / 180

// The ocean is in a separate coordinate system from the capsule monitor.
// Keep the camera and water on the same side of the waterline in every view.
export class Recovery {
  root = new T.Group()
  private ocean = new Ocean()
  private parachutes = new Parachutes()
  private effects = new EntryEffects()
  constructor() {
    this.root.add(this.ocean.root, this.parachutes.root, this.effects.root)
  }

  prepare(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, scene: T.Scene, capsule: T.Group) {
    gl.compile(this.effects.root, camera, scene)
    scene.add(this.root)
    // The plasma light changes the shader variant used by the capsule.
    gl.compile(capsule, camera, scene)
    this.root.visible = false
    gl.compile(capsule, camera, scene)
    gl.compile(this.ocean.root, camera, scene)
    gl.compile(this.parachutes.root, camera, scene)
  }

  update(
    session: Session,
    s: Flight,
    pivot: T.Group,
    cam: T.PerspectiveCamera,
    center: number,
    yaw: number,
    pitch: number,
    shake: number,
  ) {
    const d = s.dragon!
    const pilot = session.view === 'pilot'
    const ground = session.view === 'ground'
    const now = s.time + session.afterEnd
    const age = (stamp: number | null) => (stamp === null ? -1 : now - stamp)
    const burn = age(d.burnAt)
    const drogue = age(d.drogueAt)
    const main = age(d.mainAt)
    const splash = age(d.splashAt)
    const h = s.altitude
    const water = 1 - smooth(h, 0, 0.26)
    const clock = now * 0.47 + session.clock * 0.53
    const afloat = splash >= 0
    const rebound = afloat ? Math.exp(-2.2 * splash) * Math.sin(splash * 7.9) : 0
    const drift = afloat ? 0.024 * Math.sin(1.69 * clock) - 0.17 * rebound : 0
    const waterline = 0.449 - 0.19 * smooth(splash, 0, 0.19)
    const heave = drift + waterline - 0.449
    const waterY = center - 0.449 - h * 130
    this.ocean.root.visible = h < 3
    if (this.ocean.root.visible) {
      this.ocean.root.position.y = waterY
      this.ocean.update(clock, h, splash)
    }
    const hang = smooth(drogue, 0, 1)
    const calm = 1 - smooth(splash, 0, 2)
    const roll = hang * Math.sin(clock * 1.48) * 0.055 * calm
    const bob = afloat ? 0.061 * Math.cos(clock * 1.3) - rebound * 0.29 : 0
    this.parachutes.root.visible = drogue >= 0 && splash < 3.2
    if (this.parachutes.root.visible) {
      this.parachutes.root.position.y = center + heave
      this.parachutes.root.rotation.z = roll
      this.parachutes.update(drogue, main, splash)
    }
    if (pilot) {
      this.effects.root.visible = false
      cam.position.set(0, center + heave + 0.045, 0)
      const dip = session.prefs.shake ? roll + bob * 0.6 : 0
      const horizon = mix(0.1, 0.19, water)
      cam.rotation.set(clamp(pitch - horizon, -1.54, 1.54), yaw, shake + dip, 'YXZ')
      return
    }

    const descent = smooth(burn, 0, 3.5)
    const faceWind = smooth(burn, 11, 24)
    const low = 1 - smooth(h, 6, 44)
    const bank = s.angle * rad
    const rotate = mix(-1.48 * descent, 1.06, faceWind) * (1 - low)
    const released = d.standalone ? 1 : smooth(now - d.releasedAt, 0, 2.8)
    pivot.position.set(0, center + heave, 0)
    pivot.rotation.set(
      0.16 * (1 - descent) * released + bank * 0.84 + 0.035 * Math.sin(clock * 1.4) * hang,
      released * (-0.3 + 0.19 * Math.sin(clock * 0.37) - 0.21 * faceWind * (1 - low)),
      mix(-Math.PI / 2, rotate + roll + bob + 0.055 * Math.sin(clock * 0.44) * (1 - descent), released),
      'ZXY',
    )
    this.effects.root.position.copy(pivot.position)
    this.effects.root.quaternion.copy(pivot.quaternion)
    this.effects.update(d.heat, burn, clock)

    // Start pulling back just before the lines go taut. During the final
    // metres follow the capsule closely enough to see the spray.
    const mobile = (cam.aspect < 1.17 || window.innerWidth < 740) && !session.playback
    const approach = 1 - smooth(h, 0.018, 0.097)
    const drogueFrame = smooth(drogue, 0, 0.68)
    const mainFrame = smooth(main, 0, 1.16)
    const framed = drogueFrame * (1 - approach)
    const zoom = session.look.zoom
    const far = Math.max(mobile ? 22.25 : 12.25, 9.5 / cam.aspect)
    const near = Math.max(mobile ? 12 : 6.25, 4.65 / cam.aspect)
    const free = mix(2.75, 1.74, descent) + d.heat * 0.76 + 0.57 * Math.sin(Math.PI * descent)
    const frame = mix(4.1, free, released)
    const shipRange = Math.max(frame * (mobile ? 1.72 : 1.38), (frame * 1.1) / cam.aspect)
    const baseRange = mix(shipRange, mix(near, far, mainFrame), framed)
    const landingRange = Math.max(mobile ? 3.2 : 2.32, 1.66 / cam.aspect)
    const range = mix(baseRange, landingRange, approach)
    const distance = (ground ? mix(range * 1.34, 3.75, approach) : range) / zoom
    const aim = mix(1.84, 3.8, mainFrame) * framed
    const azimuth = yaw + (ground ? -0.7 : 0.11)
    const raise = mix(0.23, 0.037, drogueFrame)
    const base = ground ? mix(-0.74, 0.018, approach) : mix(raise, 0.122, approach)
    const elevation = Math.max(
      clamp(pitch + base, -1.48, 1.48),
      Math.asin(clamp((waterY + 0.12 - center - heave - aim) / distance, -1, 1)),
    )
    const look = pivot.position.clone()
    look.y += aim - mix(0.23, 0.08, released) * (1 - approach) * (1 - drogueFrame)
    cam.position
      .set(
        Math.sin(azimuth) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(azimuth) * Math.cos(elevation),
      )
      .multiplyScalar(distance)
      .add(look)
    cam.lookAt(look)
    cam.rotateZ(shake * 0.4)
    if (mobile) {
      const w = cam.aspect * 1000
      cam.setViewOffset(w, 1000, 0, 110, w, 1000)
    }
  }

  dispose() {
    this.ocean.dispose()
    this.parachutes.dispose()
    this.effects.dispose()
  }
}
