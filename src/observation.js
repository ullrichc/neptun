import {CLOUDS} from './cloud-profile.js';
import {CLOUD_LIMIT} from './clouds/model.js';
// An independent clock lets observations and free exploration run without
// moving a ship that the pilot left in orbit, or near an atmospheric event.
import {Vector3,Quaternion} from 'three';
import {R,RAD,NORTH,OMEGA,modulo,clamp} from './constants.js';
import {STORMS,stormLon,place,altitude,geo} from './physics.js';
import {moonPosition,moons} from './moons.js';
import {ARC_RATE} from './rings.js';
import {DAY,longitudeAt} from './cloud-motion.js';
import {carryCamera} from './wind-drift.js';

const AZIMUTH=24, ELEVATION=7, DISTANCE=150000;
const rotate=new Quaternion();
// Both fixed frames are Neptune-centred. Changing between them only changes
// the derivative of the pose. It never warps the observer to a waypoint.
export function setReference(explorer,frame){
  if(frame==='wind'&&explorer.frame!=='wind')explorer.driftKm=0;
  explorer.frame=frame;
  explorer.dir.set(0,0,0);
  explorer.speedNow=0;
}
export function localClock(explorer){
  const h=altitude(explorer.r);
  return h<CLOUD_LIMIT?20:1200;
}
export function defaultFrame(anchor,r){
  if(anchor==='storm'||anchor==='rings'||anchor?.startsWith('m:'))return 'target';
  return altitude(r)<CLOUD_LIMIT||anchor==='pole'?'planet':'space';
}
// W/S and A/D use the lens. Height keys use the same local vertical as
// the horizon, even with a rolled camera or a straight-down view.
export function flightDirection({r,q,anchor,time},keys,deckUp){
  const dir=new Vector3(keys.x||0,0,-(keys.z||0)).applyQuaternion(q);
  if(keys.y){
    const up=r.clone();
    if(deckUp)up.copy(deckUp);
    else if(anchor?.startsWith('m:'))up.sub(moonPosition(moons[+anchor.slice(2)],time));
    if(up.lengthSq()<1e-12)up.set(0,0,1).applyQuaternion(q);
    dir.addScaledVector(up.normalize(),keys.y);
  }
  return dir.clampLength(0,1);
}
export class Tracks {
  constructor(origin,at){
    const g=geo(origin,at);
    this.lat=clamp(g.lat,-89.98,89.98);this.prime=g.lon;this.epoch=this.time=at;
  }
  get elapsed(){return this.time-this.epoch}
  tracer(p,seconds=this.elapsed){
    const lon=longitudeAt(this.prime,this.lat,p,seconds);
    return place(lon,this.lat,p===1?0:CLOUDS.iceHeight,this.time);
  }
}
export function advanceExplorer(explorer,seconds){
  const elapsed=seconds*explorer.rate;
  const {anchor,time,r,q,dir}=explorer;
  if(!elapsed)return;
  explorer.time+=elapsed;
  if(explorer.frame==='wind')return carryCamera(explorer,time,elapsed);
  if(explorer.frame==='space')return;
  if(explorer.frame==='target'&&anchor?.startsWith('m:')){
    const m=moons[+anchor.slice(2)];
    r.add(moonPosition(m,explorer.time).sub(moonPosition(m,time)));
    return;
  }
  let angle=0;
  if(explorer.frame==='planet')angle=elapsed*OMEGA;
  else if(anchor==='rings')angle=elapsed*ARC_RATE;
  else if(anchor==='storm'){
    const s=STORMS[0];
    angle=elapsed*(OMEGA+s.drift/(1000*R*Math.cos(s.lat*RAD)));
  }
  if(angle){
    rotate.setFromAxisAngle(NORTH,angle);
    r.applyQuaternion(rotate);q.premultiply(rotate).normalize();dir.applyQuaternion(rotate);
  }
}
export function inheritObservation(explorer,watch){
  explorer.rate=watch.paused?0:watch.warp;
  explorer.grid=watch.grid;
  explorer.prime=watch.prime;
  explorer.anchor=watch.camera==='vortex'?'storm':null;
  setReference(explorer,explorer.anchor?'target':watch.camera);
  if(watch.tracers){
    explorer.tracks=new Tracks(place(watch.prime,0,0,watch.epoch),watch.epoch);
    explorer.tracks.time=watch.time;
  }
}
export class Observation {
  constructor(epoch){
    this.epoch=epoch;this.elapsed=0;this.warp=1200;this.paused=false;
    this.grid=true;this.tracers=false;
    this.prime=modulo(AZIMUTH-epoch*OMEGA/RAD+180,360)-180;
    this.reset();
  }
  get time(){return this.epoch+this.elapsed}
  get turn(){return this.elapsed/DAY}
  get azimuth(){
    if(this.camera==='vortex')return this.lon+stormLon(STORMS[0],this.time)+this.time*OMEGA/RAD;
    return this.lon+(this.camera==='planet'?this.elapsed*OMEGA/RAD:0);
  }
  get coords(){
    const a=this.azimuth*RAD,b=this.lat*RAD,h=DISTANCE*Math.cos(b);
    return new Vector3(h*Math.sin(a),DISTANCE*Math.sin(b),h*Math.cos(a));
  }
  get progress(){
    const t=this.elapsed%DAY;
    return this.elapsed&&t<1e-8?1:t/DAY;
  }
  reset(){
    this.lon=AZIMUTH;this.lat=ELEVATION;this.camera='space';
  }
  setCamera(kind){
    this.lon=kind==='vortex'?0:this.azimuth-(kind==='planet'?this.elapsed*OMEGA/RAD:0);
    if(kind==='vortex')this.lat=STORMS[0].lat;
    this.camera=kind;
  }
  rotate(dx,dy){
    this.lon-=dx/RAD;
    this.lat=clamp(this.lat+dy/RAD,-89.98,89.98);
  }
  seek(fraction){
    this.elapsed=DAY*clamp(fraction,0,1);this.paused=true;
  }
  tick(dt){if(!this.paused)this.elapsed+=this.warp*dt}
  layout(w,h,mobile,clean,zoom){
    const long=w/Math.max(1,h);
    const small=mobile&&!clean;
    const cx=clean||small?.5:clamp(.5+.189/long,.585,.72),cy=clean?.5:small?.362:.47;
    const radius=clean?Math.min(.439,.449*long):small?Math.min(.44*long,.216):Math.min(.35,.25*long);
    const tan=.5*Math.tan(Math.asin(R/DISTANCE))/(radius*zoom);
    return {cx,cy,tan};
  }
  tracer(p,seconds=this.elapsed){
    const lon=longitudeAt(this.prime,0,p,seconds);
    return place(lon,0,p===1?0:CLOUDS.iceHeight,this.time);
  }
}
