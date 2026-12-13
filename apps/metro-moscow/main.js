import {applyTV,adjust,record,settingsPanel,logPanel,testerPanel,moveView,resetView} from './tv'
import {connectPad,padGuide} from './controller'
import {carriage,startBoarding,autoPilot,dwell,passengerCount} from './carriage'
import {simpleWorld} from './simple.js'
import {world} from './world'
import {cab,$,icon,dial,levels} from './cab'
import {train,step,controller,doors,emergency,remaining,arrived,braking} from './drive'
import {stops,stations,distance,pad as twoDigits,site} from './route'
import * as sound from './audio'
import {menuSnow} from './winter'
cab()
applyTV()
let automatic=false,subHelp=false
let lobby=true,origin=0,rusich=true,role=0,salon,replyUntil=0
let clockText='',hour=0
function syncClock(){
 const moscow=new Date(Date.now()+10800000)
 hour=moscow.getUTCHours()+moscow.getUTCMinutes()/60
 clockText=moscow.toISOString().slice(11,19)
 $('msk').textContent=clockText.slice(0,5)+' МСК'
 document.body.style.setProperty('--daylight',Math.max(.54,Math.min(1.05,1.05-Math.max(0,Math.abs(hour-12.5)-3.5)*.24)))
}
syncClock()
setInterval(syncClock,500)
function selectTrain(value){
 rusich=value
 document.body.classList.toggle('rusich',value)
 $('chooseRus').setAttribute('aria-pressed',String(value))
 $('chooseClassic').setAttribute('aria-pressed',String(!value))
 $('modelName').textContent=value?'Русич · 81-740/741':'Номерной · 81-717/714'
 try{localStorage.setItem('moscow.train',value?'rusich':'classic')}catch{}
}
try{rusich=localStorage.getItem('moscow.train')!=='classic'}catch{}
selectTrain(rusich)
$('chooseRus').onclick=()=>selectTrain(true)
$('chooseClassic').onclick=()=>selectTrain(false)
menuSnow()
let s=train(0,true,rusich),speed=1,menu='',last=performance.now(),toastTime=0,scene,lastZ=-9999,dirty=true,hintAction,selected=0,previousFrame=0
let dialog=$('dialog'),pad
const format=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,Math.floor(t)%60].map(twoDigits).join(':')
const set=(key,html)=>{let b=$(key);if(b._value!==html){b.innerHTML=html;b._value=html}}
function toast(message,seconds=2){
 set('message',message);toastTime=performance.now()+seconds*1000
}
function hint(label,key='',action=null){
 set('hint',label?(key?'<kbd>'+(pad?pad.key(key):key)+'</kbd>':'')+label:'')
 hintAction=action
 $('hint').style.cursor=action?'pointer':'default'
 $('hint').disabled=!action
}
function cycle(){
 speed=speed===1?3:speed===3?6:1
 toast('Скорость симуляции ×'+speed)
}
function manual(){
 if(!automatic)return
 automatic=false
 if(!s.emergency)toast('Ручное управление')
}
function toggleAuto(){
 if(role||s.emergency||s.done||s.over){toast('Автоведение недоступно');return}
 if(automatic)manual()
 else{
  automatic=true
  if(s.atStation&&s.doors==='open')s.departAt=Math.max(s.departAt,s.time+4)
  toast('Автоведение включено')
 }
 instruments()
}
function shift(n){
 if(role){toast('Для управления вернитесь в кабину');return}
 manual()
 if(!controller(s,n)){
  if(s.emergency)toast(s.v?'Экстренное торможение':'Снимите экстренный тормоз')
  else toast('Сначала закройте двери')
  return
 }
 sound.click()
 if(pad?.isActive())instruments()
}
function door(byAuto=false){
 if(byAuto!==true)manual()
 if(!doors(s)){
  if(s.timer)return
  toast(s.emergency?'Включён экстренный тормоз':s.dwell>0?'Идёт посадка пассажиров':s.v?'Остановите поезд':'Остановитесь у метки ±5 м')
  return
 }
 let closing=s.doors==='closing'
 if(!closing)startBoarding(s)
 else {s.people=passengerCount(s);s.before=s.people;s.leave=s.enter=0}
 sound.doorSound(closing,rusich)
 if(closing)sound.announce('depart',s.i+1)
 else if(!s.stationSpoken)sound.announce('station',s.i)
}
function repeatAnnouncement(){
 if(!sound.enabled()){toast('Включите звук, чтобы услышать объявление');return}
 if(s.atStation&&s.doors!=='closed'&&s.doors!=='closing')sound.announce('station',s.i)
 else sound.announce(s.stationSpoken||arrived(s)?'station':'next',s.i+1)
}
$('voice').onclick=repeatAnnouncement
function stop(){
 if(role)return
 manual()
 emergency(s)
 if(s.emergency){sound.burst(3400,2,.56);sound.ping(496,.5)}
 else sound.click()
}
function horn(){
 sound.hornStart();$('horn').classList.add('pressed')
 clearTimeout(horn.end);horn.end=setTimeout(release,2300)
}
function release(){
 sound.hornStop();$('horn').classList.remove('pressed')
}
function guidance(){
 $('hint').classList.toggle('auto',automatic)
 $('hint').classList.toggle('important',automatic||s.emergency)
 if(automatic){
  const desc=s.i===8?'Конечная':s.doors==='open'?'Отправление через '+dwell(s)+' с':s.doors==='closing'?'Двери закрываются':s.doors==='opening'?'Двери открываются':stations[s.i+1]+' · '+distance(remaining(s))
  return hint('Автоведение · '+desc,'',manual)
 }
 if(s.emergency)return s.v?hint('Экстренное торможение'):hint('Снять экстренный тормоз','Пробел',stop)
 if(s.dwell>0)return hint((s.i===8?'Высадка':'Посадка')+' пассажиров · '+Math.ceil(s.dwell)+' с')
 if(s.doors==='open')return hint('Закрыть двери','D',door)
 if(s.timer)return hint(s.doors==='opening'?'Двери открываются':'Двери закрываются')
 if(arrived(s))return hint('Открыть двери','D',door)
 if(!s.v&&!s.gear)return hint('Включить тягу','W',()=>shift(1))
 let d=remaining(s)
 if(s.assist&&s.regulating&&d<340&&s.a<-.08)return hint('Автоторможение · '+distance(d))
 if(!s.assist&&s.v>0&&d<=braking(s)+3&&s.gear>-3)return hint('Усилить торможение','S',()=>shift(s.gear-1))
 if(d<330&&s.v>3&&s.gear>=0)return hint(s.gear===0?'Начать торможение':'Перейти на выбег',s.gear===0?'S':'0',()=>shift(s.gear===0?-1:0))
 if(s.v>0&&s.gear>0&&s.gear<3&&s.v<7&&d>400)return hint('Увеличить тягу','W',()=>shift(s.gear+1))
 hint('')
}
const indicators=['open','closing','closed','opening'],doorLabels=['Двери открыты','Закрытие','Двери закрыты','Открытие']
let lastGear=-9
function instruments(){
 let v=Math.round(s.v*3.6),closed=s.doors==='closed',d=remaining(s),station=s.atStation||arrived(s)
 let pos=station&&!s.atStation?s.i+1:s.i
 set('clock',clockText+(speed===1?'':' ×'+speed))
 set('rusSpeed',String(v))
 $('railMeter').style.setProperty('--value',v+'%')
 set('rusTraction',s.emergency?'ЭКСТРЕННОЕ':s.holding?'СТОЯНКА':s.a<-.12?'ТОРМОЖЕНИЕ':s.a>.1?'ТЯГА':s.gear?'ОГРАНИЧЕНИЕ':'ВЫБЕГ')
 set('rusGear',levels[3-s.gear])
 set('kmh',String(v));dial('#speed .arrow',s.v*3.6)
 let pressure=s.emergency?4.6:s.holding?2.45:Math.max(0,-s.a-.09)*3.1
 dial('#pressure .arrow',pressure*10);dial('#pressure .second',s.emergency?25:51-pressure*1.6)
 set('loc',station?'СТАНЦИЯ':d<330?'ДО ОСТАНОВКИ':'СЛЕДУЮЩАЯ СТАНЦИЯ')
 set('station',stations[station?pos:s.i+1])
 set('next',station?(pos===8?'Конечная станция':'Следующая  ·  <b>'+stations[pos+1]+'</b>'):'Осталось  <b>'+distance(d)+'</b>　·　'+(s.emergency?'Экстренный тормоз':s.regulating&&s.a<-.1?'Торможение':s.regulating?'Ограничитель':s.gear>0?'Тяга '+s.gear:s.gear<0?'Тормоз '+(-s.gear):'Выбег'))
 $('progress').style.setProperty('--p',12.5*(pos+(station?0:1-d/(stops[pos+1]-stops[pos])))+'%')
 ;[...$('progress').children].forEach((el,i)=>el.className=i===pos?'done active':i<pos?'done':'')
 $('doorState').style.color=closed?'var(--green)':'var(--amber)'
 set('doorState',icon('doors')+doorLabels[indicators.indexOf(s.doors)])
 set('limit','<b>'+s.limit+'</b> км/ч')
 $('brakeLamp').style.setProperty('--lamp',pressure>.4?'#fc5541':'#414649')
 $('doorLamp').style.setProperty('--lamp',closed?'#49ef83':'#ffc14a')
 $('door').classList.toggle('locked',closed)
 $('stop').classList.toggle('pressed',s.emergency)
 $('deck').classList.toggle('night',site(s.z)===-1)
 if(s.gear!==lastGear){
  lastGear=s.gear
  $('track').setAttribute('aria-valuenow',s.gear);$('track').setAttribute('aria-valuetext',levels[3-s.gear])
  $('stick').style.top=50-s.gear*14.75+'%'
  ;[...$('positions').children].forEach((b,i)=>b.className=i===3-s.gear?'selected':'')
 }
 guidance()
}
function changeRole(next){
 if(lobby||menu||s.done||s.over||next===role)return
 if(next&&s.emergency){toast('Сначала снимите экстренный тормоз');return}
 if(next&&!salon)salon=carriage()
 if(!role&&next&&s.atStation&&s.doors==='open'&&s.i<8)s.departAt=Math.max(s.departAt,s.time+4)
 automatic=false;resetView()
 role=next
 $('conversation').hidden=true
 document.body.classList.toggle('inCar',role!==0)
 $('carriage').hidden=!role
 document.querySelectorAll('#roles button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===role)))
 set('message','');dirty=true
 if(!role)scene.resize()
 else salon.render(s,role,clockText,speed)
}
document.querySelectorAll('#roles button').forEach((el,i)=>el.onclick=()=>changeRole(i))
function speakTo(crew){
 const pos=s.atStation?s.i:s.i+1
 const name=stations[pos]
 $('speaker').textContent=crew?'Анна · Бортпроводник':'Максим · Пассажир'
 let line
 if(crew){
  line=s.i===8?'Потапово. Мы на конечной, можно выходить.':s.atStation?'Мы на станции «'+name+'». Следующая — «'+stations[s.i+1]+'».':arrived(s)?'Приехали на станцию «'+name+'». Дождитесь открытия дверей.':'Следующая станция — «'+name+'». До остановки '+distance(remaining(s))+'.'
 }else{
  const left=8-s.i
  const thoughts=[
   'Хорошо, что успел на этот поезд. На улице такой снег!',
   'Я сяду у окна. За «Саларьево» мы выедем из тоннеля.',
   'Интересно, успею дочитать главу до конечной?',
   'Смотрите в окно, скоро будет видно снег.',
   'Люблю этот участок линии. Как красиво зимой!',
   'Вы тоже заметили, что за окном всё белое?',
   'На «Новомосковской» можно пересесть на Троицкую линию.',
   'Моя остановка следующая. Пора собираться!'
  ]
  const note=s.i===8?'Спасибо за поездку! Я выхожу.':site(s.z)===-2?'Снег за окном летит почти горизонтально!':thoughts[s.i]
  line=s.i===8||s.chattedAt===s.i?note:s.atStation?'Я еду до «Потапово». '+(left===1?'Остался последний перегон.':'До конечной ещё '+left+(left<5?' остановки.':' остановок.')):'Я выйду на конечной. Сейчас едем к станции «'+name+'».'
  s.chattedAt=s.chattedAt===s.i?-1:s.i
 }
 $('reply').textContent=line
 $('conversation').hidden=false;replyUntil=performance.now()+4900
 if(crew&&sound.enabled()&&!$('voice').dataset.playing)repeatAnnouncement()
}
$('anna').onclick=()=>speakTo(true)
$('max').onclick=()=>speakTo(false)
$('conversation').onclick=()=>{$('conversation').hidden=true}
function service(){
 if(role===2)speakTo(true)
 else if(s.doors==='open'&&s.i!==8){if(!dwell(s))door()}
 else repeatAnnouncement()
}
$('service').onclick=service
function padAction(cmd,repeat){
 sound.init()
 if(cmd==='pause'||cmd==='back'){
  if(!$('conversation').hidden)$('conversation').hidden=true
  else show('pause')
  return
 }
 if(cmd==='map'){show('map');return}
 if(cmd==='prev'||cmd==='left'){changeRole((role+2)%3);return}
 if(cmd==='next'||cmd==='right'){changeRole((role+1)%3);return}
 if(cmd==='announce'){repeatAnnouncement();return}
 if(role){
  if(cmd==='ok')service()
  if(cmd==='x'||(cmd==='up'&&!repeat))speakTo(false)
  if(cmd==='y'||(cmd==='down'&&!repeat))speakTo(true)
  return
 }
 if(cmd==='ok'){
  if(s.emergency)stop()
  else door()
 }else if(cmd==='up'&&s.gear<3)up()
 else if(cmd==='down'&&s.gear>-3)down()
 else if(cmd==='zero')shift(0)
 else if(cmd==='x')horn()
 else if(cmd==='y')stop()
}
function padOptions(){
 if(!pad?.isActive())return ''
 const items=[['padMap','Схема линии'],['padVoice','Объявление'],['padSound',sound.enabled()?'Убрать звук':'Включить звук']]
 if(!role)items.push(['padNeutral','Выбег'],['padHorn','Сигнал'],['padBrake',s.emergency?'Снять тормоз':'Экстренный тормоз'])
 return '<div class="padOptions">'+items.map(([cmd,label])=>'<button class="row" data-action="'+cmd+'">'+label+'</button>').join('')+'</div>'
}
function updatePreference(name,step){
 adjust(name,step)
 if(name==='quality')scene?.resize()
 dirty=true
}
function back(){
 if(s.done){$('content').querySelector('[data-action="home"]').click();return}
 if(s.over){$('content').querySelector('[data-action="again"]').click();return}
 if(menu==='tester'||menu==='history'||(menu==='help'&&subHelp)){show('settings');return}
 if(menu==='settings'&&!lobby){show('pause');return}
 resume()
}
function show(type){
 subHelp=type==='help'&&menu==='settings'
 dialog.classList.toggle('tvPanel',['settings','tester','history'].includes(type))
 release();sound.pause(true,type==='finish');menu=type
 let end=type==='finish'||type==='over',html=''
 $('close').hidden=end
 const control=(id,label,cls='')=>'<button class="row '+cls+'" data-action="'+id+'">'+label+'</button>'
 const settings=()=>'<div class="setting">Помощь при торможении <button id="assist" role="switch" aria-checked="'+s.assist+'" data-action="assist"><i></i></button></div><div class="setting">Скорость симуляции<div class="times">'+[1,3,6].map(n=>control('x'+n,'×'+n,speed===n?'chosen':'')).join('')+'</div></div>'
 if(type==='settings')html=settingsPanel()
 else if(type==='tester')html=testerPanel()
 else if(type==='history')html=logPanel(format)
 else if(type==='pause'){
  html='<h2>Пауза</h2><p>'+stations[s.i]+(s.i<8?' → '+stations[s.i+1]:'')+' · '+format(s.time)+'</p>'+settings()+control('resume','Продолжить','primary')+(role||s.emergency?'':control('auto',automatic?'Вернуть ручное управление':'Включить автоведение'))+padOptions()+control('settings','Настройки ТВ и журнал')+control('help','Управление')+control('restart','Начать заново')+control('home','В главное меню')
 }else if(type==='map'){
  html='<h2><b class="badge">1</b>Сокольническая линия</h2><p>Выберите станцию, чтобы начать с неё новый рейс.</p><div class="route">'+stations.map((name,i)=>'<button data-action="sta'+i+'" class="'+(s.i===i?'current':s.i>i?'past':'')+'" '+(i===8?'disabled':'')+'><i></i>'+name+'<small>'+distance(stops[i])+'</small></button>').join('')+'</div>'+control('resume',lobby?'Назад':'Продолжить','primary')
 }else if(type==='help'){
  html='<h2>Управление</h2><p>В кабине закройте двери и включите тягу. В салоне поезд ведёт машинист. Бортпроводник подаёт сигнал к отправлению после посадки, а пассажир может спросить о маршруте. Нажмите на персонажа, чтобы поговорить с ним.</p><div class="help">'+(pad?.isActive()?padGuide:[['1 / 2 / 3','Машинист, бортпроводник, пассажир'],['W / ↑','На позицию выше'],['S / ↓','На позицию ниже'],['0','Выбег по инерции'],['D','Открыть или закрыть двери'],['Пробел','Экстренный тормоз / сброс'],['H','Звуковой сигнал'],['I','Повторить объявление'],['M','Схема и выбор станции'],['X','Скорость симуляции'],['P','Пауза и настройки']]).map(([key,title])=>'<div><kbd>'+key+'</kbd>'+title+'</div>').join('')+'</div><p>Х1–Х3 — тяга, Т1–Т3 — торможение. Остановитесь в пределах 5 м от метки и откройте двери. Помощник автоматически тормозит у станции, если вы не успели.</p>'+settings()+control(subHelp?'settings':'resume',subHelp?'К настройкам':lobby?'Готово':'К поезду','primary')
 }else if(type==='confirm'){
  html='<h2>Начать новый рейс?</h2><p>'+stations[selected]+' → Потапово. Прогресс текущей поездки будет сброшен.</p>'+control('start','Начать рейс','primary')+control('resume','Отмена')
 }else if(type==='over'){
  html='<h2>Проезд метки</h2><p>Поезд проехал зону остановки на станции «'+stations[s.i+1]+'». Начните тормозить раньше или включите помощь.</p>'+settings()+control('again','Повторить перегон','primary')+control('start0','С начала маршрута')
 }else{
  html='<h2>Рейс завершён</h2><p>'+stations[s.start]+' → Потапово</p><div class="result"><div>Пройдено <b>'+distance(stops[8]-stops[s.start])+'</b></div><div>Время в пути <b>'+format(s.time)+'</b></div><div>Перегонов <b>'+s.marks.length+'</b></div><div>Среднее отклонение <b>'+(s.marks.reduce((a,b)=>a+Math.abs(b),0)/s.marks.length).toFixed(2).replace('.',',')+' м</b></div></div>'+control('home','Главное меню','primary')
 }
 $('content').innerHTML=html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 pad?.refocus()
}
function resume(){
 if(s.over||s.done)return
 menu='';dialog.close();last=performance.now();sound.pause(lobby);pad?.refocus()
}
function restart(i,retry=false,quick=false){
 automatic=false;resetView()
 sound.cancelVoice()
 let old=s;s=train(i,s.assist,rusich)
 if(retry){s.start=old.start;s.time=old.time;s.marks=old.marks}
 startBoarding(s,true)
 $('conversation').hidden=true
 set('cabOrigin',stations[s.start]);dirty=true;set('message','');resume();instruments()
 if(!lobby&&!quick)sound.announce('station',i)
}
$('content').onclick=e=>{
 let a=e.target.closest('button')?.dataset.action
 if(!a)return
 if(a==='auto'){resume();toggleAuto();return}
 if(a==='exitTV'){back();return}
 if(a==='adjust'){updatePreference(e.target.closest('button').dataset.pref,1);return}
 if(a.startsWith('pad')){
  if(a==='padMap'){show('map');return}
  resume()
  const commands={padSound:toggleSound,padVoice:repeatAnnouncement,padNeutral:()=>shift(0),padBrake:stop,padHorn:()=>$('horn').click()}
  commands[a]?.()
  return
 }
 if(a==='home'){
  role=0
  $('carriage').hidden=true;document.body.classList.remove('inCar')
  document.querySelectorAll('#roles button').forEach((el,i)=>el.setAttribute('aria-pressed',String(!i)))
  lobby=true;document.body.classList.add('lobby');$('game').inert=true
  restart(origin);menuSnow()
 }else if(a.startsWith('sta')&&a.length===4&&lobby){
  origin=+a[3];set('origin',stations[origin]);restart(origin)
 }else if(a==='resume')resume()
 else if(a==='restart'||a.startsWith('sta')&&a.length===4){selected=a==='restart'?0:+a[3];show('confirm')}
 else if(a==='again')restart(s.i,true)
 else if(a==='start0')restart(0)
 else if(a==='start')restart(selected)
 else if(a==='assist'){s.assist=!s.assist;$('assist').setAttribute('aria-checked',s.assist)}
 else if(a[0]==='x'){speed=+a[1];document.querySelectorAll('.times button').forEach(el=>el.classList.toggle('chosen',el.dataset.action===a))}
 else show(a)
}
$('close').onclick=back
dialog.oncancel=e=>{e.preventDefault();back()}
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)resume()}}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen()
 else await document.documentElement.requestFullscreen()}catch{toast('Полный экран недоступен в этом браузере')}
}
document.onfullscreenchange=()=>{for(const id of ['expand','hFull'])set(id,icon(document.fullscreenElement?'collapse':'expand'))}
function toggleSound(){sound.toggle();if(lobby)sound.pause(true);for(let id of ['sound','hSound'])set(id,icon(sound.enabled()?'sound':'mute'));toast(sound.enabled()?'Звук включён':'Звук выключен')}
function startTrip(quick=false){
 sound.init()
 if(!scene)initWorld()
 lobby=false;document.body.classList.remove('lobby');$('game').inert=false
 restart(quick?4:origin,false,quick)
 if(quick){
  Object.assign(s,{doors:'closed',holding:false,atStation:false,z:stops[4]+125,v:12,gear:2})
  instruments()
  sound.announce('next',s.i+1)
 }
 scene.resize();dirty=true;last=performance.now();pad?.refocus()
}
$('begin').onclick=()=>startTrip()
$('quick').onclick=()=>startTrip(true)
$('hSound').onclick=toggleSound
$('hFull').onclick=full
$('hHelp').onclick=()=>show(pad?.isActive()?'settings':'help')
$('routeChoice').onclick=()=>show('map')
const up=()=>shift(s.gear+1),down=()=>shift(s.gear-1)
for(let [id,fn] of Object.entries({up,down,door,stop,pause:()=>show('pause'),map:()=>show('map'),line:()=>show('map'),sound:toggleSound,expand:full,help:()=>show('help'),hint:()=>hintAction?.()}))$(id).onclick=fn
$('positions').onclick=e=>{if(e.target.dataset.gear)shift(+e.target.dataset.gear)}
function drag(e){
 let r=$('track').getBoundingClientRect(),n=Math.max(-3,Math.min(3,Math.round((.5-(e.clientY-r.y)/r.height)/.1475)))
 if(n!==s.gear)shift(n)
}
$('track').onpointerdown=e=>{$('track').setPointerCapture(e.pointerId);drag(e)}
$('track').onpointermove=e=>{if($('track').hasPointerCapture(e.pointerId))drag(e)}
document.addEventListener('pointerdown',()=>{if(!lobby)sound.init()},true)
$('horn').onpointerdown=horn
$('horn').onclick=e=>{if(!e.detail){horn();setTimeout(release,650)}}
window.addEventListener('pointerup',()=>{if($('horn').classList.contains('pressed'))setTimeout(release,130)})
window.addEventListener('pointercancel',release)
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
 let code=e.code
 if(menu){if(code==='KeyP'||code==='KeyM'||code==='Slash')resume();return}
 if(lobby){
  if(code==='Enter'&&(document.activeElement===document.body||document.activeElement.closest('.fleet'))){e.preventDefault();startTrip()}
  if(code==='KeyV')toggleSound()
  if(code==='KeyF')full()
  if(code==='KeyM')show('map')
  if(code==='Slash')show('help')
  return
 }
 if(['Digit1','Digit2','Digit3'].includes(code)){changeRole(Number(code.slice(-1))-1);return}
 if(role&&['KeyW','KeyS','ArrowUp','ArrowDown','KeyH','Space','Digit0','Numpad0','KeyD'].includes(code)){
  if(code==='KeyD'&&role===1)service()
  e.preventDefault();return
 }
 let fn={KeyG:toggleAuto,KeyW:up,ArrowUp:up,KeyS:down,ArrowDown:down,Digit0:()=>shift(0),Numpad0:()=>shift(0),KeyD:door,Space:stop,KeyH:horn,KeyI:repeatAnnouncement,KeyV:toggleSound,KeyF:full,KeyM:()=>show('map'),KeyX:cycle,KeyP:()=>show('pause'),Escape:()=>show('pause'),Slash:()=>show('help')}[code]
 if(fn){e.preventDefault();sound.init();fn()}
})
window.addEventListener('keyup',e=>{if(e.code==='KeyH')release()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!lobby&&!menu)show('pause')})
const operateDoors=()=>door(true)
function frame(now){
 requestAnimationFrame(frame)
 pad.poll(now)
 if(menu||lobby)return
 const elapsed=Math.min(5,Math.max(0,(now-last)/1000))
 if(!role&&moveView(elapsed))dirty=true
 let dt=elapsed*speed
 last=now
 if(now>=toastTime)set('message','')
 while(dt>0){
  let part=Math.min(.02,dt)
  if(role||automatic)autoPilot(s,automatic?2:role,operateDoors)
  const assist=s.assist
  if(role||automatic)s.assist=true
  step(s,part);s.assist=assist;dt-=part
 }
 if(!s.atStation&&remaining(s)<365&&!s.arriving){
  sound.ping(880,.3);sound.ping(660,.45,.21);s.arriving=true
  toast('Прибываем · '+stations[s.i+1],2.7)
 }
 if(!s.atStation&&!s.stationSpoken&&remaining(s)<=138){
  sound.announce('station',s.i+1)
  s.stationSpoken=true
 }
 if(s.atStation){s.arriving=false;s.stationSpoken=false}
 if(role){
  if(now>=replyUntil)$('conversation').hidden=true
  if(now-previousFrame>42||s.done)salon.render(s,role,clockText,speed)
 }else if(dirty||lastZ!==s.z||site(s.z)===-2||site(s.z+40)===-2){
  try{scene.update(s.z,s.v,s.time)}catch(e){if(!scene.lite)fallback()}
  dirty=false;lastZ=s.z
 }
 if(now-previousFrame>42){instruments();sound.audio(s);previousFrame=now}
 if(s.over||s.done){if(s.done)record(s);instruments();show(s.done?'finish':'over')}
}
function fallback(){
 const old=$('scene'),canvas=document.createElement('canvas')
 canvas.id='scene';old.replaceWith(canvas)
 scene=simpleWorld(canvas,()=>{dirty=true})
 dirty=true;lastZ=-1
 scene.update(s.z,s.v,s.time)
}
function initWorld(){
 const canvas=$('scene')
 try{
  if(!canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})){fallback();return}
  scene=world(canvas)
  canvas.addEventListener('webglcontextlost',event=>{
   event.preventDefault()
   if(canvas===$('scene'))fallback()
  })
 }catch{fallback()}
 for(const ms of [300,1200,3000])setTimeout(()=>dirty=true,ms)
}
window.addEventListener('resize',()=>{scene?.resize();dirty=true})
pad=connectPad({
 lobby:()=>lobby,menu:()=>menu,action:padAction,
 back,adjust:updatePreference,
 release,pedal:n=>{if(!role&&!lobby&&!menu&&s.doors==='closed'&&!s.emergency)shift(n)},
 lost:()=>{show('pause');$('content').querySelector('h2').textContent='Геймпад отключён'},
 hide:()=>{if(!lobby&&!menu)show('pause')}
})
instruments()
requestAnimationFrame(frame)
