export function createContext(canvas: HTMLCanvasElement): WebGL2RenderingContext {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    depth: true,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) throw new Error('WebGL2 is unavailable')
  return gl
}

export function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Failed to create shader')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'unknown shader error'
    gl.deleteShader(shader)
    throw new Error(log)
  }
  return shader
}

export function createProgram(
  gl: WebGL2RenderingContext,
  vert: string,
  frag: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vert)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, frag)
  const program = gl.createProgram()
  if (!program) throw new Error('Failed to create program')
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'unknown link error'
    gl.deleteProgram(program)
    throw new Error(log)
  }
  return program
}

export function assertNoGlError(gl: WebGL2RenderingContext, label: string): void {
  const err = gl.getError()
  if (err !== gl.NO_ERROR) {
    throw new Error(`${label}: WebGL error ${err}`)
  }
}

export type GpuMesh = {
  vao: WebGLVertexArrayObject
  count: number
  buffers: WebGLBuffer[]
}

export function uploadMesh(
  gl: WebGL2RenderingContext,
  mesh: {
    positions: Float32Array
    normals: Float32Array
    uvs: Float32Array
    barycentrics: Float32Array
    tangents: Float32Array
    indices: Uint32Array
  },
): GpuMesh {
  const vao = gl.createVertexArray()
  if (!vao) throw new Error('Failed to create VAO')
  gl.bindVertexArray(vao)
  const buffers: WebGLBuffer[] = []
  const bind = (location: number, data: Float32Array, size: number) => {
    const buf = gl.createBuffer()
    if (!buf) throw new Error('Failed to create buffer')
    buffers.push(buf)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
  }
  bind(0, mesh.positions, 3)
  bind(1, mesh.normals, 3)
  bind(2, mesh.uvs, 2)
  bind(3, mesh.barycentrics, 3)
  bind(4, mesh.tangents, 3)
  const ibo = gl.createBuffer()
  if (!ibo) throw new Error('Failed to create index buffer')
  buffers.push(ibo)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return { vao, count: mesh.indices.length, buffers }
}

export function deleteGpuMesh(gl: WebGL2RenderingContext, mesh: GpuMesh): void {
  gl.deleteVertexArray(mesh.vao)
  for (const buf of mesh.buffers) gl.deleteBuffer(buf)
}
