const assert=require('node:assert/strict')
const esbuild=require('esbuild')
const js=esbuild.buildSync({stdin:{contents:"export * from './drive'; export * from './carriage'",resolveDir:process.cwd()},bundle:true,platform:'node',write:false}).outputFiles[0].text
const drive={}
new Function('module',js)(drive)
const {train,doors,controller,step,arrived,emergency}=drive.exports
const tick=(s,seconds)=>{for(let n=0;n<Math.ceil(seconds*50);n++)step(s,.02)}
for (const rusich of [true,false]){
const s=train(0,true,rusich)
assert.equal(controller(s,1),false)
for(let i=0;i<8;i++){
 assert.equal(doors(s),true)
 assert.equal(controller(s,1),false)
 tick(s,4)
 assert.equal(controller(s,3),true)
 tick(s,18)
 assert(s.v>12)
 assert.equal(doors(s),false)
 for(let n=0;n<10000&&!arrived(s);n++)step(s,.02)
 assert(arrived(s))
 assert(doors(s))
 tick(s,2)
 assert.equal(s.i,i+1)
 assert.equal(doors(s),false)
 tick(s,9)
}
assert(s.done)
assert.equal(s.marks.length,8)
assert(s.marks.every(d=>Math.abs(d)<.5))
}
const a=train(2,false)
doors(a);tick(a,4);controller(a,3);tick(a,30)
emergency(a);tick(a,25);assert.equal(a.v,0);assert(!controller(a,2));emergency(a)
assert(controller(a,3));tick(a,160);assert(a.over)
console.log('Full route, passenger stops, door interlock, emergency brake and missed stop passed')
const {startBoarding,passengerCount,dwell,autoPilot}=drive.exports
for(const role of [1,2])for(const rusich of [false,true]){
 const s=train(0,true,rusich)
 startBoarding(s,true)
 const toggle=()=>{
  assert.equal(doors(s),true)
  if(s.doors==='opening')startBoarding(s)
 }
 let sent=0
 for(let n=0;n<100000&&!s.done;n++){
  autoPilot(s,role,toggle)
  if(role===1&&s.doors==='open'&&s.i<8&&!dwell(s)){
   assert.equal(s.v,0)
   assert.equal(passengerCount(s),s.people)
   sent++
   toggle()
  }
  step(s,.02)
  assert(!s.over)
  if(s.doors!=='closed')assert.equal(s.v,0)
  assert(passengerCount(s)>=0)
 }
 assert.equal(s.done,true)
 assert.equal(s.i,8)
 assert.equal(s.marks.length,8)
 assert.equal(sent,role===1?8:0)
 assert.equal(passengerCount(s),0)
 console.log((role===1?'Attendant':'Passenger')+' '+(rusich?'Rusich':'Numbered')+' all 9 stations in '+Math.round(s.time)+' seconds')
}
