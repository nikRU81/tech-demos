const {chromium}=require('playwright')
const fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox','--disable-gpu']})
 try{
  const p=await b.newPage({viewport:{width:960,height:540}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const html=fs.readFileSync(process.env.OFFLINE||'dist/Metro.html','utf8')
  await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:html}))
  await p.addInitScript(()=>{
   const context=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:context.call(this,kind,...args)}
   const queue=[]
   window.requestAnimationFrame=f=>queue.push(f)
   let now=performance.now()
   window.advance=dt=>{now=Math.max(now,performance.now())+dt;queue.splice(0).forEach(f=>f(now))}
  })
  await p.goto('https://metro.test/#android-tv')
  const result=await p.evaluate(()=>{
   const press=k=>{metroInput(k,true,true);metroInput(k,false,true)}
   const id=key=>document.getElementById(key)
   press('x');press('left');press('back');press('ok')
   press('pause');press('down');press('ok')
   const visited=[]
   for(let i=0;i<1250;i++){
    advance(1000)
    if(id('loc').textContent==='СТАНЦИЯ'&&id('doorState').textContent==='Двери открыты'&&visited[visited.length-1]!==id('station').textContent)visited.push(id('station').textContent)
    if(id('dialog').open)break
   }
   return [visited,id('content').textContent,localStorage.getItem('moscow.rides')]
  })
  console.log(result)
  assert.equal(result[0].length,9)
  assert.match(result[1],/Рейс завершён/)
  const rides=JSON.parse(result[2])
  assert.equal(rides.length,1)
  assert(rides[0].error<.5)
  await p.reload()
  const log=await p.evaluate(()=>{
   const press=k=>{metroInput(k,true,true);metroInput(k,false,true)}
   press('x')
   const quality=document.getElementById('pref-quality').textContent
   for(let i=0;i<6;i++)press('down')
   press('ok')
   return [quality,document.getElementById('content').textContent]
  })
  assert.equal(log[0],'Экономичная')
  assert.match(log[1],/Юго-Западная → Потапово/)
  assert(log[1].includes(result[1].match(/[0-9]{2}:[0-9]{2}:[0-9]{2}/)[0]))
  assert.deepEqual(errors,[])
  console.log('Automatic run and persistence after reopening passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
