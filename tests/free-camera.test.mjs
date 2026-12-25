import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Vector3 as V} from 'three';
import {Sky} from '../src/ephemeris.js';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {FreeCamera} from '../src/free-camera.js';
import {NORTH,OMEGA,geo,place} from '../src/physics.js';
import {localCamera} from '../src/local.js';
import {moons} from '../src/moons.js';

const bytes=file(new URL('../assets/horizons.bin',import.meta.url));
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} ≠ ${y}`);
const axis=(q,x,y,z)=>new V(x,y,z).applyQuaternion(q);
const pose=c=>({r:c.r,q:c.q,...c.mount});
function setup(scene='planet',i=7,t=0,w=1366,h=768){
  const sky=new Sky(bytes),layout=composition(w,h),c=new AtlasCamera(layout);
  sky.set(t);c.time=t;
  if(scene==='air')c.at(-.4,-16.9,64.13,t);
  else if(scene!=='planet')c.orbit(scene,i,i===7);
  c.compose(sky);
  const free=new FreeCamera(pose(c),layout,sky,c.frame,scene==='moon'?i:null);
  return {c,sky,layout,free};
}

test('Der Freiflug übernimmt Position, Ausrichtung, Bildwinkel und Bildmitte der 3D-Ansichten',()=>{
  for(const [w,h] of [[390,844],[1883,885],[3440,1440]]){
    for(const scene of ['planet','air','sky','rings','arcs','moon','orbits']){
      const {c,free:f}=setup(scene,scene==='orbits'?2:7,54321,w,h);
      f.compose();
      near(f.r.distanceTo(c.r),0);near(f.q.angleTo(c.q),0);
      near(f.mount.center.distanceTo(c.mount.center),0);near(f.mount.lens.distanceTo(c.mount.lens),0);
      f.turn(.54,-.54,.35);f.move(.1,1,1,0,0,0,0);
      assert.ok(f.q.angleTo(c.q)>.1&&f.r.distanceTo(c.r)>.01);
    }
  }
});
test('Mit Neptun bleibt der lokale Blick stehen. Im Raum bleiben Position und Orientierung fest',()=>{
  const {free:f,sky}=setup('air',7,0);
  const first=geo(f.r,0),old=localCamera(f.r,f.q);
  sky.set(13456);f.step(sky.time,13456);
  near(f.lat,first.lat);near(f.lon,first.lon);near(f.h,first.h);
  near(localCamera(f.r,f.q).angleTo(old),0);
  const r=f.r.clone(),q=f.q.clone();
  f.frame='space';f.step(sky.time,0);near(f.r.distanceTo(r),0);near(f.q.angleTo(q),0);
  sky.set(23456);f.step(sky.time,10000);
  near(f.r.distanceTo(r),0);near(f.q.angleTo(q),0);
  f.frame='planet';f.step(sky.time,0);near(f.r.distanceTo(r),0);near(f.q.angleTo(q),0);
  sky.set(23459);f.step(sky.time,3);
  near(f.r.distanceTo(r.applyAxisAngle(NORTH,3*OMEGA)),0);
});
test('Nah am Mond kann der Freiflug mit dem Mond mitfliegen oder in den Raum wechseln',()=>{
  for(const m of moons){
    const {free:f,sky}=setup('moon',m.i);
    const offset=f.r.clone().sub(sky.moons[m.i]);
    sky.set(600);f.step(600,600);
    near(f.r.clone().sub(sky.moons[m.i]).distanceTo(offset),0);
    f.frame='space';const p=f.r.clone();sky.set(6100);f.step(6100,5500);near(f.r.distanceTo(p),0);
    f.frame='moon';f.step(6100,0);near(f.r.distanceTo(p),0);
    f.aim();near(axis(f.q,0,0,-1).angleTo(f.target.clone().sub(f.r)),0);
    near(f.range,f.r.distanceTo(f.target)-m.radius);
    f.level();
    near(axis(f.q,0,1,0).angleTo(f.r.clone().sub(f.target)),0);
  }
});
test('Alle drei Achsen funktionieren auch bei senkrechtem Blick und pausierter Zeit',()=>{
  for(const [x,y,z] of [[1,0,0],[0,1,0],[0,0,1],[0,0,-1],[0,-1,0],[-1,0,0]]){
    const {free:f}=setup(),r=f.r.clone(),q=f.q.clone();
    f.move(.08,x,y,z,0,0,0);
    assert.ok(f.r.distanceTo(r)>100);near(f.q.angleTo(q),0);
    near(f.r.clone().sub(r).angleTo(axis(q,x,y,-z)),0);
    const r2=f.r.clone();f.move(.1,0,0,0,1,-1,1);
    near(f.r.distanceTo(r2),0);assert.ok(f.q.angleTo(q)>.1);
    f.turn(Math.PI*1.7,-6.8,Math.PI);f.level();
    near(axis(f.q,0,1,0).angleTo(f.r),0);
    near(axis(f.q,0,0,-1).dot(f.r),0);
  }
});
test('Mausrad bewegt die Kamera durch den Raum. Weitwinkel und Anpeilen versetzen sie nicht',()=>{
  const {free:f}=setup('rings'),r=f.r.clone(),q=f.q.clone(),lens=f.mount.lens.clone();
  f.approach(1.82);
  for(let i=0;i<80;i++)f.move(1/60,0,0,0,0,0,0);
  near(f.r.clone().sub(r).angleTo(axis(q,0,0,-1)),0);
  near(f.mount.lens.distanceTo(lens),0);
  const p=f.r.clone();f.wide();
  for(const id of [-2,-1,0,3,7,15]){
    f.aim(id);near(f.r.distanceTo(p),0);
    near(axis(f.q,0,0,-1).angleTo(f.target.clone().sub(f.r)),0);
  }
});
test('Der Freiflug überquert die Wolken und die Grenze zum Innenmodell in beiden Richtungen',()=>{
  const {free:f}=setup('air');
  f.r.copy(place(17,-4,600,0));f.aim(-1);f.update();
  assert.equal(f.zone,'space');
  const zones=new Set();
  for(let j=0;j<800&&!f.inside;j++){f.move(.05,0,0,1,0,0,0,4);zones.add(f.zone)}
  assert.deepEqual([...zones],['space','air','inside']);assert.ok(f.h>-140);
  for(let j=0;j<800&&f.h<600;j++)f.move(.05,0,0,-1,0,0,0,4);
  assert.equal(f.zone,'space');near(f.lat,-4);near(f.lon,17);
});
