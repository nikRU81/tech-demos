import * as T from 'three'
import { disposeTree, glowMap, randomSeed, smooth } from './materials'

// Model-space origin at the middle of the free capsule. Its heat shield
// is on the -Y face and the wake flows along +Y.
function plasma() {
  const shape = [
    [0, -0.472],
    [0.14, -0.466],
    [0.29, -0.437],
    [0.36, -0.39],
    [0.398, -0.33],
    [0.43, -0.239],
    [0.47, -0.09],
    [0.51, 0.1],
    [0.54, 0.31],
    [0.6, 0.62],
    [0.7, 1.15],
    [0.87, 2.2],
    [1.01, 3.65],
  ].map(([x, y]) => new T.Vector2(x, y))
  const material = new T.ShaderMaterial({
    uniforms: { heat: { value: 0 }, time: { value: 0 } },
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
    vertexShader: `
      varying vec2 uv0;
      varying float rim;
      uniform float time;
      void main() {
        vec3 p=position;
        float t=time*5.7;
        p.xz*=1.+smoothstep(-.31,1.8,p.y)*(.046*sin(uv.x*56.55+5.*p.y-t)+.041*sin(p.y*18.-t*3.1));
        uv0=vec2(uv.x,p.y+.46);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 uv0;
      varying float rim;
      uniform float time;
      uniform float heat;
      float hash(vec2 p) {
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        float y=max(0.,uv0.y);
        float x=uv0.x+.015*y*sin(time*6.-y*6.);
        float t=y-time*2.7;
        float n=noise(vec2(84.*x,3.*t))*.56+noise(vec2(240.*x,8.*t))*.28
                    +.16*noise(vec2(340.*x,14.*t));
        float hot=exp(-y*3.85);
        float fade=exp(-y*(1.67-.72*heat))*(1.-smoothstep(2.,4.,y));
        float streams=smoothstep(.22,.96,n);
        float edge=pow(clamp(rim,0.,1.),1.8);
        float light=hot*.86+fade*(.065+.94*streams)*(.55+1.4*edge);
        vec3 red=mix(vec3(1.,.048,.035),vec3(.85,.082,.39),smoothstep(.2,2.1,y));
        vec3 c=mix(red,vec3(1.,.29,.043),smoothstep(.24,1.2,light));
        c+=vec3(.63,.39,.09)*hot*(.56+.9*streams);
        gl_FragColor=vec4(c,clamp(light*heat,0.,1.));
        #include <colorspace_fragment>
      }`,
  })
  return new T.Mesh(new T.LatheGeometry(shape, 96), material)
}

function streaks() {
  const random = randomSeed(919)
  const points = []
  for (let i = 0; i < 170; i++) {
    const angle = random() * Math.PI * 2
    const radius = 0.36 + random() * 0.05
    const u = random() * 5
    for (const t of [u, u + 0.04 + random() * 0.28])
      points.push(Math.cos(angle) * radius, t, Math.sin(angle) * radius)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, heat: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying float life;
      void main() {
        float v=mod(position.y+time*(4.+position.x*2.),5.);
        life=exp(-v*.64)*smoothstep(0.,.26,v)*(1.-smoothstep(3.,4.75,v));
        vec3 p=vec3(position.x*(1.+.38*v),v-.35,position.z*(1.+.38*v));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float heat;
      varying float life;
      void main(){
        gl_FragColor=vec4(1.,.55,.19,heat*life*.93);
      }`,
  })
  return new T.LineSegments(geo, mat)
}

function jets() {
  const group = new T.Group()
  const geo = new T.CylinderGeometry(0.074, 0.009, 0.59, 12, 1, true)
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      void main(){
        gl_FragColor=vec4(mix(vec3(.82,.92,1.),vec3(.07,.34,.92),smoothstep(0.,.43,v.y)),pow(1.-v.y,2.7));
      }`,
  })
  for (let i = 0; i < 4; i++) {
    const jet = new T.Mesh(geo, mat)
    const a = i * Math.PI * 0.5 + 0.78
    jet.position.set(0.169 * Math.sin(a), 0.544, 0.169 * Math.cos(a))
    group.add(jet)
  }
  return group
}

export class EntryEffects {
  root = new T.Group()
  wake = plasma()
  sparks = streaks()
  thrust = jets()
  glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: 0xff5322,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  light = new T.PointLight(0xff621d, 0, 3, 1.5)
  constructor() {
    this.glow.position.y = -0.4
    this.glow.scale.set(2.38, 2.38, 1)
    this.light.position.set(0, -0.63, 0.26)
    this.root.add(this.wake, this.sparks, this.thrust, this.glow, this.light)
  }
  update(heat: number, age: number, clock: number) {
    this.root.visible = heat > 0.001 || (age > 3 && age < 11)
    if (!this.root.visible) return
    this.thrust.visible = age > 3 && age < 11
    this.thrust.scale.y = 0.985 + 0.019 * Math.sin(clock * 33)
    this.sparks.visible = this.wake.visible = this.glow.visible = heat > 0.001
    this.glow.material.opacity = heat * (0.87 + 0.09 * Math.sin(clock * 18))
    this.light.intensity = heat * 0.5
    for (const mat of [this.wake.material, this.sparks.material]) {
      mat.uniforms.heat.value = smooth(heat, 0, 1)
      mat.uniforms.time.value = clock
    }
  }
  dispose() {
    disposeTree(this.root)
  }
}
