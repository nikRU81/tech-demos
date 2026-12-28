import {
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Camera,
} from 'three'
import { clamp, normalize3 } from './math.ts'
import type { GerstnerSample, GerstnerWave, Vec3, WaterUniforms } from './types.ts'

export const DEFAULT_WAVES: GerstnerWave[] = [
  { dirX: 1, dirZ: 0.18, amplitude: 0.42, wavelength: 18, steepness: 0.55, speed: 1.1 },
  { dirX: 0.72, dirZ: 0.68, amplitude: 0.28, wavelength: 11, steepness: 0.48, speed: 1.35 },
  { dirX: -0.35, dirZ: 0.94, amplitude: 0.18, wavelength: 7.2, steepness: 0.42, speed: 1.6 },
  { dirX: 0.2, dirZ: -0.98, amplitude: 0.12, wavelength: 4.6, steepness: 0.36, speed: 1.9 },
  { dirX: -0.88, dirZ: -0.22, amplitude: 0.08, wavelength: 3.1, steepness: 0.3, speed: 2.2 },
]

export function computeFresnelSchlick(cosTheta: number, f0 = 0.02): number {
  const c = clamp(cosTheta, 0, 1)
  return f0 + (1 - f0) * (1 - c) ** 5
}

export function evaluateGerstnerWave(
  x: number,
  z: number,
  time: number,
  waves: GerstnerWave[],
  amplitudeScale: number,
  choppiness: number,
  speedScale: number,
): GerstnerSample {
  let px = x
  let py = 0
  let pz = z
  let nx = 0
  let ny = 1
  let nz = 0

  for (const wave of waves) {
    const dir = normalize3({ x: wave.dirX, y: 0, z: wave.dirZ })
    const k = (Math.PI * 2) / Math.max(wave.wavelength, 0.001)
    const amp = wave.amplitude * amplitudeScale
    const q = (wave.steepness * choppiness) / Math.max(k * amp * waves.length, 1e-4)
    const phase = k * (dir.x * x + dir.z * z) - time * wave.speed * speedScale
    const s = Math.sin(phase)
    const c = Math.cos(phase)
    px += q * amp * dir.x * c
    pz += q * amp * dir.z * c
    py += amp * s
    nx -= dir.x * k * amp * c
    nz -= dir.z * k * amp * c
    ny -= q * k * amp * s
  }

  const n = normalize3({ x: nx, y: ny, z: nz })
  return { x: px, y: py, z: pz, nx: n.x, ny: n.y, nz: n.z }
}

export const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uAmplitude;
uniform float uChoppiness;
uniform float uSpeed;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vCrest;

vec3 gerstner(vec2 xz, vec2 dir, float amp, float wavelength, float steep, float speed, inout vec3 tangent, inout vec3 binormal) {
  float k = 6.2831853 / max(wavelength, 0.001);
  float phase = k * dot(dir, xz) - uTime * speed * uSpeed;
  float s = sin(phase);
  float c = cos(phase);
  float a = amp * uAmplitude;
  float q = (steep * uChoppiness) / max(k * a * 5.0, 0.0001);
  tangent += vec3(-q * dir.x * dir.x * k * a * s, dir.x * k * a * c, -q * dir.x * dir.y * k * a * s);
  binormal += vec3(-q * dir.x * dir.y * k * a * s, dir.y * k * a * c, -q * dir.y * dir.y * k * a * s);
  return vec3(q * a * dir.x * c, a * s, q * a * dir.y * c);
}

void main() {
  vec3 pos = position;
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec2 xz = pos.xz;
  pos += gerstner(xz, normalize(vec2(1.0, 0.18)), 0.42, 18.0, 0.55, 1.1, tangent, binormal);
  pos += gerstner(xz, normalize(vec2(0.72, 0.68)), 0.28, 11.0, 0.48, 1.35, tangent, binormal);
  pos += gerstner(xz, normalize(vec2(-0.35, 0.94)), 0.18, 7.2, 0.42, 1.6, tangent, binormal);
  pos += gerstner(xz, normalize(vec2(0.2, -0.98)), 0.12, 4.6, 0.36, 1.9, tangent, binormal);
  pos += gerstner(xz, normalize(vec2(-0.88, -0.22)), 0.08, 3.1, 0.3, 2.2, tangent, binormal);
  vCrest = pos.y;
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * cross(binormal, tangent));
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const WATER_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vCrest;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform float uTime;
uniform float uFoam;
uniform float uClarity;
uniform float uCaustics;
uniform vec3 uRock0;
uniform vec3 uRock1;
uniform vec3 uRock2;
uniform vec3 uRock3;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float foamMask(vec3 rock) {
  float d = length(vWorld.xz - rock.xz);
  return 1.0 - smoothstep(rock.y, rock.y + 3.4, d);
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCameraPos - vWorld);
  float ndotv = max(dot(n, viewDir), 0.0);
  float fresnel = 0.02 + 0.98 * pow(1.0 - ndotv, 5.0);
  vec3 reflectDir = reflect(-viewDir, n);
  float skyT = clamp(reflectDir.y, 0.0, 1.0);
  vec3 sky = mix(uHorizon, uZenith, pow(skyT, 0.6));
  sky += uSunColor * pow(max(dot(reflectDir, uSunDir), 0.0), 64.0);

  float depth = clamp(uClarity, 0.05, 1.0);
  vec3 shallow = vec3(0.08, 0.42, 0.46);
  vec3 deep = vec3(0.015, 0.05, 0.14);
  vec3 body = mix(deep, shallow, depth * (0.35 + 0.65 * ndotv));

  vec2 cuv = vWorld.xz * 0.18 + vec2(uTime * 0.07, -uTime * 0.05);
  float caustic = noise(cuv) * noise(cuv * 1.7 + 8.0);
  caustic = pow(caustic, 2.2) * uCaustics;
  body += vec3(0.18, 0.42, 0.38) * caustic * (1.0 - fresnel);

  float crest = smoothstep(uFoam, uFoam + 0.28, vCrest);
  float shore = foamMask(uRock0) + foamMask(uRock1) + foamMask(uRock2) + foamMask(uRock3);
  float foamNoise = noise(vWorld.xz * 0.55 + uTime * 0.2);
  float foam = clamp(crest * 0.75 + shore * 0.9, 0.0, 1.0) * (0.55 + 0.45 * foamNoise);

  vec3 color = mix(body, sky, fresnel);
  color = mix(color, vec3(0.86, 0.9, 0.92), foam);
  float spec = pow(max(dot(reflect(-uSunDir, n), viewDir), 0.0), 80.0);
  color += uSunColor * spec * 0.65;
  gl_FragColor = vec4(color, 0.96);
}
`

export type WaterSurface = {
  mesh: Mesh
  material: ShaderMaterial
  setUniforms: (
    uniforms: WaterUniforms,
    time: number,
    camera: Camera,
    sunDir: Vec3,
    sunColor: Color,
    horizon: Color,
    zenith: Color,
    rocks: Vec3[],
  ) => void
  dispose: () => void
}

export function createWaterSurface(): WaterSurface {
  const geometry = new PlaneGeometry(220, 220, 160, 160)
  geometry.rotateX(-Math.PI / 2)
  const material = new ShaderMaterial({
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uAmplitude: { value: 1 },
      uChoppiness: { value: 1 },
      uSpeed: { value: 1 },
      uCameraPos: { value: new Vector3() },
      uSunDir: { value: new Vector3(0, 1, 0) },
      uSunColor: { value: new Color(1, 0.9, 0.7) },
      uHorizon: { value: new Color(0.6, 0.7, 0.85) },
      uZenith: { value: new Color(0.2, 0.35, 0.7) },
      uFoam: { value: 0.22 },
      uClarity: { value: 0.55 },
      uCaustics: { value: 0.7 },
      uRock0: { value: new Vector3(8, 2.4, 6) },
      uRock1: { value: new Vector3(-10, 2.8, 4) },
      uRock2: { value: new Vector3(3, 2.1, -9) },
      uRock3: { value: new Vector3(-4, 3.2, -3) },
    },
  })
  const mesh = new Mesh(geometry, material)
  mesh.name = 'water'
  mesh.position.y = 0

  return {
    mesh,
    material,
    setUniforms(uniforms, time, camera, sunDir, sunColor, horizon, zenith, rocks) {
      material.uniforms.uTime.value = time
      material.uniforms.uAmplitude.value = uniforms.waveAmplitude
      material.uniforms.uChoppiness.value = uniforms.waveChoppiness
      material.uniforms.uSpeed.value = uniforms.waveSpeed
      material.uniforms.uFoam.value = uniforms.foamThreshold
      material.uniforms.uClarity.value = uniforms.waterClarity
      material.uniforms.uCaustics.value = uniforms.causticsIntensity
      material.uniforms.uCameraPos.value.copy(camera.position)
      material.uniforms.uSunDir.value.set(sunDir.x, sunDir.y, sunDir.z)
      material.uniforms.uSunColor.value.copy(sunColor)
      material.uniforms.uHorizon.value.copy(horizon)
      material.uniforms.uZenith.value.copy(zenith)
      const slots = ['uRock0', 'uRock1', 'uRock2', 'uRock3'] as const
      for (let i = 0; i < slots.length; i++) {
        const rock = rocks[i] ?? { x: 999, y: 1, z: 999 }
        material.uniforms[slots[i]].value.set(rock.x, rock.y, rock.z)
      }
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
