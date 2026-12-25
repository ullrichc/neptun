const de=Array.from({length:7},(_,i)=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:i,maximumFractionDigits:i}));
export const num=(v,n=0)=>Number.isFinite(v)?de[n].format(Math.abs(v)<.5*10**(-n)?0:v):'–';
export const km=h=>num(h,Math.abs(h)<100?2:Math.abs(h)<1000?1:0);
export const dist=h=>Math.abs(h)<1?num(h*1000,1)+' m':km(h)+' km';
export const measure=h=>h>=.01?dist(h):h>=.001?num(h*1000,2)+' m':h>=.00001?num(h*1e5,1)+' cm':num(h*1e6,1)+' mm';
export const coord=(d,lat=false)=>num(Math.abs(d),1)+'° '+(lat?d<0?'S':'N':d<0?'W':'O');
export function pressure(p){
  if(!p||p<1.e-16)return '–';
  if(p>=.01)return num(p,p>=1?2:3)+' bar';
  if(p>=1e-5)return num(p*1000,3)+' mbar';
  const power=Math.floor(Math.log10(p));
  return num(p/10**power,1)+'·10'+[...String(power)].map(c=>c==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('')+' bar';
}
export const temp=t=>t===null?'–':num(t,1)+' K';
export function clock(t){
  t=Math.floor(Math.abs(t));
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(i=>String(i).padStart(2,'0')).join(':');
}
export function duration(t){
  const n=Math.round(t/60);
  return (n>=60?Math.floor(n/60)+' h ':'')+(n%60?String(n%60).padStart(2,'0')+' min':'');
}
export const period=d=>d<1?num(d*24,2)+' h':d>730?num(d/365.25,2)+' Jahre':num(d,d<10?2:1)+' Tage';
export function velocity(v){
  return Math.abs(v)<1?num(v*1000,1)+' m/s':num(v,v<100?2:0)+' km/s';
}
export const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
