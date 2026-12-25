import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {R, DEG, RAD, OMEGA, STORMS, weather, wind, windVector, place, jet, stormLon, modulo,advectClouds} from '../src/physics.js';

const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
test('Das Windprofil hat die richtige Richtung und folgt der Druckschicht',()=>{
  near(wind(0),-405);near(wind(74),270);near(wind(-74),270);
  near(wind(54),0);near(wind(90),0);near(jet(-54,.01),0);
  near(jet(0,.1),-225);near(jet(0,12),-405);
  const x=place(0,0,0),air=windVector(x,0,'zonal'),still=windVector(x,0,'calm');
  near(still.x,OMEGA*R);near(still.y,0);
  near(air.x,OMEGA*R-.405);
});
test('Musterdrift verschiebt den Wirbel, ohne den Wind doppelt zu zählen',()=>{
  for(const s of STORMS){
    const t=38500,d=modulo(stormLon(s,t)-s.lon+180,360)-180;
    near(d*RAD*R*1000*Math.cos(s.lat*RAD)/t,s.drift);
    const center=weather(s.lat,stormLon(s,t),10,t);
    assert.equal(center.storm.id,s.id);
    near(center.east,jet(s.lat,10),3.1);
    const zonal=weather(s.lat,stormLon(s,t),10,t,'zonal');
    near(zonal.east,jet(s.lat,10));
    assert.equal(zonal.storm,null);
    near(weather(s.lat,stormLon(s,t),10,t,'calm').speed,0);
  }
});
test('Die dunklen Wirbel drehen auf den beiden Halbkugeln gegensinnig',()=>{
  for(const s of STORMS.slice(0,2)){
    const north=s.lat+s.b/R*DEG,south=s.lat-s.b/R*DEG;
    const sign=Math.sign(s.lat);
    near(sign*weather(north,s.lon,10).extra,s.peak,4.4);
    near(-sign*weather(south,s.lon,10).extra,s.peak,4.4);
    assert.ok(sign*weather(s.lat,s.lon+s.a/R*DEG,10).north<0);
  }
});
test('Das Modell bleibt an der Datumsgrenze stetig',()=>{
  const s=STORMS[0],t=(-180-s.lon)*RAD*R*1000*Math.cos(s.lat*RAD)/s.drift;
  near(weather(s.lat,180,1,t).speed,weather(s.lat,-180,1,t).speed);
  near(weather(s.lat,-179,1,t).speed,weather(s.lat,181,1,t).speed);
});
test('Wolken bleiben bei Pause stehen. Die Kamera berücksichtigt Wind und Datumsgrenze.',()=>{
  const a={lat:0,lon:179.9999,h:0,t:0};
  const start=new V(19,0,-41);
  const same=advectClouds(start.clone(),a,a);
  assert.ok(same.equals(start));
  const b={...a,t:1,lon:-179.9999};
  const moved=advectClouds(start.clone(),a,b);
  near(moved.x-start.x,.405+R*RAD*.0002);
  const riding={...a,t:1,lon:a.lon-.405/R*DEG};
  near(advectClouds(start.clone(),a,riding).x,start.x,1e-8);
});
