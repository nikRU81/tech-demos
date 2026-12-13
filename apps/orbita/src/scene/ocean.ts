import * as T from 'three'
import { disposeTree, glowMap, Parts, randomSeed, smooth } from './materials'

// A small, repeating height field provides filtered slopes for the short ripples.
function ripples() {
  const size = 128
  const rand = randomSeed(681)
  const heights = new Float32Array(size * size)
  const data = new Uint8Array(size * size * 4)
  const index = (x: number, y: number) => ((x + size) % size) + ((y + size) % size) * size
  for (let i = 0; i < 22; i++) {
    const kx = Math.round(14 * rand() - 7)
    const ky = Math.round(4 + rand() * 22)
    const phase = rand() * 6.28
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const a = ((kx * x + ky * y) * 2 * Math.PI) / size + phase
        heights[y * size + x] += Math.sin(a) / ky
      }
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const o = 4 * (y * size + x)
      const dx = heights[index(x + 1, y)] - heights[index(x - 1, y)]
      const dy = heights[index(x, y + 1)] - heights[index(x, y - 1)]
      data[o] = T.MathUtils.clamp(128 + dx * 303, 0, 255)
      data[o + 1] = T.MathUtils.clamp(128 + dy * 168, 0, 255)
      data[o + 2] = T.MathUtils.clamp(128 + heights[o / 4] * 172, 0, 255)
      data[o + 3] = rand() * 255
    }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const waterVS = /* glsl */ `
  uniform float clock, age;
  varying vec3 eye, pos;
  varying vec2 slope;
  varying float wake;
  void swell(vec2 k, float speed, float strength) {
    float a=dot(k, pos.xz)+speed*clock;
    float d=length(pos.xz)*length(k);
    float h=strength*(1.-smoothstep(8.,30.,d));
    pos.y+=h*sin(a);
    slope-=k*h*cos(a);
  }
  void main() {
    pos=position;
    slope=vec2(0.);
    swell(vec2( 0.12, .23), 0.51, .072);
    swell(vec2(-0.49, .55), 0.94, .052);
    swell(vec2( 0.25,2.52), 1.57, .027);
    swell(vec2(-2.87,5.68), 2.69, .013);
    swell(vec2( 4.12,8.52), 3.23, .008);
    float r=length(pos.xz);
    pos.y*=mix(.12,1.,smoothstep(.2,4.3,r));
    wake=0.;
    if(age > 0. && age < 12.) {
      float width=.107+.079*age;
      float theta=r>.001?atan(pos.z,pos.x):.0;
      float asymmetry=.065*sin(6.*theta)+.046*sin(17.*theta)+.026*sin(31.*theta);
      float d=(r-.27-(1.42+asymmetry)*age)/width;
      wake=exp(-d*d)*smoothstep(0.,.11,age)*exp(-age*.68);
      pos.y+=wake*(.087+.19*asymmetry);
      slope+=pos.xz/max(.01,r)*.17*d*wake/width;
    }
    vec4 world=modelMatrix*vec4(pos,1.);
    eye=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

const waterFS = /* glsl */ `
  uniform sampler2D waves;
  uniform float clock, age, fade, air;
  uniform vec3 boat;
  varying vec3 eye, pos;
  varying vec2 slope;
  varying float wake;
  void main() {
    vec2 p=pos.xz;
    float r=length(p);
    vec3 v=normalize(eye);
    float d=length(eye);
    vec2 wind=clock*vec2(.047,.079);
    vec4 broad=texture2D(waves,p*.015+wind*.08);
    vec2 bend=.17*(broad.xy-.5);
    vec4 a=texture2D(waves,p*.265+wind*.46+bend);
    vec4 b=texture2D(waves,mat2(.925,.38,-.38,.925)*p*.72-wind+bend+.016*a.rb);
    vec4 c=texture2D(waves,p*2.7+wind*1.17+.045*b.xy);
    vec2 rip=(a.xy-.5)*.48+(b.xy-.5)*.37+(c.xy-.5)*.27+(broad.xy-.5)*.29;
    vec2 s=slope+rip;
    vec3 n=normalize(vec3(s.x,1.,s.y));
    vec3 reflected=reflect(-v,n);
    vec3 sun=normalize(vec3(-.15,.095,-1.));
    float solar=max(0.,dot(sun,reflected));
    float sunrise=pow(max(0.,dot(-v.xz,sun.xz)),3.);
    vec3 mist=mix(vec3(.32,.33,.51),vec3(1.,.47,.26),sunrise);
    vec3 sky=mix(mist,vec3(.064,.087,.25),smoothstep(.0,.53,abs(reflected.y)));
    float f=.08+.84*pow(1.-clamp(dot(n,v),0.,1.),4.);
    vec3 sea=mix(vec3(.002,.016,.045),vec3(.009,.17,.22),clamp(.11+.35*broad.b+.84*pos.y+.3*s.y,0.,1.));
    vec3 color=mix(sea,sky,f);
    vec3 shine=vec3(1.,.32,.08)*(.43*pow(solar,30.)+2.35*pow(solar,490.));
    shine+=vec3(1.,.83,.5)*2.8*pow(solar,1780.);
    float glint=smoothstep(.72,1.14,c.b+.37*b.b);
    color+=vec3(.9,.89,1.)*glint*.13;
    vec3 hull=boat-pos;
    float lateral=hull.x-v.x*hull.z/max(.1,v.z)+s.x*abs(hull.z)*.36;
    float body=(1.-smoothstep(3.4,4.14,abs(lateral)))*smoothstep(-1.3,-.17,pos.z-boat.z);
    body*=exp(-(.12+1.5*abs(v.y))*max(.0,-hull.z))*smoothstep(.0,.6,v.z);
    color=mix(color,vec3(.019,.02,.046),body*(.63+.32*b.g));
    float lamps=abs(abs(lateral+.1)-2.89);
    color+=vec3(1.,.48,.19)*body*(.07+smoothstep(.52,.92,b.r))*exp(-lamps*2.6);
    if(r < 8. && air < 1.5) {
      vec3 pod=vec3(0.,air+.24,0.)-pos;
      vec3 offset=pod-sun*max(0.,dot(pod,sun));
      shine*=smoothstep(.28,.47,length(offset));
      vec3 direction=reflect(-v,normalize(vec3(.51*s.x,1.,.51*s.y)));
      vec3 ray=pod-direction*max(0.,dot(pod,direction));
      float mirror=(1.-smoothstep(.22,.38,length(ray)))*(1.-smoothstep(.0,1.3,air));
      vec3 paint=mix(vec3(.015,.018,.03),vec3(.32,.33,.41),smoothstep(.04,.18,-ray.y));
      color=mix(color,paint,mirror*.77);
      color*=1.-.74*exp(-4.*(r*r+air*air));
    }
    color+=shine;
    if(age>=.0 && r < 24.) {
      float t=age;
      float ring=r+.15*(a.b-.5)+.047*(c.g-.5);
      float trail=(1.-smoothstep(.25+.55*t,.32+1.53*t,ring))*exp(-.81*t);
      float breakage=smoothstep(.33,.9,a.b*.46+b.b*.38+c.a*.39+.15*c.y);
      float bubble=exp(-10.*abs(r-.369))*(.47+.4*exp(-.34*t));
      float foam=smoothstep(.0,.15,t)*(.97*trail+1.42*wake+bubble)*breakage;
      vec3 froth=mix(vec3(.28,.49,.59),vec3(.96,.93,.97),.55*a.g+.45*c.a);
      color=mix(color,froth,clamp(foam,0.,1.));
    }
    color=mix(color,mist,.68*smoothstep(30.,292.,d));
    gl_FragColor=vec4(color,fade*(1.-smoothstep(305.,470.,d)));
    #include <colorspace_fragment>
  }
`

function water() {
  // Concentrate vertices at the contact point. Distant crests use the texture alone.
  const grid = new T.PlaneGeometry(2, 2, 128, 128).rotateX(-Math.PI / 2)
  const pos = grid.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, 0.81 * Math.sinh(pos.getX(i) * 7), 0, 0.81 * Math.sinh(pos.getZ(i) * 7))
  }
  const mat = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      age: { value: -1 },
      air: { value: 0 },
      fade: { value: 1 },
      waves: { value: ripples() },
      boat: { value: new T.Vector3() },
    },
    vertexShader: waterVS,
    fragmentShader: waterFS,
    transparent: true,
  })
  const surface = new T.Mesh(grid, mat)
  surface.renderOrder = -2
  return surface
}

function spray() {
  const count = 1860
  const rand = randomSeed(4628)
  const quads = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry(1, 1)
  quads.setAttribute('position', plane.attributes.position)
  quads.setIndex(plane.index)
  const launch = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const drop = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  for (let i = 0; i < count; i++) {
    const a = rand() * 2 * Math.PI
    const mist = i < 725
    const jet = 0.78 + 0.16 * Math.sin(17 * a) + 0.13 * Math.sin(29 * a)
    const velocity = (mist ? 1.47 + rand() * 1.21 : 0.38 + rand() * 1.84) * jet
    launch.setXYZW(i, Math.cos(a), Math.sin(a), (0.25 + 1.5 * rand()) * jet, velocity)
    const size = mist ? 0.004 + 0.012 * rand() : 0.035 + 0.103 * rand()
    drop.setXYZ(i, size, rand() * 0.106 + (i % 7 === 0 ? 0.26 : 0), rand())
  }
  quads.setAttribute('launch', launch)
  quads.setAttribute('drop', drop)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { age: { value: 0 } },
    vertexShader: `
      uniform float age;
      attribute vec4 launch;
      attribute vec3 drop;
      varying vec2 uvDrop;
      varying float opacity, light;
      void main(){
        float t=age-drop.y;
        float y=t*(launch.w-2.18*t);
        float radius=.298+launch.z*t;
        vec3 p=vec3(launch.x*radius,y,launch.y*radius);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        uvDrop=position.xy*2.;
        vec2 camera=(cameraPosition-modelMatrix[3].xyz).xz;
        float front=clamp(dot(launch.xy,camera)/max(.01,length(camera)),.0,1.);
        float mist=1.-step(.03,drop.x);
        float scale=drop.x*(1.+.47*t);
        vec3 velocity=vec3(launch.x*launch.z,launch.w-4.36*t,launch.y*launch.z);
        vec2 projected=(modelViewMatrix*vec4(velocity,.0)).xy;
        vec2 dir=projected/max(.01,length(projected));
        mv.xy+=mat2(dir.y,-dir.x,dir.x,dir.y)*vec2(position.x,position.y*(1.12+mist*1.43))*scale;
        opacity=mix(.38,.96,mist)*smoothstep(.0,.045,t)*(1.-smoothstep(.0,.1,-y));
        opacity*=1.-.95*front*front*smoothstep(.0,.24,y);
        light=.55+.47*drop.z+.28*y;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 uvDrop;
      varying float opacity, light;
      void main(){
        float alpha=opacity*(1.-smoothstep(.0,1.,dot(uvDrop,uvDrop)));
        gl_FragColor=vec4(vec3(.84,.9,1.)*light,alpha);
        #include <colorspace_fragment>
      }`,
  })
  const spray = new T.Mesh(quads, mat)
  spray.frustumCulled = false
  spray.renderOrder = 1
  return spray
}

function recoveryShip() {
  const ship = new T.Group()
  const p = new Parts()
  const white = '#e5e3dc'
  const navy = '#17203a'
  const orange = '#ef5330'
  const outline = new T.Shape()
    .moveTo(-4.4, 0.83)
    .lineTo(-3.85, -0.24)
    .lineTo(3.92, -0.24)
    .lineTo(4.09, 0.41)
    .lineTo(-0.3, 0.41)
    .lineTo(-1.3, 0.83)
    .closePath()
  p.add(new T.ExtrudeGeometry(outline, { depth: 1.64, bevelEnabled: false }), navy, 0, 0, -0.82)
  p.box(0, 0.04, 0, 7.98, 0.18, 1.67, '#913637')
  p.box(1.7, 0.42, 0, 4.77, 0.055, 1.7, white)
  p.box(-2.87, 0.83, 0, 3.08, 0.057, 1.66, white)
  p.box(-1.38, 0.85, 0, 2.92, 0.83, 1.54, white)
  p.box(-1.55, 1.47, 0, 2.09, 0.42, 1.28, white)
  p.box(-1.98, 1.81, 0, 1.67, 0.36, 1.48, navy)
  p.box(-1.98, 2.04, 0, 1.86, 0.12, 1.64, white)
  p.box(-0.63, 1.57, 0, 0.33, 0.82, 0.68, orange)
  p.box(-0.63, 1.97, 0, 0.35, 0.22, 0.7, navy)
  for (const z of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      p.box(-2.61 + j * 0.32, 1.84, 0.75 * z, 0.214, 0.145, 0.021, '#ffd79f', 'lit')
      p.box(-2.53 + j * 0.36, 1.08, 0.78 * z, 0.195, 0.122, 0.025, navy)
    }
    p.box(-0.42, 0.88, 0.78 * z, 0.17, 0.68, 0.032, orange, 'metal', -0.4)
    p.box(0.84, 0.59, 0.58 * z, 1.08, 0.29, 0.32, orange)
    p.box(2.68, 0.92, 0.74 * z, 0.11, 1.18, 0.14, white, 'metal', -0.48)
    p.box(3.24, 0.92, 0.74 * z, 0.11, 1.18, 0.14, white, 'metal', 0.48)
    p.box(1.8, 0.66, 0.78 * z, 4.08, 0.031, 0.032, white)
    for (let j = 0; j < 9; j++) p.box(0.08 + j * 0.47, 0.54, 0.78 * z, 0.03, 0.24, 0.03, white)
    for (let j = 0; j < 5; j++) {
      p.box(-3.62 + j * 0.31, 0.57, 0.831 * z, 0.12, 0.109, 0.033, '#e9b18a', 'lit')
      p.box(-3.97 + j * 0.27, 0.96, 0.78 * z, 0.03, 0.21, 0.03, white)
    }
    p.box(-3.55, 1.06, 0.78 * z, 1.56, 0.033, 0.032, white)
    p.box(-2.01, 1.66, 0.78 * z, 1.92, 0.053, 0.21, white)
    p.box(-1.09, 0.54, 0.84 * z, 0.2, 0.57, 0.044, white, 'metal', -0.44)
    p.box(-1.41, 0.54, 0.84 * z, 0.26, 0.57, 0.044, orange, 'metal', -0.44)
    p.rod(new T.Vector3(-3.96, 1.13, z * 0.31), new T.Vector3(-2.05, 2.96, 0), 0.012, navy)
    p.rod(new T.Vector3(-0.88, 2.1, z * 0.31), new T.Vector3(-2.05, 3.2, 0), 0.012, navy)
  }
  p.box(2.96, 1.46, 0, 0.18, 0.15, 1.62, white)
  p.box(-2.05, 2.73, 0, 0.057, 1.34, 0.059, white)
  p.box(-2.05, 2.65, 0, 0.81, 0.077, 0.11, white)
  p.box(-2.05, 2.38, 0, 0.61, 0.134, 0.24, navy)
  p.box(-2.41, 2.54, -0.4, 0.047, 1.03, 0.047, white)
  p.box(-0.21, 1.34, -0.5, 0.052, 0.64, 0.052, white)
  p.box(2.96, 1.11, 0, 0.02, 0.63, 0.021, navy)
  p.add(new T.SphereGeometry(0.17, 10, 8), white, -1.43, 2.25, 0)
  p.assemble(ship)
  const glow = glowMap()
  for (const [x, y, z] of [
    [-2.05, 3.38, 0],
    [-2.7, 2.04, 0.82],
    [3, 1.48, 0.82],
    [0.26, 0.95, 0.77],
  ]) {
    const lamp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        blending: T.AdditiveBlending,
        color: y > 3 ? 0xff241a : 0xffc672,
        depthWrite: false,
      }),
    )
    lamp.position.set(x, y, z)
    lamp.scale.setScalar(y > 3 ? 0.57 : 1.16)
    ship.add(lamp)
  }
  ship.position.set(8.7, 0, -28)
  ship.rotation.y = -0.19
  return ship
}

export class Ocean {
  root = new T.Group()
  private water = water()
  private ship = recoveryShip()
  private spray = spray()

  constructor() {
    this.root.add(this.water, this.ship, this.spray)
    this.water.material.uniforms.boat.value = this.ship.position
  }

  update(clock: number, altitude: number, splashAge: number) {
    const u = this.water.material.uniforms
    u.clock.value = clock
    u.air.value = altitude * 130
    u.age.value = splashAge
    u.fade.value = 1 - smooth(altitude, 1.38, 2.92)
    this.ship.rotation.z = Math.sin(clock * 0.77) * 0.013
    this.ship.rotation.x = Math.cos(clock * 0.94) * 0.03
    this.ship.position.y = Math.sin(clock * 0.51) * 0.047
    this.spray.visible = splashAge >= 0 && splashAge < 1.65
    this.spray.material.uniforms.age.value = splashAge
  }

  dispose() {
    this.water.material.uniforms.waves.value.dispose()
    disposeTree(this.root)
  }
}
