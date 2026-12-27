import { chunkKey, parseChunkKey, worldToChunk } from '../world/cells'
import {
  INTERACT_RANGE,
  LOOK_SENS,
  MAX_PITCH,
  PLAYER_RADIUS,
  WALK_SPEED,
} from '../world/constants'
import { resolveCollision, tryMove } from '../world/collision'
import { generateChunk } from '../world/generate'
import { isPresetId } from '../world/presets'
import { spawnPose } from '../world/spawn'
import { streamDelta } from '../world/stream'
import type { Aabb, ChunkPlan, Interactable, PlayerPose, PresetId } from '../world/types'
import { SceneRenderer } from '../scene/renderer'
import { CorridorAudio } from './audio'
import { InputController } from './input'
import type { HudSnapshot, KoridoryApi } from './types'

export type SessionListener = (snapshot: HudSnapshot) => void

function randomSeed(): string {
  return `1986-${Math.floor(Math.random() * 1_000_000).toString(16)}`
}

export class GameSession {
  private renderer: SceneRenderer
  private input: InputController
  private audio = new CorridorAudio()
  private plans = new Map<string, ChunkPlan>()
  private pose: PlayerPose
  private preset: PresetId = 'office-1986'
  private seed = '1986'
  private sector = 0
  private flashlight = false
  private lightsOn = true
  private distance = 0
  private menuOpen = false
  private soundOn = false
  private fps = 60
  private frames = 0
  private fpsStamp = 0
  private lastTime = 0
  private bobPhase = 0
  private running = false
  private listener: SessionListener | null = null
  private hudStamp = 0
  private interactQueued = false

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new SceneRenderer(canvas, this.preset)
    this.input = new InputController(canvas)
    this.pose = spawnPose(this.seed, this.preset, this.sector)
    this.syncStream()
  }

  start(listener: SessionListener): void {
    this.listener = listener
    this.running = true
    this.lastTime = performance.now()
    this.fpsStamp = this.lastTime
    window.addEventListener('resize', this.onResize)
    this.renderer.renderer.setAnimationLoop(this.onFrame)
    this.publishHud(true)
    this.attachDebug()
  }

  dispose(): void {
    this.running = false
    this.renderer.renderer.setAnimationLoop(null)
    window.removeEventListener('resize', this.onResize)
    this.input.dispose()
    this.audio.dispose()
    this.renderer.dispose()
    if (window.__KORIDORY__) {
      delete window.__KORIDORY__
    }
  }

  setMenuOpen(open: boolean): void {
    this.menuOpen = open
    this.publishHud(true)
  }

  setSound(on: boolean): void {
    this.soundOn = on
    this.audio.setEnabled(on)
    this.publishHud(true)
  }

  setPreset(id: PresetId): void {
    this.preset = id
    this.renderer.rebuildPreset(id)
    this.pose = spawnPose(this.seed, this.preset, this.sector)
    this.plans.clear()
    this.syncStream()
    this.publishHud(true)
  }

  setSeed(seed: string): void {
    const next = seed.trim() === '' ? '1986' : seed.trim()
    this.seed = next
    this.sector = 0
    this.distance = 0
    this.lightsOn = true
    this.pose = spawnPose(this.seed, this.preset, this.sector)
    this.plans.clear()
    this.renderer.rebuildPreset(this.preset)
    this.syncStream()
    this.publishHud(true)
  }

  regenerate(): void {
    this.setSeed(randomSeed())
  }

  toggleFlashlight(): void {
    this.flashlight = !this.flashlight
    this.publishHud(true)
  }

  interact(): void {
    this.interactQueued = true
  }

  snapshot(): HudSnapshot {
    const chunk = worldToChunk(this.pose.x, this.pose.z)
    return {
      x: this.pose.x,
      z: this.pose.z,
      yaw: this.pose.yaw,
      pitch: this.pose.pitch,
      preset: this.preset,
      seed: this.seed,
      sector: this.sector,
      chunkX: chunk.cx,
      chunkZ: chunk.cz,
      flashlight: this.flashlight,
      fps: this.fps,
      renderer: this.renderer.rendererLabel,
      chunkCount: this.plans.size,
      lightsOn: this.lightsOn,
      distance: this.distance,
      menuOpen: this.menuOpen,
      soundOn: this.soundOn,
      stickVisible: this.input.stickVisible,
      stickX: this.input.stickX,
      stickY: this.input.stickY,
      stickOriginX: this.input.stickOriginX,
      stickOriginY: this.input.stickOriginY,
      nearbyHint: this.nearbyHint(),
    }
  }

  loadedPlans(): Map<string, ChunkPlan> {
    return this.plans
  }

  private onResize = (): void => {
    this.renderer.resize()
  }

  private onFrame = (time: number): void => {
    if (!this.running) {
      return
    }
    const dt = Math.min(0.05, (time - this.lastTime) / 1000)
    this.lastTime = time
    this.tick(dt, time / 1000)
    this.renderer.render()
    this.frames += 1
    if (time - this.fpsStamp >= 400) {
      this.fps = Math.round((this.frames * 1000) / (time - this.fpsStamp))
      this.frames = 0
      this.fpsStamp = time
    }
    if (time - this.hudStamp >= 80) {
      this.hudStamp = time
      this.publishHud(false)
    }
  }

  private tick(dt: number, timeSec: number): void {
    if (this.input.consumeFlashlight()) {
      this.flashlight = !this.flashlight
    }
    if (this.input.consumeInteract() || this.interactQueued) {
      this.interactQueued = false
      this.applyInteract()
    }

    const look = this.input.consumeLook()
    this.pose.yaw -= look.dx * LOOK_SENS
    this.pose.pitch -= look.dy * LOOK_SENS
    this.pose.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pose.pitch))

    const axes = this.menuOpen ? { forward: 0, strafe: 0 } : this.input.axes()
    const sin = Math.sin(this.pose.yaw)
    const cos = Math.cos(this.pose.yaw)
    const dx = (sin * axes.forward + cos * axes.strafe) * WALK_SPEED * dt
    const dz = (-cos * axes.forward + sin * axes.strafe) * WALK_SPEED * dt
    const walls = this.nearbyWalls()
    const next = tryMove(this.pose.x, this.pose.z, dx, dz, walls, PLAYER_RADIUS)
    const walked = Math.hypot(next.x - this.pose.x, next.z - this.pose.z)
    this.distance += walked
    this.pose.x = next.x
    this.pose.z = next.z

    const moving = walked > 0.001
    if (moving) {
      this.bobPhase += dt * 9.2
    }
    const bob = moving ? Math.sin(this.bobPhase) * 0.035 : Math.sin(this.bobPhase) * 0.008
    this.audio.footstep(timeSec, moving)
    this.syncStream()
    this.renderer.syncChunks(this.plans)
    this.renderer.update(
      this.pose,
      bob,
      timeSec,
      this.lightsOn,
      this.flashlight,
      this.plans,
    )
  }

  private nearbyWalls(): Aabb[] {
    const chunk = worldToChunk(this.pose.x, this.pose.z)
    const walls: Aabb[] = []
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const plan = this.plans.get(chunkKey(chunk.cx + dx, chunk.cz + dz))
        if (plan) {
          walls.push(...plan.walls)
        }
      }
    }
    return walls
  }

  private nearbyInteractable(): Interactable | null {
    return this.nearestInteractableWithin(INTERACT_RANGE)
  }

  private nearestAnyInteractable(): Interactable | null {
    return this.nearestInteractableWithin(Number.POSITIVE_INFINITY)
  }

  private nearestInteractableWithin(maxDist: number): Interactable | null {
    let best: Interactable | null = null
    let bestDist = maxDist
    for (const plan of this.plans.values()) {
      for (const item of plan.interactables) {
        const dist = Math.hypot(item.x - this.pose.x, item.z - this.pose.z)
        if (dist < bestDist) {
          bestDist = dist
          best = item
        }
      }
    }
    return best
  }

  private nearbyHint(): string {
    const item = this.nearbyInteractable()
    if (!item) {
      return ''
    }
    switch (item.kind) {
      case 'exit':
        return 'Дверь выхода · E'
      case 'breaker':
        return 'Щиток · E'
      case 'switch':
        return 'Выключатель · E'
      default: {
        const exhaustive: never = item.kind
        return exhaustive
      }
    }
  }

  private applyInteract(): void {
    const item = this.nearbyInteractable()
    if (!item) {
      return
    }
    switch (item.kind) {
      case 'exit':
        this.sector += 1
        this.lightsOn = true
        this.pose = spawnPose(this.seed, this.preset, this.sector)
        this.plans.clear()
        this.syncStream()
        break
      case 'breaker':
      case 'switch':
        this.lightsOn = !this.lightsOn
        break
      default: {
        const exhaustive: never = item.kind
        throw new Error(String(exhaustive))
      }
    }
  }

  private syncStream(): void {
    const delta = streamDelta(this.plans.keys(), this.pose.x, this.pose.z)
    for (const key of delta.dispose) {
      this.plans.delete(key)
    }
    for (const key of delta.load) {
      const coord = parseChunkKey(key)
      this.plans.set(
        key,
        generateChunk(this.seed, this.preset, coord, this.sector),
      )
    }
  }

  private publishHud(force: boolean): void {
    if (!this.listener) {
      return
    }
    if (!force && !this.running) {
      return
    }
    this.listener(this.snapshot())
  }

  private attachDebug(): void {
    const api: KoridoryApi = {
      getState: () => {
        const snap = this.snapshot()
        return {
          x: snap.x,
          z: snap.z,
          yaw: snap.yaw,
          pitch: snap.pitch,
          preset: snap.preset,
          seed: snap.seed,
          sector: snap.sector,
          flashlight: snap.flashlight,
          fps: snap.fps,
          renderer: snap.renderer,
          chunkCount: snap.chunkCount,
          lightsOn: snap.lightsOn,
        }
      },
      setPreset: (id) => {
        if (isPresetId(id)) {
          this.setPreset(id)
        }
      },
      setSeed: (seed) => {
        this.setSeed(seed)
      },
      setFlashlight: (on) => {
        this.flashlight = on
        this.publishHud(true)
      },
      setMove: (forward, strafe) => {
        this.input.scripted = { forward, strafe }
      },
      look: (dx, dy) => {
        this.input.addLook(dx, dy)
      },
      interact: () => {
        this.interact()
      },
      openMenu: () => {
        this.setMenuOpen(true)
      },
      closeMenu: () => {
        this.setMenuOpen(false)
      },
      nearestInteractable: () => {
        const item = this.nearestAnyInteractable()
        if (!item) {
          return null
        }
        return { kind: item.kind, x: item.x, z: item.z }
      },
      warpTo: (x, z, yaw) => {
        this.pose.x = x
        this.pose.z = z
        this.pose.yaw = yaw
        this.syncStream()
        const resolved = resolveCollision(
          this.pose.x,
          this.pose.z,
          this.nearbyWalls(),
          PLAYER_RADIUS,
        )
        this.pose.x = resolved.x
        this.pose.z = resolved.z
        this.publishHud(true)
      },
    }
    window.__KORIDORY__ = api
  }
}
