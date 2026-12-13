import {look,prefs} from './tv'
import * as T from 'three'
import {snowfall} from './winter'
import {textures,randomizer} from './textures'
import {stations,stops,site,ahead,clamp,outdoors} from './route'
const palette=new Map()
function rgb(hex){
 if(!palette.has(hex))palette.set(hex,[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255])
 return palette.get(hex)
}
const white=0xffffff
class Chunk{
 constructor(){this.data={};this.group=new T.Group()}
 face(tex,c,a,b,d,e,u=1,v=1,br=1,off=0){
  let l=this.data[tex]??={pos:[],uv:[],col:[],idx:[]}
  l.uv.push(off,0,off+u,0,off+u,v,off,v)
  let n=l.pos.length/3;l.idx.push(n,n+1,n+2,n,n+2,n+3)
  let [r,g,bl]=rgb(c),j=0
  for(let pt of [a,b,d,e]){
   l.pos.push(pt[0],pt[1],-pt[2]);let k=typeof br==='number'?br:br[j++];l.col.push(r*k,g*k,bl*k)
  }
 }
 floor(x1,x2,y,z1,z2,c,tex='white',u=1,v=1,br=1){
  this.face(tex,c,[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],u,v,br)
 }
 wall(x,y1,y2,z1,z2,c,tex='white',u=1,v=1,br=1){
  this.face(tex,c,[x,y1,z2],[x,y1,z1],[x,y2,z1],[x,y2,z2],u,v,br)
 }
 front(x1,x2,y1,y2,z,c,tex='white',br=1,u=1,off=0){
  this.face(tex,c,[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z],u,1,br,off)
 }
 box(x,y,z,w,h,d,c,tex='white',br=1){
  let a=x-w/2,b=x+w/2,p=y-h/2,q=y+h/2,s=z-d/2,t=z+d/2
  this.front(a,b,p,q,s,c,tex,br*.7);this.wall(x>0?a:b,p,q,s,t,c,tex,1,1,br*.86)
  this.floor(a,b,y>2.45?p:q,s,t,c,tex,1,1,br*(y>2.45?.55:1))
 }
 build(materials){
  for(const [tex,l] of Object.entries(this.data)){
   let g=new T.BufferGeometry()
   for(let [key,arr,k] of [['position',l.pos,3],['uv',l.uv,2],['color',l.col,3]])g.setAttribute(key,new T.Float32BufferAttribute(arr,k))
   g.setIndex(l.idx);let mesh=new T.Mesh(g,materials[tex]);mesh.frustumCulled=false;mesh.renderOrder=tex==='glow'?2:tex==='shadow'?1:0;this.group.add(mesh)
  }
  this.data=null
 }
 dispose(){this.group.children.forEach(m=>m.geometry.dispose());this.group.removeFromParent()}
}
function signal(m,x,z,red=false){
 const lamp=red?0xff2111:0x02ff7a
 m.box(x,1.67,z,.09,3.55,.09,0x554f43)
 m.box(x,2.77,z,.39,1.15,.31,0x151618)
 for(let i=0;i<3;i++){
 let y=2.43+i*.34
 m.front(x-.135,x+.135,y-.133,y+.133,z-.165,i===2?lamp:0x303338,'glow',i===2?3:1)
 m.box(x,y+.135,z-.25,.29,.04,.22,0x161715)
 }
 m.front(x-1.08,x+1.08,2.03,4.19,z-.385,lamp,'glow',.91)
 m.front(x-.11,x+.11,3.0,3.22,z-.4,red?0xff5332:0xb6ffcd,'glow',3)

}
function platform(m,i,z,end){
 const start=stops[i]-156,finish=ahead(i),col=[0xfff9ea,0xe3e6e9,0xfbfbfb,0x514848,0xe9f3ff,0xd1e4ff,0xffeddb,0x655b57,0xfffaff][i]
 const h=[5.55,7.5,5.75,6,7.2,7.2,6.6,6.2,7][i],w=2.38
 const daylight=outdoors(stops[i])
 let rand=randomizer(z*211)
 for(let a=z;a<end;a+=2){
  let b=Math.min(a+2,end),len=b-a
  let bright=t=>.96+.12*Math.cos((t-start)*Math.PI/4)
  let f=bright(a),l=bright(b)
  m.wall(w,.1,1.29,a,b,0x5b5753,'granite',len/2,.55,[.43,.44,.72,.72])
  m.wall(w,1.29,h,a,b,col,i===0?'tiles':daylight?'roof':'granite',len/4.2,(h-1.29)/2.1,[l*.7,f*.7,f*1.03,l*1.03])
  m.wall(w-.014,1.29,1.4,a,b,0x383432)
  m.wall(w-.015,1.5,1.53,a,b,0x777167)
  if(i===2){
   for(let k=0;k<4;k++)m.wall(w-.02,1.56+k*.86,2.36+k*.86,a+.04,b-.04,[0xcf3036,0xffce22,0xf6f5f2,0x244e87,0x363738][rand()*5|0])
  }
  if(daylight){
   m.wall(w-.017,3.82,h,a,b,0x957ba2,'white',1,1,[1.46,1.46,.75,.75])
   m.box(w-.06,h/2+1.93,a,.16,h-3.8,.12,0xdddddd)
  }
  m.floor(-14,w,h,a,b,0xf8f8ef,'roof',5,len/4,[f*.75,f*.56,l*.56,l*.75])
  m.floor(-13.1,-1.62,1.12,a,b,0xe2dbd4,'granite',4.5,len/2.5,[f*1.05,f*1.25,l*1.25,l*1.05])
  m.floor(-2.01,-1.62,1.129,a,b,0xe9e5d7,'granite',.25,len/1.6,1.2)
  m.floor(-2.24,-2.085,1.135,a,b,0xffc634)
  m.floor(-2.28,-2.24,1.134,a,b,0x55442a)
  m.floor(-1.69,-1.615,1.134,a,b,0xfff8db)
  for(let k=0;k<len;k+=.2)m.floor(-1.91,-1.73,1.136,a+k,a+k+.038,0x756957)
  m.wall(-1.62,.92,1.12,a,b,0x978e7e,'granite',1,.2)
  m.wall(-1.94,.04,.92,a,b,0x34302c,'track',1,.35,[.8,.8,.21,.21])
  m.wall(-14,1.1,h,a,b,0x82919b,'tiles',1,2)
  for(let x of [-11.4,-5.7,-2.58,.85]){
   let y=h-(i===1?1.5:.27)
   m.box(x,y+.075,a+len/2,.41,.16,len,0x959797)
   m.floor(x-.17,x+.17,y-.009,a+.045,b-.045,0xfffdf1,'white',1,1,1.2)
   m.floor(x-.019,x+.019,y-.012,a,b,0xcac8bb)
   m.floor(x-1.55,x+1.55,y-.016,a-1.4,b+1.4,0xfff7cf,'glow',1,1,.42)
  }
  m.wall(w-.042,1.39,h,a,b,0xffecb2,'glow',1,1,.085)
 }
 for(let a=start+1;a<finish;a+=4){
  if(a<z||a>=end)continue
  if(i!==1){
   for(let x of [-4.56,-10.07]){
    let c=[0xc3b9ab,white,0xeeeeef,0xf93d39,0xe9eaeb,0xe9eaeb,0xffb375,0xc5c8cb,white][i]
    m.floor(x-2,x+2,1.145,a-1.96,a+1.96,white,'shadow',1,1,.8)
    m.box(x,(h+1.12)/2,a,.64,h-1.12,.64,c,i===0?'marble':'roof',1.22)
    m.box(x,1.29,a,.67,.34,.67,0x645e58,'granite')
    m.box(x,h-.16,a,.84,.32,.84,0xaaa79c)
   }
  }else{
   m.box(-4.75,2.55,a,.15,2.9,.15,0x9ba193)
   for(let k=-2;k<=2;k++)m.face('white',0xe8ecbe,[-4.82,3.55,a],[-4.66,3.55,a],[-4.4+k*1.32,6.34-Math.abs(k)*.35,a],[-5.08+k*1.32,6.34-Math.abs(k)*.35,a])
  }
  m.box(-5.83,h-.07,a,16.3,.14,.19,0xe5e5e2)
  if(a>=finish-5)continue
  if((a-start-1)%16===4){
   let x=-2.84
   for(let dx of [-.69,.69])m.box(x+dx,(h+4.1)/2,a,.027,h-4.1,.027,0x303234)
   m.box(x,3.92,a,2.04,.43,.13,0x16181d);m.front(x-1,x+1,3.735,4.11,a-.07,white,'exit')
  }
  if((a-start-1)%12===0){
   m.box(-1.73,.42,a,.35,.82,.39,0x4e4640,'track')
   m.box(2.2,1.03,a,.23,.49,.59,0x807b72)
  }
  if(a<finish-11){
   for(let j=0;j<2;j++){
    let id=rand()*6|0,x=j?-5.1-rand()*3:-2.67-rand()*.95,zp=a+.3+rand()*2.9
    if(i===0&&a===1){if(j)continue;id=0;zp=4.65;x=-3.18}
    if(i===0&&a===5&&!j){id=1;zp=6.9;x=-2.68}
    if(j&&rand()<.4)continue
    if(i===0&&a===9)id=j?4:2
    if(i===0&&a===5&&j)id=5
    if(i===0&&a===13&&!j)id=3
    let tall=1.64+rand()*.21,wide=tall*.5,uv=id/6
    m.floor(x-.67,x+.67,1.141,zp-.47,zp+.47,white,'shadow')
    m.front(x-wide*.53,x+wide*.53,1.1,1.1+tall,zp,0xd8d7dc,'people',1,1/6,uv)
    m.front(x-wide*.53,x+wide*.53,-.42,1.1,zp,0x807770,'people',.42,1/6,uv)
   }
  }
 }
 let sw=stations[i].length*.445
 for(let a=stops[i]+2.88;a>start-14;a-=16){
  if(a+8<z||a>=end||a+8>=finish)continue
  if(a<z&&z>start)continue
  m.wall(w-.055,2.6,3.12,a,a+sw,white,'name'+i)
  m.wall(w-.06,3.42,3.78,a-.48,a+6.85,white,'stripe'+i)
 }
 m.wall(w-.036,3.42,3.78,z,end,0xb32328)
 for(let k=0;k<6;k++)m.box(2.22,.25+k*.103,(z+end)/2,.075,.075,end-z,k===4?0x6a4831:0x342e2b)
 if(end===finish){
  if(i===8){
   m.front(-2.51,2.51,0,4.52,end+7,0x181b1e)
   for(let j=-4;j<16;j++){
    const edge=k=>[Math.cos(k*Math.PI/12)*2.59,2.07+Math.sin(k*Math.PI/12)*2.59,end-.05]
    if(j>=0&&j<12)m.face('white',0x353330,edge(j),edge(j+1),[edge(j+1)[0],5.4,end-.05],[edge(j)[0],5.4,end-.05])
    if(j>=0&&j<12)m.face('white',0x343233,edge(j),edge(j+1),[j>=6?-2.65:2.65,edge(j+1)[1],end-.05],[j>=6?-2.65:2.65,edge(j)[1],end-.05])
   }
  }
  m.front(-14,-2.28,0,h,end,0x786f62,'granite',[.55,.5,.75,.9],3)
  m.front(-2.28,2.4,4.42,h,end,0x56514a,'track')
  m.front(-10,-5.6,1.13,4.3,end-.1,0x22221e)
  for(let k=0;k<15;k++)m.box(-7.8,1.2+.16*k,end-4.8+.31*k,4.42,.16,.32,0xc9c3aa,'granite')
  signal(m,1.71,end-2.6,i===8)
  if(i>0){
   m.front(1.69,2.1,2.11,2.68,stops[i]+5.6,white,'stop')
   m.box(1.91,1.15,stops[i]+5.65,.048,2,.048,0x535553)
  }
 }
}
function track(m,z,end,mode){
 let k=mode===-1?.78:mode===-2?.93:1
 m.floor(-2.6,2.6,-.19,z,end,0xb7b5af,'track',1.8,(end-z)/2.75,k)
 m.floor(-.37,.37,-.185,z,end,0x383638,'track',.3,(end-z)/3,k)
 for(let t=Math.ceil(z/.65)*.65;t<end;t+=.65){
  m.box(0,-.093,t,2.63,.153,.236,0x89796c,'wood',k)
  for(let side of [-1,1]){
   let x=side*.79
   m.box(x,.002,t,.36,.065,.199,0x4b4844,'track',k*1.52)
   for(let p of [-.118,.118])m.box(x+p,.052,t,.053,.069,.081,0x92857a,'white',k)
  }
 }
 for(let side of [-1,1]){
  let x=side*.79,len=end-z,t=(z+end)*.5
  m.box(x,.056,t,.145,.05,len,0x44332c)
  m.box(x,.111,t,.035,.108,len,0x5c453c)
  m.box(x,.165,t,.076,.049,len,0x7d7772)
  m.floor(x-.037,x+.037,.191,z,end,0xb2aaa4,'metal',1,1,k)
  m.floor(x-.023,x+.004,.192,z,end,0xf6f5f2,'metal',1,1,k)
  m.floor(x+.023,x+.037,.192,z,end,0x6a6561)
 }
 m.box(-1.41,.295,(z+end)*.5,.18,.19,end-z,0x514d45)
 m.box(-1.41,.397,(z+end)*.5,.216,.05,end-z,0xa87b49)
}
function tunnel(m,a,b){
 const pos=(i,z,r=2.62)=>[Math.cos(i*Math.PI/12)*r,2.07+Math.sin(i*Math.PI/12)*r,z]
 for(let j=-4;j<16;j++){
  let br=.61+.2*Math.cos(j*.66)
  m.face('tunnel',0xa49e94,pos(j,a),pos(j+1,a),pos(j+1,b),pos(j,b),.5,(b-a)/2,br)
 }
 for(let x of [-1,1]){
  for(let j=0;j<10;j++){
   let y=.46+j*.146+(j>6?.74:0)
   m.box(x*(Math.sqrt(6.76-(y-2.07)**2)-.14),y,(a+b)*.5,.098,j===4?.14:.093,b-a,j===6?0xa67051:0x393736)
  }
  m.box(x*1.86,.24,(a+b)/2,.47,.47,b-a,0x8e8879,'track')
 }
 for(let z=Math.ceil(a/2)*2;z<b;z+=2){
  for(let j=-4;j<16;j++)m.face('white',0x373431,pos(j,z,2.605),pos(j+1,z,2.605),pos(j+1,z,2.53),pos(j,z,2.53))
  for(let x of [-1,1])m.box(x*2.28,1.98,z,.055,2.36,.06,0x72685a)
  if(z%12===0){
   let s=z%24?1:-1
   m.box(2.16*s,3.11,z,.18,.13,1.33,0xf2eee3,'white',2)
   m.front(2.07*s-1.6,2.07*s+1.6,1.6,4.6,z-.8,0xffd69a,'glow',.7)
   m.wall(2.125*s,2.67,3.55,z-2,z+2,0xffdfad,'glow')
  }
  if(z%216===0&&z<17278)signal(m,1.8,z)
  if(z%56===0)m.box(-2.08,1.71,z,.28,.84,.83,0x897b70)
 }
}
function highway(m,a,b){
 const len=b-a
 for(const sign of [-1,1]){
  const near=sign===1?6:-11
  const far=near+sign*10
  m.floor(near,far,.48,a,b,0x353048,'asphalt',1,len/10)
  m.wall(near,-.43,.48,a,b,0xb7bddb,'snow',len/6,1)
  for(const x of [near,far]){
   m.box(x,.57,a+len/2,.37,.22,len,0xcac9e4,'snow')
   m.box(x,.98,a+len/2,.16,.18,len,0x778094)
   m.box(x,1.12,a+len/2,.18,.1,len,0xd7d8f8,'snow')
   m.floor(x-.074,x+.074,.49,a,b,0xebedf8)
  }
  for(let z=Math.ceil(a/6)*6;z<b;z+=6){
   for(const x of [near,far])m.box(x,.8,z,.1,.76,.1,0x535575)
   m.floor(near+sign*4.9,near+sign*5.1,.497,z,z+3.3,0xffeee9)
  }
 }
}
function automobile(materials,s,col){
 let m=new Chunk(),roof=col===0xf6f3eb?1.99:1.88
 // Locally centred vehicle with a sloping windscreen and side glazing.
 m.box(0,1.03,0,1.94,.61,4.52,col)
 m.wall(.972,.79,1.33,-2.25,2.25,col)
 m.front(-.97,.97,.72,1.11,-2.28,0x211c2c)
 m.front(-.94,.94,1.1,1.34,-2.28,col)
 m.floor(-.97,.97,1.34,-2.27,2.25,col)
 for(const dir of [-1,1]){
  let x=dir*.91
  m.face('white',0x342e4d,[x,1.32,-1.45],[x,1.32,1.6],[x*.87,roof,1.13],[x*.87,roof,-.76])
  for(let z of [-1.52,1.52]){
   m.box(x,.72,z,.27,.54,.56,0x181521)
   m.box(x+dir*.14,.72,z,.03,.29,.34,0x665a71)
  }
  let light=s===1?0xff1523:0xffddaa
  let cx=dir*.71
  m.front(cx-.19,cx+.19,1.04,1.2,-2.31,light,'white',2)
  m.front(cx-1.6,cx+1.6,-.48,2.72,-2.36,light,'glow',s===1?1.1:1.92)
  m.floor(cx-1.1,cx+1.1,.517,-8.5,1.5,light,'glow',1,1,.74)
 }
 m.face('white',0x2d233a,[-.91,1.34,-1.46],[.91,1.34,-1.46],[.8,roof,-.76],[-.8,roof,-.76],1,1,[.71,.71,2.1,2.1])
 m.box(0,roof+.02,.18,1.63,.068,1.95,col)
 m.front(-.26,.26,.88,.99,-2.31,0xc3b5ae)
 m.floor(-1.75,1.75,.499,-3.6,3.6,white,'shadow')
 m.build(materials)
 return m.group
}
function traffic(materials,scene){
 let cars=[]
 for(const s of [-1,1]){
  for(let n=0;n<12;n++){
   const car=automobile(materials,s,[0x777e97,0xe6a43b,0x30374c,0xa9444d,0xf6f3eb,0x3e4560][(n*5+2+s)%6])
   scene.add(car)
   cars.push({s,car,lane:n%2,offset:n*19.7+(s===1?4:20)+6*Math.sin(n)})
  }
 }
 return (z,clock)=>{
  for(let {s,car,lane,offset} of cars){
   let gap=((offset+clock*(17+lane*4)*s-z)%240+240)%240-36
   car.visible=gap>3&&gap<155&&site(z+gap)===-2&&site(z+gap-5)===-2&&site(z+gap+5)===-2
   if(car.visible)car.position.set((s===1?8.6:-13.6)+s*lane*4.5,0,-z-gap)
  }
 }
}

function banks(m,a,b){
 // Profile along each shoulder. Continuous boundary heights between chunks.
 for(let [x0,x1] of [[-7.9,-5.7],[-3.4,-1.47],[1.07,3.3]]){
  let coords=(z,f)=>[x0+(x1-x0)*f,.025+Math.sin(f*Math.PI)*(.22+.06*Math.cos(z*1.25+x0)+.057*Math.sin(z*.43))+(Math.abs(x0)>6?.27*(1-f):x0>0?.25*f:0),z]
  for(let z=a;z<b;z+=2)for(let f=0;f<1;f+=.25){
   let end=Math.min(b,z+2)
   m.face('snow',0xdbdffc,coords(z,f),coords(z,f+.25),coords(end,f+.25),coords(end,f),.19,.73,.75+f*.23)
  }
 }
}
function outside(m,a,b){
 let rand=randomizer(961*a)
 banks(m,a,b)
 highway(m,a,b)
 m.floor(-150,150,-.41,a,b,0xa7a6d8,'snow',7,1)
 m.floor(-7.8,3.16,-.043,a,b,0xafbbe3,'snow',2.4,(b-a)/4)
 m.floor(-1.51,-1.3,.424,a,b,0xebddee,'snow',.1,(b-a)/4)
 m.floor(-7,3,-.24,a,b,0xb9b5b0,'track',3,4)
 for(let t=Math.ceil(a/.7)*.7;t<b;t+=.7)m.box(-4.61,-.074,t,2.56,.171,.23,0x463c34,'wood')
 for(let x of [-5.4,-3.82]){
  m.box(x,.091,(a+b)/2,.09,.18,b-a,0x6a5245)
  m.floor(x-.03,x+.03,.184,a,b,0xc0c0bc)
 }
 if(site(b)===-1){
  m.front(-40,-2.36,-.5,6.1,b,0x8c8276,'granite',1,5)
  m.front(2.36,40,-.5,6.1,b,0x8c8276,'granite',1,5)
  m.front(-2.36,2.36,4.52,6.1,b,0xa6988a,'granite')
 }
 for(let side of [-1,1]){
  let x=side===1?3.1:-7.7
  m.wall(x,-.3,1.14,a,b,0x5b5879,'roof',6,1,[.42,.42,.89,.89])
  m.box(x,1.16,(a+b)/2,.31,.16,b-a,0xcacff8,'snow')
  for(let y of [1.32,1.48])m.box(x,y,(a+b)/2,.05,.04,b-a,0x352c47)
  m.box(x,1.66,(a+b)/2,.19,.09,b-a,0x403849)
  m.box(x,1.75,(a+b)/2,.21,.115,b-a,0xdfd7f0,'snow')
  for(let z=Math.ceil(a/4)*4;z<b;z+=4){
   m.box(x,.83,z,.1,1.72,.1,0x393246)
   if(z%28===0){
    let xx=x-side*.93
    m.box(x,3.04,z,.138,6.08,.138,0x312c42)
    m.box(x-side*.51,6.04,z,1.15,.095,.16,0x41384c)
    m.box(xx,5.99,z,.81,.14,.42,0x39334e)
    m.box(xx,5.868,z,.65,.1,.33,0xffd791,'white',2)
    m.front(xx-3.75,xx+3.75,2.1,9.6,z-.27,0xff8840,'glow',1.17)
    m.front(xx-1.42,xx+1.42,4.42,7.26,z-.31,0xffc566,'glow',1.84)
    m.front(xx-2.8,xx+2.8,5.79,5.93,z-.35,0xffba70,'glow',.74)
    m.floor(xx-4.8,xx+4.8,.33,z-6,z+6,0xff7429,'glow',1,1,.21)
   }
   if(z%48===0&&rand()>.21){
    let xx=side*(40+rand()*39),h=15+rand()*31
    m.box(xx,h*.5,z,22,h,21,0xf7f5f3,'city')
   }
   for(let l=0;l<2;l++){
    let xx=x+side*(17+rand()*24),h=4+rand()*12
    m.front(xx-h*.26,xx+h*.26,-.5,h,z+l*.6,rand()>.5?0xd5cced:0xbdb9df,'tree',.94,.5,rand()>.45?.5:0)
   }
  }
 }
}
// The two open-air tracks carry traffic in opposite directions.
function passingTrain(materials){
 const m=new Chunk(),x=-4.61
 for(let k=0;k<8;k++){
  const z=k*19.4
  m.box(x,2.12,z+9.55,3.04,3.38,19.1,0x23529c)
  m.wall(x+1.53,1.91,3.45,z+.16,z+19,0xe9ebee)
  m.wall(x+1.54,1.5,1.73,z+.1,z+19,0x3784cb)
  m.wall(x+1.54,1.36,1.47,z+.1,z+19,0xe4e7e8)
  for(let i=0;i<4;i++){
   let a=z+.66+4.6*i
   m.wall(x+1.55,1.04,3.46,a,a+1.53,0xdb443f)
   m.wall(x+1.56,1.04,3.46,a+.74,a+.78,0x292a30)
   for(let offset of [.08,.87,1.8]){
    const f=a+offset,t=f+(offset>1?2.36:.58)
    m.wall(x+1.57,2.02,3.2,f,t,0x1b2532)
    m.wall(x+1.58,2.07,3.15,f+.05,t-.05,0x344550,'white',1,1,[.67,.67,1.48,1.48])
    m.wall(x+1.59,3.01,3.05,f+.12,t-.12,0xffefcb)
   }
  }
  m.box(x,3.88,z+10,2.4,.22,14,0x57595b)
  m.box(x,.45,z+9.6,2.8,.66,18,0x292a2c)
 }
 m.front(x-1.48,x+1.48,.61,3.79,-.03,0xee3832)
 m.front(x-1.31,x+1.31,1.07,3.65,-.04,0x141920)
 m.front(x-1.18,x+1.18,1.81,3.36,-.05,0x253543,'white',[.9,.9,1.8,1.8])
 m.front(x-.04,x+.04,1.81,3.36,-.06,0x0a0c11)
 for(let sign of [-1,1]){
  let xx=x+sign*1.03
  m.front(xx-.2,xx+.2,1.28,1.5,-.06,0xfffde3)
  m.front(xx-1.42,xx+1.42,.01,2.84,-.09,0xfff0cf,'glow',1.4)
 }
 m.build(materials);return m.group
}
const vertexShader=`
attribute vec3 color;
varying vec3 shade;
varying vec2 coord;
varying vec3 loc;
uniform float bend,grade;
void main(){
 coord=uv;
 vec4 v=modelViewMatrix*vec4(position,1.);
 loc=v.xyz;
 float d=max(0.,-v.z);
 v.x+=d*d*bend;
 v.y+=d*d*grade;
 shade=color;
 gl_Position=projectionMatrix*v;
}`
const fragmentShader=`
uniform sampler2D tex;
uniform float sun;
varying vec3 shade;
varying vec2 coord;
varying vec3 loc;
void main(){
 vec4 t=texture2D(tex,coord);
 #ifdef CUT
 if(t.a<.54) discard;
 #endif
 vec3 c=t.rgb*shade;
 #ifdef TREE
 c*=smoothstep(.22,.96,t.a);
 #endif
 float d=max(0.,-loc.z);
 #ifdef RING
 float l=exp(-0.055*d)*.98;
 c*=.138+l+.46*pow(.5+.5*cos((cameraPosition.z+loc.z)*.5235988),4.);
 c*=vec3(.86,.91,1.)+vec3(.24,.12,.02)*pow(.5+.5*cos((cameraPosition.z+loc.z)*.5235988),4.);
 c+=vec3(.012,.019,.032);
 #endif
 #ifdef ROOM
 float f=cos((cameraPosition.z+loc.z)*.7854);
 c*=vec3(1.,.968,1.04)+f*.055;
 if(loc.x < -1.6 && abs(loc.y+1.37)<.02){
  float refl=pow(.5+.5*cos((loc.x+2.58)*2.02),6.);
  c+=vec3(.19,.16,.17)*refl;
 }
 c+=vec3(.026,.012,.044);
 if(loc.y< -1.6)c*=.82;
 if(loc.x>2.32)c+=vec3(.1,.095,.086)*pow(max(0.,cos(d*1.14)),12.0)*exp(-abs(loc.y-1.6));
 #endif
 #ifdef DAY
 float wz=-cameraPosition.z-loc.z;
 float lampZ=cos(wz*.22439947);
 float lit=pow(max(0.,lampZ),4.);
 #ifndef CITY
 c*=vec3(.74,.736,.916);
 c+=vec3(.23,.095,.02)*lit*(1.-smoothstep(6.,15.,abs(loc.x)))*clamp(1.2-abs(loc.y)*.14,0.,1.);
 #endif
 #ifdef SNOW
 c+=vec3(.35,.168,.03)*lit*(1.-smoothstep(6.,15.,abs(loc.x)));
 c+=vec3(.084,.083,.15)*exp(-d*.034);
 #endif
 #ifdef WOOD
 c*=vec3(.54,.56,.67);
 #endif
 #ifdef ASPHALT
 c*=.81;
 c+=vec3(.49,.19,.15)*(.36+.34*sin(wz*.28))*t.r;
 #endif
 #ifdef TREE
 c+=vec3(.18,.086,.092)*smoothstep(1.,12.,loc.y);
 #endif
 if(loc.y< -1.75 && abs(loc.x)<2.){
  float focus=exp(-.10*abs(d-11.))*max(0.,1.-loc.x*loc.x*.21);
  c+=focus*vec3(.153,.145,.12);
 }
 #endif
 #ifdef METAL
 float glint=pow(.5+.5*cos((loc.z+cameraPosition.z)*.7854),8.);
 c*=vec3(.8,.78,.91)+glint*.25;
 #ifdef DAY
 c+=vec3(.5,.2,.03)*(.32+lit)+vec3(.225,.135,.05)*smoothstep(5.,40.,d);
 #endif
 #endif
 float fog=1.-exp(-.000085*d*d);
 vec3 air=vec3(.026,.034,.046);
 #ifdef DAY
 air=mix(vec3(.481,.375,.517),vec3(.925,.551,.47),smoothstep(15.,190.,d));
 fog=1.-exp(-.007*d);
 if(loc.y>0.) fog*=.81;
 #endif
 #ifdef GLOW
 gl_FragColor=vec4(c,t.a*(1.-fog));
 #else
 gl_FragColor=vec4(mix(c,air,fog),t.a);
 #ifdef DAY
 gl_FragColor.a=1.-smoothstep(104.,154.,d);gl_FragColor.rgb*=gl_FragColor.a;
 #endif
 #endif
}`
export function world(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:true,preserveDrawingBuffer:true})
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.08,256),cache=new Map(),types={},mapped=textures()
 let weather=snowfall(scene,camera,renderer)
 let uniforms={bend:{value:0},grade:{value:0},sun:{value:0}}
 for(let mode of ['RING','ROOM','DAY']){
  let materials=types[mode]={}
  for(let [key,tex] of Object.entries(mapped)){
   let glow=key==='glow',blend=glow||key==='shadow'
   materials[key]=new T.ShaderMaterial({side:T.DoubleSide,transparent:blend,depthWrite:!blend,blending:glow?T.AdditiveBlending:T.NormalBlending,vertexShader,fragmentShader,uniforms:{...uniforms,tex:{value:tex}},defines:{[key.toUpperCase()]:1,[glow?'GLOW':mode]:1,...(key==='tree'||key==='people'||key.startsWith('name')?{CUT:1}:{})}})
  }
 }
 const highwayTraffic=traffic(types.DAY,scene)
 const other=passingTrain(types.DAY)
 scene.add(other)
 let pass=null
 let quality=1,slow=0,stamp=0
 function resize(){
  let w=canvas.clientWidth,h=canvas.clientHeight
  const scale=Math.min(devicePixelRatio,1.55,Math.sqrt([480000,1300000,2100000][prefs.quality]/(w*h)))*(prefs.quality===2?1:quality)
  renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
  camera.aspect=w/h;camera.fov=360/Math.PI*Math.atan(Math.max(.43,Math.min(1.05,h/w*1.05)));camera.updateProjectionMatrix()
 }
 function update(z,v,clock){
  let now=performance.now()
  if(v>0&&stamp&&now-stamp>52)slow++
  else if(slow>0)slow--
  stamp=now
  if(v>.01&&slow>=5&&quality===1){quality=.64;resize()}
  if(v===0&&quality!==1){quality=1;slow=0;resize()}
  let keys=new Set()
  for(let n=Math.floor((z-3)/24);n<=Math.floor((z+167)/24);n++){
   keys.add(n)
   if(cache.has(n))continue
   let parts=[],a=n*24
   while(a<(n+1)*24){
    let mode=site(a),b=a+1;while(b<(n+1)*24&&site(b)===mode)b++
    let m=new Chunk()
    track(m,a,b,mode)
    if(mode===-1)tunnel(m,a,b)
    else if(mode===-2)outside(m,a,b)
    else platform(m,mode,a,b)
    m.build(types[mode===-1?'RING':mode===-2?'DAY':'ROOM']);parts.push(m);scene.add(m.group);a=b
   }
   cache.set(n,parts)
  }
  cache.forEach((v,k)=>{if(!keys.has(k)){v.forEach(m=>m.dispose());cache.delete(k)}})
  let ambient=clamp(Math.min(z-7345,12855-z)/18,0,1)+clamp(Math.min(z-15725,17285-z)/18,0,1)
  uniforms.sun.value=ambient
  let curve=clamp((Math.min(...stops.map(s=>Math.abs(s+60-z)))-175)/110,0,1)
  uniforms.bend.value=curve*(Math.sin(z/210)*.00074+Math.cos(z/69)*.00036)
  uniforms.grade.value=curve*Math.sin(z/164)*.00014
  const shake=prefs.shake?v:0
  camera.position.set(shake*(.0012*Math.sin(z*.39)+.00057*Math.sin(clock*20)),2.49+shake*.0008*Math.sin(z*.78),-(z+.22))
  camera.rotation.set(-look.y*.24,-look.x*.56,.0025*curve*shake*.046*Math.sin(z/195)+.0001*shake*Math.sin(z*.23),'YXZ')
  weather(z,v,clock)
  highwayTraffic(z,clock)
  canvas.classList.toggle('sunset',(z>7180&&z<12850)||(z>15560&&z<17278))
  const meet=[8100,10200,12230,16400].find(p=>z>=p&&z<p+610)
  if(meet!==undefined&&pass?.id!==meet)pass={id:meet,time:clock}
  if(meet===undefined)pass=null
  const gap=meet===undefined?-200:meet+165-(clock-pass.time)*18-z
  other.visible=gap> -158
  if(other.visible)other.position.z=-z-gap
  renderer.render(scene,camera)
 }
 resize()
 return {update,resize}
}
