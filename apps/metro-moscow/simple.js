import {look,prefs} from './tv'
import {site,stations,stops} from './route'

// A perspective renderer for browsers without a WebGL 2 context.
export function simpleWorld(canvas,refresh){
 const g=canvas.getContext('2d')
 const riders=new Image(),sky=new Image(),trees=new Image()
 for(const img of [riders,sky,trees])img.onload=refresh
 riders.src='people.webp';sky.src='sky.webp';trees.src='tree.webp'
 let W,H,f
 function resize(){
  const scale=Math.min(1.5,devicePixelRatio,Math.sqrt([480000,1100000,1800000][prefs.quality]/Math.max(1,canvas.clientWidth*canvas.clientHeight)))
  W=canvas.width=canvas.clientWidth*scale
  H=canvas.height=canvas.clientHeight*scale
  f=Math.max(.44*W,.66*H)
 }
 function update(z,v,clock){
  let mode=site(z),cx=W*(.5-look.x*.17),cy=H*(.5-look.y*.14)+Math.sin(z*1.6)*v*.085*prefs.shake
  canvas.classList.toggle('sunset',mode===-2)
  const p=(x,y,d)=>[cx+x*f/d,cy+(2.5-y)*f/d]
  function polygon(fill,...points){
   g.beginPath()
   for(let pt of points)g.lineTo(...pt)
   g.closePath();g.fillStyle=fill;g.fill()
  }
  function line(color,width,...points){
   g.beginPath();for(let pt of points)g.lineTo(...pt)
   g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  function floor(x1,x2,y,d,D,color){polygon(color,p(x1,y,d),p(x2,y,d),p(x2,y,D),p(x1,y,D))}
  function wall(x,y,Y,d,D,color){polygon(color,p(x,y,d),p(x,Y,d),p(x,Y,D),p(x,y,D))}
  function light(x,y,d,color){
   const [px,py]=p(x,y,d),a=f/d*.67
   const halo=g.createRadialGradient(px,py,0,px,py,a)
   halo.addColorStop(0,'white');halo.addColorStop(.15,color);halo.addColorStop(1,color+'00')
   g.fillStyle=halo;g.fillRect(px-a,py-a,2*a,2*a)
  }
  g.fillStyle='#0c101b';g.fillRect(0,0,W,H)
  if(mode===-2&&sky.naturalWidth)g.drawImage(sky,0,-H*.53,W,H*1.28)
  for(let n=100;n>=0;n--){
   let d=Math.max(.3,n+.96-(z%1)),D=d+1.06,here=site(z+d)
   if(here===-1){
    const r=f/d*2.85,R=f/D*2.85
    for(let i=0;i<18;i++){
     let pt=(a,r)=>[cx+Math.cos(a*Math.PI/9)*r,cy+Math.sin(a*Math.PI/9)*r]
     polygon('hsl(224,16%,'+(10+6*Math.cos((n+Math.floor(z))*.45)+5*Math.sin(i))+'%)',pt(i,r),pt(i+1,r),pt(i+1,R),pt(i,R))
    }
    g.strokeStyle='#151520';g.lineWidth=r*.019;g.beginPath();g.arc(cx,cy,r*.985,0,7);g.stroke()
    for(let side of [-1,1])for(let i=0;i<6;i++)wall(side*2.21,.87+.13*i,.94+.13*i,d,D,'#101019')
    if((n+Math.floor(z))%10===0)light(2.26,3.3,D,'#ffe0ae')
   }else if(here===-2){
    floor(-99,99,-.2,d,D,'#b3afcb')
    for(let side of [-1,1]){
     let x=side*3.86
     if((n+Math.floor(z))%4===0&&trees.naturalWidth){
      let [tx,ty]=p(x*2.6,0,D),size=10*f/D
      g.drawImage(trees,tx-size*.5,ty-size,size,size)
     }
     wall(x,-.3,1.35,d,D,'#414057')
     floor(x-.16,x+.16,1.35,d,D,'#fce4fa')
     if((n+Math.floor(z))%22===0){
      line('#262635',Math.max(1,.1*f/D),p(x,0,D),p(x,5.6,D),p(x*.75,5.6,D))
      light(x*.75,5.56,D,'#ffb464')
     }
    }
   }else{
    floor(-14,2.52,5.6,d,D,'#a09c99')
    wall(2.45,0,5.7,d,D,'#cdc7bc')
    wall(2.44,3.22,3.52,d,D,'#a31e29')
    wall(2.44,0,1.34,d,D,'#625f61')
    wall(-1.65,0,1.2,d,D,'#554c45')
    floor(-16,-1.65,1.2,d,D,'#b6b0aa')
    floor(-2.2,-2.02,1.203,d,D,'#f8bc1f')
    for(let x of [-3,.85])floor(x-.13,x+.13,5.34,d,D,'#fffdf4')
    const stationOffset=n+Math.floor(z)-stops[here]
    if((stationOffset-1)%4===0){
     polygon('#807876',p(-4.8,1.2,D),p(-4.2,1.2,D),p(-4.2,5.6,D),p(-4.8,5.6,D))
     wall(-4.2,1.2,5.6,d,D,'#5e5656')
     if(riders.naturalWidth&&D>1.5){
      let [tx,ty]=p(-3.2,1.2,D),size=f/D*1.78
      g.drawImage(riders,(Math.abs(stationOffset)%6)*riders.naturalWidth/6,0,riders.naturalWidth/6,riders.naturalHeight,tx-size*.25,ty-size,size*.5,size)
     }
    }
    if((stationOffset-3)%12===0){
     let [tx,ty]=p(2.43,2.67,D)
     g.save();g.translate(tx,ty);g.transform(.63,-.07,0,1,0,0)
     g.font='bold '+f/D*.33+'px Arial';g.fillStyle='#33272e';g.textAlign='right';g.fillText(stations[here].toUpperCase(),0,0,f/D*2.3);g.restore()
    }
   }
   floor(-1.6,2.44,0,d,D,here===-2?'#9a9bb4':'#3e3739')
   floor(-1.27,1.27,.05,d,d+.27,'#27222a')
   for(let x of [-.79,.79]){
    floor(x-.09,x+.09,.132,d,D,'#4e3935')
    floor(x-.044,x+.044,.18,d,D,'#dad9db')
   }
  }
  if(mode===-2){
   for(let i=0;i<100;i++){
    const x=(i*129.14+clock*35)%W
    const edge=Math.abs(2*x/W-1)
    if(edge<=.3)continue
    g.fillStyle='rgba(255,255,255,'+Math.min(.38,edge-.3)+')'
    g.fillRect(x,(i*77.63+clock*118+z*2)%H,1.4,1.9)
   }
  }
  const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#0004');shade.addColorStop(.5,'#0000');shade.addColorStop(1,'#0c18254d');g.fillStyle=shade;g.fillRect(0,0,W,H)
 }
 resize()
 return {resize,update,lite:true}
}
