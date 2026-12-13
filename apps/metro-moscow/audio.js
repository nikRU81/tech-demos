import doors from './voice/doors.mp3'
import next1 from './voice/next1.mp3'
import next2 from './voice/next2.mp3'
import next3 from './voice/next3.mp3'
import next4 from './voice/next4.mp3'
import next5 from './voice/next5.mp3'
import next6 from './voice/next6.mp3'
import next7 from './voice/next7.mp3'
import next8 from './voice/next8.mp3'
import station0 from './voice/station0.mp3'
import station1 from './voice/station1.mp3'
import station2 from './voice/station2.mp3'
import station3 from './voice/station3.mp3'
import station4 from './voice/station4.mp3'
import station5 from './voice/station5.mp3'
import station6 from './voice/station6.mp3'
import station7 from './voice/station7.mp3'
import station8 from './voice/station8.mp3'
import {clamp} from './route'
let ac,bus,rumble,motor,motor2,fan,noise,horn=[],muted=false,paused=false,prev=-1
function osc(f,type,vol){
 let src=ac.createOscillator(),gain=ac.createGain()
 gain.gain.value=vol;src.type=type;src.frequency.value=f;src.connect(gain);gain.connect(bus);src.start()
 return {src,gain:gain.gain}
}
function hiss(freq,vol,loop=true){
 let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain()
 src.buffer=noise;src.loop=loop;filter.type='lowpass';filter.frequency.value=freq;gain.gain.value=vol
 src.connect(filter);filter.connect(gain);gain.connect(bus);src.start()
 return {src,filter,gain:gain.gain}
}
export function init(){
 if(!window.AudioContext||muted)return
 if(ac){if(ac.state==='suspended')ac.resume();return}
 ac=new AudioContext();bus=ac.createGain();bus.gain.value=.45;bus.connect(ac.destination)
 speech=ac.createGain();speech.gain.value=.92;speech.connect(ac.destination)
 noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
 let d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 fan=hiss(440,.105);rumble=hiss(175,0);motor=osc(65,'triangle',0);motor2=osc(156,'sine',0)
}
const clips={doors,next1,next2,next3,next4,next5,next6,next7,next8,station0,station1,station2,station3,station4,station5,station6,station7,station8}, decoded=new Map()
let speech,active=null
function playPrompts(){
 if(!active||active.node||muted||paused||!ac)return
 let event=active, label=event.keys[0]
 if(!decoded.has(label)){
  const data=clips[label].split(',')[1]
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  decoded.set(label,ac.decodeAudioData(bytes.buffer))
 }
 decoded.get(label).then(buffer=>{
  if(active!==event||event.node||muted||paused)return
  const src=ac.createBufferSource()
  src.buffer=buffer;src.connect(speech)
  event.node=src;event.since=ac.currentTime
  document.getElementById('voice').dataset.playing=label
  src.onended=()=>{
   if(event!==active||event.node!==src)return
   event.keys.shift()
   event.offset=0;event.node=null
   if(event.keys.length)playPrompts()
   else cancelVoice()
  }
  src.start(0,Math.min(event.offset,buffer.duration))
 }).catch(()=>{if(active===event)cancelVoice()})
}
function holdVoice(){
 const node=active?.node
 if(!node)return
 active.offset+=Math.max(0,ac.currentTime-active.since)
 active.node=null;node.onended=null;node.stop()
}
export function cancelVoice(){
 holdVoice();active=null
 delete document.getElementById('voice').dataset.playing
}
export function announce(kind,index){
 if(!ac||muted||paused)return
 const keys=kind==='depart'?['doors','next'+index]:[kind+index]
 if(!keys.every(k=>clips[k]))return
 if(kind==='depart'&&active?.keys[0]==='station'+(index-1)){
  active.keys.splice(1,Infinity,...keys)
  return
 }
 cancelVoice()
 active={keys,offset:0}
 playPrompts()
}
export function enabled(){return !muted}
export function toggle(){
 muted=!muted
 if(muted)cancelVoice()
 init();pause(paused)
}
export function pause(flag,final=false){
 paused=flag&&!final
 if(ac){
  bus.gain.setTargetAtTime(flag||muted?0:.45,ac.currentTime,.035)
  speech.gain.setTargetAtTime(paused||muted?0:.92,ac.currentTime,.02)
 }
 if(flag)hornStop()
 if(paused)holdVoice()
 else playPrompts()
}
export function ping(f,duration=.14,delay=0,vol=.09){
 if(!ac)return
 let tone=osc(f,'sine',0),t=ac.currentTime+delay
 tone.gain.setValueAtTime(0,t);tone.gain.linearRampToValueAtTime(vol,t+.012);tone.gain.exponentialRampToValueAtTime(.0001,t+duration)
 tone.src.stop(t+duration+.01)
}
export function burst(f,d,v,delay=0){
 if(!ac)return
 let t=ac.currentTime+delay,h=hiss(f,0,false)
 h.gain.setValueAtTime(0,t);h.gain.linearRampToValueAtTime(v,t+.012);h.gain.exponentialRampToValueAtTime(.0001,t+d);h.src.stop(t+d+.03)
}
export function click(){burst(900,.1,.61);ping(172,.07,0,.19)}
export function doorSound(closing,rusich){
 if(closing)for(let i=0;i<4;i++)ping(rusich?1160:962,.26,i*.38,.08)
 let wait=closing?1.8:0
 burst(3150,1.8,.24,wait);burst(410,1.35,.78,wait+.4);burst(180,.18,1,wait+1.41)
}
export function hornStart(){
 if(!ac||horn.length)return
 horn=[osc(312,'sawtooth',.16),osc(389,'triangle',.24),osc(465,'sine',.22)]
}
export function hornStop(){
 for(let h of horn){h.gain.setTargetAtTime(0,ac.currentTime,.045);h.src.stop(ac.currentTime+.35)}
 horn=[]
}
export function audio(s){
 if(!ac||muted)return
 let t=ac.currentTime,q=clamp(s.v/22,0,1)
 const duck=active?.node?.buffer?.duration ? .36 : 1
 rumble.gain.setTargetAtTime(1.05*q*duck,t,.1)
 rumble.filter.frequency.setTargetAtTime(125+q*370,t,.1)
 let v=duck*Math.min(1,s.v/1.4)*(.035+.088*Math.abs(s.a))
 motor.src.frequency.setTargetAtTime(s.rusich?75+s.v*20:57+s.v*14.75,t,.06)
 motor.gain.setTargetAtTime(v,t,.09)
 motor2.src.frequency.setTargetAtTime(s.rusich?168+s.v*32:110+s.v*21,t,.075)
 motor2.gain.setTargetAtTime(v*(s.rusich?.62:.36),t,.1)
 let joint=Math.floor(s.z/24)
 if(joint!==prev&&s.v>1){burst(310,.22,q*.92);burst(280,.23,q*.82,2.1/s.v);prev=joint}
}
