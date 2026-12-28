import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Camera,
} from 'three'
import { clamp, degToRad, mixRgb, saturate } from './math.ts'
import type { AtmospherePalette, CloudUniforms, Rgb, Vec3 } from './types.ts'

export function computeSunDirection(sunElevation: number, sunAzimuth: number): Vec3 {
  const elevation = degToRad(sunElevation)
  const azimuth = degToRad(sunAzimuth)
  const cosEl = Math.cos(elevation)
  return {
    x: cosEl * Math.sin(azimuth),
    y: Math.sin(elevation),
    z: cosEl * Math.cos(azimuth),
  }
}

export function beerLambertTransmittance(
  density: number,
  distance: number,
  absorption = 1,
): number {
  return Math.exp(-Math.max(0, density) * Math.max(0, distance) * Math.max(0, absorption))
}

export function henyeyGreenstein(cosTheta: number, g: number): number {
  const g2 = g * g
  const denom = Math.pow(1 + g2 - 2 * g * cosTheta, 1.5)
  return (1 - g2) / (4 * Math.PI * Math.max(denom, 1e-5))
}

export function computeAtmospherePalette(sunElevation: number): AtmospherePalette {
  const day = saturate((sunElevation + 4) / 28)
  const sunset = saturate(1 - Math.abs(sunElevation - 6) / 14)
  const night = saturate((-sunElevation + 2) / 10)

  const dayZenith: Rgb = { r: 0.18, g: 0.38, b: 0.78 }
  const dayHorizon: Rgb = { r: 0.62, g: 0.74, b: 0.9 }
  const sunsetZenith: Rgb = { r: 0.16, g: 0.18, b: 0.42 }
  const sunsetHorizon: Rgb = { r: 0.98, g: 0.46, b: 0.18 }
  const nightZenith: Rgb = { r: 0.015, g: 0.02, b: 0.06 }
  const nightHorizon: Rgb = { r: 0.05, g: 0.07, b: 0.14 }

  let zenith = mixRgb(nightZenith, dayZenith, day)
  let horizon = mixRgb(nightHorizon, dayHorizon, day)
  zenith = mixRgb(zenith, sunsetZenith, sunset * 0.7)
  horizon = mixRgb(horizon, sunsetHorizon, sunset)

  const sun: Rgb = mixRgb(
    { r: 0.55, g: 0.62, b: 0.85 },
    mixRgb({ r: 1, g: 0.92, b: 0.75 }, { r: 1, g: 0.48, b: 0.16 }, sunset),
    day,
  )

  return {
    zenith,
    horizon,
    sun,
    mie: 0.35 + sunset * 0.55 + night * 0.1,
    night,
  }
}

export const CLOUD_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const CLOUD_FRAGMENT_SHADER = /* glsl */ `
precision highp float;
varying vec3 vWorld;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunColor;
uniform float uCoverage;
uniform float uDensity;
uniform float uWind;
uniform float uAltitude;
uniform float uTime;
uniform float uMie;
uniform float uNight;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z
  );
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}

float hg(float mu, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5);
}

float cloudDensityAt(vec3 p) {
  vec3 q = p * 0.028;
  q.x += uTime * uWind * 0.05;
  q.z += uTime * uWind * 0.025;
  float n = fbm(q);
  float detail = fbm(q * 2.4 + 11.0);
  float h = clamp((p.y - uAltitude) / 28.0, 0.0, 1.0);
  float profile = smoothstep(0.0, 0.18, h) * (1.0 - smoothstep(0.7, 1.0, h));
  float threshold = mix(0.72, 0.38, clamp(uCoverage, 0.0, 1.0));
  float d = smoothstep(threshold, threshold + 0.22, n * 0.78 + detail * 0.22) * profile * uDensity;
  return max(d, 0.0);
}

void main() {
  vec3 rd = normalize(vWorld - uCameraPos);
  float horizonMix = pow(clamp(rd.y, 0.0, 1.0), 0.42);
  vec3 sky = mix(uHorizon, uZenith, horizonMix);
  float mu = dot(rd, uSunDir);
  sky += uSunColor * pow(max(mu, 0.0), 180.0) * (1.6 - uNight);
  sky += uSunColor * hg(mu, 0.76) * uMie * 0.12;
  sky += vec3(0.05, 0.06, 0.1) * uNight;
  sky = max(sky, vec3(0.02));

  vec3 color = sky;
  if (rd.y > 0.015) {
    float t0 = (uAltitude - uCameraPos.y) / rd.y;
    float t1 = (uAltitude + 16.0 - uCameraPos.y) / rd.y;
    float tEnter = max(min(t0, t1), 0.0);
    float tExit = max(t0, t1);
    if (tExit > tEnter) {
      float stepLen = (tExit - tEnter) / 28.0;
      float transmittance = 1.0;
      vec3 scattered = vec3(0.0);
      float t = tEnter;
      for (int i = 0; i < 28; i++) {
        vec3 p = uCameraPos + rd * t;
        float density = cloudDensityAt(p);
        if (density > 0.001) {
          float absorb = exp(-density * stepLen * 0.55);
          float light = 0.35 + 0.65 * max(uSunDir.y, 0.05);
          float phase = hg(mu, 0.45);
          vec3 lighting = mix(vec3(0.82, 0.84, 0.88), uSunColor, 0.4) * light * (0.7 + phase * 0.25);
          scattered += transmittance * (1.0 - absorb) * lighting;
          transmittance *= absorb;
          if (transmittance < 0.02) break;
        }
        t += stepLen;
      }
      color = sky * transmittance + scattered;
    }
  }

  gl_FragColor = vec4(color, 1.0);
}
`

export type CloudSky = {
  mesh: Mesh
  material: ShaderMaterial
  setUniforms: (uniforms: CloudUniforms, time: number, camera: Camera) => void
  dispose: () => void
}

export function createCloudSky(): CloudSky {
  const geometry = new SphereGeometry(480, 48, 32)
  const material = new ShaderMaterial({
    vertexShader: CLOUD_VERTEX_SHADER,
    fragmentShader: CLOUD_FRAGMENT_SHADER,
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uCameraPos: { value: new Vector3() },
      uSunDir: { value: new Vector3(0, 1, 0) },
      uZenith: { value: new Color() },
      uHorizon: { value: new Color() },
      uSunColor: { value: new Color() },
      uCoverage: { value: 0.5 },
      uDensity: { value: 0.8 },
      uWind: { value: 0.4 },
      uAltitude: { value: 42 },
      uTime: { value: 0 },
      uMie: { value: 0.4 },
      uNight: { value: 0 },
    },
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1000
  mesh.name = 'cloud-sky'

  return {
    mesh,
    material,
    setUniforms(uniforms, time, camera) {
      const sun = computeSunDirection(uniforms.sunElevation, uniforms.sunAzimuth)
      const palette = computeAtmospherePalette(uniforms.sunElevation)
      material.uniforms.uCameraPos.value.copy(camera.position)
      material.uniforms.uSunDir.value.set(sun.x, sun.y, sun.z)
      material.uniforms.uZenith.value.setRGB(palette.zenith.r, palette.zenith.g, palette.zenith.b)
      material.uniforms.uHorizon.value.setRGB(palette.horizon.r, palette.horizon.g, palette.horizon.b)
      material.uniforms.uSunColor.value.setRGB(palette.sun.r, palette.sun.g, palette.sun.b)
      material.uniforms.uCoverage.value = clamp(uniforms.cloudCoverage, 0, 1)
      material.uniforms.uDensity.value = Math.max(0, uniforms.cloudDensity)
      material.uniforms.uWind.value = uniforms.windSpeed
      material.uniforms.uAltitude.value = uniforms.cloudAltitude
      material.uniforms.uTime.value = time
      material.uniforms.uMie.value = palette.mie
      material.uniforms.uNight.value = palette.night
      mesh.position.copy(camera.position)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
