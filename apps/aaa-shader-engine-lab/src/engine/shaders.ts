export const MESH_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aBary;
layout(location=4) in vec3 aTan;
uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform mat4 uLightVP;
uniform mat3 uNormalMat;
out vec3 vWorld;
out vec3 vNrm;
out vec2 vUv;
out vec3 vBary;
out vec3 vTan;
out vec4 vShadow;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  vNrm = normalize(uNormalMat * aNrm);
  vTan = normalize(uNormalMat * aTan);
  vUv = aUv;
  vBary = aBary;
  vShadow = uLightVP * world;
  gl_Position = uProj * uView * world;
}`

export const MESH_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld;
in vec3 vNrm;
in vec2 vUv;
in vec3 vBary;
in vec3 vTan;
in vec4 vShadow;
uniform vec3 uCam;
uniform vec3 uAlbedo;
uniform float uMetallic;
uniform float uRoughness;
uniform float uAnisotropy;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uFillDir;
uniform vec3 uFillColor;
uniform vec3 uSky;
uniform vec3 uGround;
uniform sampler2D uShadowMap;
uniform vec2 uShadowSize;
uniform int uMode;
uniform int uDebugMode;
uniform float uSplit;
uniform float uSplitOn;
uniform vec2 uResolution;
uniform float uNear;
uniform float uFar;
uniform float uEarthShade;
out vec4 outColor;

float saturate(float x) { return clamp(x, 0.0, 1.0); }

float D_GGX(float NoH, float a) {
  float a2 = a * a;
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * d * d, 1e-5);
}

float D_aniso(vec3 N, vec3 H, vec3 T, vec3 B, float ax, float ay) {
  float ToH = dot(T, H);
  float BoH = dot(B, H);
  float NoH = max(dot(N, H), 0.0);
  float d = (ToH * ToH) / (ax * ax) + (BoH * BoH) / (ay * ay) + NoH * NoH;
  return 1.0 / max(3.14159265 * ax * ay * d * d, 1e-5);
}

float G_Schlick(float NoV, float k) {
  return NoV / max(NoV * (1.0 - k) + k, 1e-5);
}

vec3 F_Schlick(float VoH, vec3 F0) {
  return F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0);
}

float shadowAt(vec4 sc) {
  vec3 p = sc.xyz / max(sc.w, 1e-5);
  p = p * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float bias = 0.0025;
  float sum = 0.0;
  vec2 texel = 1.0 / uShadowSize;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float d = texture(uShadowMap, p.xy + vec2(float(x), float(y)) * texel).r;
      sum += (p.z - bias) > d ? 0.28 : 1.0;
    }
  }
  return sum / 9.0;
}

vec3 lighting(vec3 N, vec3 V, vec3 albedo, float metallic, float roughness, float aniso) {
  vec3 L = normalize(uKeyDir);
  vec3 Lf = normalize(uFillDir);
  vec3 H = normalize(V + L);
  float NoL = max(dot(N, L), 0.0);
  float NoV = max(dot(N, V), 0.0);
  float NoH = max(dot(N, H), 0.0);
  float VoH = max(dot(V, H), 0.0);
  float a = max(roughness * roughness, 0.002);
  vec3 T = normalize(vTan - N * dot(vTan, N));
  vec3 B = cross(N, T);
  float ax = max(a * (1.0 + aniso), 0.002);
  float ay = max(a * (1.0 - aniso * 0.7), 0.002);
  float D = aniso > 0.05 ? D_aniso(N, H, T, B, ax, ay) : D_GGX(NoH, a);
  float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
  float G = G_Schlick(NoV, k) * G_Schlick(NoL, k);
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  vec3 F = F_Schlick(VoH, F0);
  vec3 spec = (D * G * F) / max(4.0 * NoV * NoL, 1e-4);
  vec3 kd = (1.0 - F) * (1.0 - metallic);
  float sh = shadowAt(vShadow);
  vec3 hemi = mix(uGround, uSky, N.y * 0.5 + 0.5);
  vec3 R = reflect(-V, N);
  vec3 env = mix(uGround, uSky, R.y * 0.5 + 0.5);
  vec3 envSpec = env * F0 * (0.42 + 0.58 * (1.0 - roughness));
  vec3 diff = kd * albedo / 3.14159265;
  vec3 key = (diff + spec) * uKeyColor * NoL * sh;
  float NoLf = max(dot(N, Lf), 0.0);
  vec3 fill = diff * uFillColor * NoLf;
  float rim = pow(1.0 - NoV, 3.0);
  vec3 rimCol = mix(uFillColor, uKeyColor, 0.35) * rim * 0.45;
  return hemi * albedo * (1.0 - metallic) + envSpec + key + fill + rimCol;
}

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float linearDepth(float z) {
  float ndc = z * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - ndc * (uFar - uNear));
}

vec3 applyMode(int mode, vec3 lit, vec3 N, vec3 albedo, float metallic, float roughness) {
  if (mode == 1) {
    float edge = min(vBary.x, min(vBary.y, vBary.z));
    float w = fwidth(edge);
    float line = 1.0 - smoothstep(0.0, w * 1.4, edge);
    vec3 base = lit * 0.18 + vec3(0.04);
    return mix(base, vec3(0.92, 0.86, 0.62), line);
  }
  if (mode == 2) {
    vec3 matte = lighting(N, normalize(uCam - vWorld), vec3(0.72), 0.0, 0.85, 0.0);
    return matte;
  }
  if (mode == 3) return N * 0.5 + 0.5;
  if (mode == 4) {
    float d = linearDepth(gl_FragCoord.z);
    float t = saturate((d - uNear) / max(uFar - uNear, 1e-3));
    return vec3(1.0 - t);
  }
  if (mode == 5) return vec3(metallic, roughness, 1.0 - metallic);
  return lit;
}

void main() {
  vec3 N = normalize(vNrm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vWorld);
  vec3 albedo = uAlbedo;
  if (uEarthShade > 0.5) {
    float land = sin(vWorld.x * 1.7) * sin(vWorld.z * 1.3) * sin(vWorld.y * 1.1);
    vec3 ocean = vec3(0.05, 0.16, 0.38);
    vec3 ground = vec3(0.18, 0.32, 0.16);
    albedo = mix(ocean, ground, smoothstep(-0.05, 0.25, land));
    float ice = smoothstep(0.72, 0.92, abs(normalize(vWorld).y));
    albedo = mix(albedo, vec3(0.82, 0.88, 0.92), ice);
  }
  float roughness = clamp(uRoughness, 0.04, 1.0);
  vec3 lit = lighting(N, V, albedo, uMetallic, roughness, uAnisotropy);
  if (uEarthShade > 0.5) {
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    lit += vec3(0.25, 0.48, 0.95) * fres * 1.4;
  }
  int mode = uMode;
  vec3 color = applyMode(mode, lit, N, albedo, uMetallic, roughness);
  if (uSplitOn > 0.5) {
    float x = gl_FragCoord.x / max(uResolution.x, 1.0);
    vec3 left = applyMode(0, lit, N, albedo, uMetallic, roughness);
    vec3 right = applyMode(uDebugMode, lit, N, albedo, uMetallic, roughness);
    color = x < uSplit ? left : right;
    float handle = 1.0 - smoothstep(0.0, 1.6 / uResolution.x, abs(x - uSplit));
    color = mix(color, vec3(0.95, 0.82, 0.45), handle);
  }
  if (mode == 0 || uSplitOn > 0.5) {
    color = aces(color);
    float vig = smoothstep(1.25, 0.35, length((gl_FragCoord.xy / uResolution) * 2.0 - 1.0));
    color *= mix(0.72, 1.0, vig);
  }
  outColor = vec4(color, 1.0);
}`

export const DEPTH_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uModel;
uniform mat4 uLightVP;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}`

export const DEPTH_FRAG = `#version 300 es
precision highp float;
void main() {}`

export const SKY_VERT = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.999, 1.0);
}`

export const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform int uBg;
uniform vec2 uResolution;
uniform float uTime;
out vec4 outColor;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  vec2 uv = vUv;
  if (uBg == 0) {
    vec3 wood = mix(vec3(0.16, 0.09, 0.05), vec3(0.28, 0.16, 0.08), uv.y);
    float grain = hash(floor(uv * vec2(180.0, 40.0)));
    wood += (grain - 0.5) * 0.04;
    float lamp = smoothstep(0.85, 0.15, length(uv - vec2(0.28, 0.78)));
    wood += vec3(0.35, 0.22, 0.08) * lamp;
    outColor = vec4(wood, 1.0);
  } else {
    vec3 space = mix(vec3(0.01, 0.015, 0.03), vec3(0.0, 0.0, 0.01), uv.y);
    vec2 grid = uv * uResolution * 0.35;
    float star = step(0.996, hash(floor(grid)));
    float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash(floor(grid)) * 20.0);
    space += vec3(star * tw);
    outColor = vec4(space, 1.0);
  }
}`
