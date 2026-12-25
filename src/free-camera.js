// Camera-only flight in Neptune-centred km. Model time moves the chosen
// frame. Controls run in real seconds, even while the clock is paused.
import {Vector3 as V,Quaternion as Q,Matrix4} from 'three';
import {NORTH,OMEGA,clamp} from './constants.js';
import {geo,altitude} from './physics.js';
import {leveled,localCamera,tangentFrame} from './local.js';
import {moons} from './moons.js';
import {carryCamera,inAir} from './wind-drift.js';

const X=new V(1,0,0),Z=new V(0,0,1),origin=new V();
const rotate=(axis,angle)=>new Q().setFromAxisAngle(axis,angle);
const normal=2*Math.tan(55*Math.PI/360);

export class FreeCamera{
  constructor(pose,layout,sky,frame='space',moon=null){
    this.scene='free';this.layout=layout;this.sky=sky;
    this.r=pose.r.clone();this.q=pose.q.clone();
    this.mount={center:pose.center.clone(),lens:pose.lens.clone()};
    this.moon=moon;this.frame=moon===null?frame:'moon';
    this.tether=moon===null?null:sky.moons[moon].clone();
    this.aimAt=moon===null?-1:moon;
    this.rate=1;this.throttle=0;this.wheel=0;this.boost=1;this.driftKm=0;
    this.update();
  }
  zoomFactor(){return 1}
  get air(){return inAir(this.h)}
  get inside(){return this.h< -128.9}
  get zone(){return this.inside?'inside':this.air?'air':'space'}
  get localPosition(){
    return this.frame==='moon'?this.r.clone().sub(this.tether):this.r;
  }
  get target(){return this.aimAt===-1?origin:this.aimAt===-2?this.sky.planets[0]:this.sky.moons[this.aimAt]}
  get range(){
    const radius=this.aimAt>=0?moons[this.aimAt].radius:0;
    return this.aimAt===-1?this.h:this.r.distanceTo(this.target)-radius;
  }
  update(){
    Object.assign(this,geo(this.r,this.sky.time));
    if(!this.air&&this.frame==='wind')this.frame='planet';
    this.speed=this.speedAt(this.r);
  }
  speedAt(p){
    // Slow down near the cloud tops and every individual moon. A pilot
    // can still cross the entire system without switching units or rigs.
    const d=Math.abs(altitude(p));
    let speed=2.2+d*(.046+.77*d*d/(d*d+420*420));
    for(let i=0;i<moons.length;i++){
      const radius=moons[i].radius;
      const gap=p.distanceTo(this.sky.moons[i])-radius;
      speed=Math.min(speed,.03*radius+.79*Math.abs(gap));
    }
    return speed*Math.pow(2,this.throttle);
  }
  step(time,advance){
    if(this.frame==='wind')carryCamera(this,time-advance,advance);
    else if(this.frame==='planet'&&advance){
      const spin=rotate(NORTH,OMEGA*advance);
      this.r.applyQuaternion(spin);this.q.premultiply(spin).normalize();
    }
    if(this.tether){
      const target=this.sky.moons[this.moon];
      if(this.frame==='moon')this.r.add(new V().subVectors(target,this.tether));
      this.tether.copy(target);
    }
    this.update();
  }
  compose(){
    this.mount.lens.x=this.mount.lens.y*this.layout.w/this.layout.h;
  }
  turn(yaw,pitch,roll=0){
    this.q.multiply(rotate(NORTH,yaw)).multiply(rotate(X,pitch)).multiply(rotate(Z,roll)).normalize();
  }
  drag(dx,dy,rotate=false){
    const k=clamp(this.mount.lens.y,.09,2.4)/this.layout.h*1.35;
    if(rotate)this.turn(0,dy*k,-dx*k);
    else this.turn(dx*k,dy*k);
  }
  level(){
    const p=this.localPosition;
    if(p.lengthSq()<1e-12)return;
    const local=leveled(localCamera(p,this.q));
    this.q.copy(tangentFrame(p)).multiply(local).normalize();
  }
  aim(id=this.aimAt){
    this.aimAt=id;
    if(this.target.distanceToSquared(this.r)<1e-12)return;
    this.q.setFromRotationMatrix(new Matrix4().lookAt(this.r,this.target,NORTH)).normalize();
  }
  wide(){
    this.mount.center.set(this.layout.portrait?.5:this.layout.cx,this.layout.portrait?1-this.layout.cy:.5);
    this.mount.lens.y=normal;this.compose();
  }
  approach(factor){
    this.wheel=clamp(this.wheel+Math.log(factor)*1.07,-5,5);
  }
  move(dt,x,y,z,yaw,pitch,roll,boost=1){
    this.boost=boost;
    const a=dt*clamp(this.mount.lens.y,.12,1.3);
    if(yaw||pitch||roll)this.turn(-yaw*a,-pitch*a,roll*dt*1.32);
    // Dolly rather than crop. Integrate small substeps so the speed adapts
    // as the camera approaches a surface even on a slow rendering device.
    const input=new V(x,y,-z).clampLength(0,1).multiplyScalar(dt*boost);
    const wheel=this.wheel*(1-Math.exp(-dt*13));
    this.wheel-=wheel;
    if(Math.abs(this.wheel)<.00001)this.wheel=0;
    input.z-=wheel;
    let left=input.length();
    if(!left)return;
    input.normalize().applyQuaternion(this.q);
    const step=.042/Math.max(1,Math.pow(2,this.throttle));
    while(left>1e-10){
      const t=Math.min(left,step);
      this.r.addScaledVector(input,t*this.speedAt(this.r));left-=t;
      if(this.r.length()>1e10){this.r.setLength(1e10);this.wheel=0;break}
    }
    this.update();
  }
}
