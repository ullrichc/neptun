import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {Journey,isRoute,flybyMoon} from '../src/journey.js';
import {Sky} from '../src/ephemeris.js';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {R,ROUTES,SUN,Flight,altitude} from '../src/physics.js';
import * as system from '../src/moons.js';

const sky=new Sky(readFileSync(new URL('../assets/horizons.bin',import.meta.url)));
system.installMoonTracks?.(sky.rows);
const moon=flybyMoon.name.toLowerCase();
const aim=t=>{sky.set(t);SUN.copy(sky.planets[0]).normalize()};
const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,`${x} vs ${y} (±${d})`);
function at(j,t){aim(t);return j.seek(t)}
function begin(id,t=0){aim(t);return new Journey(id,t)}
test('Die beiden Flugarten und der Mondvorbeiflug lassen sich direkt wählen',()=>{
  assert.deepEqual(Object.keys(ROUTES).sort(),[moon,'orbit','pass'].sort());
  for(const id of Object.keys(ROUTES))assert.ok(isRoute(id));
  for(const id of ['manual','probe','cabin','dock','constructor',null]){
    assert.equal(isRoute(id),false);assert.throws(()=>new Journey(id));
  }
  assert.throws(()=>new Flight().launch('probe'));
});
test('Der Vorbeiflug zeigt die Tagseite und erreicht 800 km. Die Reihenfolge der Zeitsprünge spielt keine Rolle.',()=>{
  for(const epoch of [0,25212000]){
    const j=begin('pass',epoch);
    assert.ok(j.start<j.turn&&j.turn<j.end);
    const start=j.alt;
    for(let i=0;i<=40;i++){
      at(j,j.start+i*(j.end-j.start)/40);assert.ok(j.light>3.9);
      assert.ok(j.alt>799.98);assert.ok(Number.isFinite(j.speed));
    }
    const finish=j.alt;
    assert.ok(start>3000&&finish>1500);
    at(j,j.turn);near(j.alt,800,.01);
    assert.equal(j.phase,'closest');
    const r=j.r.clone(),v=j.v.clone();
    const t=j.turn+139.34;
    at(j,t);
    const p=j.r.clone();
    j.seek(j.start-10);assert.equal(j.time,j.start);
    j.seek(j.end+10);assert.equal(j.time,j.end);
    j.seek(t);near(j.r.distanceTo(p),0,1e-10);
    at(j,j.turn);near(j.r.distanceTo(r),0,1e-10);near(j.v.distanceTo(v),0,1e-10);
    const replay=new Journey('pass',t,j.epoch);at(replay,t);
    near(replay.r.distanceTo(p),0,1e-7);
  }
});
test('Der tiefe Orbit folgt der berechneten Bahn auf der Tag- und Nachtseite',()=>{
  const j=begin('orbit');
  at(j,j.turn-.02);const approach=j.speed;
  at(j,j.turn);const r=j.r.clone();
  assert.ok(j.speed<approach);assert.equal(j.phase,'circle');near(j.alt,2000,.004);
  assert.ok(j.light>14);
  at(j,(j.turn+j.end)/2);assert.ok(j.light<0);
  at(j,j.end);assert.equal(j.phase,'end');assert.ok(j.light>14);
  near(j.alt,2000,.04);near(j.r.distanceTo(r),0,.4);
});
test('Drehen und Zoomen verändern nur den Blick. Der Horizont bleibt beim Neustart waagerecht.',()=>{
  const j=begin('pass');
  at(j,j.turn);
  for(const [w,h] of [[1440,820],[390,844]]){
    const c=new AtlasCamera(composition(w,h));c.scene='journey';j.compose(c,sky);
    near(altitude(c.r),j.alt);
    const q=c.q.clone(),lens=c.mount.lens.clone();
    const right=new Vector3(1,0,0).applyQuaternion(q);
    near(right.dot(c.r.clone().normalize()),0);
    c.turn=.7;c.roll=.4;c.pitch=-.2;c.zoom=2;j.compose(c,sky);
    assert.ok(c.q.angleTo(q)>.5);near(c.mount.lens.y,lens.y/2);near(c.r.distanceTo(j.r),0);
    c.turn=c.roll=c.pitch=0;c.zoom=1;j.compose(c,sky);near(c.q.angleTo(q),0);
  }
});
test('Der Mondvorbeiflug nutzt den Mond als Bezugspunkt für Höhe, Tempo und Blick',()=>{
  const j=begin(moon),c=new AtlasCamera(composition(1200,850));c.scene='journey';
  near(j.turn-j.start,900,1);near(j.end-j.turn,900,1);
  at(j,j.turn);assert.ok(j.light>45);
  near(j.alt,moon==='titania'?1589.28:1483.05,.05);
  j.compose(c,sky);const d=sky.moons[j.moon.i].clone().sub(c.r);
  near(d.length()-j.moon.radius,j.alt);near(new Vector3(0,0,-1).applyQuaternion(c.q).dot(d.normalize()),1);
  assert.ok(j.speed>4&&j.speed<7);
});
