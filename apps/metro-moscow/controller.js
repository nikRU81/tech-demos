import {prefs,setAxes,testButton,displayAxes} from './tv'
// Shared controller for the browser Gamepad API, TV remote and Android WebView.
export const nativeTV=location.hash==='#android-tv'
export const tvMode=nativeTV||new URLSearchParams(location.search).has('tv')||/Smart[- ]?TV|HbbTV|Android.+TV\b|GoogleTV|TV Safari|Tizen|Web0S/i.test(navigator.userAgent)
const standard=['ok','back','x','y','prev','next',null,null,'map','pause','zero','announce','up','down','left','right']
const directions=['up','down','left','right']
const remoteKeys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',NumpadEnter:'ok',Select:'ok',GoBack:'back',BrowserBack:'back',Backspace:'back',Escape:'back',MediaPlayPause:'pause'}
const legacyCodes={13:'ok',37:'left',38:'up',39:'right',40:'down',461:'back',10009:'back',172:'back'}
const isDirection=cmd=>directions.includes(cmd)
export const padGuide=[
 ['↑ ↓','Добавить тягу или торможение'],['← → / LB RB','Сменить роль'],['A / OK','Двери или действие в салоне'],
 ['Правый стик','Обзор из кабины'],['Пауза','Включить автоведение'],
 ['X','Звуковой сигнал или разговор'],['Y','Экстренный тормоз и сброс'],['LT / RT','Тормоз и тяга по силе нажатия'],
 ['L3 / R3','Выбег / объявление'],['Select','Схема линии'],['B / Назад','Пауза или возврат'],['Start','Пауза и настройки']
]
export function connectPad(game){
 let active=false,kind='',lobbyFocus='begin',marked=null,previousMenu
 const held=new Map(),rawAxes=new Map(),sources=new Set()
 let pedal=0
 const byId=id=>document.getElementById(id)
 const $=selector=>document.querySelector(selector)
 function focus(el){
  if(!el)return
  marked?.classList.remove('padFocus')
  marked=el;marked.classList.add('padFocus')
  el.focus({preventScroll:true})
  if(game.menu()){el.scrollIntoView({block:'nearest'});if(el.id==='close')byId('dialog').scrollTop=0}
  if(!game.menu()&&game.lobby())lobbyFocus=el.id
 }
 function modalFirst(menu){
  if(menu==='help')return byId('close')
  const first={pause:'resume',help:'assist',confirm:'resume',finish:'home',over:'again'}[menu]
  return (menu==='map'&&$('.route button.current:enabled'))||(first&&$('#content [data-action="'+first+'"]'))||$('#content button:enabled')
 }
 function refocus(){
  previousMenu=game.menu()
  if(!active)return
  marked?.classList.remove('padFocus');marked=null
  if(previousMenu){focus(modalFirst(previousMenu));if(previousMenu==='help')byId('dialog').scrollTop=0}
  else if(game.lobby())focus(byId(lobbyFocus))
  else document.activeElement?.blur()
 }
 function enable(input){
  if(active&&kind===input)return
  const wasActive=active
  kind=input;active=true
  document.body.classList.add('pad')
  document.body.classList.toggle('remote',kind==='remote')
  $('#begin kbd').textContent=kind==='remote'?'OK':'A'
  byId('padSource').textContent=kind==='remote'?'Пульт ТВ':'Геймпад'
  byId('padAccept').textContent=kind==='remote'?'OK':'A'
  byId('padBack').textContent=kind==='remote'?'Назад':'B'
  byId('up').textContent='↑';byId('down').textContent='↓'
  if(!wasActive||!marked?.isConnected)refocus()
 }
 function navigate(d){
  if(game.menu()){
   if(marked?.dataset.pref&&(d==='left'||d==='right')){
    game.adjust(marked.dataset.pref,d==='right'?1:-1)
    return
   }
   const entries=[...document.querySelectorAll('#content button:enabled')]
   if(game.menu()==='help')entries.unshift(byId('close'))
   let i=entries.indexOf(marked)
   const step=d==='up'||d==='left'?-1:1
   i+=step
   if(marked?.closest('.padOptions')&&(d==='up'||d==='down')){
    const options=[...document.querySelectorAll('.padOptions button')]
    const row=options.indexOf(marked)+step*2
    i=entries.indexOf(row<0?($('#content [data-action="auto"]')||$('#content [data-action="resume"]')):row>=options.length?$('#content [data-action="settings"]'):options[row])
   }
   if(d==='up'||d==='down'){
    while(i>=0&&i<entries.length&&entries[i].closest('.times')&&marked?.closest('.times'))i+=step
    if(entries[i]?.closest('.times'))i=entries.indexOf($('.times .chosen'))
   }
   if(i>=0&&i<entries.length)focus(entries[i])
   return
  }
  const rows=[['hSound','hHelp','hFull'].filter(id=>byId(id).offsetWidth),['routeChoice'],['chooseRus','chooseClassic'],['begin'],['quick']]
  const y=rows.findIndex(row=>row.includes(lobbyFocus)),x=rows[y]?.indexOf(lobbyFocus)
  const delta=d==='left'||d==='up'?-1:1
  if(d==='up'||d==='down'){
   const next=rows[y+delta]
   if(next)focus(byId(next.length===1?next[0]:next[0]==='hSound'?'hHelp':$('.fleet [aria-pressed=true]').id))
  }else if(y===2||y===0){
   focus(byId(rows[y][(x+delta+rows[y].length)%rows[y].length]))
  }else{
   // Direct train selection from the "Start" row.
   byId(delta<0?'chooseRus':'chooseClassic').click()
  }
 }
 function action(cmd,repeat=false){
  if(previousMenu!==game.menu())refocus()
  if(game.menu()==='tester'){
   if(cmd==='back'||(cmd==='ok'&&kind==='remote'))game.back()
   else if(!repeat)testButton(cmd)
   return true
  }
  if(game.menu()||game.lobby()){
   if(isDirection(cmd))navigate(cmd)
   else if(cmd==='ok'&&marked&&!marked.disabled)marked.click()
   else if((cmd==='back'||cmd==='pause')&&game.menu())game.back()
   else if(!game.menu()){
    if(cmd==='map'||cmd==='y')byId('routeChoice').click()
    if(cmd==='x')byId('hHelp').click()
    if(cmd==='pause')byId('begin').click()
    if(cmd==='prev'||cmd==='next')byId(cmd==='prev'?'chooseRus':'chooseClassic').click()
    if(cmd==='back')return false
   }
   return true
  }
  game.action(cmd,repeat)
  return true
 }
 function releaseAll(){
  held.clear();rawAxes.clear();setAxes()
  if(pedal){pedal=0;game.pedal(0)}
  game.release()
 }
 function setButton(source,cmd,value,input){
  const key=source+':'+cmd
  if(!value){
   if(held.delete(key)&&cmd==='x')game.release()
   return true
  }
  if(held.has(key))return true
  enable(input)
  const same=[...held.values()].some(v=>v.cmd===cmd)
  held.set(key,{cmd,due:performance.now()+460})
  if(same)return true
  return action(cmd)
 }
 function axis(source,x,y,brake,throttle,rx=0,ry=0){
  setAxes(x,y,brake,throttle,rx,ry)
  if(Math.max(Math.abs(rx),Math.abs(ry))>.45&&!active)enable('gamepad')
  // Hysteresis keeps a slightly loose stick from changing a setting twice.
  const old=rawAxes.get(source)||''
  const reset=.21+prefs.dead*.07,press=reset+.28
  const vertical=old==='up'||old==='down',locked=vertical?Math.abs(y)>reset:Math.abs(x)>reset
  const useY=old&&locked?vertical:Math.abs(y)>=Math.abs(x)
  const d=Math.max(Math.abs(x),Math.abs(y))<(old&&locked?reset:press)?'':useY?(y<0?'up':'down'):(x<0?'left':'right')
  if(d!==old){
   if(old)setButton(source,old,false,'gamepad')
   if(d)setButton(source,d,true,'gamepad')
   rawAxes.set(source,d)
  }
  const analog=brake>.15?-brake:throttle>.15?throttle:0
  const gear=analog===0?0:Math.sign(analog)*Math.min(3,Math.ceil((Math.abs(analog)-.15)/.29))
  if(pedal!==gear){
   pedal=gear
   if(gear)enable('gamepad')
   if(!game.menu()&&!game.lobby())game.pedal(gear)
  }
 }
 function disconnect(){
  releaseAll()
  if(!game.menu()&&!game.lobby())game.lost()
 }
 function poll(now){
  if(document.hidden)return
  if(!nativeTV&&navigator.getGamepads){
   let pads
   try{pads=navigator.getGamepads()}catch{}
   const seen=new Set()
   for(const pad of pads||[]){
    if(!pad||pad.connected===false)continue
    const id='pad'+pad.index
    seen.add(id)
    if(!sources.has(id)){sources.add(id);enable('gamepad')}
    standard.forEach((cmd,i)=>{
     if(cmd)setButton(id,cmd,Boolean(pad.buttons[i]?.pressed),'gamepad')
    })
    if(seen.size===1)axis(id+'axis',pad.axes[0]||0,pad.axes[1]||0,pad.buttons[6]?.value||0,pad.buttons[7]?.value||0,pad.axes[2]||0,pad.axes[3]||0)
   }
   for(const id of sources)if(!seen.has(id)){sources.delete(id);disconnect()}
  }
  if(game.menu()==='tester')displayAxes()
  for(const entry of held.values()){
   if(now<entry.due||!directions.includes(entry.cmd))continue
   entry.due=now+220
   if(game.menu()||game.lobby()||entry.cmd==='up'||entry.cmd==='down')action(entry.cmd,true)
  }
 }
 function remote(event){
  if(event.ctrlKey||event.altKey||event.metaKey)return
  const cmd=remoteKeys[event.code]||remoteKeys[event.key]||legacyCodes[event.keyCode]
  if(!cmd)return
  const tv=tvMode||active||event.key==='GoBack'||event.key==='BrowserBack'||event.keyCode===461||event.keyCode===10009
  if(!tv&&!isDirection(cmd))return
  if(!tv&&!game.lobby()&&!game.menu()&&(cmd==='up'||cmd==='down'))return
  if(event.type==='keydown'&&event.repeat){event.preventDefault();event.stopImmediatePropagation();return}
  if(setButton('keys',cmd,event.type==='keydown','remote')){
   event.preventDefault();event.stopImmediatePropagation()
  }
 }
 window.addEventListener('keydown',remote,true)
 window.addEventListener('keyup',remote,true)
 window.addEventListener('blur',releaseAll)
 document.addEventListener('visibilitychange',releaseAll)
 if(nativeTV){
  document.body.classList.add('androidTV')
  window.metroInput=(cmd,a,b,c,d,rx,ry)=>{
   if(cmd==='axis'){axis('stick',a,b,c,d,rx,ry);return true}
   if(cmd==='lost'){disconnect();return true}
   if(cmd==='hide'){releaseAll();game.hide();return true}
   return setButton('android',cmd,a,b?'gamepad':'remote')
  }
 }
 if(tvMode)enable('remote')
 return {poll,refocus,isActive:()=>active,key:key=>active?({D:kind==='remote'?'OK':'A',W:'↑',S:'↓','Пробел':kind==='remote'?'OK':'Y','0':kind==='remote'?'↓':'L3'}[key]||key):key}
}
