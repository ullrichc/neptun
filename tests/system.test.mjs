import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {R,RAD,modulo} from '../src/physics.js';
import {moons,ellipse,eccentric,moonPosition,moonWaypoint,obscured} from '../src/moons.js';
import {EARTH,diameterScale,planeXY} from '../src/size.js';

const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
test('Alle 16 Monde haben gültige Bahnelemente und liegen außerhalb Neptuns',()=>{
  assert.equal(moons.length,16);
  assert.equal(new Set(moons.map(m=>m.name)).size,16);
  for(const [j,m] of moons.entries()){
    assert.equal(m.i,j);if(j>0)assert.ok(m.a>moons[j-1].a);
    assert.ok(m.e>=0&&m.e<1&&m.radius>0);
    near(m.x.dot(m.y),0);near(m.x.length(),1);near(m.y.length(),1);
    assert.ok(ellipse(m,0).length()>R+m.radius);
    near(ellipse(m,0).length(),m.a*(1-m.e));
    near(ellipse(m,Math.PI).length(),m.a*(1+m.e));
    const a=moonPosition(m,0),b=moonPosition(m,86400*m.days);
    near(a.distanceTo(b),0,.00001);
    near(moonWaypoint(m,4238).distanceTo(moonPosition(m,4238)),2.39*m.radius);
  }
});
test('Die Keplergleichung gilt auch für Nereids stark exzentrische Bahn',()=>{
  for(const m of moons)for(const t of [-1.5e6,0,482.4,29e6]){
    const E=eccentric(m,t);
    near(E-m.e*Math.sin(E),modulo(m.M*RAD+2*Math.PI*t/(m.days*86400),Math.PI*2),1e-10);
  }
});
test('Triton umläuft Neptun rückläufig, die sieben inneren Monde rechtläufig',()=>{
  for(const m of moons.slice(0,8)){
    const y=moonPosition(m,0).cross(moonPosition(m,80)).y;
    assert.equal(y<0,m.name==='Triton');
  }
});
test('Neptun verdeckt nur Monde hinter der Scheibe',()=>{
  const eye=new V(0,0,40000);
  assert.equal(obscured(eye,new V(0,0,-1e7)),true);
  assert.equal(obscured(eye,new V(0,0,1e7)),false);
  assert.equal(obscured(eye,new V(1e7,0,-100000)),false);
});
test('Erde und Triton behalten den richtigen Maßstab, Karten erhalten die Mittelpunktsentfernung',()=>{
  near(1/diameterScale(EARTH),3.88264,.001);
  near(1/diameterScale(moons[7].radius),18.308,.01);
  const [x,y]=planeXY(0,1,[0,0]);
  near(x,0);near(y,110.57438856);
  const [a,b]=planeXY(90,0,[0,0],true);
  near(a,EARTH);near(b,0);
});
