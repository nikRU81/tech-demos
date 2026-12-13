const {chromium}=require('playwright')
const fs=require('fs'),assert=require('node:assert/strict')
const mode=process.argv[2]||'web'
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox','--enable-unsafe-swiftshader']})
 const p=await browser.newPage({viewport:{width:+process.env.WIDTH||1280,height:+process.env.HEIGHT||720}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 const shot=async name=>p.screenshot({path:'/tmp/tv-'+mode+'-'+name+'.jpg',quality:88})
 const get=async id=>p.locator('#'+id).textContent({timeout:2000})
 const chosen=async()=>p.evaluate(()=>document.querySelector('.padFocus')?.id||document.querySelector('.padFocus')?.dataset.action)
 if(process.env.FILE)await p.goto(process.env.FILE)
 else {
  await p.context().setOffline(true)
  if(mode==='android')await p.evaluate(()=>location.hash='android-tv')
  let html=fs.readFileSync(process.env.OFFLINE||'dist/Metro.html','utf-8')
  await p.setContent(html,{waitUntil:'load'})
 }
 await p.waitForTimeout(600)
 const gear=async value=>p.waitForFunction(v=>document.querySelector('#rusGear').textContent===v,value,{timeout:2200})
 let press
 if(mode==='android'){
  assert.equal(await p.evaluate(()=>typeof metroInput),'function')
  press=async key=>{await p.evaluate(key=>{window.metroInput(key,true,true);window.metroInput(key,false,true)},key)}
 }else if(mode==='remote'){
  press=async key=>p.keyboard.press(({ok:'Enter',back:'Escape',up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'})[key])
  await press('right');await press('left')
 }else{
  await p.evaluate(()=>{
   window.fake={index:0,mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
   Object.defineProperty(navigator,'getGamepads',{value:()=>window.fake?[window.fake]:[],configurable:true})
  })
  press=async key=>{
   let index=['ok','back','x','y','prev','next','lt','rt','map','pause','zero','announce','up','down','left','right'].indexOf(key)
   await p.evaluate(i=>new Promise(resolve=>{
    fake.buttons[i]={pressed:true,value:1}
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
     fake.buttons[i]={pressed:false,value:0}
     requestAnimationFrame(()=>resolve())
    }))
   }),index)
  }
 }
 await p.waitForTimeout(350)
 assert.equal(await chosen(),'begin')
 assert.equal(await p.textContent('#begin kbd'),'×')
 assert.equal(await get('padBack'),'○')
 assert.equal(await get('padSource'),'DualSense')
 assert.deepEqual(await p.locator('[title]').evaluateAll(els=>els.map(e=>e.title).filter(t=>/\(([A-Z123?]|Пробел|Enter)\)/.test(t))),[])
 await shot('home')
 await press('right');assert.equal(await p.getAttribute('#chooseClassic','aria-pressed'),'true')
 await press('left');assert.equal(await p.getAttribute('#chooseRus','aria-pressed'),'true')
 await press('up');await press('up');assert.equal(await chosen(),'routeChoice')
 await press('ok');assert.equal(await chosen(),'sta0')
 await press('down');assert.equal(await chosen(),'sta1')
 await press('up');await press('ok');assert.equal(await chosen(),'routeChoice')
 await press('down');await press('down');assert.equal(await chosen(),'begin')
 if(mode!=='remote')await press('x')
 else {
  await press('up');await press('up');await press('up');await press('ok')
 }
 assert.match(await get('content'),/Настройки ТВ/)
 await shot('settings')
 await press('right');assert.equal(await get('pref-quality'),'Высокая')
 await press('left');assert.equal(await get('pref-quality'),'Авто')
 for(let i=0;i<5;i++)await press('down')
 await press('ok')
 assert.match(await get('content'),/Проверка геймпада/)
 if(mode==='android')await p.evaluate(()=>metroInput('axis',.85,-.18,.61,.87,-.66,.55))
 else if(mode==='web')await p.evaluate(()=>{fake.axes=[.85,-.18,-.66,.55];fake.buttons[6].value=.61;fake.buttons[7].value=.87})
 if(mode!=='remote'){
  await p.waitForFunction(()=>document.querySelector('#val1')?.textContent==='87%',null,{timeout:2400})
  assert.equal(await get('val0'),'61%')
  await press('x')
  assert.equal(await get('readPad'),'Кнопка □')
 }else await press('down')
 await shot('tester')
 if(mode==='android')await p.evaluate(()=>metroInput('axis',0,0,0,0,0,0))
 else if(mode==='web')await p.evaluate(()=>{fake.axes=[0,0,0,0];fake.buttons[6].value=0;fake.buttons[7].value=0})
 await press('back')
 for(let i=0;i<7;i++)await press('down')
 await press('ok')
 const help=await get('content')
 for(const key of ['×','○','□','△','L1','R1','L2','R2','L3','R3','Create','Options'])assert(help.includes(key),key)
 assert.doesNotMatch(help,/Пробел|Enter|Select|Start|\b(?:[ABXYWSD]|LT|RT|LB|RB|OK)\b/)
 await shot('help');await press('back');await press('back')
 if(mode==='remote'){await press('down');await press('down');await press('down')}

 await press('ok');await p.waitForTimeout(650)
 assert(await p.isVisible('#deck'));await shot('cab')
 if(mode!=='remote'){
  await p.evaluate(()=>{if(window.metroInput)metroInput('axis',0,0,0,0,-.93,.15);else fake.axes=[0,0,-.93,.15]})
  await p.waitForTimeout(450);await shot('view')
  await p.evaluate(()=>{if(window.metroInput)metroInput('axis',0,0,0,0,0,0);else fake.axes=[0,0,0,0]})
 }
 await press('ok');await p.waitForFunction(()=>document.querySelector('#doorState').textContent.includes('закрыты'),null,{timeout:8000})
 await p.waitForFunction(()=>document.querySelector('#hint kbd')?.textContent==='↑',null,{timeout:2200})
 await press('up');await gear('Х1')
 await press('up');await gear('Х2')
 await press('down');await gear('Х1')
 if(mode!=='remote'){
  const axis=async(x,y,lt,rt)=>p.evaluate(([x,y,lt,rt])=>new Promise(resolve=>{
   if(window.metroInput)metroInput('axis',x,y,lt,rt)
   else {fake.axes=[x,y];fake.buttons[6].value=lt;fake.buttons[7].value=rt}
   requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))
  }),[x,y,lt,rt])
  await axis(0,-1,0,0);await gear('Х2')
  await axis(0,0,0,1);await gear('Х3')
  await axis(0,0,.81,0);await gear('Т3')
  await axis(0,0,0,0);await gear('0')
 }
 await press('right');assert.equal(await p.getAttribute('#conductor','aria-pressed'),'true')
 await press('right');assert.equal(await p.getAttribute('#traveler','aria-pressed'),'true')
 await press('ok');assert.match(await get('speaker'),/Анна/);await shot('salon')
 await press('back');await press('right');assert.equal(await p.getAttribute('#driver','aria-pressed'),'true')
 await press('back');assert.equal(await chosen(),'resume')
 await shot('pause')
 await press('down');assert.equal(await chosen(),'auto');await press('ok')
 assert.match(await get('hint'),/Автоведение/)
 await press('down')
 await p.waitForFunction(()=>!document.querySelector('#hint').classList.contains('auto'),null,{timeout:2200})
 await press('back')
 await press('up');await press('right');await press('ok');assert.equal(await p.locator('.times .chosen').textContent(),'×3')
 await press('back');assert(!await p.isVisible('dialog'))
 if(mode==='android')await p.evaluate(()=>metroInput('lost'))
 else if(mode==='web')await p.evaluate(()=>window.fake=null)
 if(mode!=='remote'){await p.waitForFunction(()=>document.querySelector('#content h2')?.textContent.includes('отключён'),null,{timeout:4000})}
 assert.deepEqual(errors,[])
 console.log(mode,'passed: title, fleet, map, input, traction, doors, roles, pause, time, disconnect where available')
 await browser.close()
})().catch(e=>{console.error(e.message?.slice(-700),e.stack?.slice(-300));process.exit(1)})
