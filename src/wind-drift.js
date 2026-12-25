import {CLOUDS} from './cloud-profile.js';
import {CLOUD_LIMIT} from './clouds/model.js';
// A passive point in the same rotating coordinates as advectClouds.
// Wind components are m/s. Integrate longitude and latitude in degrees,
// height above 1 bar and path length in km. Rotation is applied only once,
// when mapping back to the inertial camera. Neither spin nor user input
// contributes to the wind distance.
import {RAD,DEG,clamp,modulo} from './constants.js';
import {atmosphere,geo,place,surfaceRadius,weather} from './physics.js';
import {tangentFrame} from './local.js';

export const inAir=h=>h>=CLOUDS.windFloor&&h<CLOUD_LIMIT;
function derivative(lon,lat,h,t){
  const air=weather(lat,lon,atmosphere(clamp(h,CLOUDS.windFloor,CLOUD_LIMIT)).p,t);
  const angle=lat*RAD,r=surfaceRadius(Math.sin(angle))+h;
  const angular=.001*DEG/r;
  return {lon:air.east*angular/Math.max(1e-10,Math.cos(angle)),
    lat:air.north*angular,h:air.vertical*.001,km:air.speed*.001};
}

export function driftAlongWind(point,t,seconds,floor=CLOUDS.windFloor){
  let {lon,lat,h}=point,km=0;
  // Sample pressure and the moving vortices along the path. Small RK4
  // steps resolve the gusts even during time lapse or a slow frame.
  const count=Math.ceil(Math.abs(seconds)/2),dt=seconds/(count||1);
  for(let i=0;i<count;i++){
    const time=t+i*dt;
    const sample=(v,k)=>derivative(lon+v.lon*k,lat+v.lat*k,h+v.h*k,time+k);
    const a=derivative(lon,lat,h,time),b=sample(a,dt/2),c=sample(b,dt/2),d=sample(c,dt);
    const delta=key=>(a[key]+2*b[key]+2*c[key]+d[key])*dt/6;
    const dh=delta('h'),next=clamp(h+dh,floor,CLOUD_LIMIT);
    const boundary=h+dh<floor||h+dh>=CLOUD_LIMIT;
    const fraction=boundary&&dh?(next-h)/dh:1;
    lon+=fraction*delta('lon');
    lat=clamp(lat+fraction*delta('lat'),-90,90);
    h=next;km+=fraction*Math.abs(delta('km'));
    if(boundary)return {lon:modulo(lon+180,360)-180,lat,h,km,boundary:true};
  }
  return {lon:modulo(lon+180,360)-180,lat,h,km,boundary:false};
}

// Keep the lens, roll and heading relative to the local horizon.
export function carryCamera(camera,t,seconds){
  const {r,q,dir}=camera;
  const start=geo(r,t);
  if(!inAir(start.h)){camera.frame='planet';return}
  if(!seconds)return;
  const next=driftAlongWind(start,t,seconds);
  const previous=tangentFrame(r).invert();
  r.copy(place(next.lon,next.lat,next.h,t+seconds));
  const turn=tangentFrame(r).multiply(previous);
  q.premultiply(turn).normalize();
  dir?.applyQuaternion(turn);
  camera.driftKm=(camera.driftKm??0)+next.km;
  if(next.boundary)camera.frame='planet';
}
