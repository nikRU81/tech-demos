import * as T from 'three'
import {stations} from './route'
export function randomizer(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}}
export const rng=randomizer(239)
export function paint(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d');g.textBaseline='middle';g.textAlign='center'
 draw(g,w,h);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
function panel(g,x,y,w,h,base){
 g.fillStyle=base;g.fillRect(x,y,w,h)
 g.fillStyle='#0005';g.fillRect(x,y,w,1.8);g.fillRect(x,y,1.8,h)
 g.fillStyle='#fff7';g.fillRect(x+2,y+2,w-2,1.5);g.fillRect(x+2,y+2,1.5,h-2)
}
function noise(g,n){
 let {width:w,height:h}=g.canvas
 let im=g.getImageData(0,0,w,h),data=im.data
 for(let k=0;k<data.length;k+=4){let a=(rng()-.5)*n;for(let i=0;i<3;i++)data[k+i]+=a}
 g.putImageData(im,0,0)
}
function grain(g,amount){
 for(let f=4;f<=128;f*=2){
 let c=document.createElement('canvas');c.width=c.height=f;let gc=c.getContext('2d')
 for(let i=0;i<f*f;i++){let b=rng()*255|0;gc.fillStyle='rgb('+b+','+b+','+b+')';gc.fillRect(i%f,Math.floor(i/f),1,1)}
 g.globalAlpha=amount;g.drawImage(c,0,0,g.canvas.width,g.canvas.height);g.globalAlpha=1
 }
}
export function textures(){
 const tx={white:paint(1,1,g=>{g.fillStyle='white';g.fillRect(0,0,1,1)}), tree:new T.TextureLoader().load('tree.webp'), people:new T.TextureLoader().load('people.webp')}
 tx.tiles=paint(1024,512,(g,w,h)=>{
 for(let y=0;y<8;y++)for(let x=0;x<16;x++){
 let v=83+rng()*10;panel(g,x*64,y*64,64,64,'hsl(47,15%,'+v+'%)')
 let sh=g.createLinearGradient(0,y*64,0,y*64+64);sh.addColorStop(0,'#fff5');sh.addColorStop(1,'#ada7930b');g.fillStyle=sh;g.fillRect(x*64+3,y*64+3,60,60)
 }
 noise(g,10)
 })
 tx.granite=paint(512,512,g=>{
 for(let i=0;i<16;i++)panel(g,(i%4)*128,(i>>2)*128,128,128,'hsl(30,8%,'+(66+rng()*8)+'%)')
 grain(g,.07);noise(g,53)
 })
 tx.marble=paint(512,1024,(g,w,h)=>{
 g.fillStyle='#b8ab9d';g.fillRect(0,0,w,h);grain(g,.19)
 for(let i=0;i<95;i++){
 let x=rng()*w,y=rng()*h;g.beginPath();g.moveTo(x,y)
 for(let j=0;j<90;j++){x+=rng()*10-4;y+=rng()*12-2;g.lineTo(x,y)}
 g.strokeStyle=i%3?'#ece2d345':'#483c361a';g.lineWidth=rng()*4;g.stroke()
 }
 for(let i=0;i<4;i++){g.fillStyle='#0006';g.fillRect(0,i*256,w,2);g.fillStyle='#fff6';g.fillRect(0,i*256+2,w,2)}
 noise(g,28)
 })
 tx.roof=paint(512,512,g=>{
 for(let j=0;j<4;j++)panel(g,0,j*128,512,128,'#dfded6')
 grain(g,.04);noise(g,13)
 })
 tx.track=paint(512,512,(g,w,h)=>{
 g.fillStyle='#645954';g.fillRect(0,0,w,h);grain(g,.28)
 for(let j=0;j<6000;j++){let v=rng()*80|0;g.fillStyle='rgba('+v+','+v+','+v+',.4)';g.fillRect(rng()*w,rng()*h,rng()*8,rng()*6)}
 noise(g,77)
 })
 tx.wood=paint(512,128,g=>{g.fillStyle='#917a68';g.fillRect(0,0,512,128);grain(g,.17);for(let i=0;i<300;i++){g.fillStyle=rng()>.3?'#0002':'#fff2';g.fillRect(rng()*512,rng()*128,rng()*390,rng()*3)}noise(g,32)})
 tx.tunnel=paint(512,512,(g,w,h)=>{
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){
 let x=i*256,y=j*256;panel(g,x,y,256,256,'#918d84')
 for(let k=0;k<4;k++){
 let a=x+18+220*(k%2),b=y+18+220*(k>>1)
 g.beginPath();g.arc(a,b,11,0,7);g.fillStyle='#39352d';g.fill();g.fillStyle='#14121055';g.fillRect(a-5,b,8,rng()*80)
 }
 }
 grain(g,.17);noise(g,36)
 })
 tx.glow=paint(128,128,g=>{
 let grad=g.createRadialGradient(64,64,0,64,64,64)
 for(let [p,v] of [[0,1],[.08,.81],[.22,.39],[.5,.11],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+v+')')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
 })
 tx.shadow=paint(128,128,g=>{let s=g.createRadialGradient(64,64,1,64,64,64);s.addColorStop(0,'#05050ae0');s.addColorStop(1,'#06040800');g.fillStyle=s;g.fillRect(0,0,128,128)})
 function title(g,w,h,str,sz,col){
 g.font='bold '+sz+'px Arial, sans-serif';g.fillStyle=col;g.fillText(str,w/2,h/2+sz*.05,w*.96)
 }
 stations.forEach((s,i)=>{
 tx['name'+i]=paint(2048,160,(g,w,h)=>{
 g.shadowColor='#443d32ac';g.shadowBlur=5;g.shadowOffsetX=4;g.shadowOffsetY=6
 title(g,w,h,s.toUpperCase().split('').join(String.fromCharCode(8201)),139,i===3||i===7?'#ffffff':'#252323')
 })
 tx['stripe'+i]=paint(2048,112,(g,w,h)=>{
 g.fillStyle='#c9262b';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.beginPath();g.arc(86,56,41,0,7);g.fill()
 title(g,172,h,'1',62,'#ce292c');g.fillStyle='white';g.font='600 55px Arial';g.textAlign='left'; g.fillText(s,166,57)
 g.textAlign='right';g.font='43px Arial';g.fillText(i===8?'Конечная':'Потапово  →',1340,57)
 })
 })
 tx.exit=paint(768,148,(g,w,h)=>{
 g.fillStyle='#1b1b1b';g.fillRect(0,0,w,h);g.fillStyle='#ffcb31';g.fillRect(14,14,122,120);title(g,150,h,'1',91,'#151616');title(g,760,h,'Выход',84,'white');title(g,1360,h,'↑',108,'white')
 })
 tx.stop=paint(128,176,(g,w,h)=>{g.fillStyle='#f9f9ee';g.fillRect(0,0,w,h);g.strokeStyle='#101010';g.lineWidth=7;g.strokeRect(7,7,w-14,h-14);title(g,w,122,'8',101,'#141414');title(g,w,268,'ВАГ',38,'#141414')})
 tx.metal=tx.white;tx.asphalt=tx.track
 tx.snow=paint(512,512,(g,w,h)=>{
 g.fillStyle='#fffbfe';g.fillRect(0,0,w,h);grain(g,.083);noise(g,27)
 })
 tx.city=paint(512,1024,(g,w,h)=>{
 g.fillStyle='#302945';g.fillRect(0,0,w,h)
 for(let j=0;j<16;j++)for(let i=0;i<8;i++){
  let x=i*64,y=j*64
  g.fillStyle=i%4===0?'#42314c':'#3e3959';g.fillRect(x,y,62,63)
  g.fillStyle='#171526';g.fillRect(x+8,y+10,47,38)
  const lit=rng()
  g.fillStyle=lit<.1?'#fff5b9':lit<.32?'#ffb070':lit<.48?'#89728b':'#252641'
  if(lit<.32){g.shadowColor='#ff915d';g.shadowBlur=27}
  g.fillRect(x+10,y+12,42,33)
  g.shadowBlur=0;g.fillStyle='#302537';g.fillRect(x+23,y+12,3,33)
  g.fillStyle='#746781';g.fillRect(x+7,y+46,47,3)
 }
 g.fillStyle='#9e8bad';g.fillRect(0,0,w,7)
 noise(g,10)
 })
 return tx
}
