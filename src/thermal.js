import data from '../assets/alma.json' with {type:'json'};
import {atmosphere,altAtPressure,PROFILE,mix} from './physics.js';
export const ALMA=data;
export const validLatitude=lat=>lat>=data.lat[0]&&lat<=data.lat.at(-1);
export const baseline=p=>atmosphere(altAtPressure(p)).T;
export function retrieval(lat,index,method=0,estimate=0){
  const level=data.levels[index]?.[method];
  if(!level||!validLatitude(lat))return null;
  let j=0;
  while(j<data.lat.length-2&&data.lat[j+1]<lat)j++;
  const k=(lat-data.lat[j])/(data.lat[j+1]-data.lat[j]);
  return mix(level[j][estimate],level[j+1][estimate],k);
}
// Piecewise-linear in latitude and in log(p), with the original retrieval
// nodes preserved. Outside the data range blend back to the Voyager column.
export function makeColumn(lat,method=0,estimate=0){
  if(!validLatitude(lat))throw new RangeError('ALMA latitude');
  const knots=data.p.map((p,i)=>[p,retrieval(lat,i,method,estimate)]).filter(a=>a[1]!==null);
  const end=method===0?1.99526:1;
  knots.unshift([.001,baseline(.001)]);
  knots.push([end,baseline(end)]);
  const temp=p=>{
    if(p<=.001||p>=end)return baseline(p);
    let i=1;
    while(knots[i][0]<p)i++;
    const [p0,T0]=knots[i-1],[p1,T1]=knots[i];
    return mix(T0,T1,Math.log(p/p0)/Math.log(p1/p0));
  };
  const ps=Array.from(new Set([...PROFILE.map(r=>r[1]),...data.p])).sort((a,b)=>b-a);
  const z=ps.indexOf(1);
  const standard=ps.map(p=>{const h=altAtPressure(p);return [h,p,baseline(p),atmosphere(h).M]});
  const column=standard.map(([,p,,M])=>[0,p,temp(p),M]);
  // Hydrostatic thickness is approximately proportional to <T/M> at fixed
  // pressure ratio and gravity. Re-use the calibrated thickness of each
  // reference interval and preserve molecular mass and the 1 bar datum.
  for(const sign of [-1,1]){
    for(let i=z+sign;i>=0&&i<column.length;i+=sign){
      const j=i-sign;
      const weight=a=>a[i][2]/a[i][3]+a[j][2]/a[j][3];
      const ratio=weight(column)/weight(standard);
      column[i][0]=column[j][0]+ratio*(standard[i][0]-standard[j][0]);
    }
  }
  return column;
}
