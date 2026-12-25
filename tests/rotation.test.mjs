import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Vector4,Quaternion} from 'three';
import {NORTH,RAD,OMEGA} from '../src/constants.js';
import {geo,place,STORMS,stormLon,altitude} from '../src/physics.js';
import {advanceExplorer,defaultFrame,setReference,Tracks,Observation,inheritObservation,flightDirection} from '../src/observation.js';
import {DAY,RING_LENGTH,longitudeAt,vortexPhase,setStormUniforms} from '../src/cloud-motion.js';
import {moons,moonPosition} from '../src/moons.js';
const near=(x,y,d=.000001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
function explorer(lat,h){
 const r=place(-18,lat,h,1100);
 return {r,q:new Quaternion().setFromAxisAngle(NORTH,.6),time:1100,dir:new Vector3(),rate:1200,frame:defaultFrame(null,r),anchor:null};
}
test('T hält Pose und Höhe beim Wechsel. Beide Bezugssysteme gelten auf jeder Höhe.',()=>{
 for(const lat of [-90,-65,0,45,89.999])for(const h of [-6800,-100,85,470,14000,230000]){
  const e=explorer(lat,h);
  const old=e.r.clone(),att=e.q.clone();
  setReference(e,'space');
  advanceExplorer(e,DAY/4/e.rate);
  near(e.r.distanceTo(old),0);near(e.q.angleTo(att),0);near(altitude(e.r),h);
  near(geo(e.r,e.time).lon,-108);
  setReference(e,'planet');
  near(e.r.distanceTo(old),0);near(e.q.angleTo(att),0);
  for(let i=0;i<1000;i++)advanceExplorer(e,DAY/4/e.rate/1000);
  near(geo(e.r,e.time).lon,-108);near(altitude(e.r),h);
  near(e.q.angleTo(att),Math.PI/2);near(e.r.distanceTo(old.applyAxisAngle(NORTH,Math.PI/2)),0);
  e.rate=0; advanceExplorer(e,1e4);
  near(e.r.distanceTo(old),0);
 }
});
test('Zielrahmen folgt Mond oder Wirbel. Im Raum lösen sich alle Anker.',()=>{
 for(const target of ['storm','m:7','m:15']){
  const e=explorer(0,2000);e.anchor=target;e.frame=defaultFrame(target,e.r);
  const point=()=>target==='storm'?place(stormLon(STORMS[0],e.time),STORMS[0].lat,4500,e.time):moonPosition(moons[+target.slice(2)],e.time);
  e.r=point();
  advanceExplorer(e,.743);
  near(e.r.distanceTo(point()),0);
  const last=e.r.clone();setReference(e,'space');advanceExplorer(e,100);
  near(e.r.distanceTo(last),0);
 }
});
test('Wolken ziehen am mitrotierenden Gradnetz vorbei. Hochwolken und Tiefe trennen sich.',()=>{
 const t=new Tracks(place(0,0,0),0);
 t.time=3600;
 const deg=p=>geo(t.tracer(p),3600).lon;
 near(deg(1)*RING_LENGTH/360/3600,-405);
 near(deg(.2)*RING_LENGTH/360/3600,-245);
 near((deg(.2)-deg(1))*RING_LENGTH/360/1000,576);
 for(const p of [.2,1])near(deg(p),longitudeAt(0,0,p,3600));
 const obs=new Observation(123);obs.tick(4.5);
 const pos=obs.coords;obs.setCamera('planet');near(obs.coords.distanceTo(pos),0);
 const start=geo(pos,obs.time);obs.tick(5);
 near(geo(obs.coords,obs.time).lon,start.lon);
 assert.ok(vortexPhase(STORMS[0],DAY)<0);
});
test('Das Bild erhält den gleichen Wolkenversatz und die gleiche Wirbeldrift wie die Physik',()=>{
 const fake={tiles:{value:STORMS.map(()=>({set(...v){this.coords=v}}))},eddies:{value:STORMS.map(()=>new Vector4())},flow:{value:new Vector3()}};
 for(const t of [0,1,35999,36000,36001,DAY,7*DAY]){
  setStormUniforms(fake,t);
  const {x:phase,y:center,z:scale}=fake.flow.value;
  near(phase,t/36000%1);
  near(phase*scale*RING_LENGTH,t%36000);
  near(center,(Math.floor(t/36000)*.321789)%1);
  STORMS.forEach((s,j)=>{
   near((fake.tiles.value[j].coords[0]-.5)*360,stormLon(s,t));
   const values=fake.eddies.value[j];
   near(values.x,s.a);near(values.y,s.b);
   near(values.z,Math.sign(OMEGA*s.lat)*s.peak*Math.exp(.5));
   near(values.w,vortexPhase(s,t));
  });
 }
 near(OMEGA*DAY/RAD,360);
});
import {ADAMS,ARC_RATE,arcs,ringPoint,ringIntercept,projectedSun} from '../src/rings.js';
import {SUN,R,POLAR} from '../src/constants.js';
test('Adams-Ring · Kamera folgt dem Bogen und trifft die Ringebene im richtigen Abstand',()=>{
 const t=255000,anchor='rings',r=ringPoint(t,2,76400,13200),q=new Quaternion();
 const e={r,q,time:t,dir:new Vector3(),rate:120,frame:defaultFrame(anchor,r),anchor};
 assert.equal(e.frame,'target');
 near(ARC_RATE/RAD*86400,820.11178);
 near(arcs[0].offset,-8);
 const target=ringPoint(t,2),ray=target.clone().sub(r).normalize();
 near(target.length(),ADAMS);
 const hit=ringIntercept(r,ray);
 assert.equal(hit.name,'Adams');near(hit.range,target.distanceTo(r));
 assert.equal(ringIntercept(r,ray.clone().negate()),undefined);
 for(let i=0;i<60;i++)advanceExplorer(e,.05);
 near(e.r.distanceTo(ringPoint(e.time,2,76400,13200)),0);
 near(e.r.clone().addScaledVector(ray.applyQuaternion(e.q),hit.range).distanceTo(ringPoint(e.time,2)),0);
});
test('Die Bahnkarte projiziert die Tagseite auf Neptuns abgeplattetes Ellipsoid',()=>{
 const k=POLAR/R;
 for(const tilt of [0,.5,1.04]){
  const sun=projectedSun(SUN,tilt,k);
  near(sun.length(),1);
  for(const a of [-2,-1,.4,.85]){
   const p=new Vector3(Math.sin(a),0,Math.cos(a));
   const u=Math.cos(tilt),v=Math.sin(tilt),l=Math.hypot(u,k*v);
   const proj=new Vector3(p.x,p.z*u/l,p.z*k*v/l);
   near(proj.length(),1);
   const expected=p.dot(SUN)/Math.hypot(SUN.x,SUN.y/k,SUN.z);
   near(sun.dot(proj),expected);
  }
 }
});

test('G übernimmt Uhr, Bezugssystem, Gradnetz und laufende Windspuren aus der Rotationsansicht.',()=>{
  for(const [camera,frame] of [['planet','planet'],['space','space'],['vortex','target']]){
    for(const paused of [true,false]){
      const w=new Observation(9735.5);
      w.setCamera(camera);w.warp=240;w.rotate(.25,-.2);w.tracers=true;
      w.tick(18);w.paused=paused;
      const e=explorer(0,2000);e.r=w.coords;e.time=w.time;
      inheritObservation(e,w);
      assert.equal(e.grid,w.grid);assert.equal(e.rate,paused?0:w.warp);
      assert.equal(e.frame,frame);near(e.prime,w.prime);
      for(const dt of [.13,1.3,1.01]){
        w.tick(dt);advanceExplorer(e,dt);e.tracks.time=e.time;
        near(e.time,w.time);near(e.r.distanceTo(w.coords),0);
        for(const p of [.2,1])near(e.tracks.tracer(p).distanceTo(w.tracer(p)),0);
      }
    }
  }
});
test('E und Q ändern die Höhe auch bei senkrechtem Blick und gedrehter Kamera.',()=>{
  for(const lat of [-90,-47,0,12.2,90])for(const offset of [0,.5,2.1,Math.PI]){
    const e=explorer(lat,42.7),up=e.r.clone().normalize();
    e.q.setFromUnitVectors(new Vector3(0,0,1),up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),offset));
    near(flightDirection(e,{z:1}).dot(up),-1);
    near(flightDirection(e,{x:1}).dot(up),0);
    near(flightDirection(e,{x:1,y:1}).length(),1);
    for(const y of [-1,1]){
      const dir=flightDirection(e,{y});
      near(dir.dot(up),y);near(altitude(e.r.clone().add(dir)),42.7+y);
    }
    near(flightDirection(e,{y:1,z:1}).length(),0);
  }
  const e=explorer(12.2,42.7);
  const deckUp=new Vector3(.3,.4,-.7).normalize();
  near(flightDirection(e,{y:-1},deckUp).dot(deckUp),-1);
  e.anchor='m:7';e.r=moonPosition(moons[7],e.time).addScaledVector(NORTH,1800);
  near(flightDirection(e,{y:1}).dot(NORTH),1);
});
