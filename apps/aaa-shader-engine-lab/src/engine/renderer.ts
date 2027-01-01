import {
  keyLightDir,
  mat4LookAt,
  mat4Mul,
  mat4Normal,
  mat4Perspective,
} from './math'
import {
  assertNoGlError,
  createProgram,
  deleteGpuMesh,
  uploadMesh,
  type GpuMesh,
} from './gl'
import { DEPTH_FRAG, DEPTH_VERT, MESH_FRAG, MESH_VERT, SKY_FRAG, SKY_VERT } from './shaders'
import type {
  CameraPose,
  CompareState,
  EngineUniforms,
  FrameStats,
  MeshData,
  SceneFrame,
  Vec3,
  ViewMode,
} from './types'
import { viewModeInfo } from './view-modes'

const SHADOW_SIZE = 1024
const NEAR = 0.08
const FAR = 80

type Loc = Record<string, WebGLUniformLocation | null>

export class EngineRenderer {
  readonly gl: WebGL2RenderingContext
  private meshProg: WebGLProgram
  private depthProg: WebGLProgram
  private skyProg: WebGLProgram
  private meshLoc: Loc
  private depthLoc: Loc
  private skyLoc: Loc
  private cache = new Map<MeshData, GpuMesh>()
  private shadowFbo: WebGLFramebuffer
  private shadowTex: WebGLTexture
  private skyVao: WebGLVertexArrayObject
  private skyBuf: WebGLBuffer
  stats: FrameStats = { fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, passes: [] }
  private fpsEma = 60
  private lastMs = 16

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    this.meshProg = createProgram(gl, MESH_VERT, MESH_FRAG)
    this.depthProg = createProgram(gl, DEPTH_VERT, DEPTH_FRAG)
    this.skyProg = createProgram(gl, SKY_VERT, SKY_FRAG)
    this.meshLoc = locations(gl, this.meshProg, [
      'uModel', 'uView', 'uProj', 'uLightVP', 'uNormalMat', 'uCam', 'uAlbedo',
      'uMetallic', 'uRoughness', 'uAnisotropy', 'uKeyDir', 'uKeyColor', 'uFillDir',
      'uFillColor', 'uSky', 'uGround', 'uShadowMap', 'uShadowSize', 'uMode',
      'uDebugMode', 'uSplit', 'uSplitOn', 'uResolution', 'uNear', 'uFar', 'uEarthShade',
    ])
    this.depthLoc = locations(gl, this.depthProg, ['uModel', 'uLightVP'])
    this.skyLoc = locations(gl, this.skyProg, ['uBg', 'uResolution', 'uTime'])
    const shadow = createShadowTarget(gl)
    this.shadowFbo = shadow.fbo
    this.shadowTex = shadow.tex
    const sky = createSkyQuad(gl)
    this.skyVao = sky.vao
    this.skyBuf = sky.buf
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.cullFace(gl.BACK)
  }

  resize(width: number, height: number): void {
    this.gl.viewport(0, 0, width, height)
  }

  draw(
    frame: SceneFrame,
    camera: CameraPose,
    uniforms: EngineUniforms,
    mode: ViewMode,
    compare: CompareState,
    time: number,
    width: number,
    height: number,
  ): void {
    const t0 = performance.now()
    const gl = this.gl
    const aspect = width / Math.max(1, height)
    const view = mat4LookAt(camera.position, camera.target, [0, 1, 0])
    const proj = mat4Perspective(camera.fovY, aspect, NEAR, FAR)
    const keyDir = keyLightDir(uniforms.keyAzimuth, uniforms.keyElevation)
    const lightEye: Vec3 = [keyDir[0] * 10, keyDir[1] * 10, keyDir[2] * 10]
    const lightView = mat4LookAt(lightEye, [0, 0, 0], [0, 1, 0])
    const lightProj = ortho(-6, 6, -6, 6, 0.5, 24)
    const lightVP = mat4Mul(lightProj, lightView)
    const fillDir: Vec3 = [-keyDir[0] * 0.4, 0.35, -keyDir[2] * 0.4]

    let drawCalls = 0
    let triangles = 0

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo)
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(this.depthProg)
    gl.uniformMatrix4fv(this.depthLoc.uLightVP, false, lightVP)
    gl.cullFace(gl.FRONT)
    for (const item of frame.items) {
      const gpu = this.gpu(item.mesh)
      gl.uniformMatrix4fv(this.depthLoc.uModel, false, item.model)
      gl.bindVertexArray(gpu.vao)
      gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_INT, 0)
      drawCalls += 1
    }
    gl.cullFace(gl.BACK)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, height)
    gl.clearColor(0.02, 0.02, 0.03, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(this.skyProg)
    gl.uniform1i(this.skyLoc.uBg, frame.background === 'workshop' ? 0 : 1)
    gl.uniform2f(this.skyLoc.uResolution, width, height)
    gl.uniform1f(this.skyLoc.uTime, time)
    gl.bindVertexArray(this.skyVao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    drawCalls += 1
    gl.enable(gl.DEPTH_TEST)

    gl.useProgram(this.meshProg)
    gl.uniformMatrix4fv(this.meshLoc.uView, false, view)
    gl.uniformMatrix4fv(this.meshLoc.uProj, false, proj)
    gl.uniformMatrix4fv(this.meshLoc.uLightVP, false, lightVP)
    gl.uniform3fv(this.meshLoc.uCam, camera.position)
    gl.uniform3fv(this.meshLoc.uKeyDir, keyDir)
    gl.uniform3fv(this.meshLoc.uKeyColor, scale3(frame.keyColor, uniforms.exposure))
    gl.uniform3fv(this.meshLoc.uFillDir, fillDir)
    gl.uniform3fv(this.meshLoc.uFillColor, frame.fillColor)
    gl.uniform3fv(this.meshLoc.uSky, frame.ambientSky)
    gl.uniform3fv(this.meshLoc.uGround, frame.ambientGround)
    gl.uniform2f(this.meshLoc.uShadowSize, SHADOW_SIZE, SHADOW_SIZE)
    gl.uniform1i(this.meshLoc.uMode, viewModeInfo(mode).gl)
    gl.uniform1i(this.meshLoc.uDebugMode, viewModeInfo(compare.debugMode).gl)
    gl.uniform1f(this.meshLoc.uSplit, compare.split)
    gl.uniform1f(this.meshLoc.uSplitOn, compare.enabled ? 1 : 0)
    gl.uniform2f(this.meshLoc.uResolution, width, height)
    gl.uniform1f(this.meshLoc.uNear, NEAR)
    gl.uniform1f(this.meshLoc.uFar, FAR)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex)
    gl.uniform1i(this.meshLoc.uShadowMap, 0)

    for (const item of frame.items) {
      const gpu = this.gpu(item.mesh)
      gl.uniformMatrix4fv(this.meshLoc.uModel, false, item.model)
      gl.uniformMatrix3fv(this.meshLoc.uNormalMat, false, mat4Normal(item.model))
      gl.uniform3fv(this.meshLoc.uAlbedo, item.albedo)
      gl.uniform1f(this.meshLoc.uMetallic, item.metallic)
      gl.uniform1f(this.meshLoc.uRoughness, clamp01(item.roughness * uniforms.roughnessScale))
      gl.uniform1f(this.meshLoc.uAnisotropy, item.anisotropy)
      gl.uniform1f(this.meshLoc.uEarthShade, item.material === 'earth' ? 1 : 0)
      gl.bindVertexArray(gpu.vao)
      gl.drawElements(gl.TRIANGLES, gpu.count, gl.UNSIGNED_INT, 0)
      drawCalls += 1
      triangles += gpu.count / 3
    }

    assertNoGlError(gl, 'draw')
    const frameMs = performance.now() - t0
    this.lastMs = this.lastMs * 0.85 + frameMs * 0.15
    this.fpsEma = this.fpsEma * 0.9 + (1000 / Math.max(this.lastMs, 0.001)) * 0.1
    const passes = ['shadow', 'sky', mode === 'final' && !compare.enabled ? 'pbr-aces' : `view:${mode}`]
    if (compare.enabled) passes.push(`split:${compare.debugMode}`)
    this.stats = {
      fps: this.fpsEma,
      frameMs: this.lastMs,
      drawCalls,
      triangles,
      passes,
    }
  }

  dispose(): void {
    const gl = this.gl
    for (const gpu of this.cache.values()) deleteGpuMesh(gl, gpu)
    this.cache.clear()
    gl.deleteProgram(this.meshProg)
    gl.deleteProgram(this.depthProg)
    gl.deleteProgram(this.skyProg)
    gl.deleteFramebuffer(this.shadowFbo)
    gl.deleteTexture(this.shadowTex)
    gl.deleteVertexArray(this.skyVao)
    gl.deleteBuffer(this.skyBuf)
  }

  private gpu(mesh: MeshData): GpuMesh {
    const hit = this.cache.get(mesh)
    if (hit) return hit
    const gpu = uploadMesh(this.gl, mesh)
    this.cache.set(mesh, gpu)
    return gpu
  }
}

function locations(gl: WebGL2RenderingContext, program: WebGLProgram, names: string[]): Loc {
  const loc: Loc = {}
  for (const name of names) loc[name] = gl.getUniformLocation(program, name)
  return loc
}

function createShadowTarget(gl: WebGL2RenderingContext): { fbo: WebGLFramebuffer; tex: WebGLTexture } {
  const tex = gl.createTexture()
  const fbo = gl.createFramebuffer()
  if (!tex || !fbo) throw new Error('Failed to create shadow target')
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Shadow FBO incomplete: ${status}`)
  return { fbo, tex }
}

function createSkyQuad(gl: WebGL2RenderingContext): { vao: WebGLVertexArrayObject; buf: WebGLBuffer } {
  const vao = gl.createVertexArray()
  const buf = gl.createBuffer()
  if (!vao || !buf) throw new Error('Failed to create sky quad')
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)
  return { vao, buf }
}

function ortho(l: number, r: number, b: number, t: number, n: number, f: number) {
  const m = new Float32Array(16)
  m[0] = 2 / (r - l)
  m[5] = 2 / (t - b)
  m[10] = -2 / (f - n)
  m[12] = -(r + l) / (r - l)
  m[13] = -(t + b) / (t - b)
  m[14] = -(f + n) / (f - n)
  m[15] = 1
  return m
}

function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s]
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0.04, v))
}
