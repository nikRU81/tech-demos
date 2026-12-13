import * as T from 'three'
import { tv } from '../../game/platform'
import { clamp, randomStream } from '@/kit/math'
import { steamTexture } from '@/kit/steam'

const turn = 2 * Math.PI
const unit = (x: number) => clamp(x, 0, 1)

function turbulence(seed: number) {
  const rng = randomStream(seed)
  const size = 128
  const pixels = new Uint8Array(size * size)
  const ease = (x: number) => x * x * (3 - 2 * x)
  for (const [n, weight] of [
    [8, 115],
    [16, 72],
    [32, 44],
    [64, 24],
  ]) {
    const grid = Float32Array.from({ length: n * n }, rng)
    const sample = (x: number, y: number) => grid[(y % n) * n + (x % n)]
    for (let i = 0; i < pixels.length; i++) {
      const x = ((i % size) * n) / size
      const y = (Math.floor(i / size) * n) / size
      const a = Math.floor(x)
      const b = Math.floor(y)
      const u = ease(x - a)
      const v = ease(y - b)
      const low = (1 - u) * sample(a, b) + u * sample(a + 1, b)
      const high = (1 - u) * sample(a, b + 1) + u * sample(a + 1, b + 1)
      pixels[i] += weight * ((1 - v) * low + v * high)
    }
  }
  const map = new T.DataTexture(pixels, size, size, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

function strips(rows: number) {
  const plane = new T.PlaneGeometry(1, 1, 1, rows)
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position', plane.attributes.position)
  geo.setAttribute('uv', plane.attributes.uv)
  return geo
}

function batch(parent: T.Group, geometry: T.BufferGeometry, material: T.ShaderMaterial, order: number) {
  const mesh = new T.Mesh(geometry, material)
  mesh.renderOrder = order
  mesh.frustumCulled = false // Positions are expanded on the GPU.
  parent.add(mesh)
  parent.visible = false
  return mesh
}

function jets(booster: boolean, noise: T.Texture) {
  const group = new T.Group()
  const geo = strips(10)
  const bells = [0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 3]
  function ring(count: number, radius: number, mouth: number, offset = 0) {
    for (let i = 0; i < count; i++) {
      const a = offset + (turn * i) / count
      bells.push(radius * Math.sin(a), radius * Math.cos(a), mouth, 1)
    }
  }
  if (booster) {
    ring(3, 0.86, 0.58)
    ring(10, 2.34, 0.58)
    ring(20, 3.84, 0.58)
  } else {
    ring(3, 1.16, 0.58, Math.PI / 3)
    ring(3, 2.96, 1.13)
  }
  geo.setAttribute('bell', new T.InstancedBufferAttribute(new Float32Array(bells), 4))
  const uniforms = {
    noiseMap: { value: noise },
    root: { value: new T.Vector4() },
    clock: { value: 0 },
    power: { value: 0 },
    air: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 bell;
      uniform vec4 root;
      uniform float air, clock;
      varying vec4 part;
      void main() {
        float kind = bell.w;
        float t = 1. - uv.y;
        float x = uv.x * 2. - 1.;
        bool core = kind == 1.;
        vec2 origin = core ? bell.xy : root.xy;
        vec3 p = (modelViewMatrix * vec4(origin.x, 0., origin.y, 1.)).xyz;
        vec3 axis = -modelViewMatrix[1].xyz;
        float scale = length(axis);
        float phase = dot(origin, vec2(4.1, 7.5));
        part = vec4(x, t, kind, phase);
        if (kind > 1.5) {
          float nearBell = 3. - kind;
          p += axis * mix(.41, .079, nearBell) * root.w;
          vec2 q = uv * 2. - 1.;
          p.xy += q * scale * root.z * mix(4.6, 2.7, nearBell);
          part.xy = q;
        } else {
          vec3 side = cross(axis, p);
          side = dot(side,side) > 1.e-10 ? normalize(side) : vec3(1.,0.,0.);
          float width;
          float extent;
          if (core) {
            extent = min(root.w * .62, (9. + bell.z * 6.) * (1. + .11 * sin(phase + clock * 24.)));
            width = bell.z * (1.04 + t * (1.7 - 1.31 * air));
          } else {
            extent = root.w;
            width = root.z * (1.1 + t * (4.7 - 3.9 * air) + t*t * 1.42);
            x += t * .072 * sin(clock * 18. - t * 14.);
          }
          p += axis * (t * extent) + side * (x * width * scale);
        }
        gl_Position = projectionMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float clock, power, air;
      varying vec4 part;
      void main() {
        float x = part.x, t = part.y;
        float r = abs(x);
        float energy = smoothstep(0., .115, power) * (.57 + .43 * power);
        vec3 c;
        float a;
        if (part.z > 1.5) {
          float fall = max(0., 1. - dot(part.xy, part.xy));
          c = mix(vec3(.23,.22,.56), vec3(1.,.34,.07), (part.z - 2.) * air);
          a = fall * fall * fall * .47;
        } else if (part.z > .5) {
          float shock = .5 + .5 * cos(t * 29. + .34 * sin(clock * 34. + part.w));
          float diamond = 1. - smoothstep(.18, .78, r + .52 * shock * air);
          a = (1. - smoothstep(.29, 1., r)) * (1. - t) * (.78 + .55 * diamond);
          c = mix(vec3(.23,.32,1.), vec3(.91,.91,1.), diamond);
          c += vec3(.52,.29,.07) * air * (1. - t);
        } else {
          float n = texture2D(noiseMap, vec2(x * .65, t * 1.8 - clock * 2.1)).r;
          float f = texture2D(noiseMap, vec2(x * 2.1 + n * .19, t * 3.2 - clock * 3.6)).r;
          float flame = n * .63 + f * .37;
          float density = 1. - smoothstep(.09, .76 + flame * .23, r + (.5 - n) * .38);
          float fade = 1. - smoothstep(.21, 1., t + (.5 - flame) * .55);
          a = density * fade * smoothstep(0., .135, t) * (.4 + 1.28 * flame);
          float hot = smoothstep(.095, .45, t + .21 * (flame - .5)) * air;
          c = mix(vec3(.45,.42,1.), vec3(1.,.37,.075), hot);
          c += vec3(.59,.47,.31) * density * (1. - smoothstep(.2,.62,t));
          a *= mix(.43, 1., air);
        }
        float alpha = a * energy;
        gl_FragColor = vec4(c * alpha, alpha * .61);
      }`,
  })
  batch(group, geo, mat, 6)

  function pose(time: number, power: number, air: number, landing: boolean) {
    group.visible = power > 0.002
    if (!group.visible) return
    const engines = booster ? (landing ? (power > 0.54 ? 13 : 3) : 33) : power < 0.15 ? 1 : landing ? 3 : 6
    geo.instanceCount = 3 + engines
    const radius = engines === 1 ? 0.62 : engines === 3 ? 1.75 : engines === 13 ? 3.08 : 4.46
    const length = engines === 1 ? 17 : engines === 3 ? 35 : engines === 13 ? 57 : booster ? 81 : 54
    const flicker = 1 + 0.025 * Math.sin(time * 59) + 0.018 * Math.sin(time * 83)
    uniforms.root.value.set(
      engines === 1 ? bells[12] : 0,
      engines === 1 ? bells[13] : 0,
      radius,
      length * (0.5 + 0.5 * Math.sqrt(power)) * flicker,
    )
    uniforms.clock.value = time
    uniforms.power.value = power
    uniforms.air.value = air
  }
  return { group, pose }
}

function reentry(noise: T.Texture) {
  const group = new T.Group()
  const sections = [
    [53.31, 0.04, 0.04, 0],
    [53.07, 0.69, 0.69, 0],
    [52.1, 1.48, 1.48, 0],
    [50, 2.69, 2.69, 0],
    [48.6, 3.15, 3.45, 0],
    [46, 4.01, 6.62, 0],
    [44.4, 4.49, 8.04, 0],
    [42.4, 4.88, 8.16, 0],
    [40.5, 5.07, 5.66, 0],
    [36, 5.31, 5.56, 0],
    [30, 5.38, 5.68, 0],
    [21, 5.49, 5.82, 0],
    [15, 5.62, 6.06, 0],
    [12, 5.75, 7.9, 0],
    [8.6, 5.83, 9.48, 0],
    [4, 5.96, 9.71, 0],
    [0, 6.2, 9.94, 0],
    [-5, 6.63, 11.24, 1.25],
    [-11, 7.21, 11.95, 3.23],
    [-18, 7.94, 12.82, 5.9],
    [-26, 8.9, 14.07, 9.2],
    [-36, 10.2, 15.33, 13.4],
    [-48, 11.84, 17.6, 18.6],
    [-62, 13.8, 20.23, 25.3],
  ]
  const geo = new T.LatheGeometry(
    sections.map(([y, r]) => new T.Vector2(r, y)),
    32,
    -2.7,
    5.4,
  )
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const [y, radius, span, shift] = sections[i % sections.length]
    const x = position.getX(i)
    const wing = (x / radius) ** 4
    position.setXYZ(i, x * (1 + wing * (span / radius - 1)), y, shift - position.getZ(i))
    uv.setY(i, (53.7 - y) / 115.7)
  }
  geo.computeVertexNormals()
  const uniforms = { heat: { value: 0 }, clock: { value: 0 }, noiseMap: { value: noise } }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms,
    vertexShader: `
      uniform float clock;
      varying vec3 flow;
      void main(){
        vec3 p = position;
        float wake = smoothstep(.38,.92,uv.y);
        float wave = sin(uv.x*23. + uv.y*37. - clock*12.);
        p.xz *= 1. + (.008 + wake * .14) * wave;
        p.z += wake * 1.73 * sin(uv.y * 21. - clock * 7.);
        vec4 mv = modelViewMatrix * vec4(p,1.);
        float rim = 1. - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz)));
        flow = vec3(uv, rim);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 flow;
      uniform float clock, heat;
      uniform sampler2D noiseMap;
      void main(){
        float u = flow.x;
        float v = flow.y;
        float edge = abs(u * 2. - 1.);
        float n = texture2D(noiseMap, vec2(3. * u, 1.8 * v - .89 * clock)).r;
        float f = texture2D(noiseMap, vec2(8.5 * u + n * .31, 2.7 * v - 1.54 * clock)).r;
        float streams = smoothstep(.19, .91, .46 * n + .54 * f);
        float nose = 1. - smoothstep(.0, .094, v);
        float wing = (1. - smoothstep(.015,.175,abs(edge - .58))) *
                     (1. - smoothstep(.02,.093,min(abs(v - .13),abs(v - .36))));
        float limb = flow.z * flow.z;
        float fade = 1. - smoothstep(.37,1.,v + (.48 - streams) * v * .42);
        float glow = .08 + .43 * streams + .84 * limb + .58 * wing + .66 * nose;
        float alpha = glow * heat * fade * (1. - smoothstep(.60, 1., edge));
        vec3 color = mix(vec3(.96,.094,.028), vec3(.65,.056,.22), smoothstep(.34,.77,v));
        color += vec3(.19,.51,.18) * smoothstep(.35,1.46,glow) * heat;
        gl_FragColor = vec4(color, min(1.,alpha));
      }`,
  })
  mat.addEventListener('dispose', () => noise.dispose())
  batch(group, geo, mat, 6)
  function pose(time: number, heat: number) {
    group.visible = heat > 0.002
    uniforms.clock.value = time
    uniforms.heat.value = heat
  }
  return { group, pose }
}

// Sort only live sprites. Uniforms are uploaded after onBeforeRender, whereas
// Three uploads geometry attributes before that callback (one stale frame on seek).
function steam(seed: number) {
  const rng = randomStream(seed + 806)
  const group = new T.Group()
  const atlas = steamTexture()
  const count = tv ? 16 : 48
  const geo = strips(1)
  const channel = () => Array.from({ length: count }, () => new T.Vector4())
  const origins = channel()
  const motions = channel()
  const lights = channel()
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      atlas: { value: atlas },
      origins: { value: origins },
      motions: { value: motions },
      lights: { value: lights },
    },
    defines: { PUFFS: count },
    vertexShader: `
      uniform vec4 origins[PUFFS], motions[PUFFS], lights[PUFFS];
      varying vec2 tile;
      varying vec4 lighting;
      void main() {
        vec4 origin = origins[gl_InstanceID];
        vec4 motion = motions[gl_InstanceID];
        float c = cos(motion.x), s = sin(motion.x);
        vec2 offset = mat2(c,s,-s,c) * (position.xy * vec2(1., motion.y)) * origin.w;
        vec4 p = modelViewMatrix * vec4(origin.xyz, 1.);
        vec3 up = modelViewMatrix[1].xyz;
        float scale = length(up);
        p.xy += offset * scale;
        float height = origin.y + dot(offset, up.xy) / scale;
        lighting = vec4(lights[gl_InstanceID].xyz, height);
        tile = (motion.zw + uv * .99 + .005) / 3.;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 tile;
      varying vec4 lighting;
      void main() {
        vec4 tex = texture2D(atlas, tile);
        float shade = (smoothstep(.12, .91, tex.r) * .91 + tex.g * .08) * lighting.y;
        vec3 color = mix(vec3(.14,.17,.21), vec3(.98,.92,.85), min(1., shade));
        color += vec3(1.52,.53,.13) * lighting.z * (1. - .7 * tex.b);
        gl_FragColor = vec4(color, tex.a * lighting.x * smoothstep(.05, 2.57, lighting.w));
      }`,
  })
  mat.addEventListener('dispose', () => atlas.dispose())
  const mesh = batch(group, geo, mat, 7)
  const particles = Array.from({ length: count }, (_, i) => ({
    i,
    a: rng(),
    b: rng(),
    c: rng(),
    d: rng(),
    e: rng(),
    f: rng(),
    x: 0,
    y: 0,
    z: 0,
    width: 0,
    stretch: 0,
    angle: 0,
    depth: 0,
    opacity: 0,
    warmth: 0,
    shade: 0,
  }))
  const live: typeof particles = []
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const m = mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements
    for (const p of live) p.depth = m[2] * p.x + m[6] * p.y + m[10] * p.z
    live.sort((p, q) => p.depth - q.depth || p.i - q.i)
    for (let i = 0; i < live.length; i++) {
      const p = live[i]
      origins[i].set(p.x, p.y, p.z, p.width)
      motions[i].set(p.angle, p.stretch, p.i % 3, 2 - Math.floor(p.i / 18))
      lights[i].set(p.opacity, p.shade, p.warmth, 0)
    }
    geo.instanceCount = live.length
    mat.uniformsNeedUpdate = true
  }
  function pose(time: number, age: number, dust: number, power: number, landing: boolean) {
    live.length = 0
    group.visible = dust > 0.002 && (landing || (age > -2 && age < 12))
    if (!group.visible) return
    const flow = landing ? dust : unit((age + 2) * 2) * dust
    const fire = power * (landing ? 0.68 : unit(1 - age / 4.2))
    for (const p of particles) {
      const { i, a, b, c, d, e, f } = p
      const vent = i >= count * 0.75
      const roll = i < count * 0.375
      const phase = a + time * (vent ? 0.82 : 0.26)
      const cycle = phase - Math.floor(phase)
      const agePuff = landing || vent ? cycle * 3.7 : Math.max(0, age + 1.73 - 3.25 * a * a)
      const life = landing || vent ? Math.sin(cycle * Math.PI) : unit(agePuff * 4) * unit((9 - agePuff) / 2)
      p.opacity = flow * life * (vent ? 0.55 : roll ? 0.95 : 0.8)
      if (p.opacity < 0.005) continue
      const direction = i * 2.39996 + b * 0.6
      const rise = 1 - Math.exp(-agePuff * 1.5)
      const curl = turn * f + agePuff * (0.75 + e * 0.69)
      const spread = (roll ? 48 + d * 68 : 70 + d * 73) * (landing ? 0.64 : 1)
      const r = vent ? 3 + 18 * cycle : 3 + spread * (1 - Math.exp(-agePuff * (0.39 + e * 0.21)))
      p.x = r * Math.sin(direction) - agePuff * 2.1 + 3.7 * rise * Math.cos(curl)
      p.z = r * Math.cos(direction) + 2.9 * rise * Math.sin(curl)
      p.y = vent ? 4 + 6 * c + cycle * 8 : roll ? 5 + agePuff * (2.4 + c * 5.5) : 2.75 + agePuff
      p.width = vent ? 9 + 23 * cycle : (4 + (27 + 39 * f) * rise + agePuff * 3.3) * (landing ? 0.72 : 1)
      p.stretch = vent ? 0.94 : roll ? 0.84 + 0.15 * e : 0.42
      p.angle = (b - 0.5) * 1.1 + (roll ? Math.sign(p.x) * agePuff * 0.17 : 0.17 * Math.sin(curl))
      p.shade = vent ? 0.94 : (roll ? 0.66 + b * 0.55 : 0.25 + b * 0.48) * (0.58 + rise * 0.42)
      p.warmth = fire * (vent ? 1.65 : 2.94) * Math.exp(-r / 19)
      live.push(p)
    }
    group.visible = live.length > 0
  }
  return { group, pose }
}

export function createFlightFx(seed: number) {
  const noise = turbulence(seed)
  const ship = jets(false, noise)
  const booster = jets(true, noise)
  const plasma = reentry(noise)
  const cloud = steam(seed)
  return {
    shipJet: ship.group,
    boosterJet: booster.group,
    plasma: plasma.group,
    cloud: cloud.group,
    pose(
      time: number,
      boosterPower: number,
      shipPower: number,
      air: number,
      heat: number,
      dust: number,
      landing: boolean,
      launchAge: number,
    ) {
      booster.pose(time, unit(boosterPower), unit(air), landing)
      ship.pose(time, unit(shipPower), unit(air), landing)
      plasma.pose(time, unit(heat))
      cloud.pose(time, launchAge, unit(dust), unit(Math.max(boosterPower, shipPower)), landing)
    },
  }
}
