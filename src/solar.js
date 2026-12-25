import archive from '../assets/solar.json' with {type:'json'};
import hubble from '../assets/hubble.json' with {type:'json'};
import {clamp,modulo} from './constants.js';
export const years=archive.years.map(([year,uv,days,cloud,n,sd])=>({year,uv,days,cloud,n,sd}));
export const YEAR0=1994, SUN=years.filter(y=>y.year>=YEAR0);
export const cloudMax=Math.max(...SUN.filter(y=>y.cloud!==null).map(y=>y.cloud));
export function regress(lag=0) {
  // The chosen lag shifts UV earlier, never the observing year.
  const source=SUN.map(y=>years.find(k=>k.year===y.year-lag));
  const X=SUN.map((y,i)=>source[i].uv);
  const pts=SUN.map((y,i)=>[X[i],y.cloud]).filter(q=>q[1]!==null);
  const n=pts.length;
  const [muX,muY]=[0,1].map(k=>pts.reduce((s,p)=>s+p[k],0)/n);
  let sx=0,sy=0,cov=0;
  for(const [x,y] of pts){sx+=(x-muX)**2;sy+=(y-muY)**2;cov+=(x-muX)*(y-muY)}
  const r=cov/Math.sqrt(sx*sy),b=cov/sx,a=muY-b*muX;
  return {lag,r,n,a,b,data:SUN.map((y,i)=>({...y,input:source[i],model:a+b*X[i]}))};
}
export const FITS=[0,1,2,3].map(regress);
export const W=720,H=360,N=W*H;
export const maps=hubble.map((m,i)=>{
  const [lat,dlat,width,dw,height,dh,west,dwest,contrast]=m.params;
  return {...m,i,lat,dlat,width,dw,height,dh,west,dwest,contrast,
    caption:i===7?'etwa 14° N':i===8||i===9?'etwa 6–7° N':i===10?'Kein Nachweis':'',
    target:lat??[14,7,6.6,6.6][i-7]};
});
export function gridValue(arr,i,xDegrees,graphicLat){
  const u=Math.floor(modulo(xDegrees,360)*2),v=clamp(Math.floor((graphicLat+90)*2),0,H-1);
  const q=arr[i*N+v*W+u];
  return q?(q-128)/1200:null;
}
export function csvSolar(fit){
  return [`Neptun-Sonne-Versatz-${fit.lag}.csv`,['Jahr Wolken','Jahr Sonne','UV Lyα mW/m² bei 1 AE','Tage','Messpunkte','Wolken 1000 I/F','Standardabweichung 1000 I/F','Lineares Modell 1000 I/F','Versatz Jahre','Pearson r'],
    fit.data.map(y=>[y.year,y.input.year,y.input.uv,y.input.days,y.n,y.cloud??'',y.sd??'',+y.model.toFixed(5),fit.lag,+fit.r.toFixed(5)])];
}
export function csvVortex(){
  return ['Neptun-NDS-2018.csv',['Mosaik ab','Mosaik bis','Breite planetografisch °N','Unsicherheit °','Ost-West km','Unsicherheit km','Nord-Süd km','Unsicherheit km','Drift West m/s','Unsicherheit m/s','F467M Kontrast %','Hinweis','Karte FITS'],
    maps.map(m=>[m.start,m.stop,...Array.from({length:9},(_,j)=>m.params[j]??''),m.caption,m.file])];
}
