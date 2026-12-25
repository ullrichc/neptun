// Choose the orbital phase at release, leaving the force model untouched.
// The inertial Sun direction is constant over a flight. Tiny corrections due
// to the actual moons at departure are retained by integrating the path again.
import {SUN,DEG,RAD,clamp,modulo,RATE,plan} from './physics.js';
const phase={orbit:13,pass:9};
const reference=new Map();
export function solarElevation(r){
  return Math.asin(clamp(r.dot(SUN)/(r.length()||1),-1,1))*DEG;
}
export function daylightAt(id,now=0){
  if(!Object.hasOwn(phase,id))return now;
  if(!reference.has(id)){
    const {point}=plan(id,0);
    const track=Math.atan2(point.x,point.z);
    reference.set(id,track);
  }
  const azimuth=Math.atan2(SUN.x,SUN.z)+RAD*phase[id];
  const first=modulo(azimuth-reference.get(id),2*Math.PI)/RATE,period=2*Math.PI/RATE;
  return first+period*Math.max(0,Math.ceil((now-first)/period));
}
export function depart(flight,id,daylight=true){
  if(flight.phase!=='ready')return 0;
  const before=flight.time;
  if(daylight)flight.advance(daylightAt(id,before)-before);
  flight.launch(id);
  return flight.time-before;
}
