import { preparedMap } from './prepared'
import * as T from 'three'
import { canvasMap, Parts, randomSeed, smooth } from './materials'

// The remote landing camera looks down on either the ocean barge or a coastal pad.
const seaShader = /* glsl */ `
uniform float clock;
uniform float water;
uniform float fade;
varying vec3 point;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),u.x),u.y);
}
void main() {
  vec2 p=point.xz;
  float t=clock*.34;
  vec3 color;
  float c=noise(p*.05);
  float d=distance(point,cameraPosition);
  if(water>.5) {
    vec2 a=p*vec2(1.,3.8);
    float swells=noise(a*.28+vec2(0.,t))*2.-1.;
    float ripples=noise(a*2.7+t*.85+vec2(swells*1.6));
    float foam=noise(a*7.+t*3.+vec2(0.,swells));
    float light=swells*.3+ripples+.23*foam;
    color=mix(vec3(.002,.035,.075),vec3(.01,.24,.31),clamp(.24+c*.4+swells*.3,0.,1.));
    float streak=1./(1.+pow(abs(p.x+2.5+.23*p.y)/max(1.,d*.12),2.));
    color+=vec3(.76,.25,.13)*streak*(.38+.55*c);
    color+=vec3(1.,.8,.52)*smoothstep(.72,1.22,light)*(.08+streak*1.65);
    color*=1.-.6*exp(-.027*dot(p,p));
  } else {
    vec2 a=abs(p);
    float ground = .4*noise(p*.32)+.33*noise(p*1.3)+.19*noise(p*5.4)+.08*noise(p*17.);
    color=mix(vec3(.028,.052,.045),vec3(.23,.20,.076),c*ground*1.6);
    float road=min(a.x,a.y);
    if(road<1.6||length(p)<8.) color=vec3(.075,.067,.088)*(.68+ground);
    if(abs(road-1.4)<.035||abs(length(p)-6.8)<.065) color=vec3(.68,.53,.26);
    if(road<.035&&mod(max(a.x,a.y),2.)<.85) color=vec3(.62,.54,.42);
  }
  color=mix(color,vec3(.27,.29,.45),.23*smoothstep(12.,97.,d));
  gl_FragColor=vec4(color,fade*(1.-smoothstep(70.,180.,d)));
  #include <colorspace_fragment>
}`

export function deckMap() {
  const rand = randomSeed(3214)
  return canvasMap(768, 768, (c) => {
    c.fillStyle = '#41474c'
    c.fillRect(0, 0, 768, 768)
    for (let i = 0; i < 54000; i++) {
      c.fillStyle = rand() < 0.46 ? '#efffff16' : '#12091a18'
      c.fillRect(768 * rand(), 768 * rand(), rand() * 4, rand() * 3)
    }
    for (let x = 0; x < 768; x += 96) {
      c.fillStyle = '#02031244'
      c.fillRect(x, 0, 1.4, 768)
      c.fillRect(0, x, 768, 1.4)
    }
    for (const r of [132, 316, 348]) {
      c.lineWidth = r === 316 ? 13 : 5
      c.strokeStyle = r === 132 ? '#e6ae4b' : '#e2ddcb'
      c.beginPath()
      c.arc(384, 384, r, 0, Math.PI * 2)
      c.stroke()
    }
    c.lineWidth = 7
    c.strokeStyle = '#e6ae4b'
    c.beginPath()
    for (let j = 0; j < 4; j++) {
      c.moveTo(384, 384)
      c.lineTo(384 + 300 * Math.cos((j * Math.PI) / 2), 384 + 300 * Math.sin((j * Math.PI) / 2))
    }
    c.stroke()
    for (let i = 0; i < 1700; i++) {
      const a = rand() * Math.PI * 2,
        d = 260 * rand() ** 1.5
      c.fillStyle = '#12071012'
      c.fillRect(365 + d * Math.sin(a), 364 + d * Math.cos(a), rand() * 38, rand() * 34)
    }
  })
}
export class Surface {
  root = new T.Group()
  deck = new T.Group()
  stand = new T.Group()
  sea = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, water: { value: 1 }, fade: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
    varying vec3 point;
    void main(){point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);}`,
    fragmentShader: seaShader,
  })
  material = new T.MeshStandardMaterial({ map: preparedMap('deck') ?? deckMap(), roughness: 0.72 })
  constructor() {
    const ground = new T.Mesh(new T.PlaneGeometry(480, 480), this.sea)
    ground.rotation.x = -Math.PI * 0.5
    ground.position.y = -0.63
    ground.renderOrder = -1
    this.root.add(ground, this.deck, this.stand)
    const p = new Parts()
    p.box(0, -0.52, 0, 6.6, 0.65, 9.4, '#212236')
    p.box(0, -0.39, 0, 6.72, 0.16, 9.5, '#983c39')
    p.box(0, -0.2, 0, 6.8, 0.32, 9.6, '#535360')
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const x = (j - 2.5) * 1.02,
          z = 4.2 * s
        p.box(x, -0.02, z, 0.93, 0.12, 0.8, '#282936')
        if (j === 0 || j === 5) {
          p.box(x, 0.23, z, 0.86, 0.54, 0.69, '#d4c7b1')
          p.box(x, 0.51, z, 0.84, 0.05, 0.67, '#bd4937')
          p.box(x, 0.71, z, 0.04, 0.45, 0.04, '#555764')
          p.box(x, 0.96, z, 0.05, 0.05, 0.05, '#ff4960', 'lit')
        }
        p.box(x, 0.05, z - 0.5 * s, 0.4, 0.02, 0.039, '#fcf2ab', 'lit')
      }
    }
    p.assemble(this.deck)
    const circle = new T.Mesh(new T.CircleGeometry(3.21, 96), this.material)
    circle.rotation.x = -Math.PI / 2
    circle.position.y = 0.008
    this.root.add(circle)
    p.add(new T.CylinderGeometry(3.3, 4, 0.55, 56), '#676375', 0, -0.29, 0)
    p.add(new T.CylinderGeometry(3.27, 3.3, 0.08, 56), '#a8a2a3', 0, -0.075, 0)
    p.box(0, -1.7, -0.14, 8.2, 2.4, 8.5, '#656572')
    p.box(0, -2.14, -0.28, 8.22, 0.84, 8.5, '#393848')
    for (const side of [-1, 1]) {
      p.box(0, -0.47, side * 3.86, 8.51, 0.19, 0.68, '#595760')
      for (let i = -9; i <= 9; i++) {
        p.box(i * 0.445, -0.236, side * 4.14, 0.026, 0.29, 0.026, '#e98a46')
      }
      p.box(0, -0.102, side * 4.14, 8.04, 0.025, 0.025, '#e98a46')
      for (let i = 0; i < 4; i++) p.box(side * 3.88, -1.7, (-1.5 + i) * 2, 0.36, 2.5, 0.3, '#151931')
    }
    for (let k = 0; k < 8; k++) {
      p.box(-3.77 + k * 1.08, -1.95, 4.04, 0.3, 2.63, 0.37, '#4e4b56')
      p.box(-3.77 + k * 1.08, -1.52, 4.24, 0.19, 0.62, 0.03, '#ffba6b', 'lit')
    }
    p.assemble(this.stand)
  }
  update(clock: number, sea: boolean, altitude: number) {
    this.deck.visible = sea
    this.stand.visible = !sea
    this.sea.uniforms.clock.value = clock
    this.sea.uniforms.water.value = Number(sea)
    this.sea.uniforms.fade.value = 1 - smooth(altitude, 1.4, 3)
    this.deck.rotation.x = 0.006 * Math.sin(clock * 1.32)
  }
}
