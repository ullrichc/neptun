import {CLOUDS} from './cloud-profile.js';
import {CLOUD_LIMIT} from './clouds/model.js';
import {Vector3 as V} from 'three';
import {ringIntercept} from './rings.js';
import {R,POLAR,altitude,surfaceRadius} from './physics.js';
import {moons,moonPosition} from './moons.js';

// Capture the camera that actually rendered the last frame.
export function capturePose(view){
  const r=view.pos.clone(),q=view.rot.clone(),center=view.center.clone(),lens=view.lens.clone();
  return {r,q,center,lens,zoom:view.zoom,moons:view.ephemeris?.moons};
}
export function cameraState(view){
  const props=['zoom','yaw','pitch','camOffset','inside','levelHeading'];
  return Object.fromEntries(props.map(id=>[id,view[id]]));
}
// Near intersection with an oblate pressure shell. The factored form of
// the small root remains stable for metre-scale distances above the deck.
export function intercept(position,ray,equator,pole=equator){
  const k=equator/pole;
  const from=position.clone(),dir=ray.clone();
  from.y*=k;dir.y*=k;
  const span=-from.dot(dir),k2=dir.lengthSq();
  const sq=from.lengthSq()-equator*equator;
  const d=span*span-sq*k2;
  if(span<=0||d<0||sq<0)return null;
  const s=sq/(span+Math.sqrt(d));
  return s>=.0001?s:null;
}
// Pressure heights are radial offsets from the oblate datum. Adding the
// same number to the semiaxes is only a first guess off the equator.
// Refine against the exact altitude function, including clouds overhead.
export function shellRange(r,d,h){
  const delta=altitude(r)-h;
  if(Math.abs(delta)<.0001)return null;
  let t;
  if(delta<0){
    if(r.dot(d)<=0)return null;
    const k=(R+h)/(POLAR+h),b=r.dot(d)+(k*k-1)*r.y*d.y;
    const a=1+(k*k-1)*d.y*d.y,rem=(R+h)**2-r.lengthSq()-(k*k-1)*r.y*r.y;
    t=Math.max(.0001,rem/(b+Math.sqrt(Math.max(0,b*b+a*rem))));
  }else{
    // A shell with equal additions to both semiaxes can enclose an
    // observer who is actually a few metres above the radial level.
    // Start from the ellipsoid through the local target and refine below.
    const level=1+h/surfaceRadius(r.y/r.length());
    t=intercept(r,d,R*level,POLAR*level);
    if(t==null)t=intercept(r,d,R+h,POLAR+h);
    if(t==null)return null;
  }
  const p=new V(),offset=1/POLAR**2-1/R**2;
  for(let i=0;i<5;i++){
    p.copy(r).addScaledVector(d,t);
    const n=p.length(),y=p.y/n,rad=surfaceRadius(y),dh=n-rad-h;
    if(Math.abs(dh)<1e-8)return t>.0001?t:null;
    const v=p.dot(d)/n,slope=v+rad**3*offset*y*(d.y-v*y)/n;
    if(Math.abs(slope)<1e-9)return null;
    t-=dh/slope;
  }
  return null;
}
// Model layers share the cutaway's ellipsoidal radius. A camera inside
// a layer can see its exit even when pointing away from the origin.
export function layerRange(r,d,k){
  if(!(k>0&&k<=1))return null;
  const y=R/POLAR;
  const p=r.clone(),v=d.clone();p.y*=y;v.y*=y;
  const a=v.lengthSq(),b=p.dot(v),c=p.lengthSq()-(k*R)**2;
  const det=b*b-a*c;
  if(det<0)return null;
  const q=-b-Math.sign(b||1)*Math.sqrt(det);
  if(!q)return null;
  const first=q/a,second=c/q;
  const t=Math.min(first>.0001?first:Infinity,second>.0001?second:Infinity);
  return Number.isFinite(t)?t:null;
}
export function referenceAt(pose,time){
  const {r,q}=pose,d=new V(0,0,-1).applyQuaternion(q);
  const height=altitude(r);
  let nearest=Infinity,label='',contact;
  if(pose.section)return {range:R,label:'Schnittebene',contact:new V()};
  if(pose.bounds){
    for(const k of [...pose.bounds,1]){
      const t=layerRange(r,d,k);
      if(t&&t<nearest){nearest=t;label=k===1?'1 bar':'Schichtgrenze im Modell'}
    }
    if(Number.isFinite(nearest))return {range:nearest,label,contact:r.clone().addScaledVector(d,nearest)};
    return {range:100,label:'Freie Bildebene'};
  }
  for(const [h,name] of [[CLOUDS.iceHeight,'0,2 bar'],[0,'1 bar'],[-45.3,'ca. 5 bar'],[-72.7,'10 bar'],[-128.9,'30 bar']]){
    if(h===CLOUDS.iceHeight&&height>=CLOUD_LIMIT)continue;
    if(height< -128.9)continue;
    const t=shellRange(r,d,h);
    if(t&&t<nearest){nearest=t;label=name}
  }
  const shellRangeKm=nearest;
  if(height< -128.9)return {range:100,label:'Freie Bildebene'};
  for(const m of moons){
    const v=r.clone().sub(pose.moons?.[m.i]??moonPosition(m,time));
    const t=intercept(v,d,m.radius);
    if(t&&t<nearest){nearest=t;label=m.name}
  }
  const ring=ringIntercept(r,d);
  if(ring&&ring.range<nearest){nearest=ring.range;label=ring.name}
  if(!Number.isFinite(nearest)){
    nearest=height>=CLOUD_LIMIT?height:height< -128.9?100:10;
    label='Freie Bildebene';
  }else contact=r.clone().addScaledVector(d,nearest);
  return {range:nearest,label,contact,shell:nearest===shellRangeKm};
}

// Use a single calibration for the captured camera, independent of which
// outline is selected. A centred globe spans its apparent diameter, not
// the width of a plane touching its near side. At close range the point
// on the sightline is the relevant reference instead.
export function comparisonScale(pose,target){
  const {r,q}=pose;
  const lunar=pose.moons&&moons.find(m=>m.name===target.label);
  if(target.shell||lunar){
    const radius=lunar?lunar.radius:R;
    const from=lunar?r.clone().sub(pose.moons[lunar.i]):r;
    const d=from.length();
    if(d>radius*1.785&&new V(0,0,1).applyQuaternion(q).dot(from)>.999*d){
      return {range:Math.sqrt(d*d-radius*radius),label:lunar?lunar.name:'Neptuns Äquator',disc:true};
    }
  }
  return {range:target.range,label:target.label,disc:false};
}
export function ruler(kmPerPixel,pixels){
  const width=pixels*kmPerPixel;
  const power=10**Math.floor(Math.log10(Math.max(1.e-10,width)));
  return (width>=power*5?5:width>=power*2?2:1)*power;
}
