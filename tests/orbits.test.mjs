import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from 'three';
import {R,POLAR,GM,HOME,RATE,PROFILE,OMEGA,CAPACITY,Flight,initialPosition,initialVelocity,
  step,altitude,place,geo,injection,circular,convective,plan,gravity,potential,
  atmosphere,altAtPressure,elements,modulo} from '../src/physics.js';
import {forecast} from '../src/forecast.js';

function near(a,b,tol=1.e-7){
  assert.ok(Math.abs(a-b)<tol,`${a} weicht um ${Math.abs(a-b)} von ${b} ab, Toleranz ${tol}`);
}
function fly(route,epoch,dt,until='end'){
  const f=new Flight(epoch);
  f.launch(route);f.events.length=0;
  const events=[];
  while(f.phase!==until&&f.elapsed<12000&&f.phase!=='end'){
    f.advance(dt);
    for(const ev of f.events.splice(0)){
      events.push({ev,t:f.time,h:altitude(f.r),...f.reading});
    }
  }
  assert.equal(f.phase,until);
  return {f,events};
}

test('Geozentrische Breite und Länge bleiben auf dem rotierenden Ellipsoid umkehrbar',()=>{
  near(place(70,0,0).length(),R);
  near(place(-2,90,0).length(),POLAR);
  for(const time of [0,3041,233444.7])for(const lat of [-89,-75,-12,0,17,89])for(const lon of [-179.999,-104,1,160,181]){
    const x=place(lon,lat,-34.5,time);
    const g=geo(x,time);
    near(g.lon,modulo(lon+180,360)-180);near(g.h,-34.5);near(g.lat,lat);
  }
});
test('Die Beschleunigung folgt dem negativen Gradienten des Potenzials mit J₂ und J₄',()=>{
  for(const lat of [0,28,-64,89.8]){
    const p=place(25,lat,4500);
    const a=gravity(p);
    for(let i=0;i<3;i++){
      const delta=new V().setComponent(i,.1);
      const grad=(potential(p.clone().add(delta))-potential(p.clone().sub(delta)))/.2;
      near(-grad,a.getComponent(i),1.e-10);
    }
  }
});
test('Die Bahn im isolierten Schwerefeld schließt sich nach zehn Umläufen innerhalb von einem Meter',()=>{
  const r=initialPosition(0),v=initialVelocity(0),e0=.5*v.lengthSq()+potential(r);
  const moment=new V().crossVectors(r,v);
  const dt=10*2*Math.PI/(RATE*12000);
  for(let i=0;i<12000;i++)step(r,v,dt);
  near(r.distanceTo(initialPosition(0)),0,.001);near(v.distanceTo(initialVelocity(0)),0,.000001);
  near(e0,.5*v.lengthSq()+potential(r),2.e-8);
  near(moment.y,new V().crossVectors(r,v).y,.00001);
});
test('Die RK4-Schritte nähern sich der Kreisbahn mit vierter Ordnung',()=>{
  const miss=n=>{
    const r=initialPosition(0),v=initialVelocity(0);
    for(let i=0;i<n;i++)step(r,v,Math.PI/(RATE*n));
    return r.distanceTo(initialPosition(Math.PI/RATE));
  };
  const error1=miss(160),error2=miss(320);
  assert.ok(error1/error2>14&&error1/error2<19);
});
test('Gezeitenkorrektur trifft die geplante Kreisbahn zum tatsächlichen Startzeitpunkt',()=>{
  const release=2500,m=plan('orbit',release);
  const {f,events}=fly('orbit',release,733,'circle');
  near(m.point.length()-R,2000,.001);
  near(m.point.distanceTo(f.r),0,.0002);
  near(m.arr,f.elapsed,.00001);near(m.arr,7219.60,.05);
  near(f.v.length(),circular(R+2000),1e-8);
  near(f.r.dot(f.v),0,1e-7);
  near(f.dv,CAPACITY-m.dv,1.e-8);
  assert.equal(events[0].ev,'orbit');
  const r0=f.r.clone(),period=2*Math.PI*f.r.length()/f.v.length();
  f.advance(period);
  // Die Gezeiten wirken nach dem Einschuss weiter. Der Bahnschluss ist nicht exakt.
  near(f.r.distanceTo(r0),0,.08);near(altitude(f.r),2000,.005);
});
test('Die Vorbeiflugbahn sinkt bis 800 km und steigt wieder an',()=>{
  const f=new Flight(1500);
  f.launch('pass');
  near(elements(f.r,f.v).low,800,.05);
  f.events.length=0;f.advance(6600);
  near(f.low,800,.0001);
  assert.equal(f.phase,'climb');assert.deepEqual(f.events,['pass']);
  f.events.length=0;f.advance(1200);
  assert.ok(altitude(f.r)>f.low+1000);
  assert.ok(f.r.dot(f.v)>0);
});
test('Manuelle Bremsung ändert die Vorschau, die Vorschau verändert kein Fahrzeug',()=>{
  const f=new Flight();
  f.launch('manual');f.events=[];
  near(elements(f.r,f.v).low,HOME-R);
  near(f.fuel,100);
  f.advance(105,{along:-1});
  assert.ok(f.fuel<100&&f.fuel>0);
  const r=f.r.clone(),v=f.v.clone(),t=f.elapsed;
  const path=forecast(f);
  assert.ok(path.low<4000&&path.low>1700);
  assert.equal(f.elapsed,t);assert.ok(r.equals(f.r));assert.ok(v.equals(f.v));
  f.advance(105,{along:-1});
  assert.ok(forecast(f).low<=600);
  f.advance(7800);
  assert.equal(f.outcome,'lost');
});
test('Schub verbraucht genau die verfügbare Reserve, auch diagonal und im Feinmodus',()=>{
  const f=new Flight(45);f.launch('manual');f.events=[];
  f.advance(5,{normal:1,up:.8,fine:true});
  near(f.dv,CAPACITY-.005);
  f.advance(1000,{along:1,up:1});
  near(f.dv,0);near(f.fuel,0);assert.deepEqual(f.events,['empty']);
  const reserve=f.fuel;f.events.length=0;f.advance(2,{along:1});
  near(f.thrust,0);near(f.fuel,reserve);
});
test('Druck und Höhe sind monoton und umkehrbar, g, T, Dichte und Druck konsistent',()=>{
  for(let i=0;i<PROFILE.length;i++){
    const [z,p,t,m]=PROFILE[i];
    near(altAtPressure(p),z);
    const a=atmosphere(z);
    near(a.p,p);near(a.T,t);
    near(a.rho*8314.462618*a.T/a.M,1e5*a.p,.000001);
    if(!i)continue;
    const [h,q,u,l]=PROFILE[i-1];
    const g=gravity(place(0,0,(h+z)*.5)).length()*1000-OMEGA**2*1000*(R+(h+z)*.5);
    const hypso=-(z-h)*1e3*(m+l)*g/(8314.462618*(t+u));
    assert.ok(z>h&&p<q);
    near(hypso/Math.log(p/q),1,.018);
    near(altAtPressure(atmosphere((h+z)*.5).p),(h+z)*.5);
  }
  near(atmosphere(0).T,72);near(atmosphere(0).p,1);
  assert.equal(atmosphere(3500).rho,0);assert.equal(atmosphere(-130).T,null);
  assert.ok(GM/R**2>.011);
});
test('Konvektiver Wärmestrom ist in MW/m² skaliert und am Übergang stetig',()=>{
  near(convective(.001,17000),19.25477452);
  near(convective(.001,6999.999),convective(.001,7000.001),.00001);
  assert.equal(convective(.01,0),0);assert.equal(convective(0,17422),0);
});
