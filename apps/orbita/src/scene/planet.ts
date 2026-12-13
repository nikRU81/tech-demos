import { preparedMap } from './prepared'
import { gameAsset } from '../game/environment'
import { tv } from '../game/platform'
import { heightFraction, returnProgress } from '../game/flight'
import * as T from 'three'
import type { Session } from '../game/session'
import { clamp, disposeTree, glowMap, mix, randomSeed, smooth } from './materials'
import { recoverySky, windowGlow } from './sky'

const planetVS = /* glsl */ `
  varying vec2 vUV;
  varying vec3 vNormal;
  varying vec3 viewDir;
  void main() {
    vUV=uv;
    vec4 pos=modelViewMatrix*vec4(position,1.);
    viewDir=-pos.xyz;
    vNormal=normalMatrix*normal;
    gl_Position=projectionMatrix*pos;
  }
`
const planetFS = /* glsl */ `
  varying vec2 vUV;
  varying vec3 vNormal;
  varying vec3 viewDir;
  uniform sampler2D day;
  uniform sampler2D night;
  uniform sampler2D cloudMap;
  uniform sampler2D noiseMap;
  uniform float t;
  uniform float fade;
  uniform vec3 sunlight;
  void main() {
    vec3 n=normalize(vNormal);
    vec3 v=normalize(viewDir);
    vec3 sun=normalize(sunlight);
    float l=dot(n,sun);
    float f=1.-clamp(dot(n,v),0.,1.);
    vec3 terrain=texture2D(day,vUV).rgb;
    vec3 nightColor=texture2D(night,vUV).rgb;
    float sea = 1.-smoothstep(.0,.08,terrain.g-terrain.b*.74);
    // Sample a global MODIS mosaic independently of the surface.
    vec2 uv=vUV+vec2(.000042*t,0.);
    float density=texture2D(cloudMap,uv).r;
    float shadow=texture2D(cloudMap,uv+vec2(.00095,.0011)).r;
    vec2 grain=texture2D(noiseMap,uv*vec2(21.,10.)).gb;
    float c=smoothstep(.025,.96,density)*(.86+.14*grain.x);
    vec3 ocean=vec3(.003,.051,.157)+terrain*vec3(.39,.7,1.28);
    vec3 ground=mix(terrain*1.13+vec3(.009,.028,.05),ocean,sea*.87);
    ground*=1.-.52*smoothstep(.11,.86,shadow);
    float spec=pow(max(0.,dot(n,normalize(sun+v))),78.);
    vec3 mist=vec3(.9,.95,1.)*(.82+.18*grain.y);
    vec3 surface=mix(ground+sea*vec3(.73,.58,.35)*spec,mist,c);
    surface*=mix(vec3(.37,.45,.69),vec3(.98,.99,1.),smoothstep(-.1,.65,l));
    vec3 lights=vec3(.007,.017,.05)+nightColor*vec3(2.4,1.62,1.1)+c*.03;
    vec3 color=mix(lights,surface,smoothstep(-.20,.2,l));
    color+=pow(f,2.4)*vec3(.02,.24,.68)*(.7+.5*l);
    color+=pow(f,7.)*vec3(.32,.68,1.0)*(.8+.55*l);
    color+=pow(f,4.0)*vec3(.92,.24,.15)*(1.-smoothstep(0.,.44,abs(l)));
    gl_FragColor=vec4(color,fade);
    #include <colorspace_fragment>
  }
`

const skyFS = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D sceneMap;
  uniform vec2 look;
  uniform vec2 screen;
  uniform float horizon;
  uniform float cloud;
  uniform float night;
  uniform float roll;
  uniform float mode;
  uniform float cold;
  uniform float landing;
  uniform float pan;
  uniform float clock;
  uniform sampler2D noiseMap;
  ${recoverySky}
  void main(){
    vec2 p=(vUv-.5)*vec2(screen.x/screen.y,1.);
    p=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*p;
    p+=look+vec2(0.,.5-horizon);
    float width=max(screen.x/screen.y*1.35,2.35);
    vec2 v=vec2(.5+atan(p.x*.62)/(.62*width),.39+atan(p.y*.62)/(.62*width/2.4));
    v.y+=.21*mode;
    v.x+=pan;
    v.x=.5+.498*sin(clamp((v.x-.5)*2.22,-1.56,1.56));
    vec3 sky=texture2D(sceneMap,clamp(v,.001,.999)).rgb;
    float skyFade=smoothstep(.81,1.07,v.y);
    sky=mix(sky,mix(vec3(.012,.14,.275),vec3(.008,.015,.15),cold),skyFade);
    vec3 twilight=mix(vec3(.22,.47,.69),vec3(.98,.68,.39),smoothstep(.05,.46,.39-p.y));
    twilight=mix(twilight,vec3(.16,.18,.5),cold*.65);
    vec2 cUv=p*vec2(.36,.74)+vec2(.0,clock*.017);
    vec3 mist=texture2D(noiseMap,cUv).rgb;
    float m=smoothstep(.28,.83,mist.r*.65+mist.g*.35);
    sky=mix(sky,twilight,min(1.,cloud*.94+night*1.72));
    sky=mix(sky,vec3(1.,.945,.94),cloud*m*.91);
    sky=mix(sky,vec3(.05,.17,.22),landing);
    vec3 midnight=vec3(.0006,.0009,.006)+vec3(.003,.007,.038)*(1.-smoothstep(-.54,.62,p.y));
    float haze = exp(-12.*abs(p.y));
    midnight+=vec3(.055,.19,.425)*haze*(1.-smoothstep(.48,1.,night));
    vec3 background=mix(sky,midnight,night);
    if(seaView>0.){
      vec3 ray=normalize((viewRay*vec4(vUv*2.-1.,1.,1.)).xyz);
      background=mix(background,oceanSky(ray),seaView);
    }
    gl_FragColor=vec4(background,1.);
    #include <colorspace_fragment>
  }`

export function noiseTexture() {
  const size = 512,
    r = randomSeed(5364)
  const data = new Uint8Array(size * size * 4)
  const grid = Float32Array.from({ length: size * size }, () => r())
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4
      for (let d = 0; d < 3; d++) {
        let sum = 0,
          weight = 0
        for (let scale = 32 >> d; scale; scale >>= 1) {
          const a = x / scale,
            b = y / scale,
            i = Math.floor(a),
            j = Math.floor(b),
            k = size / scale
          const u = (a - i) ** 2 * (3 - 2 * (a - i)),
            v = (b - j) ** 2 * (3 - 2 * (b - j))
          const s = (m: number, n: number) => grid[(m % k) + size * (n % k)]
          const gain = Math.pow(scale, 0.6 - d * 0.18)
          sum += mix(mix(s(i, j), s(i + 1, j), u), mix(s(i, j + 1), s(i + 1, j + 1), u), v) * gain
          weight += gain
        }
        data[index + d] = Math.round((255 * sum) / weight)
      }
      data[index + 3] = 255
    }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.needsUpdate = true
  return map
}

function photo(path: string) {
  const tex = new T.TextureLoader().load(gameAsset('/scenery/' + path))
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const deg = Math.PI / 180
function latLon(lat: number, lon: number) {
  const c = Math.cos(lat * deg)
  return new T.Vector3(c * Math.cos(lon * deg), Math.sin(lat * deg), -c * Math.sin(lon * deg))
}

export class Planet {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(53.130102, 1, 0.05, 160)
  noise = preparedMap('clouds', true) ?? noiseTexture()
  entryGlow = windowGlow(this.noise)
  photos = { falcon: photo('cape.webp'), soyuz: photo('baikonur.webp'), pslv: photo('shar.webp') }
  earthMaps = { day: photo('earth.jpg'), night: photo('lights.jpg'), clouds: photo('clouds.jpg') }
  private pendingMaps = tv ? Object.values(this.earthMaps) : []
  backdrop = new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      sceneMap: { value: this.photos.falcon },
      screen: { value: new T.Vector2(1, 1) },
      look: { value: new T.Vector2() },
      horizon: { value: 0.65 },
      cloud: { value: 0 },
      night: { value: 0 },
      roll: { value: 0 },
      mode: { value: 0 },
      cold: { value: 0 },
      pan: { value: 0 },
      landing: { value: 0 },
      clock: { value: 0 },
      seaView: { value: 0 },
      heightKm: { value: 0 },
      viewRay: { value: new T.Matrix4() },
      noiseMap: { value: this.noise },
    },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: skyFS,
  })
  surface = new T.ShaderMaterial({
    vertexShader: planetVS,
    fragmentShader: planetFS,
    transparent: true,
    uniforms: {
      day: { value: this.earthMaps.day },
      night: { value: this.earthMaps.night },
      cloudMap: { value: this.earthMaps.clouds },
      t: { value: 0 },
      fade: { value: 0 },
      sunlight: { value: new T.Vector3(0.92, 0.56, 0.14) },
      noiseMap: { value: this.noise },
    },
  })
  atm = new T.ShaderMaterial({
    transparent: true,
    side: T.BackSide,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { opacity: { value: 1 } },
    vertexShader: planetVS,
    fragmentShader: `
    varying vec3 vNormal;
    varying vec3 viewDir;
    uniform float opacity;
    void main() {
      float d=max(0.,-dot(normalize(vNormal),normalize(viewDir)));
      gl_FragColor=vec4(.19,.62,1.,opacity*.62*smoothstep(.0,.29,d));
    }`,
  })
  globe = new T.Group()
  decoration = new T.Group()
  stars: T.Points<T.BufferGeometry, T.PointsMaterial>
  track = new T.Group()
  trail?: T.TubeGeometry
  beacon = new T.Sprite(
    new T.SpriteMaterial({ map: glowMap(), color: 0xff90af, transparent: true, depthWrite: false }),
  )
  marker = new T.Mesh(new T.SphereGeometry(0.024, 12, 8), new T.MeshBasicMaterial({ color: 0xff528a }))
  stageMarker = new T.Mesh(new T.SphereGeometry(0.023, 16, 10), new T.MeshBasicMaterial({ color: 0xffae51 }))
  splashZone = new T.Mesh(new T.SphereGeometry(0.021, 16, 10), new T.MeshBasicMaterial({ color: 0xffae51 }))
  descent = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xffaa64, transparent: true, opacity: 0.9 }),
  )
  private lastBurn: number | null = null
  coord = (x: number) => new T.Vector3(x, 0, 0)
  sunDirection = new T.Vector3()
  daylight = 1
  active: Session['mission'] | null = null
  constructor() {
    this.earthMaps.clouds.colorSpace = T.NoColorSpace
    this.earthMaps.clouds.wrapS = T.RepeatWrapping
    const sky = new T.Mesh(new T.PlaneGeometry(2, 2), this.backdrop)
    sky.frustumCulled = false
    sky.renderOrder = -5
    const radius = new T.SphereGeometry(1, tv ? 96 : 144, tv ? 64 : 96)
    const planet = new T.Mesh(radius, this.surface)
    planet.renderOrder = 2
    const atmMesh = new T.Mesh(radius, this.atm)
    atmMesh.scale.setScalar(1.013)
    atmMesh.renderOrder = 3
    this.globe.add(planet, atmMesh, this.decoration)
    this.beacon.scale.setScalar(0.175)
    this.splashZone.position.copy(latLon(29.6, -87.4)).setLength(1.015)
    this.decoration.add(this.track, this.beacon, this.marker, this.stageMarker, this.splashZone, this.descent)
    const rand = randomSeed(123)
    const pos = [],
      colors = []
    for (let i = 0; i < 5400; i++) {
      pos.push((rand() - 0.5) * 245, (rand() - 0.5) * 130, -80 - rand() * 18)
      const mag = rand() ** 3 * 0.8 + 0.076
      colors.push(mag * (0.55 + rand() * 0.45), mag * 0.84, mag)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    this.stars = new T.Points(
      geo,
      new T.PointsMaterial({
        vertexColors: true,
        size: 1.75,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.stars.renderOrder = -1
    this.scene.add(sky, this.stars, this.globe, this.entryGlow)
  }

  route(mission: Session['mission'], crew: boolean) {
    this.active = mission
    this.track.clear()
    const { lat, lon, heading } = mission
    const normal = latLon(lat, lon)
    const east = new T.Vector3(Math.sin(-lon * deg), 0, -Math.cos(lon * deg))
    const across = normal
      .clone()
      .cross(east)
      .multiplyScalar(Math.sin(heading))
      .addScaledVector(east, Math.cos(heading))
    this.coord = (x) =>
      normal.clone().multiplyScalar(Math.cos(x)).addScaledVector(across, Math.sin(x)).multiplyScalar(1.1)
    // Keep the sun fixed relative to the orbital track when the observer
    // turns away from Earth or rotates the globe.
    this.sunDirection
      .copy(this.coord(1.05))
      .normalize()
      .addScaledVector(normal.clone().cross(across), 0.31)
      .normalize()
    const points = Array.from({ length: 257 }, (_, i) => this.coord((i / 256) * 2 * Math.PI))
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineDashedMaterial({
        dashSize: 0.04,
        gapSize: 0.019,
        color: 0x64ffe1,
        transparent: true,
        opacity: 0.93,
      }),
    )
    line.computeLineDistances()
    line.renderOrder = 5
    const start = new T.Mesh(
      new T.SphereGeometry(0.022, 14, 10),
      new T.MeshBasicMaterial({ color: 0x8cfff3 }),
    )
    start.position.copy(normal).multiplyScalar(1.012)
    const path = Array.from({ length: 129 }, (_, i) => {
      const u = i / 128
      return this.coord(u * 1.25).setLength(1.015 + 0.085 * heightFraction(crew, u))
    })
    this.trail = new T.TubeGeometry(new T.CatmullRomCurve3(path), 256, 0.006, 6)
    const trace = new T.Mesh(this.trail, new T.MeshBasicMaterial({ color: 0xff528a }))
    this.track.add(line, start, trace)
  }

  private returnPoint(start: number, u: number) {
    const lap = 2 * Math.PI
    const end = (Math.floor((start + 1.4) / lap) + 1) * lap - 0.08
    const a = 1 - (1 - clamp(u / 0.73, 0, 1)) ** 2.45
    const pos = this.coord(mix(start, end, a))
    return pos.lerp(this.splashZone.position, smooth(u, 0.56, 0.82)).normalize()
  }

  render(
    r: T.WebGLRenderer,
    session: Session,
    yaw: number,
    pitch: number,
    shake: number,
    camera?: T.PerspectiveCamera,
  ) {
    const next = this.pendingMaps.at(-1)
    if (next?.image) {
      r.initTexture(next)
      this.pendingMaps.pop()
    }
    const s = session.flight,
      view = session.view,
      id = session.id
    const pilot = view === 'pilot',
      map = view === 'map',
      ground = view === 'ground' && !s?.dragon && id !== 'starship'
    const booster = s?.focus === 'booster'
    const altitude = booster ? s.booster.altitude : (s?.altitude ?? 0)
    const progress = s?.progress ?? 0
    const clock = s?.starship ? s.time + session.afterEnd : session.clock
    const error = s
      ? booster
        ? s.booster.offset * 0.18
        : clamp((s.angle - s.targetAngle) * deg, -0.45, 0.45)
      : 0
    const roll = pilot ? error * 0.82 + shake : 0
    const size = this.backdrop.uniforms.screen.value as T.Vector2
    r.getSize(size)
    const aspect = size.x / size.y
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
    if (this.active !== session.mission) {
      disposeTree(this.track)
      this.route(session.mission, session.crew)
    }
    const params = this.backdrop.uniforms
    const dragon = s?.dragon
    const heat = s?.starship?.heat ?? dragon?.heat ?? 0
    this.entryGlow.visible = pilot && heat > 0.001
    if (this.entryGlow.visible) {
      const u = this.entryGlow.material.uniforms
      u.heat.value = heat
      u.flow.value = clock
      u.yaw.value = yaw
    }
    params.seaView.value = (dragon || id === 'starship') && camera ? 1 - smooth(altitude, 12, 39) : 0
    params.heightKm.value = altitude
    if (params.seaView.value && camera)
      params.viewRay.value
        .makeRotationFromQuaternion(camera.quaternion)
        .multiply(camera.projectionMatrixInverse)
    params.sceneMap.value = id === 'starship' ? this.photos.falcon : this.photos[id]
    params.clock.value = clock
    params.cold.value = Number(id === 'soyuz')
    params.pan.value = aspect < 1 ? (id === 'falcon' ? 0.12 : id === 'soyuz' ? -0.16 : -0.2) : 0
    params.landing.value = booster && pilot ? 1 - smooth(altitude, 1.7, 3.1) : 0
    params.mode.value = Number(ground) * smooth(altitude, 0, 0.7)
    params.horizon.value = (pilot ? 0.646 : ground ? 0.285 : 0.44) - smooth(altitude, 0, 4) * 0.068
    params.roll.value = roll
    params.look.value.set(
      pilot ? -Math.sin(yaw) * 1.02 : Math.sin(yaw) * 0.1,
      pilot ? pitch : clamp(pitch * 0.36, -0.26, 0.26),
    )
    const high = ground ? 0 : smooth(altitude, 6, 42)
    params.cloud.value = ground ? 0 : smooth(altitude, 0.65, 6) * (1 - smooth(altitude, 9, 38))
    params.night.value = map ? 1 : high
    this.stars.visible = map || high > 0.03
    this.stars.material.opacity = map ? 0.94 : high ** 4 * 0.75
    this.stars.rotation.set(-pitch * 0.25, -yaw * 0.3 + clock * 0.00077, roll, 'YXZ')
    const visible = map ? 1 : smooth(altitude, 9, 41)
    this.daylight = 1
    this.globe.visible = visible > 0 && !ground
    if (this.globe.visible) {
      const t = this.globe
      const { lat, lon } = session.mission
      const angle = (booster && !map ? returnProgress(s) : progress) * 1.25 + session.orbitAngle
      const descending = dragon && dragon.burnAt !== null
      const position = descending ? this.returnPoint(angle, dragon.progress) : this.coord(angle).normalize()
      const routeLat = Math.asin(clamp(position.y, -1, 1))
      const routeLon = Math.atan2(-position.z, position.x)
      this.surface.uniforms.t.value = clock
      this.surface.uniforms.fade.value = visible
      const sun = this.surface.uniforms.sunlight.value as T.Vector3
      sun.set(0.92, 0.56, map ? 0.69 : 0.14)
      this.atm.uniforms.opacity.value = visible
      this.decoration.visible = map
      if (map) {
        const distance = 3.15 / Math.min(1, aspect) / session.look.zoom
        t.scale.setScalar(1)
        const follow = session.observing || dragon || s?.starship
        const centreLat = follow ? routeLat : (lat + 2) * deg
        const centreLon = follow ? routeLon : lon * deg + 0.26
        t.rotation.set(
          centreLat + pitch,
          -Math.PI / 2 - centreLon + yaw + 0.05 * Math.sin(clock * 0.16),
          0,
          'ZXY',
        )
        t.position.set(0, distance * 0.06, -distance)
        this.trail?.setDrawRange(0, dragon?.standalone ? 0 : Math.round(progress * 256) * 36)
        this.splashZone.visible = !!dragon
        this.descent.visible = !!descending
        if (descending && this.lastBurn !== angle) {
          this.lastBurn = angle
          const route = Array.from({ length: 193 }, (_, i) => {
            const u = i / 192
            return this.returnPoint(angle, u).setLength(1.1 - 0.085 * smooth(u, 0.03, 0.63))
          })
          this.descent.geometry.setFromPoints(route)
          this.descent.geometry.computeBoundingSphere()
        }
        this.beacon.visible = this.marker.visible = !!s
        this.marker.position.copy(position)
        this.marker.position.setLength(1.015 + 0.085 * clamp((s?.altitude ?? 0) / session.target, 0, 1))
        this.stageMarker.visible = !!s && (s.booster.status === 'returning' || booster)
        if (s && this.stageMarker.visible) {
          this.stageMarker.position.copy(this.coord(returnProgress(s) * 1.25))
          this.stageMarker.position.setLength(
            1.015 + 0.085 * clamp(s.booster.altitude / session.target, 0, 1),
          )
        }
        const selected = booster ? this.stageMarker : this.marker
        this.beacon.position.copy(selected.position)
        this.beacon.material.color.copy(selected.material.color)
        this.beacon.material.opacity = 0.74 + Math.sin(clock * 4) * 0.25
        this.marker.scale.setScalar(booster ? 0.8 : 1.12)
        this.stageMarker.scale.setScalar(booster ? 1.22 : 0.97)
      } else {
        const dist = 9
        const radius = mix(15, 8.5, smooth(altitude, 15, 620))
        const horizon = (pilot ? 0.144 : -0.041) - Math.sin(pitch) * 0.52
        t.scale.setScalar(radius)
        const cy = dist * horizon - radius * Math.sqrt(1 + horizon * horizon)
        const angle = (pilot ? roll : -0.15) + 0.09 * (progress - 0.65)
        t.position.set(-cy * Math.sin(angle), cy * Math.cos(angle), -dist)
        // Place the point on the route just below the visible horizon.
        // Match the angular latitude of the view ray at the sphere surface.
        const slope = horizon - 0.174
        const norm = 1 / Math.hypot(1, slope)
        const along = (cy * slope + dist) * norm
        const hit = along - Math.sqrt(Math.max(0, along * along - cy * cy - dist * dist + radius * radius))
        const latitude = Math.atan2(hit * slope * norm - cy, dist - hit * norm)
        t.rotation.set(routeLat - latitude, -Math.PI / 2 - routeLon + Math.sin(yaw) * 0.3, angle, 'ZXY')
      }
      if (session.observing || dragon || (s?.starship && s.phase !== 'ascent')) {
        sun.copy(this.sunDirection).applyQuaternion(t.quaternion)
        this.daylight = smooth(position.dot(this.sunDirection), -0.38, 0.08)
        this.stars.material.opacity = map ? 0.94 : 1 - 0.25 * this.daylight
      }
    }
    r.render(this.scene, this.camera)
  }
  dispose() {
    disposeTree(this.scene)
    for (const map of [this.noise, ...Object.values(this.photos), ...Object.values(this.earthMaps)])
      map.dispose()
  }
}
