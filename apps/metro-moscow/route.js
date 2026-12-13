export const stations=['Юго-Западная','Тропарёво','Румянцево','Саларьево','Филатов Луг','Прокшино','Ольховая','Новомосковская','Потапово']
export const stops=[0,2233,4691,6460,9460,11910,13910,15352,17258]
export const ahead=i=>stops[i]+(i===0?36:20)
export function site(z){
  const i=stops.findIndex((s,i)=>z>=s-156&&z<ahead(i))
  if(i>=0)return i
  return ((z>7350&&z<12850)||(z>15730&&z<17278))?-2:-1
}
export function outdoors(z){return (z>=7350&&z<=12850)||(z>=15730&&z<17278)}
export const clamp=(a,b,c)=>Math.min(c,Math.max(a,b))
export const pad=a=>String(a).padStart(2,'0')
export const distance=m=>m>=1000?(m/1000).toFixed(2).replace('.',',')+' км':Math.max(0,Math.round(m))+' м'
