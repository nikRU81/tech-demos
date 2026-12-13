import {stations,site,stops,clamp,distance} from './route'
import {arrived,remaining,controller} from './drive'
import {$} from './cab'

export function startBoarding(s,initial=false){
 const entering=[16,12,10,14,9,10,7,5,0]
 const exiting=[0,7,9,16,6,11,14,15,100]
 s.departAt=s.time+(initial?0:1.65)+(s.i===8?6:15)
 if(s.boardedAt===s.i)return
 if(initial)s.people=17+s.i%4*3
 s.boardedAt=s.i
 s.before=s.people
 s.leave=Math.min(s.people,exiting[s.i])
 s.enter=entering[s.i]
 s.people=s.before-s.leave+s.enter
 s.stopTime=s.time+(initial?0:1.65)
}
export function passengerCount(s){
 const elapsed=Math.max(0,s.time-s.stopTime)
 if(s.i===8)return Math.round(s.before*(1-clamp(elapsed/6,0,1)))
 return s.before-Math.round(s.leave*clamp(elapsed/3,0,1))+Math.round(s.enter*clamp((elapsed-(s.leave?3:0))/5,0,1))
}
export function dwell(s){
 return Math.max(0,Math.ceil(Math.max(s.dwell,s.departAt-s.time)))
}
export function autoPilot(s,role,toggle){
 if(!role||s.over||s.done||s.emergency||s.timer)return
 if(arrived(s)){toggle();return}
 if(s.doors==='open'){
  if(!dwell(s)&&role===2&&s.i<8)toggle()
 }else if(s.doors==='closed'&&s.gear!==3)controller(s,3)
}

export function carriage(){
 const canvas=$('platformView'),g=canvas.getContext('2d')
 const W=440,H=716
 canvas.width=W;canvas.height=H
 const people=new Image(),sky=new Image(),trees=new Image()
 people.src='people.webp';sky.src='sky.webp';trees.src='tree.webp'
 const ready=img=>img.complete&&img.naturalWidth
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function person(x,y,h,n,flip=false){
  if(!ready(people))return
  const w=h*.50
  g.save();g.translate(x,y)
  g.fillStyle='#07092144';g.beginPath();g.ellipse(0,0,w*.51,w*.084,0,0,Math.PI*2);g.fill()
  if(flip)g.scale(-1,1)
  g.drawImage(people,people.naturalWidth/6*(n%6),0,people.naturalWidth/6,people.naturalHeight,-w*.5,-h,w,h);g.restore()
 }
 function station(s,i,z){
  const shift=(z-stops[i])*115
  const shade=g.createLinearGradient(0,0,0,H)
  shade.addColorStop(0,'#90847a');shade.addColorStop(.07,'#f1e7d8');shade.addColorStop(.30,'#d7c9b9');shade.addColorStop(.64,'#988f8f');shade.addColorStop(.65,'#726863');shade.addColorStop(1,'#e1d8ce')
  rect(0,0,W,H,shade)
  for(let n=0;n<11;n++)rect(0,80+n*34,W,1,'#544f4a44')
  for(let x=-(shift%36)-36;x<W;x+=36)rect(x,80,1,382,'#52483c41')
  for(let x=-(shift%550)-550;x<W;x+=550){
   rect(x+63,48,342,17,'#fffff8');rect(x+64,66,340,6,'#fff6')
   rect(x,103,550,48,'#bb242e')
   g.fillStyle='white';g.textAlign='center';g.font='600 25px Inter, Arial'
   g.fillText(stations[i],x+222,135,388)
   rect(x+7,374,480,86,'#57504b')
   rect(x+26,380,443,19,'#9b7955')
   person(x+42,480,245,4)
   person(x+340,477,268,1,true)
  }
  for(let n=1;n<9;n++)rect(0,455+3.8*n*n,W,1.3,'#49362d52')
  for(let x=-(shift*1.35%550)-550;x<W;x+=550){
   const shadow=g.createLinearGradient(x-12,0,x+72,0)
   shadow.addColorStop(0,'#8e8883');shadow.addColorStop(.44,'#e1d9cb');shadow.addColorStop(.78,'#b3a998');shadow.addColorStop(1,'#635d55')
   rect(x-12,0,84,523,shadow);rect(x-12,487,84,44,'#5d5753')
   person(x+164,551,314,2)
  }
  rect(0,648,W,8,'#f1c83e')
  for(let k=0;k<8;k++)rect(k*72-shift%72,659,2,36,'#665d56aa')
  rect(0,701,W,15,'#302f2a')
  if(s.doors==='open'&&s.i<8){
   let t=s.time-s.stopTime
   if(t>=0&&t<7.8){
    let u=(t%2.6)/2.6
    person(-150+u*740,615+Math.sin(u*19)*3,400,[0,3,5][(Math.floor(t/2.6)+i)%3])
   }
  }
 }
 function street(s,z){
  rect(0,0,W,H,'#82759b')
  if(ready(sky))g.drawImage(sky,-850-z%410,0,1600,575)
  rect(0,570,W,160,'#bdc9df')
  for(let x=-((z*26)%560)-560;x<W;x+=560)if(ready(trees))g.drawImage(trees,x,88,489,488)
  for(let y of [564,636,692])rect(0,y,W,10,'#4d4a65')
  for(let x=-(z*125%410);x<W;x+=410)rect(x,558,12,170,'#555166')
  for(let i=0;i<22;i++)rect((i*93+1e7-z*51+s.time*14)%W,(i*71+s.time*94)%H,1.5,2,'#fff5')
 }
 function tunnel(z){
  rect(0,0,W,H,'#151826')
  for(let x=-(z*120%240);x<W;x+=240)rect(x,0,6,H,'#303141')
  for(let y of [98,180,405,411,417,424,439,516,552])rect(0,y,W,4,'#464043')
  let x=370-(z*120%1450)
  const glow=g.createRadialGradient(x+94,230,4,x+94,230,365)
  glow.addColorStop(0,'#ffd9a8b8');glow.addColorStop(1,'#ffc38600')
  rect(0,0,W,H,glow);rect(x,217,180,14,'#fff1c8')
 }
 function render(s,role,msk,speed){
  const z=s.z-10,i=site(z)
  if(i>=0)station(s,i,z+10)
  else if(i===-2)street(s,z)
  else tunnel(z)
  canvas.classList.toggle('sunset',i===-2)
  $('inside').style.setProperty('--glow',i===-1?String(.04+.12*Math.pow(.5+.5*Math.cos((z-.24)*Math.PI*2/12.08),6)):i===-2?'.19':'.08')
  let opened=s.doors==='open'?1:s.doors==='opening'?1-s.timer/1.65:s.doors==='closing'?clamp(s.timer/1.62,0,1):0
  $('entrance').style.setProperty('--shift',(opened*opened*(3-2*opened))*100+'%')
  const idx=s.atStation?s.i:s.i+1
  const name=stations[idx],at=arrived(s)||s.atStation
  $('led').textContent=name.toUpperCase()
  $('salonClock').textContent=msk+(speed>1?' ×'+speed:'')
  $('salonTitle').textContent=name
  $('salonStatus').textContent=at?(s.doors==='open'?'Двери открыты':s.doors==='opening'?'Двери открываются':s.doors==='closing'?'Двери закрываются':'Двери закрыты'):Math.round(s.v*3.6)+' км/ч · '+distance(remaining(s))
  $('riders').textContent=passengerCount(s)+' в вагоне'
  const wait=dwell(s)
  $('service').textContent=role===1?(s.doors==='open'&&idx!==8?(wait?'Посадка · '+wait+' с':'Отправить поезд'):'Объявить станцию'):'Спросить проводника'
  $('service').disabled=role===1&&s.doors==='open'&&wait>0&&idx!==8
  $('duty').textContent=s.emergency?'Экстренное торможение':s.doors==='open'?(s.i===8?'Конечная станция':role===1?'На выход '+s.leave+' · На вход '+s.enter:'Отправление через '+wait+' с'):'Поезд ведёт машинист'
 }
 return {render}
}
