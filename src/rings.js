import {Vector3} from 'three';
import {RAD,modulo} from './constants.js';

// 2016 SPHERE mean motion (Souami et al. 2022). The absolute phase belongs
// to this scenario. CBET 5759 places the new peak 8 ± 1 degrees *behind*
// Fraternité in July 2022. Widths, the Égalité offset and contrasts are
// schematic. The older leading arcs Courage and Liberté have faded.
export const ADAMS=62933;
export const ARC_RATE=820.11178*RAD/86400;
export const arcs=[
  {name:'Sincérité',offset:-8,halfWidth:1.75,strength:.74,tint:'#ffdb9c'},
  {name:'Fraternité',offset:0,halfWidth:4.7,strength:1,tint:'#eff6ff'},
  {name:'Égalité',offset:12,halfWidth:2.9,strength:.55,tint:'#c2eaff'}
];
export const arcLongitude=t=>modulo(46*RAD+t*ARC_RATE,2*Math.PI);
export function ringPoint(t,offset=0,r=ADAMS,y=0){
  const a=arcLongitude(t)+offset*RAD;
  return new Vector3(r*Math.sin(a),y,r*Math.cos(a));
}
export function ringIntercept(r,dir){
  if(Math.abs(dir.y)<1e-10)return;
  const t=-r.y/dir.y;
  if(t<.001)return;
  const d=Math.hypot(r.x+dir.x*t,r.z+dir.z*t);
  for(const [name,radius,width] of [['Galle',41900,2000],['Le Verrier',53200,110],
     ['Lassell',55200,3910],['Arago',57200,120],['Adams',ADAMS,50]]){
    if(Math.abs(d-radius)<width*.5)return {range:t,name};
  }
}
// An oblate spheroid scaled into a unit sphere. Project both the light
// and observer onto the same orthogonal basis in these coordinates.
export function projectedSun(sun,tilt,ratio){
  const a=Math.cos(tilt),b=ratio*Math.sin(tilt),l=Math.hypot(a,b);
  const s=new Vector3(sun.x,sun.y/ratio,sun.z).normalize();
  return new Vector3(s.x,(s.z*a-s.y*b)/l,(s.y*a+s.z*b)/l);
}
