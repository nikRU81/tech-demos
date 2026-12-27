import { autopilotInput } from './autopilot.ts'
import {
  drivenWheels,
  splitAxleTorque,
  splitCenterTorque,
  transferRatio,
} from './drivetrain.ts'
import {
  add,
  clamp,
  cross,
  dot,
  integrateQuat,
  length,
  normalize,
  quatToEuler,
  rotateVec,
  scale,
  sub,
  vec3,
  yawQuat,
} from './math.ts'
import { evaluateContact, weatherWetness } from './soil.ts'
import {
  REST_LENGTH,
  WHEEL_RADIUS,
  clampTravel,
  springDamperForce,
} from './suspension.ts'
import {
  biomeAt,
  carveRut,
  createTerrain,
  heightAt,
  type TerrainField,
} from './terrain.ts'
import {
  DEFAULT_CONFIG,
  WHEEL_IDS,
  type CameraMode,
  type CourseId,
  type DiffLock,
  type DriveInput,
  type DriveMode,
  type Quat,
  type SimConfig,
  type SimSnapshot,
  type TransferCase,
  type Vec3,
  type WeatherId,
  type WheelId,
  type WheelSnapshot,
  type WinchState,
} from './types.ts'

const MASS = 2180
const WHEELBASE = 2.72
const TRACK = 1.58
const CG_TO_MOUNT = 0.2
const WHEEL_INERTIA = 2.6
const ENGINE_TORQUE = 260
const IXX = 640
const IYY = 820
const IZZ = 560
export const FIXED_STEP = 1 / 120

const LOCAL_MOUNT: Record<WheelId, Vec3> = {
  FL: { x: -TRACK * 0.5, y: -CG_TO_MOUNT, z: WHEELBASE * 0.5 },
  FR: { x: TRACK * 0.5, y: -CG_TO_MOUNT, z: WHEELBASE * 0.5 },
  RL: { x: -TRACK * 0.5, y: -CG_TO_MOUNT, z: -WHEELBASE * 0.5 },
  RR: { x: TRACK * 0.5, y: -CG_TO_MOUNT, z: -WHEELBASE * 0.5 },
}

interface WheelState {
  omega: number
  compression: number
  compressionRate: number
  slip: number
  mu: number
  sinkage: number
  biome: WheelSnapshot['biome']
  grounded: boolean
  contact: Vec3
  driveTorque: number
}

export interface SimWorld {
  config: SimConfig
  terrain: TerrainField
  time: number
  position: Vec3
  velocity: Vec3
  rotation: Quat
  angularVelocity: Vec3
  wheels: Record<WheelId, WheelState>
  input: DriveInput
  winch: WinchState
  cameraMode: CameraMode
  stuckTime: number
  lastRutCm: number
}

function emptyWheel(): WheelState {
  return {
    omega: 0,
    compression: 0.12,
    compressionRate: 0,
    slip: 0,
    mu: 0.7,
    sinkage: 0,
    biome: 'dry',
    grounded: true,
    contact: vec3(),
    driveTorque: 0,
  }
}

function spawnHeight(terrain: TerrainField, x: number, z: number): number {
  return heightAt(terrain, x, z) + WHEEL_RADIUS + REST_LENGTH - 0.12 + CG_TO_MOUNT
}

export function createWorld(
  partial: Partial<SimConfig> = {},
  terrain?: TerrainField,
): SimWorld {
  const config: SimConfig = { ...DEFAULT_CONFIG, ...partial }
  const field = terrain ?? createTerrain(config.course)
  const startZ = -16
  const world: SimWorld = {
    config,
    terrain: field,
    time: 0,
    position: vec3(0, spawnHeight(field, 0, startZ), startZ),
    velocity: vec3(),
    rotation: yawQuat(0),
    angularVelocity: vec3(),
    wheels: {
      FL: emptyWheel(),
      FR: emptyWheel(),
      RL: emptyWheel(),
      RR: emptyWheel(),
    },
    input: { throttle: 0, brake: 0, steer: 0 },
    winch: { engaged: false },
    cameraMode: 'chase',
    stuckTime: 0,
    lastRutCm: 0,
  }
  return world
}

export function resetWorld(world: SimWorld, course?: CourseId): void {
  const nextCourse = course ?? world.config.course
  const rebuilt = createWorld({ ...world.config, course: nextCourse })
  world.config = rebuilt.config
  world.terrain = rebuilt.terrain
  world.time = 0
  world.position = rebuilt.position
  world.velocity = rebuilt.velocity
  world.rotation = rebuilt.rotation
  world.angularVelocity = rebuilt.angularVelocity
  world.wheels = rebuilt.wheels
  world.input = rebuilt.input
  world.winch = { engaged: false }
  world.stuckTime = 0
  world.lastRutCm = 0
}

export function setInput(world: SimWorld, input: DriveInput): void {
  world.input = {
    throttle: clamp(input.throttle, 0, 1),
    brake: clamp(input.brake, 0, 1),
    steer: clamp(input.steer, -1, 1),
  }
}

export function setWeather(world: SimWorld, weather: WeatherId): void {
  world.config.weather = weather
}

export function setCourse(world: SimWorld, course: CourseId): void {
  resetWorld(world, course)
}

export function setTransfer(world: SimWorld, transfer: TransferCase): void {
  world.config.transfer = transfer
}

export function setCenterLock(world: SimWorld, lock: DiffLock): void {
  world.config.centerLock = lock
}

export function setRearLock(world: SimWorld, lock: DiffLock): void {
  world.config.rearLock = lock
}

export function setTirePressure(world: SimWorld, bar: number): void {
  world.config.tirePressureBar = clamp(bar, 0.8, 2.6)
}

export function setSuspensionStiffness(world: SimWorld, value: number): void {
  world.config.suspensionStiffness = clamp(value, 0.55, 1.7)
}

export function setDriveMode(world: SimWorld, mode: DriveMode): void {
  world.config.driveMode = mode
}

export function setCameraMode(world: SimWorld, mode: CameraMode): void {
  world.cameraMode = mode
}

export function toggleWinch(world: SimWorld): void {
  if (world.winch.engaged) {
    world.winch = { engaged: false }
    return
  }
  let best = 0
  let bestDist = Number.POSITIVE_INFINITY
  world.terrain.anchors.forEach((anchor, index) => {
    const dist = Math.hypot(anchor.x - world.position.x, anchor.z - world.position.z)
    if (dist < bestDist) {
      bestDist = dist
      best = index
    }
  })
  world.winch = { engaged: true, anchorIndex: best }
}

function chassisAxes(rotation: Quat): { right: Vec3; up: Vec3; forward: Vec3 } {
  return {
    right: rotateVec(rotation, vec3(1, 0, 0)),
    up: rotateVec(rotation, vec3(0, 1, 0)),
    forward: rotateVec(rotation, vec3(0, 0, 1)),
  }
}

function applyDriveTorques(world: SimWorld): void {
  const throttle = world.input.throttle
  const ratio = transferRatio(world.config.transfer)
  const driven = drivenWheels(world.config.transfer)
  let spin = 0
  let spinCount = 0
  for (const id of WHEEL_IDS) {
    if (!driven[id]) continue
    spin += Math.abs(world.wheels[id].omega)
    spinCount += 1
  }
  const avgSpin = spinCount > 0 ? spin / spinCount : 0
  const rpmFactor = clamp(1.18 - avgSpin / 48, 0.28, 1)
  const total = ENGINE_TORQUE * ratio * throttle * rpmFactor
  const frontOmega = (world.wheels.FL.omega + world.wheels.FR.omega) * 0.5
  const rearOmega = (world.wheels.RL.omega + world.wheels.RR.omega) * 0.5
  const center = splitCenterTorque(
    total,
    world.config.transfer,
    world.config.centerLock,
    frontOmega,
    rearOmega,
  )
  const front = splitAxleTorque(
    center.front,
    world.config.centerLock,
    { left: world.wheels.FL.omega, right: world.wheels.FR.omega },
    { left: world.wheels.FL.mu, right: world.wheels.FR.mu },
  )
  const rear = splitAxleTorque(
    center.rear,
    world.config.rearLock,
    { left: world.wheels.RL.omega, right: world.wheels.RR.omega },
    { left: world.wheels.RL.mu, right: world.wheels.RR.mu },
  )
  world.wheels.FL.driveTorque = driven.FL ? front.left : 0
  world.wheels.FR.driveTorque = driven.FR ? front.right : 0
  world.wheels.RL.driveTorque = driven.RL ? rear.left : 0
  world.wheels.RR.driveTorque = driven.RR ? rear.right : 0
}

interface StepForces {
  force: Vec3
  torque: Vec3
}

function gatherForces(world: SimWorld, carve: boolean, h: number): StepForces {
  const axes = chassisAxes(world.rotation)
  let force = vec3(0, -MASS * 9.81, 0)
  let torque = vec3()
  const wetness = weatherWetness(world.config.weather)
  const steerAngle = world.input.steer * 0.48
  let maxSink = 0

  for (const id of WHEEL_IDS) {
    const wheel = world.wheels[id]
    const mount = add(world.position, rotateVec(world.rotation, LOCAL_MOUNT[id]))
    const down = scale(axes.up, -1)
    const groundY = heightAt(world.terrain, mount.x, mount.z)
    const biome = biomeAt(world.terrain, mount.x, mount.z)
    wheel.biome = biome
    const mountToGround = (mount.y - groundY) / Math.max(0.35, -down.y)
    const compressionRaw = REST_LENGTH + WHEEL_RADIUS - mountToGround
    const prev = wheel.compression
    wheel.compression = clampTravel(Math.max(0, compressionRaw))
    wheel.compressionRate = (wheel.compression - prev) / h
    wheel.grounded = compressionRaw > 0.01
    const contact = vec3(mount.x, groundY, mount.z)
    wheel.contact = contact

    if (!wheel.grounded) {
      wheel.mu = 0
      wheel.sinkage = 0
      wheel.slip = 0
      wheel.omega *= 0.995
      continue
    }

    const susp = springDamperForce(
      Math.max(compressionRaw, 0),
      wheel.compressionRate,
      world.config.suspensionStiffness,
    )
    const pair = id === 'FL' || id === 'RL' ? (id === 'FL' ? 'FR' : 'RR') : id === 'FR' ? 'FL' : 'RL'
    const anti = (wheel.compression - world.wheels[pair].compression) * 7000
    const nForce = scale(axes.up, susp + anti)
    force = add(force, nForce)
    torque = add(torque, cross(sub(contact, world.position), nForce))

    const steered = id === 'FL' || id === 'FR'
    const yawSteer = steered ? steerAngle : 0
    const wheelForward = normalize(
      add(scale(axes.forward, Math.cos(yawSteer)), scale(axes.right, Math.sin(yawSteer))),
    )
    const wheelRight = normalize(cross(axes.up, wheelForward))
    const pointVel = add(world.velocity, cross(world.angularVelocity, sub(contact, world.position)))
    const vLong = dot(pointVel, wheelForward)
    const vLat = dot(pointVel, wheelRight)
    const wheelSpeed = wheel.omega * WHEEL_RADIUS
    const slip = (wheelSpeed - vLong) / Math.max(Math.abs(wheelSpeed), Math.abs(vLong), 0.45)
    const slipAngle = Math.atan2(vLat, Math.max(Math.abs(vLong), 0.6))
    wheel.slip = slip

    const contactEval = evaluateContact({
      biome,
      pressureBar: world.config.tirePressureBar,
      loadN: susp,
      wetness,
      slip,
      slipAngle,
    })
    wheel.mu = contactEval.mu
    wheel.sinkage = contactEval.sinkageM
    maxSink = Math.max(maxSink, contactEval.sinkageM)

    const driveForce = wheel.driveTorque / WHEEL_RADIUS
    const gripCap = contactEval.mu * susp
    let fx = clamp(driveForce * 0.55 + contactEval.tractionN * 0.45, -gripCap, gripCap)
    fx -= Math.sign(vLong) * Math.min(Math.abs(vLong) * 40, contactEval.rollingN)
    fx -= world.input.brake * 3800 * Math.sign(vLong || wheel.omega || 1)
    fx = clamp(fx, -gripCap * 1.05, gripCap * 1.05)
    const fy = -contactEval.lateralN
    const tire = add(scale(wheelForward, fx), scale(wheelRight, fy))
    force = add(force, tire)
    torque = add(torque, cross(sub(contact, world.position), tire))

    if (carve) {
      const resist = fx * WHEEL_RADIUS
      const brakeT = world.input.brake * 1600 * Math.sign(wheel.omega || 1)
      wheel.omega += ((wheel.driveTorque - resist - brakeT) / WHEEL_INERTIA) * h
      wheel.omega = clamp(wheel.omega, -70, 70)
    }

    if (carve && (biome === 'mud' || biome === 'clay' || biome === 'ford' || biome === 'dry')) {
      const cell = world.terrain.size / (world.terrain.res - 1)
      const depth = Math.min(0.0016, contactEval.sinkageM * (0.022 + Math.abs(slip) * 0.03))
      carveRut(
        world.terrain,
        contact.x,
        contact.z,
        Math.max(contactEval.patchWidthM * 2.1, cell * 1.7),
        depth,
        0.55 + wetness * 0.4,
      )
    }
  }

  world.lastRutCm = maxSink * 100

  const speed = length(world.velocity)
  if (speed > 0.2) {
    force = add(force, scale(world.velocity, -0.42 * speed))
  }

  if (world.winch.engaged) {
    const anchor = world.terrain.anchors[world.winch.anchorIndex]
    if (anchor) {
      const target = vec3(anchor.x, heightAt(world.terrain, anchor.x, anchor.z) + 0.8, anchor.z)
      const delta = sub(target, world.position)
      const dist = length(delta)
      if (dist > 0.4) {
        const pull = scale(normalize(delta), 14500)
        force = add(force, pull)
      }
    }
  }

  const euler = quatToEuler(world.rotation)
  const axesNow = chassisAxes(world.rotation)
  torque = add(torque, scale(axesNow.forward, -euler.roll * 3200))
  torque = add(torque, scale(axesNow.right, euler.pitch * 2600))
  torque = add(torque, scale(world.angularVelocity, -260))
  return { force, torque }
}

function integrate(world: SimWorld, dt: number, carve: boolean): void {
  applyDriveTorques(world)
  const a = gatherForces(world, false, dt)
  const b = a
  const acc2 = scale(b.force, 1 / MASS)
  const alpha2 = vec3(b.torque.x / IXX, b.torque.y / IYY, b.torque.z / IZZ)
  world.velocity = add(world.velocity, scale(acc2, dt))
  world.angularVelocity = add(world.angularVelocity, scale(alpha2, dt))
  world.velocity = vec3(
    clamp(world.velocity.x, -28, 28),
    clamp(world.velocity.y, -18, 18),
    clamp(world.velocity.z, -28, 28),
  )
  world.angularVelocity = vec3(
    clamp(world.angularVelocity.x, -2.2, 2.2),
    clamp(world.angularVelocity.y, -2.4, 2.4),
    clamp(world.angularVelocity.z, -2.2, 2.2),
  )
  world.position = add(world.position, scale(world.velocity, dt))
  world.rotation = integrateQuat(world.rotation, world.angularVelocity, dt)

  const floor = heightAt(world.terrain, world.position.x, world.position.z) + 0.42
  if (world.position.y < floor) {
    world.position.y = floor
    if (world.velocity.y < 0) world.velocity.y *= -0.12
  }
  world.position.x = clamp(world.position.x, -44, 44)
  world.position.z = clamp(world.position.z, -44, 44)
  if (carve) gatherForces(world, true, dt)
}

export function stepWorld(world: SimWorld, dt: number): void {
  if (!(dt > 0)) return
  const steps = Math.max(1, Math.round(dt / FIXED_STEP))
  const h = dt / steps
  for (let i = 0; i < steps; i += 1) {
    if (world.config.driveMode === 'autopilot') {
      const yaw = quatToEuler(world.rotation).yaw
      const speed = Math.hypot(world.velocity.x, world.velocity.z)
      if (speed < 0.45 && world.input.throttle > 0.4) world.stuckTime += h
      else world.stuckTime = Math.max(0, world.stuckTime - h)
      setInput(world, autopilotInput(world.position, yaw, speed, world.config.course, world.stuckTime))
      if (world.stuckTime > 2.6 && !world.winch.engaged) toggleWinch(world)
      if (world.stuckTime < 0.2 && world.winch.engaged && speed > 1.6) toggleWinch(world)
    }
    integrate(world, h, true)
    world.time += h
  }
}

export function snapshot(world: SimWorld): SimSnapshot {
  const euler = quatToEuler(world.rotation)
  const wheels: WheelSnapshot[] = WHEEL_IDS.map((id) => {
    const wheel = world.wheels[id]
    return {
      id,
      biome: wheel.biome,
      travelMm: wheel.compression * 1000,
      slipPct: clamp(Math.abs(wheel.slip) * 100, 0, 100),
      mu: wheel.mu,
      sinkageCm: wheel.sinkage * 100,
      omega: wheel.omega,
      grounded: wheel.grounded,
      contact: wheel.contact,
    }
  })
  const slipPct = wheels.reduce((sum, wheel) => sum + wheel.slipPct, 0) / wheels.length
  const muAvg = wheels.reduce((sum, wheel) => sum + wheel.mu, 0) / wheels.length
  const winchAnchor =
    world.winch.engaged && world.terrain.anchors[world.winch.anchorIndex]
      ? {
          x: world.terrain.anchors[world.winch.anchorIndex].x,
          y:
            heightAt(
              world.terrain,
              world.terrain.anchors[world.winch.anchorIndex].x,
              world.terrain.anchors[world.winch.anchorIndex].z,
            ) + 1.1,
          z: world.terrain.anchors[world.winch.anchorIndex].z,
        }
      : null
  return {
    time: world.time,
    course: world.config.course,
    weather: world.config.weather,
    cameraHint: world.cameraMode,
    driveMode: world.config.driveMode,
    transfer: world.config.transfer,
    centerLock: world.config.centerLock,
    rearLock: world.config.rearLock,
    tirePressureBar: world.config.tirePressureBar,
    suspensionStiffness: world.config.suspensionStiffness,
    speedKmh: Math.hypot(world.velocity.x, world.velocity.z) * 3.6,
    rollDeg: (euler.roll * 180) / Math.PI,
    pitchDeg: (euler.pitch * 180) / Math.PI,
    rutDepthCm: world.lastRutCm,
    tractionPct: clamp(muAvg * 100, 0, 100),
    slipPct,
    wetness: weatherWetness(world.config.weather),
    steer: world.input.steer,
    position: { ...world.position },
    rotation: { ...world.rotation },
    wheels,
    winch: world.winch,
    winchAnchor,
    anchors: world.terrain.anchors,
    terrainRevision: world.terrain.revision,
  }
}

export function runFor(world: SimWorld, seconds: number): void {
  const steps = Math.round(seconds / FIXED_STEP)
  for (let i = 0; i < steps; i += 1) stepWorld(world, FIXED_STEP)
}
