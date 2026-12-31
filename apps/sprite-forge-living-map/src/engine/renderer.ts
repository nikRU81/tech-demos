import { actorColumn, type Actor } from './actor'
import { frameRect, type ActorAtlas, type PieceRecord } from './atlas'
import { sunFromDay, type LightState } from './lighting'
import type { Particle } from './particles'
import { MAP_SIZE, TANK_AT, mapView, type Launch, type Shard, type World } from './world'

const VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uView;
uniform vec4 uRect;
uniform vec4 uUv;
out vec2 vUv;
out vec2 vMap;
void main() {
  vec2 p = uRect.xy + aPos * uRect.zw;
  vMap = p;
  vUv = uUv.xy + aPos * uUv.zw;
  vec2 clip = vec2(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vMap;
uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform sampler2D uDepth;
uniform vec3 uSun;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uFloodPos[3];
uniform vec3 uFloodColor[3];
uniform float uFlash;
uniform vec2 uFlashAt;
uniform float uUseMaps;
uniform float uParallax;
uniform vec2 uShift;
out vec4 outColor;
void main() {
  vec2 uv = vUv + uShift * uParallax * 0.0008;
  vec4 albedo = texture(uAlbedo, uv);
  if (albedo.a < 0.04) discard;
  vec3 lit = albedo.rgb;
  if (uUseMaps > 0.5) {
    vec3 n = normalize(texture(uNormal, uv).xyz * 2.0 - 1.0);
    float depth = texture(uDepth, uv).r;
    float ndl = max(dot(n, normalize(uSun)), 0.0);
    lit = albedo.rgb * (uAmbient + uSunColor * ndl * (0.42 + 0.7 * depth));
    for (int i = 0; i < 3; i++) {
      float dist = distance(vMap, uFloodPos[i].xy);
      float fall = max(0.0, 1.0 - dist / uFloodPos[i].z);
      lit += albedo.rgb * uFloodColor[i] * fall * fall;
    }
    if (uFlash > 0.0) {
      float dist = distance(vMap, uFlashAt);
      float amount = uFlash * max(0.0, 1.0 - dist / 320.0);
      lit += vec3(1.3, 0.95, 0.45) * amount;
    }
  }
  outColor = vec4(lit, albedo.a);
}`

const PART_VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uView;
uniform vec4 uRect;
void main() {
  vec2 p = uRect.xy + aPos * uRect.zw;
  vec2 clip = vec2(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}`

const PART_FRAG = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() { outColor = uColor; }`

const GLOW_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uAlbedo;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec4 albedo = texture(uAlbedo, vUv);
  if (albedo.a < 0.04) discard;
  outColor = vec4(albedo.rgb, albedo.a * uAlpha);
}`

type GpuTex = WebGLTexture

type LayerGpu = {
  albedo: GpuTex
  normal: GpuTex
  depth: GpuTex
  parallax: number
}

export type SceneAssets = {
  layers: LayerGpu[]
  glow: GpuTex
  actor: GpuTex
  actorNormal: GpuTex
  actorDepth: GpuTex
  rocket: GpuTex
  tank: GpuTex
  pieces: { albedo: GpuTex; normal: GpuTex; w: number; h: number }[]
  atlas: ActorAtlas
  pieceRecords: PieceRecord[]
  launchSize: [number, number]
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('shader alloc failed')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? 'shader compile failed')
  }
  return shader
}

function program(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const prog = gl.createProgram()
  if (!prog) throw new Error('program alloc failed')
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vert))
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) ?? 'program link failed')
  }
  return prog
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`failed to load ${url}`))
    image.src = url
  })
}

function textureFrom(gl: WebGL2RenderingContext, image: TexImageSource): GpuTex {
  const tex = gl.createTexture()
  if (!tex) throw new Error('texture alloc failed')
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  return tex
}

function flatTexture(gl: WebGL2RenderingContext, rgba: [number, number, number, number]): GpuTex {
  const data = new Uint8Array(rgba)
  const tex = gl.createTexture()
  if (!tex) throw new Error('texture alloc failed')
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  return tex
}

export async function loadScene(gl: WebGL2RenderingContext, base: string, atlas: ActorAtlas, pieces: PieceRecord[]): Promise<SceneAssets> {
  const url = (path: string) => `${base}assets/${path}`
  const layerNames = ['sky', 'terrain', 'water', 'pads', 'foreground'] as const
  const parallax = [0.15, 0.45, 0.55, 0.7, 1]
  const layers: LayerGpu[] = []
  for (let i = 0; i < layerNames.length; i += 1) {
    const name = layerNames[i]
    const [albedo, normal, depth] = await Promise.all([
      loadImage(url(`layers/${name}.png`)),
      loadImage(url(`layers/${name}-n.png`)),
      loadImage(url(`layers/${name}-d.png`)),
    ])
    layers.push({
      albedo: textureFrom(gl, albedo),
      normal: textureFrom(gl, normal),
      depth: textureFrom(gl, depth),
      parallax: parallax[i] ?? 1,
    })
  }
  const [actor, actorNormal, rocket, tank, glow] = await Promise.all([
    loadImage(url('actor/atlas.png')),
    loadImage(url('actor/atlas-n.png')),
    loadImage(url('rocket/launch.png')),
    loadImage(url('tank.png')),
    loadImage(url('layers/glow.png')),
  ])
  const pieceTex = []
  for (const piece of pieces) {
    const [albedo, normal] = await Promise.all([
      loadImage(url(`pieces/${piece.file}`)),
      loadImage(url(`pieces/${piece.normal}`)),
    ])
    pieceTex.push({ albedo: textureFrom(gl, albedo), normal: textureFrom(gl, normal), w: piece.frameSize[0], h: piece.frameSize[1] })
  }
  return {
    layers,
    glow: textureFrom(gl, glow),
    actor: textureFrom(gl, actor),
    actorNormal: textureFrom(gl, actorNormal),
    actorDepth: flatTexture(gl, [180, 180, 180, 255]),
    rocket: textureFrom(gl, rocket),
    tank: textureFrom(gl, tank),
    pieces: pieceTex,
    atlas,
    pieceRecords: pieces,
    launchSize: [128, 256],
  }
}

export class Renderer {
  private gl: WebGL2RenderingContext
  private lit: WebGLProgram
  private flat: WebGLProgram
  private glow: WebGLProgram
  private quad: WebGLBuffer
  private scene: SceneAssets

  constructor(canvas: HTMLCanvasElement, scene: SceneAssets) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
    if (!gl) throw new Error('WebGL2 is required')
    this.gl = gl
    this.scene = scene
    this.lit = program(gl, VERT, FRAG)
    this.flat = program(gl, PART_VERT, PART_FRAG)
    this.glow = program(gl, VERT, GLOW_FRAG)
    const quad = gl.createBuffer()
    if (!quad) throw new Error('buffer alloc failed')
    this.quad = quad
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  }

  resize(width: number, height: number): void {
    const canvas = this.gl.canvas as HTMLCanvasElement
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    this.gl.viewport(0, 0, width, height)
  }

  draw(world: World, light: LightState, view: { w: number; h: number }): void {
    const gl = this.gl
    gl.clearColor(0.36, 0.52, 0.68, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, 0, view.w, view.h)
    const fitted = mapView(view.w, view.h)
    const scale = fitted.scale
    const ox = fitted.ox + Math.sin(world.time * 40) * world.shake * 6
    const oy = fitted.oy + Math.cos(world.time * 36) * world.shake * 4
    const shiftX = (world.actor.x - MAP_SIZE.w / 2) * scale
    const shiftY = (world.actor.y - MAP_SIZE.h / 2) * scale

    const drawLit = (
      albedo: GpuTex,
      normal: GpuTex,
      depth: GpuTex,
      rect: [number, number, number, number],
      uv: [number, number, number, number],
      parallax: number,
      maps: boolean,
    ) => {
      gl.useProgram(this.lit)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
      const loc = gl.getAttribLocation(this.lit, 'aPos')
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      gl.uniform2f(gl.getUniformLocation(this.lit, 'uView'), view.w, view.h)
      gl.uniform4f(gl.getUniformLocation(this.lit, 'uRect'), rect[0], rect[1], rect[2], rect[3])
      gl.uniform4f(gl.getUniformLocation(this.lit, 'uUv'), uv[0], uv[1], uv[2], uv[3])
      gl.uniform3f(gl.getUniformLocation(this.lit, 'uSun'), light.sun[0], light.sun[1], light.sun[2])
      gl.uniform3f(gl.getUniformLocation(this.lit, 'uSunColor'), light.sunColor[0], light.sunColor[1], light.sunColor[2])
      gl.uniform3f(gl.getUniformLocation(this.lit, 'uAmbient'), light.ambient[0], light.ambient[1], light.ambient[2])
      for (let i = 0; i < 3; i += 1) {
        const flood = light.floods[i]
        gl.uniform3f(
          gl.getUniformLocation(this.lit, `uFloodPos[${i}]`),
          ox + (flood?.x ?? 0) * scale,
          oy + (flood?.y ?? 0) * scale,
          (flood?.radius ?? 1) * scale,
        )
        gl.uniform3f(gl.getUniformLocation(this.lit, `uFloodColor[${i}]`), flood?.color[0] ?? 0, flood?.color[1] ?? 0, flood?.color[2] ?? 0)
      }
      gl.uniform1f(gl.getUniformLocation(this.lit, 'uFlash'), light.flash)
      gl.uniform2f(gl.getUniformLocation(this.lit, 'uFlashAt'), ox + light.flashAt[0] * scale, oy + light.flashAt[1] * scale)
      gl.uniform1f(gl.getUniformLocation(this.lit, 'uUseMaps'), maps ? 1 : 0)
      gl.uniform1f(gl.getUniformLocation(this.lit, 'uParallax'), parallax)
      gl.uniform2f(gl.getUniformLocation(this.lit, 'uShift'), shiftX, shiftY)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, albedo)
      gl.uniform1i(gl.getUniformLocation(this.lit, 'uAlbedo'), 0)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, normal)
      gl.uniform1i(gl.getUniformLocation(this.lit, 'uNormal'), 1)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, depth)
      gl.uniform1i(gl.getUniformLocation(this.lit, 'uDepth'), 2)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }

    const mapRect = (x: number, y: number, w: number, h: number, parallax: number): [number, number, number, number] => [
      ox + (x - (world.actor.x - MAP_SIZE.w / 2) * parallax * 0.04) * scale,
      oy + (y - (world.actor.y - MAP_SIZE.h / 2) * parallax * 0.04) * scale,
      w * scale,
      h * scale,
    ]

    for (const layer of this.scene.layers) {
      drawLit(layer.albedo, layer.normal, layer.depth, mapRect(0, 0, MAP_SIZE.w, MAP_SIZE.h, layer.parallax), [0, 0, 1, 1], layer.parallax, true)
    }

    this.drawGlow(world, view, ox, oy, scale)

    if (!world.tankBroken) {
      drawLit(this.scene.tank, this.scene.actorDepth, this.scene.actorDepth, mapRect(TANK_AT.x - 28, TANK_AT.y - 70, 56, 81, 0.7), [0, 0, 1, 1], 0, false)
    }

    this.drawActor(world.actor, drawLit, mapRect)
    this.drawLaunches(world.launches, drawLit, mapRect)
    this.drawShards(world.shards, drawLit, mapRect)
    this.drawParticles(world.particles.items, view, ox, oy, scale)
    gl.disable(gl.SCISSOR_TEST)
  }

  private drawGlow(world: World, view: { w: number; h: number }, ox: number, oy: number, scale: number): void {
    const night = sunFromDay(world.day).night
    if (night < 0.04) return
    const gl = this.gl
    const blink = 0.55 + 0.45 * Math.max(0, Math.sin(world.time * 3.2))
    gl.useProgram(this.glow)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    const loc = gl.getAttribLocation(this.glow, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(this.glow, 'uView'), view.w, view.h)
    gl.uniform4f(gl.getUniformLocation(this.glow, 'uRect'), ox, oy, MAP_SIZE.w * scale, MAP_SIZE.h * scale)
    gl.uniform4f(gl.getUniformLocation(this.glow, 'uUv'), 0, 0, 1, 1)
    gl.uniform1f(gl.getUniformLocation(this.glow, 'uAlpha'), night * blink)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.scene.glow)
    gl.uniform1i(gl.getUniformLocation(this.glow, 'uAlbedo'), 0)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  }

  private drawActor(
    actor: Actor,
    drawLit: (albedo: GpuTex, normal: GpuTex, depth: GpuTex, rect: [number, number, number, number], uv: [number, number, number, number], parallax: number, maps: boolean) => void,
    mapRect: (x: number, y: number, w: number, h: number, parallax: number) => [number, number, number, number],
  ): void {
    const atlas = this.scene.atlas
    const column = actorColumn(actor, atlas)
    const rect = frameRect(atlas, actor.direction, column)
    const atlasW = atlas.frameWidth * 12
    const atlasH = atlas.frameHeight * 8
    const uv: [number, number, number, number] = [rect.x / atlasW, rect.y / atlasH, rect.w / atlasW, rect.h / atlasH]
    const w = atlas.frameWidth * atlas.scale
    const h = atlas.frameHeight * atlas.scale
    const x = actor.x - atlas.anchor[0] * atlas.scale
    const y = actor.y - atlas.anchor[1] * atlas.scale
    drawLit(this.scene.actor, this.scene.actorNormal, this.scene.actorDepth, mapRect(x, y, w, h, 0.7), uv, 0, true)
  }

  private drawLaunches(
    launches: Launch[],
    drawLit: (albedo: GpuTex, normal: GpuTex, depth: GpuTex, rect: [number, number, number, number], uv: [number, number, number, number], parallax: number, maps: boolean) => void,
    mapRect: (x: number, y: number, w: number, h: number, parallax: number) => [number, number, number, number],
  ): void {
    const pads: Record<string, [number, number]> = {
      'pad-a': [340, 430],
      'pad-b': [700, 470],
      'pad-c': [1020, 410],
    }
    for (const launch of launches) {
      const pad = pads[launch.padId]
      if (!pad) continue
      const frame = launch.phase === 'ready' ? 0 : launch.frame
      if (launch.phase === 'spent') continue
      const col = frame % 4
      const row = Math.floor(frame / 4)
      const uv: [number, number, number, number] = [col / 4, row / 4, 0.25, 0.25]
      const lift = launch.phase === 'liftoff' ? launch.time * 40 : 0
      const [fw, fh] = this.scene.launchSize
      drawLit(
        this.scene.rocket,
        this.scene.actorDepth,
        this.scene.actorDepth,
        mapRect(pad[0] - fw / 2, pad[1] - 229 - lift, fw, fh, 0.7),
        uv,
        0,
        false,
      )
    }
  }

  private drawShards(
    shards: Shard[],
    drawLit: (albedo: GpuTex, normal: GpuTex, depth: GpuTex, rect: [number, number, number, number], uv: [number, number, number, number], parallax: number, maps: boolean) => void,
    mapRect: (x: number, y: number, w: number, h: number, parallax: number) => [number, number, number, number],
  ): void {
    for (const shard of shards) {
      const piece = this.scene.pieces[shard.piece]
      if (!piece) continue
      const w = piece.w * 2
      const h = piece.h * 2
      drawLit(piece.albedo, piece.normal, this.scene.actorDepth, mapRect(shard.x - w / 2, shard.y - h, w, h, 0.7), [0, 0, 0.25, 1], 0, true)
    }
  }

  private drawParticles(items: Particle[], view: { w: number; h: number }, ox: number, oy: number, scale: number): void {
    const gl = this.gl
    gl.useProgram(this.flat)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    const loc = gl.getAttribLocation(this.flat, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    gl.uniform2f(gl.getUniformLocation(this.flat, 'uView'), view.w, view.h)
    for (const particle of items) {
      const fade = particle.life / particle.maxLife
      let color: [number, number, number, number] = [0.8, 0.75, 0.6, 0.35 * fade]
      let w = particle.size
      let h = particle.size
      switch (particle.kind) {
        case 'dust':
          color = [0.75, 0.7, 0.55, 0.28 * fade]
          break
        case 'flag':
          color = [0.78, 0.28, 0.2, 0.9]
          w = 16 + Math.sin(particle.phase) * 4
          h = 8
          break
        case 'water':
          color = [0.7, 0.9, 1, 0.35 * fade]
          w = particle.size * 2
          h = 1.5
          break
        case 'steam':
          color = [0.85, 0.86, 0.88, 0.22 * fade]
          break
        default: {
          const neverKind: never = particle.kind
          throw new Error(`unknown particle ${String(neverKind)}`)
        }
      }
      gl.uniform4f(gl.getUniformLocation(this.flat, 'uRect'), ox + particle.x * scale, oy + particle.y * scale, w * scale, h * scale)
      gl.uniform4f(gl.getUniformLocation(this.flat, 'uColor'), color[0], color[1], color[2], color[3])
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }
}
