import {clamp,stops} from './route'
export function train(i=0,assist=true,rusich=false){
 return {i,rusich,z:stops[i],v:0,a:0,gear:0,doors:'open',timer:0,atStation:true,emergency:false,holding:true,assist,regulating:false,time:0,dwell:0,over:false,done:false,marks:[],start:i,arriving:false,limit:i===3||i===5?75:80}
}
export const remaining=s=>stops[s.i+1]-s.z
export const arrived=s=>!s.atStation&&s.v===0&&Math.abs(remaining(s))<=5
export const braking=s=>s.v*s.v/1.76+s.v*1.35
export function controller(s,n){
 if(s.over||s.emergency||s.doors!=='closed')return false
 s.gear=clamp(n,-3,3)
 if(s.gear>0){s.atStation=false;s.holding=false}
 return true
}
export function doors(s){
 if(s.v>0||s.emergency||s.over||s.dwell>0||s.timer>0||s.done)return false
 if(s.doors==='open'){
  if(s.i===8)return false
  s.doors='closing';s.timer=3.35
 }else if(s.atStation||arrived(s)){
  if(!s.atStation){s.marks.push(remaining(s));s.i++;s.atStation=true;s.limit=s.i===3||s.i===5?75:80}
  s.doors='opening';s.timer=1.65;s.regulating=false
 }else return false
 s.gear=0;s.holding=true;s.a=0
 return true
}
export function emergency(s){
 if(s.emergency&&s.v>0)return
 s.emergency=!s.emergency;s.gear=0;s.holding=true;s.regulating=false
}
export function step(s,dt){
 if(s.done||s.over)return
 s.time+=dt
 if(s.dwell>0)s.dwell=Math.max(0,s.dwell-dt)
 if(s.timer>0){
  s.timer=Math.max(0,s.timer-dt)
  if(!s.timer){
   if(s.doors==='opening'){
    s.doors='open';s.dwell=s.i===8?6:8
   }else s.doors='closed'
  }
 }
 if(s.i===8&&s.doors==='open'&&s.dwell===0)s.done=true
 if(s.atStation||s.v===0&&s.holding)return
 const d=remaining(s),k=s.gear
 const max=s.i===3||s.i===5?75:80
 s.limit=max
 let acc=k>0?(s.rusich?[0,.43,.81,1.18]:[0,.37,.73,1.08])[k]*Math.min(1,16/Math.max(1,s.v)):k<0?[0,-.33,-.74,-1.08][-k]:0
 let drag=.033+.000098*s.v*s.v+.018*Math.sin(s.z/173)
 let force=acc-drag
 let speedLimit=max/3.6
 s.regulating=false
 if(s.v>speedLimit-.35&&force>0){force=Math.min(force,(speedLimit-s.v)*1.5);s.regulating=true}
 if(s.assist&&d<430){
  // Follow a deceleration curve to the stop mark. Manual braking can always exceed it.
  let target=Math.sqrt(Math.max(0,1.56*(d-.18)))
  let required=clamp((target-s.v)*1.7-.78,-1.22,1.08)
  if(required<force){s.regulating=true;force=required}
 }
 if(s.emergency)force=-1.42
 let jerk=(s.emergency?3.5:s.rusich?.91:1.04)*dt
 s.a+=clamp(force-s.a,-jerk,jerk)
 let old=s.v
 s.v=Math.max(0,old+s.a*dt)
 s.z+=(s.v+old)*dt*.5
 if(s.v===0){s.a=0;s.holding=true;s.gear=0;s.regulating=false}
 if(remaining(s)<-5){s.over=true;s.gear=0}
}
