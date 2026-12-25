import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2,Vector3 as V,Quaternion} from 'three';
import {SUN,R,POLAR,Flight,OMEGA,RAD,geo,place,altitude,advectClouds} from '../src/physics.js';
import {moonPosition,moons} from '../src/moons.js';
import {daylightAt,depart,solarElevation} from '../src/sunlight.js';
import {measure} from '../src/format.js';
import {intercept,referenceAt,ruler,capturePose,shellRange} from '../src/pose.js';
import {bearing,tangentFrame,localCamera,leveled} from '../src/local.js';
import {advanceExplorer} from '../src/observation.js';
import {AirTracks} from '../src/air-tracks.js';

const near=(x,y,d=.000001)=>assert.ok(Math.abs(x-y)<=d,`${x} ≠ ${y} (±${d})`);
const forward=new V(0,0,-1);
const center=new Vector2(.625,.38),lens=new Vector2(2.42,1.53);
const towards=(r,target=new V())=>new Quaternion().setFromUnitVectors(forward,target.clone().sub(r).normalize());
function arrive(route,day=true){
  const flight=new Flight();const wait=depart(flight,route,day);
  flight.events=[];flight.advance(11000);
  return {flight,wait};
}
test('Ankunft auf der Tagseite, mit und ohne Sprung zum gewählten Startfenster',()=>{
  for(const [route,h] of [['pass',800],['orbit',2000]]){
    const {flight:f,wait}=arrive(route);
    const {flight:original,wait:immediate}=arrive(route,false);
    near(immediate,0);near(wait,daylightAt(route));
    assert.ok(wait>0&&wait<20000);
    near(daylightAt(route,wait),wait);
    assert.ok(daylightAt(route,wait+.1)>wait);
    near(altitude(f.r),h,.002);
    assert.ok(solarElevation(f.r)>57);
    assert.ok(solarElevation(original.r)<0);
  }
  near(solarElevation(SUN),90,.00001);
});
test('Der Horizont folgt der örtlichen Vertikalen und 5 hält den Kurs',()=>{
  for(const lat of [-90,-65,.01,43,89.999,90]){
    const r=place(-83,lat,42.7,189);
    const q=tangentFrame(r);
    const up=new V(0,1,0).applyQuaternion(q);
    near(up.dot(r.clone().normalize()),1);
    const sight=q.clone().multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),-.421))
      .multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),-.258))
      .multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),2.61));
    const local=localCamera(r,sight),a=bearing(local);
    near(a.heading,.421/RAD);near(a.pitch,-.258/RAD);near(a.roll,2.61/RAD);
    const b=bearing(leveled(local));
    near(b.pitch,0);near(b.roll,0);near(b.heading,a.heading);
    assert.equal(bearing(new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2)).vertical,true);
  }
});
test('Die Kamera übernimmt Brennweite und Bildmitte ohne die Ausgangswerte zu ändern',()=>{
  const pos=place(107,12.2,24.59,1502),rot=towards(pos);
  const view={pos,rot,lens,center,zoom:1.75};
  const base=capturePose(view);
  assert.notEqual(base.r,pos);assert.deepEqual(base.r,pos);assert.notEqual(base.q,rot);
  assert.notEqual(base.lens,lens);assert.deepEqual(base.lens,lens);
  assert.deepEqual(base.center,center);near(base.zoom,1.75);
});
test('Maßstab schneidet abgeplattete Druckflächen auch über der Kamera',()=>{
  for(const lat of [-89,-43,0,37,74,90]){
    const r=place(-80,lat,42.7),d=r.clone().normalize().negate();
    near(shellRange(r,d,29.7),13,1e-7);
    near(shellRange(r,d,0),42.7,1e-7);
    const point=referenceAt({r,q:towards(r)},0);
    near(point.range,13);near(altitude(point.contact),29.7,1e-7);
    const under=place(-80,lat,13.2),u=under.clone().normalize();
    near(shellRange(under,u,29.7),16.5,1e-7);
    assert.equal(referenceAt({r:under,q:towards(under,under.clone().multiplyScalar(2))},0).label,'0,2 bar');
  }
  near(intercept(new V(0,POLAR+.01,0),new V(0,-1,0),R,POLAR),.01,.0000001);
  assert.equal(intercept(new V(0,0,R+1),new V(1,0,0),R),null);
  const r=place(76,4,800);
  near(referenceAt({r,q:towards(r)},0).range,800);
  const m=moons[7],point=moonPosition(m,0),at=point.clone().addScaledVector(point.clone().normalize(),m.radius+97.7);
  const result=referenceAt({r:at,q:towards(at,point)},0);
  assert.equal(result.label,'Triton');near(result.range,97.7);
  const virtual=referenceAt({r,q:towards(r,r.clone().multiplyScalar(2))},0);
  assert.equal(virtual.contact,undefined);near(virtual.range,800);
  for(const kmPerPx of [.00000001,.00005,.01,55,1e5]){
    const bar=ruler(kmPerPx,154);
    assert.ok(bar/kmPerPx<=154&&bar/kmPerPx>57);
  }
});
test('Wolken und Windpfeile teilen den Zeitraffer, die Rotation und zwei Windprofile',()=>{
  const t=(80.2+5)/360*16.11*3600;
  const r=place(-80.2,12.2,42.7,t);
  const track=new AirTracks(r,t),T=120;
  const state={r:r.clone(),q:new Quaternion(),time:t,rate:T,frame:'planet',dir:new V()};
  // A slow frame still advances one full second of the observation clock.
  advanceExplorer(state,1);
  track.move(state.r,t+T,'planet');
  const from={...geo(r,t),t},to={...geo(state.r,t+T),t:t+T};
  const a=advectClouds(new V(),from,to,.2),b=advectClouds(new V(),from,to,1);
  near(track.sheet.x,a.x);near(a.x,25.08,.015);near(b.x,44.28,.015);
  near(track.offset.x,22.48,.02);near(track.primary.rel.length()*3600,674.3,.4);
  const other=new AirTracks(r,t);other.move(r,t+T,'space');
  near(other.offset.x,track.offset.x-OMEGA*T*Math.hypot(r.x,r.z),.01);
  assert.ok(other.primary.rel.x>2&&track.primary.rel.x<0);
});
