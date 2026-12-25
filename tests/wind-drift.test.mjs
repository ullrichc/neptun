import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3 as V} from 'three';
import {altitude,atmosphere,geo,place,RAD,surfaceRadius,weather} from '../src/physics.js';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {FreeCamera} from '../src/free-camera.js';
import {localCamera} from '../src/local.js';
import {AirTracks} from '../src/air-tracks.js';
import {driftAlongWind,carryCamera,inAir} from '../src/wind-drift.js';
import {advanceExplorer,setReference} from '../src/observation.js';
import {moons} from '../src/moons.js';

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} ≠ ${y} (±${tol})`);
function cameras(lon,lat,h,t=0){
  const c=new AtlasCamera(composition(1883,885));
  c.at(lon,lat,h,t);c.heading=1.27;c.pitch=-.2;c.roll=.4;c.compose();
  const pose={r:c.r,q:c.q,...c.mount},sky={time:t,moons:moons.map((m,i)=>new V(0,0,50000+i*50000))};
  const f=new FreeCamera(pose,c.layout,sky,'wind');
  const classic={q:c.q.clone(),r:c.r.clone(),time:t,dir:new V(),rate:1};
  c.frame='wind';setReference(classic,'wind');
  return {c,f,classic,step:(dt)=>{
    t+=dt;sky.time=t;
    c.step(t,dt,.016);c.compose();
    f.step(t,dt);f.compose();advanceExplorer(classic,dt);
  }};
}
test('Winddrift · 120 Sekunden im Westwind, mit lokaler Luft und schnellerer Wolkenschicht',()=>{
  const {c,f,classic,step}=cameras(-80.2,12.2,42.7);
  const tracks=new AirTracks(c.r,0);
  for(let i=1;i<=120;i++){step(1);tracks.move(c.r,i,'wind')}
  for(const cam of [c,f,classic]){
    near(cam.driftKm,22.4766,.0001);
    near(altitude(cam.r),42.7);near(geo(cam.r,120).lon,-80.253155);
  }
  near(tracks.primary.rel.length(),0);near(tracks.offset.length(),0);
  near(tracks.secondary.rel.x,-.021695);
  near(tracks.sheet.x,25.08-c.driftKm);
  tracks.move(c.r,120,'planet');
  near(tracks.primary.rel.x,-.187305);near(tracks.secondary.rel.x,-.209);
});
test('Ostwind, Westwind, Windstille und beide Pole nutzen das richtige Vorzeichen',()=>{
  for(const [lon,lat,speed] of [[-179.99,0,-.405],[179.99,74,.27],[15,54,0],[24,-90,0],[35,90,0]]){
    const end=driftAlongWind({lon,lat,h:0},0,120);
    const longitude=speed?lon+speed*120/(surfaceRadius(Math.sin(lat*RAD))*Math.cos(lat*RAD)*RAD):lon;
    near(end.lon,((longitude+540)%360)-180);near(end.lat,lat);near(end.h,0);
    near(end.km,Math.abs(speed)*120);assert.ok(!end.boundary);
  }
});
test('Wolkenflug, Freiflug und Referenzkamera folgen auch im Wirbel demselben Luftpaket',()=>{
  for(const [lon,lat,h,t] of [[101.15,0,13.6,0],[-12,-19.35,-72.7,0],[-6,-15,-68,600],[179.8,12,31,31e6]]){
    const {c,f,classic,step}=cameras(lon,lat,h,t);
    const local=localCamera(c.r,c.q);
    step(0);near(c.driftKm,0);
    for(let i=0;i<60;i++)step(2);
    for(const cam of [c,f,classic]){
      near(cam.driftKm,c.driftKm);
      near(cam.r.distanceTo(c.r),0,1e-5);near(cam.q.angleTo(c.q),0);
      near(localCamera(cam.r,cam.q).angleTo(local),0);
    }
    if(lat===0){assert.ok(c.h>14.6&&c.h<14.7);assert.ok(c.lat<-.0007)}
    if(lat===-19.35)assert.ok(c.h< -72.87);
  }
});
test('Böen, Druck und Höhenänderung werden entlang der Bahn neu ausgewertet',()=>{
  const start={lon:101.15,lat:0,h:13.6},whole=driftAlongWind(start,0,120);
  const initial=weather(start.lat,start.lon,atmosphere(start.h).p,0);
  assert.ok(Math.abs(whole.h-start.h-initial.vertical*.12)>.1);
  for(const rate of [.25,5,20,60,120]){
    let s=start,km=0;
    for(let i=0;i<120*10/rate;i++){
      s=driftAlongWind(s,i*rate/10,rate/10);km+=s.km;
    }
    near(km,whole.km,.00001);near(s.h,whole.h,.00001);
    near(s.lat,whole.lat);near(s.lon,whole.lon);
  }
});
test('Pause, Steuern und Bezugssystemwechsel verändern die Windstrecke nicht',()=>{
  const {c,f,classic,step}=cameras(-80,12,43,1357);
  step(120);
  const before=f.r.clone(),q=f.q.clone(),travel=f.driftKm;
  step(0);near(f.r.distanceTo(before),0);near(f.q.angleTo(q),0);
  f.move(.2,1,1,0,0,0,0);assert.ok(f.r.distanceTo(before)>.1);
  near(f.driftKm,travel);
  const parked=geo(f.r,f.sky.time);
  c.frame=f.frame='planet';setReference(classic,'planet');
  step(901);
  near(f.lon,parked.lon);near(f.lat,parked.lat);near(f.h,parked.h);
  for(const camera of [c,f,classic])near(camera.driftKm,travel);
  setReference(classic,'wind');near(classic.driftKm,0);
});
test('Die Drift endet am Rand des Kamerabereichs und erfindet keinen Wind im All oder im Inneren',()=>{
  const {c,f,step}=cameras(-12,-19.35,-84.999);
  step(2);
  assert.equal(c.frame,'planet');near(c.h,-85);
  assert.equal(f.frame,'wind');assert.ok(f.h< -85);
  for(const h of [-129,-2000,470.01,40000]){
    assert.ok(!inAir(h));
    const cam={r:place(15,9,h),q:new Quaternion(),frame:'wind',driftKm:0};
    const point=cam.r.clone();
    carryCamera(cam,0,5);
    assert.equal(cam.frame,'planet');near(cam.r.distanceTo(point),0);near(cam.driftKm,0);
  }
  const cam={r:place(-12,-19.35,-128.8999),q:new Quaternion(),frame:'wind'};
  carryCamera(cam,0,4);near(altitude(cam.r),-128.9);assert.equal(cam.frame,'planet');
  assert.ok(cam.driftKm>0&&cam.driftKm<.05);
  const zoom=cameras(20,25,461);zoom.c.setHeight(700);zoom.step(1);assert.equal(zoom.c.frame,'planet');
});
