const fs=require('fs'),sharp=require('sharp')
const page=fs.readFileSync('../public/index.html','utf8')
const logo=page.match(/<svg class="logo"[\s\S]*?<\/svg>/)[0].replace('class="logo"','x="49" y="36" width="542" height="260"').replaceAll('href="#letter','xlink:href="#letter')
const back='<defs><linearGradient id="sky" x1="0" y1="0" x2=".92" y2="1"><stop stop-color="#111124"/><stop offset=".6" stop-color="#391c4a"/><stop offset="1" stop-color="#c53f5c"/></linearGradient><linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffdb93"/><stop offset="1" stop-color="#ff5c87"/></linearGradient></defs>'
let stars=''
for(let i=0;i<75;i++)stars+='<circle cx="'+(i*123%640)+'" cy="'+(i*i*53%360)+'" r="'+(1+i%4/2)+'" opacity=".4" fill="white"/>'
function save(name,w,h,content) {
 let svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'">'+back+content+'</svg>'
 sharp(Buffer.from(svg)).png().toFile('res/drawable-nodpi/'+name+'.png').catch(e=>{console.error(e);process.exitCode=1})
}
save('banner',640,360,'<rect width="640" height="360" fill="url(#sky)"/>'+stars+logo+'<path d="M75 320H565" stroke="#ffbf9e" stroke-width="3"/>'+Array.from({length:9},(_,i)=>'<circle cx="'+(75+61.25*i)+'" cy="320" r="6" fill="#fff4e0"/>').join(''))
save('icon',192,192,'<rect width="192" height="192" rx="43" fill="url(#sky)"/><path d="M52 134L27 170M140 134L165 170M42 160H150" stroke="#ffbc91" stroke-width="9"/><rect x="33" y="18" width="126" height="125" rx="25" fill="url(#sun)"/><rect x="44" y="40" width="104" height="59" rx="12" fill="#211831"/><path d="M60 90L72 49H84L96 70L108 49H120L132 90H118L112 68L96 92L80 68L74 90Z" fill="white"/><rect x="78" y="26" width="36" height="7" rx="3" fill="#fff6d9"/><circle cx="60" cy="121" r="11" fill="white"/><circle cx="132" cy="121" r="11" fill="white"/>')
