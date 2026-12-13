import * as T from 'three'
import {randomizer} from './textures'
import {site,clamp} from './route'
import {$,icon} from './cab'

export function menuSnow(){
 let rng=randomizer(127),canvas=$('spray'),ctx=canvas.getContext('2d')
 const flakes=Array.from({length:260},()=>[rng(),rng(),rng()**2,rng()*8])
 let last=0
 function drift(ms){
  if(!document.body.classList.contains('lobby'))return
  requestAnimationFrame(drift)
  if(ms-last<33)return
  last=ms
  let w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.clearRect(0,0,w,h)
  let t=ms*.001
  ctx.fillStyle='#fffbfe'
  for(let [u,v,k,p] of flakes){
   let x=((u+t*(k+.5)*.021+.019*Math.sin(.82*t+p)+1)%1)*w
   let y=((v+t*(k+.7)*.054)%1)*h,r=(.52+k*1.72)*Math.min(1.38,h/800)
   ctx.globalAlpha=.28+.38*(.5+.5*Math.sin(t+p))
   ctx.beginPath();ctx.ellipse(x,y,r,r*1.35,-.54,0,Math.PI*2);ctx.fill()
  }
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)requestAnimationFrame(drift)
}
export function snowfall(scene,camera,renderer){
 // Each particle occupies a fixed patch of the route, wrapping only behind the cab.
 const rng=randomizer(776)
 let points=[]
 for(let i=0;i<2000;i++)points.push(rng()*32-16,rng()*14,rng()*43)
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
 let uniforms={time:{value:0},view:{value:0},vel:{value:0},start:{value:0},stop:{value:0}}
 let material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
 vertexShader:`
 uniform float time,view,vel,start,stop;
 varying float alpha;
 varying vec2 direction;
 void main(){
  float k=fract(position.x*43.89+position.z*7.35);
  float d=mod(position.z+cameraPosition.z,43.)+.4;
  float x=mod(position.x+time*(.8+k*.7)+sin(position.y+time*.83)*.6,32.)-16.;
  float y=mod(position.y-time*(.86+k*1.03),14.)-2.7;
  vec3 p=vec3(x,y,-d);
  gl_Position=projectionMatrix*vec4(p,1.);
  gl_PointSize=clamp(view*(.012+.019*k)/d,1.,4.);
  direction=normalize(vec2(1.,-1.6)+p.xy*vel/d);
  // Fade snow out over the track and before it reaches the windscreen.
  float edge=smoothstep(.30,.68,abs(gl_Position.x/gl_Position.w));
  alpha=edge*(.18+k*.26)*smoothstep(3.,7.,d)*(1.-smoothstep(20.,42.,d))*step(start,d)*step(d,stop);
 }`,
 fragmentShader:`
 varying float alpha;varying vec2 direction;
 uniform float vel;
 void main(){
  vec2 p=gl_PointCoord-vec2(.5);p.y=-p.y;
  vec2 q=vec2(dot(p,direction),dot(p,vec2(direction.y,-direction.x))*(1.+vel*.068));
  gl_FragColor=vec4(1.,.98,1.,alpha*(1.-smoothstep(.11,.5,length(q))));
 }`})
 let snow=new T.Points(geom,material)
 snow.frustumCulled=false;snow.renderOrder=5;scene.add(snow)
 let arms=document.querySelectorAll('.sweep')
 return (z,v,time)=>{
  let interval=[[7351,9304],[9480,11754],[11930,12850],[15731,17102]].find(([a,b])=>z+44>a&&z<b)
  snow.visible=Boolean(interval)
  if(interval){
   uniforms.start.value=interval[0]-z;uniforms.stop.value=interval[1]-z
   uniforms.time.value=time;uniforms.view.value=renderer.domElement.height*.94;uniforms.vel.value=v
  }
  let exposed=site(z)===-2
  let progress=exposed?Math.min(1,time%14/1.82):0
  let degrees=Math.sin(progress*Math.PI)**2*25
  for(let arm of arms)arm.setAttribute('transform','rotate('+(-degrees)+' 45 558)')
 }
}
