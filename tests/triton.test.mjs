import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {Flight,plan,encounter,R,OMEGA,CAPACITY,initialVelocity,initialPosition} from '../src/physics.js';
import {triton,moonPosition,moonVelocity,addTides,tritonFrame} from '../src/moons.js';
import {TRITON} from '../src/triton-transfer.js';
import {drift} from '../src/geodesy.js';
const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);

test('Im Ursprung verschwindet die Gezeitenkraft. In Tritons Nähe dominiert der Mond.',()=>{
  const t=1000;
  near(addTides(new V(),t,new V()).length(),0,1e-18);
  const x=moonPosition(triton,t),v=moonVelocity(triton,t);
  const tangent=moonPosition(triton,t+.5).sub(moonPosition(triton,t-.5));
  near(v.distanceTo(tangent),0,1.e-8);
  const p=x.clone().add(new V(2000,0,0));
  const a=addTides(p,t,new V());
  near(a.x,-triton.gm/4e6,2e-8);
  near(encounter(p,v,t).gravity,1000*triton.gm/4e6);
});

test('Tritons Nullmeridian zeigt bei jeder Bahnphase zu Neptun',()=>{
  for(let i=0;i<50;i++){
    const r=moonPosition(triton,i*10500);
    const {x,y,z}=tritonFrame(r);
    near(z.dot(r.normalize()),-1);near(y.dot(z),0);near(y.dot(x),0);
    near(x.clone().cross(y).distanceTo(z),0);
    assert.ok(y.y>0);
  }
});
test('Die Bahn zum Eismond nutzt nur die verfügbare Reserve und passiert die Ringe',()=>{
  const f=new Flight(976);
  f.launch('triton');f.events=[];
  near(f.epoch,TRITON.epoch);
  near(f.r.distanceTo(initialPosition(f.time)),0);
  near(f.v.distanceTo(initialVelocity(f.time)),CAPACITY-f.dv);
  assert.ok(f.dv>0&&f.dv<.3);
  let min=Infinity;
  for(let i=0;i<600;i++){
    f.advance(10);
    if(f.r.length()>40900&&f.r.length()<64100)min=Math.min(min,Math.abs(f.r.y));
  }
  assert.ok(Number.isFinite(min)&&min>390);
  assert.ok(f.manual());
  f.advance(35,{along:-1});
  assert.equal(f.phase,'manual');near(f.dv,0);
});

test('Orbiter und Mond erreichen den gemeinsamen Vorbeiflugpunkt bei verschiedenen Zeitraffern',()=>{
  const a=plan('triton');
  assert.ok(a.closest>1483&&a.closest<1484);
  for(const delta of [27000,137.25,2.14]){
    const f=new Flight();
    f.launch('triton');f.events=[];
    const timeline=[];
    while(!f.meeting&&f.elapsed<120000&&f.phase!=='end'){
      f.advance(delta);
      timeline.push(...f.events.splice(0));
    }
    assert.deepEqual(timeline,['approach','near','flyby']);
    assert.equal(f.phase,'outbound');
    near(f.meeting.t,a.arr,.001);
    near(f.r.distanceTo(a.point),0,.003);
    near(f.meeting.rate,0,.000001);
    near(f.meeting.h,TRITON.closest,.002);
    near(f.meeting.speed,TRITON.relativeSpeed,.00001);
    f.advance(250);
    assert.ok(encounter(f.r,f.v,f.time).h>f.closest+350);
  }
});

test('Ein Zusammenstoß mit Triton beendet einen manuellen Flug',()=>{
  const f=new Flight();
  f.launch('manual');f.events=[];
  f.r=moonPosition(triton,f.time).add(new V(triton.radius+1,0,0));
  f.v=moonVelocity(triton,f.time).add(new V(-1,0,0));
  f.advance(3);
  assert.equal(f.hit,'Triton');
  assert.equal(f.outcome,'impact');
});

test('Die Driftmessung überquert den 180. Meridian und bleibt an den Polen stabil',()=>{
  near(drift(0,179,0,-179).dist,R*Math.PI/90,1e-7);
  near(drift(0,-179,0,179).x,-R*Math.PI/90,1e-7);
  near(drift(90,-129,90,25).dist,0);
  for(const a of [-89,-56,0,24,89]){
    const s=drift(a,17,a+.18,27),e=drift(a+.18,27,a,17);
    near(s.dist,e.dist,1e-7);
    near(Math.hypot(s.x,s.y),e.dist);
    assert.ok(s.x>0);
  }
});
