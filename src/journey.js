import {Matrix4,Quaternion,Vector3 as V} from 'three';
import {Flight,altitude,geo,clamp,R,NORTH,ROUTES,step,maxStep,injection} from './physics.js';
import {moons,moonPosition,moonVelocity} from './moons.js';
import {daylightAt,solarElevation} from './sunlight.js';
import {last,first} from './ephemeris.js';

export const flybyMoon=moons.find(m=>Object.hasOwn(ROUTES,m.name.toLowerCase()));
const moonRoute=flybyMoon.name.toLowerCase();
export const isRoute=id=>id==='pass'||id==='orbit'||id===moonRoute;
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const spin=(axis,r)=>new Quaternion().setFromAxisAngle(axis,r);
const sample=f=>({t:f.time,r:f.r.clone(),v:f.v.clone()});
function advanceTo(f,elapsed){
  while(f.elapsed<elapsed-1e-6&&f.phase!=='end'){
    f.events.length=0;f.advance(elapsed-f.elapsed);
    if(f.events.includes('pass')||f.events.includes('orbit')||f.events.includes('flyby'))return true;
  }
  if(f.phase==='end')throw Error('Flight path incomplete');
  return false;
}

// Record exact states at the turn and at intervals along the integrated path.
// Replaying at an arbitrary time uses the same force model as the initial flight.
// The camera never interpolates across the braking impulse into a circular orbit.
function litWindow(samples,turn,isPass){
  // Include the sunlit part of the approach. At departure the camera looks
  // ahead, so also test the horizon, not just the point directly below it.
  function visible({r,v}){
    if(solarElevation(r)<4)return false;
    const up=r.clone().normalize();
    const along=v.clone().addScaledVector(up,-v.dot(up)).normalize();
    const alpha=Math.acos(clamp(R/r.length(),0,1));
    const limb=up.multiplyScalar(Math.cos(alpha)).addScaledVector(along,Math.sin(alpha));
    return solarElevation(limb)>=2;
  }
  const at=samples.findIndex(s=>s.t===turn);
  let i=at,k=at;
  while(i>0&&visible(samples[i-1]))i--;
  if(isPass)while(k+1<samples.length&&visible(samples[k+1]))k++;
  return [samples[Math.min(i,at-1)].t,isPass?samples[Math.max(k,at+1)].t:samples.at(-1).t];
}

export class Journey{
  constructor(id,now=0,epoch=null){
    if(!isRoute(id))throw Error('Unknown camera route');
    this.id=id;
    this.moon=id===moonRoute?flybyMoon:null;
    const departure=Number.isFinite(epoch)&&epoch>=first&&epoch<last-48000?epoch:
       daylightAt(id,now>last-86400?0:now);
    const f=new Flight(departure);
    f.launch(id);
    this.epoch=f.epoch;
    // The flyby is a close-up excerpt of the original calculated moon transfer.
    if(this.moon)advanceTo(f,injection(id).close-900);
    this.start=f.time;
    const states=this.states=[sample(f)];
    const interval=this.moon?6:24;
    while(!this.turn&&states.length<1200){
      if(advanceTo(f,f.elapsed+interval))this.turn=f.time;
      states.push(sample(f));
    }
    if(!this.turn)throw Error('Cannot locate closest approach');
    this.minimum=this.moon?f.meeting.h:altitude(f.r);
    this.end=this.turn+(this.moon?900:id==='orbit'?2*Math.PI*f.r.length()/f.v.length():this.turn-this.start);
    while(f.time<this.end-1e-6){
      advanceTo(f,Math.min(f.elapsed+interval,this.end-f.epoch));
      states.push(sample(f));
    }
    if(!this.moon)[this.start,this.end]=litWindow(states,this.turn,id==='pass');
    this.seek(this.start);
  }
  seek(time){
    const t=this.time=clamp(time,this.start,this.end);
    let lo=0,hi=this.states.length;
    while(hi-lo>1){
      const k=(lo+hi)>>1;
      if(this.states[k].t<=t)lo=k;else hi=k;
    }
    const a=this.states[lo];
    this.r=a.r.clone();this.v=a.v.clone();
    for(let s=a.t;t-s>1e-7;){
      const dt=Math.min(maxStep(altitude(this.r)),t-s);
      step(this.r,this.v,dt,null,220,s,'storm',true);
      s+=dt;
    }
    const origin=this.moon?moonPosition(this.moon,t):new V();
    this.relative=this.r.clone().sub(origin);
    this.alt=this.moon?this.relative.length()-this.moon.radius:altitude(this.r);
    this.speed=this.moon?this.v.clone().sub(moonVelocity(this.moon,t)).length():this.v.length();
    this.light=solarElevation(this.relative);
    this.phase=this.time>=this.end?'end':this.time<this.turn-.001?'approach':
      this.id==='orbit'?'circle':this.time>this.turn+.001?'departure':'closest';
    return this;
  }
  // Forward view of the limb, with the local vertical kept upright.
  compose(cam,sky){
    let target,up,tan=.641;
    if(this.moon){
      // In the close-up use the integrated *relative* path with the same
      // moon centre as the renderer, which reads tabulated positions.
      target=sky.moons[this.moon.i];
      cam.r.copy(target).add(this.relative);
      up=NORTH;
      tan=clamp(1.7*this.moon.radius/this.relative.length(),.27,.99)/Math.min(1,cam.layout.w/cam.layout.h);
    }else{
      cam.r.copy(this.r);
      up=cam.r.clone().normalize();
      const ahead=this.v.clone().addScaledVector(up,-this.v.dot(up)).normalize();
      const dip=Math.acos(clamp(R/cam.r.length(),0,1))+.19;
      target=cam.r.clone().addScaledVector(ahead,Math.cos(dip)).addScaledVector(up,-Math.sin(dip));
    }
    cam.q.setFromRotationMatrix(new Matrix4().lookAt(cam.r,target,up))
      .multiply(spin(Y,cam.turn)).multiply(spin(X,cam.pitch)).multiply(spin(Z,cam.roll)).normalize();
    const g=geo(cam.r,this.time);
    cam.time=this.time;cam.h=cam.dest=g.h;cam.lat=g.lat;
    cam.az=Math.atan2(cam.r.x,cam.r.z)*180/Math.PI;
    const {cx,cy,portrait}=cam.layout;
    cam.lens(cx,portrait?Math.max(.32,cy):.49,tan/cam.zoom);
  }
}
