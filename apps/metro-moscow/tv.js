import {stations,stops,clamp,distance} from './route'

const defs={
 quality:['Графика',['Экономичная','Авто','Высокая'],1],
 sensitivity:['Чувствительность обзора',['50%','75%','100%','125%','150%'],2],
 dead:['Мёртвая зона стиков',['10%','20%','30%','40%'],1],
 shake:['Качание кабины',['Выкл','Вкл'],matchMedia('(prefers-reduced-motion: reduce)').matches?0:1],
 tips:['Подсказки в пути',['Выкл','Вкл'],1]
}
function read(key,initial){
 try{return JSON.parse(localStorage.getItem('moscow.'+key))??initial}catch{return initial}
}
function save(key,data){
 try{localStorage.setItem('moscow.'+key,JSON.stringify(data))}catch{}
}
const stored=read('tv',{})
export const prefs={}
for(const [name,[,values,fallback]] of Object.entries(defs)){
 const n=stored[name]
 prefs[name]=Number.isInteger(n)&&n>=0&&n<values.length?n:fallback
}
export function applyTV(){
 document.body.classList.toggle('noTips',!prefs.tips)
}
export function adjust(name,step){
 const [,options]=defs[name]
 prefs[name]=(prefs[name]+step+options.length)%options.length
 document.getElementById('pref-'+name).textContent=options[prefs[name]]
 save('tv',prefs)
 applyTV()
}
export function settingsPanel(){
 const controls=Object.entries(defs).map(([k,[label,options]])=>
  '<button data-pref="'+k+'" data-action="adjust"><span>'+label+'</span><b id="pref-'+k+'">'+options[prefs[k]]+'</b></button>').join('')
 return '<h2>Настройки ТВ</h2><p>↑ ↓ &nbsp; Выбор &nbsp; · &nbsp; ← → &nbsp; Изменить</p><div class="tvList">'+controls+
  '<button data-action="tester"><span>Проверка геймпада</span><b>›</b></button><button data-action="history"><span>Журнал рейсов</span><b>›</b></button>'+
  '<button data-action="help"><span>Управление</span><b>›</b></button></div><button class="row primary" data-action="exitTV">Готово</button>'
}
const saved=read('rides',[])
const rides=Array.isArray(saved)?saved.filter(r=>r&&Number.isInteger(r.start)&&r.start>=0&&r.start<8&&Number.isFinite(r.duration)&&Number.isFinite(r.date)&&r.date>0&&r.date<1e13&&Number.isFinite(r.error)).slice(0,6):[]
export function record(s){
 rides.unshift({start:s.start,duration:Math.floor(s.time),rusich:s.rusich,date:Date.now(),error:s.marks.reduce((sum,x)=>sum+Math.abs(x),0)/s.marks.length})
 rides.length=Math.min(6,rides.length)
 save('rides',rides)
}
export function logPanel(format){
 return '<h2>Журнал рейсов</h2><p>Последние 6 поездок до «Потапово» на этом устройстве</p>'+
 (rides.length?rides.map(r=>{
  const date=new Date(r.date+10800000).toISOString()
  return '<div class="ride"><div><strong>'+stations[r.start]+' → Потапово</strong><small>'+date.slice(8,10)+'.'+date.slice(5,7)+' · '+(r.rusich?'Русич':'Номерной')+' · '+distance(stops[8]-stops[r.start])+'</small></div><div>'+format(r.duration)+'<small>± '+r.error.toFixed(2).replace('.',',')+' м</small></div></div>'
 }).join(''):'<div class="emptyLog">Завершите первый рейс, и здесь появятся время в пути и точность остановок.</div>')+
 '<button class="row primary" data-action="settings">К настройкам</button>'
}
export const look={x:0,y:0}
const axes=[0,0,0,0,0,0]
export function setAxes(x=0,y=0,lt=0,rt=0,rx=0,ry=0){
 axes[0]=x;axes[1]=y;axes[2]=lt;axes[3]=rt;axes[4]=rx;axes[5]=ry
}
export function resetView(){look.x=look.y=0}
export function moveView(dt){
 const dead=(prefs.dead+1)*.1
 function smooth(v,prev){
  const push=Math.max(0,(Math.abs(v)-dead)/(1-dead))
  const target=clamp(push*Math.sign(v)*(.5+.25*prefs.sensitivity),-1,1)
  const value=prev+(target-prev)*(1-Math.exp(-dt*12))
  return Math.abs(value)<.001?0:value
 }
 const beforeX=look.x,beforeY=look.y
 look.x=smooth(axes[4],look.x)
 look.y=smooth(axes[5],look.y)
 return beforeX!==look.x||beforeY!==look.y
}
export const commands={up:'↑',down:'↓',left:'←',right:'→',ok:'×',back:'○',x:'□',y:'△',prev:'L1',next:'R1',map:'Create',pause:'Options',zero:'L3',announce:'R3'}
export function testerPanel(){
 return '<h2>Проверка геймпада · DualSense</h2><p>Подвигайте стики, нажмите курки или кнопки. Поезд останется на паузе.</p>'+
 '<div class="testSticks">'+['Левый стик','Правый стик'].map((name,i)=>'<div><div class="target"><div style="width:'+((prefs.dead+1)*10)+'%"></div><i id="stickDot'+i+'"></i></div>'+name+'</div>').join('')+
 '</div><div class="testSliders">'+['L2','R2'].map((n,i)=>'<div>'+n+'<div><i id="bar'+i+'"></i></div><b id="val'+i+'"></b></div>').join('')+
 '</div><div class="testKeys">'+Object.entries(commands).map(([k,v])=>'<span id="test-'+k+'">'+v+'</span>').join('')+'</div><div id="readPad">Ожидание нажатия</div><button data-action="settings" class="row primary">○ · К настройкам</button>'
}
const get=id=>document.getElementById(id)
export function testButton(cmd){
 if(!commands[cmd]||!get('readPad'))return
 const key=get('test-'+cmd)
 key.classList.add('read')
 get('readPad').textContent='Кнопка '+commands[cmd]
 clearTimeout(key.flash)
 key.flash=setTimeout(()=>key.classList.remove('read'),480)
}
export function displayAxes(){
 for(let i=0;i<2;i++){
  const dot=get('stickDot'+i)
  dot.style.left=50+axes[4*i]*45+'%'
  dot.style.top=50+axes[4*i+1]*45+'%'
  const val=Math.round(axes[i+2]*100)+'%'
  get('bar'+i).style.width=val
  get('val'+i).textContent=val
 }
}
