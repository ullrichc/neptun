// Geometric centres (not light-time-corrected apparent positions), JPL
// Horizons. Keep the original epoch for saved views and scripted scenes.
// Simulation time in seconds, distances in kilometres. Dates are TDB.
import {Matrix4,Vector3 as V} from 'three';
import {RAD,clamp} from './constants.js';

export const AU=149597870.7, C=299792.458, DAY=86400;
// IAU 2015 Resolution B3 nominal solar radius in kilometres. Both angles
// use the same angular scale, in arcminutes, at the selected TDB instant.
export const solarArcmin=distance=>120*Math.asin(695700/distance)/RAD;
export const epoch=Date.UTC(2026,11,13), first=(Date.UTC(2026,0,1)-epoch)/1000, last=(Date.UTC(2036,0,1)-epoch)/1000-1;
// The picker uses whole TDB dates. Use the calendar day on the viewer's device.
export function today(now=new Date()){
  const day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  return clamp((day-epoch)/1000,first,Math.floor(last/DAY)*DAY);
}
export const dateOf=t=>new Date(epoch+Math.round(t*1000));
export const planetNames=['Sonne','Merkur','Venus','Erde','Mars','Jupiter','Saturn','Uranus','Neptun','Pluto'];
export const planetTints=['#ffdb98','#d0b59b','#ffe3aa','#71cfff','#ff9072','#e1b095','#ffda98','#86ebdc','#79bfff','#ffb56f'];
export const NEPTUNE=8,PLUTO=9;
// Keep the original indices when leaving out the observer's own planet.
export const skyBodies=planetNames.map((_,i)=>i).filter(i=>i!==NEPTUNE);
const solarIds=[199,299,399,499,599,699,799,899,999,9];
export const naif=[...solarIds,803,804,805,806,807,814,808,801,802,809,811,85051,812,810,813,85052];
const {sin,cos}=Math;
const axis=new V(1,0,0);
// IAU pole from NAIF pck00011, held at the epoch to keep the simulated
// frame inertial. The choice of our zero meridian only rotates the scene.
const T=(epoch-Date.UTC(2000,0,1,12))/(36525*86400000);
const N=(357.85+52.316*T)*RAD;
const ra=(299.36+.7*sin(N))*RAD, dec=(43.46-.51*cos(N))*RAD;
const obliquity=84381.448/3600*RAD;
const pole=new V(cos(dec)*cos(ra),cos(dec)*sin(ra),sin(dec))
  .applyAxisAngle(axis,-obliquity);
const west=new V(-1,0,0);
const e=new V().crossVectors(pole,west).normalize();
const prime=new V().crossVectors(e,pole);
const scene=new Matrix4().makeBasis(e,pole,prime).transpose().premultiply(new Matrix4().makeRotationY(27*RAD));
export const toScene=v=>v.applyMatrix4(scene);
export const eclipticPole=toScene(new V(0,0,1));
// Signed latitude above the J2000 ecliptic as seen from Neptune's centre.
// This is a direction in the sky, distinct from an orbital inclination.
export const skyLatitude=p=>Math.asin(clamp(p.dot(eclipticPole)/p.length(),-1,1))/RAD;
// Orthographic orbit map. A 90° tilt shows z at exactly the x scale.
export function orbitProjection(angle,tilt,k,x,y){
  const c=cos(angle),s=sin(angle),top=cos(tilt),side=sin(tilt);
  return p=>({x:x+(p.x*c-p.y*s)*k,y:y-((p.y*c+p.x*s)*top+p.z*side)*k});
}
export const fromICRF=v=>toScene(v.applyAxisAngle(axis,-obliquity));

// Hermite cardinal basis at six adjacent knots. Positions AND derivatives
// at each knot are exact. Three padding knots avoid endpoint extrapolation.
const derivative=Array.from({length:6},(_,i)=>[0,1,2,3,4,5].reduce((s,j)=>i===j?s:s+1/(i-j),0));
export function position(track,time,out=new V()){
  const {step,data}=track;
  const n=(clamp(time,first,last)-first)/step+3;
  const a=Math.floor(n)-2;
  const x=n-a;
  let u=0,v=0,w=0;
  for(let i=0;i<6;i++){
    const p=(a+i)*6,d=x-i;
    let L=1;
    for(let j=0;j<6;j++)if(j!==i)L*=(x-j)/(i-j);
    const f=(1-2*derivative[i]*d)*L*L,g=d*step*L*L;
    u+=f*data[p]+g*data[p+3];
    v+=f*data[p+1]+g*data[p+4];
    w+=f*data[p+2]+g*data[p+5];
  }
  return out.set(u,v,w);
}
export function tables(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let p=0;
  const rows=naif.map((id,i)=>{
    const step=view.getUint32(p+4,true),count=view.getUint32(p+8,true);
    if(view.getUint32(p,true)!==id||(count-7)*step!==last+1-first)throw Error('Horizons · '+id);
    p+=12;
    const Type=i<solarIds.length||id===801||step===DAY?Float64Array:Float32Array;
    const size=count*6*Type.BYTES_PER_ELEMENT;
    const data=new Type(bytes.buffer.slice(bytes.byteOffset+p,bytes.byteOffset+p+size));
    p+=size;
    return {id,step,data};
  });
  if(p!==bytes.length)throw Error('Horizons');
  return rows;
}
const vectors=n=>Array.from({length:n},()=>new V());
export class Sky{
  constructor(bytes){
    this.rows=tables(bytes);
    this.heliocentric=vectors(planetNames.length);this.planets=vectors(planetNames.length);this.moons=vectors(16);
    this.lunarRows=this.rows.slice(solarIds.length);
    // The marker follows Pluto itself. The orbit follows its system barycentre.
    this.orbitRows=this.rows.slice(0,PLUTO);
    this.orbitRows[PLUTO-1]=this.rows[solarIds.indexOf(9)];
    this.set(0);
  }
  set(time){
    const t=clamp(time,first,last);
    if(this.time===t)return;
    this.time=t;
    const {heliocentric:helio,planets,moons}=this;
    for(let i=1;i<helio.length;i++)position(this.rows[i-1],t,helio[i]);
    for(let i=0;i<helio.length;i++)toScene(planets[i].subVectors(helio[i],helio[8]));
    for(let i=0;i<16;i++)toScene(position(this.lunarRows[i],t,moons[i]));
  }
  moonAt(i,time,out=new V()){return toScene(position(this.lunarRows[i],time,out))}
  metrics(i){
    const d=this.planets[i].length();
    const earth=this.heliocentric[3].length(),neptune=this.heliocentric[8].length();
    return {d,au:d/AU,light:d/C,latitude:i===8?null:skyLatitude(this.planets[i]),angle:i===0||i===8?0:this.planets[i].angleTo(this.planets[0])/RAD,
      earthAngle:solarArcmin(earth),neptuneAngle:solarArcmin(neptune),flux:(earth/neptune)**2};
  }
}
