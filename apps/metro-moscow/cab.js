export const $=id=>document.getElementById(id)
export const icon=id=>'<svg><use href="#i-'+id+'"/></svg>'
export const levels=['Х3','Х2','Х1','0','Т1','Т2','Т3']
function instrument(id){
 let c=$(id).querySelector('canvas'),s=id==='speed'
 c.width=c.height=640
 let g=c.getContext('2d');g.scale(2,2);g.translate(160,160)
 let dark=g.createRadialGradient(0,-86,20,0,0,168);dark.addColorStop(0,'#1c2125');dark.addColorStop(.8,'#0e1114');dark.addColorStop(1,'#06070a')
 g.fillStyle=dark;g.fillRect(-160,-160,320,320)
 let theta=i=>(140+i*2.6)*Math.PI/180
 g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<=100;i+=s?2:2){
  let angle=theta(i),red=s&&i>=80,color=red?'#ff604c':'#f8f2d9'
  g.save();g.rotate(angle);g.fillStyle=color;g.shadowColor=color;g.shadowBlur=3
  let len=i%10===0?19:10
  g.fillRect(145-len,-(i%10===0?2:1),len,i%10===0?4:2);g.restore()
  if(i%10===0){
   g.font=s?'500 24px RC':'500 30px RC';g.fillStyle=color;g.shadowColor=color+'4f';g.shadowBlur=5
   g.fillText(i/(s?1:10),Math.cos(angle)*104,Math.sin(angle)*104)
  }
 }
 if(s){g.lineWidth=4;g.beginPath();g.arc(0,0,150,theta(80),theta(100));g.strokeStyle='#e14339';g.stroke()}
 g.fillStyle='#dedbcb';g.shadowBlur=0;g.font=s?'500 19px RC':'500 26px RC';g.fillText(s?'км/ч':'бар',0,s?46:-50)
 if(!s){g.font='500 23px RC';g.fillStyle='#f46a56';g.fillText('ТЦ',-26,74);g.fillStyle='#fcf1da';g.fillText('ТМ',26,74)}
}
export function cab(){
 let noise=document.createElement('canvas');noise.width=noise.height=256
 let c=noise.getContext('2d'),d=c.createImageData(256,256)
 for(let i=0;i<d.data.length;i+=4){let n=Math.random()*255;d.data.set([n,n,n,255],i)}
 c.putImageData(d,0,0);document.body.style.setProperty('--noise','url('+noise.toDataURL()+')')
 const gauges=()=>{instrument('pressure');instrument('speed')}
 gauges();document.fonts?.load('500 24px RC','км/ч 0123').then(gauges).catch(()=>{})
 for(let [id,label] of Object.entries({map:'Схема линии (M)',sound:'Звук (V)',help:'Управление (?)',expand:'На весь экран (F)',pause:'Пауза (P)'})){
   let b=document.createElement('button');b.id=id;b.title=label;b.ariaLabel=label;b.innerHTML=icon(id);$('tools').appendChild(b)
 }
 $('progress').innerHTML='<i></i>'.repeat(9)
 $('positions').innerHTML=levels.map((l,i)=>'<button data-gear="'+(3-i)+'">'+l+'</button>').join('')
}
export function dial(id,value){document.querySelector(id).style.setProperty('--angle',140+value*2.6+'deg')}
