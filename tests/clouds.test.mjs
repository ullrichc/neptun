import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {Vector2,Vector3,Quaternion} from 'three';
import {CloudPacing} from '../src/cloud-pacing.js';
import {Labels} from '../src/atlas-draw.js';
import {R,RAD,advectClouds} from '../src/physics.js';

// Use the same GLSL source as the browser. The fake renderer below records
// the passes, while optical stability is measured separately in real WebGL.
const hooks=registerHooks({load(url,ctx,next){
  if(!url.endsWith('.glsl'))return next(url,ctx);
  const source='export default '+JSON.stringify(readFileSync(new URL(url),'utf8'));
  return {format:'module',shortCircuit:true,source};
}});
const {AirResolve}=await import('../src/air-resolve.js');
hooks.deregister();
const screen=1920*1080;
function run(p,n,interval,area=screen){
  for(let i=0;i<n;i++)p.sample(typeof interval==='function'?interval(i):interval,area);
}
test('Anhaltend langsame Bilder senken die Last auch bei 24, 30 und 40 Bildern/s',()=>{
  for(const fps of [3,20,24,30,40]){
    const p=new CloudPacing(),start=p.pixels;
    run(p,35,1000/fps);
    assert.ok(p.pixels<start,'fps '+fps);
    run(p,800,1000/fps);
    const floor=p.pixels;
    assert.ok(floor>0&&floor<start);
    run(p,240,1000/fps);assert.equal(p.pixels,floor);
  }
  const p=new CloudPacing(),start=p.pixels;
  run(p,9,1000/30);
  assert.ok(p.pixels<start);
});
test('Die Automatik verkraftet Ausreißer, Pausen, Tabwechsel und schwankende Bildzeiten',()=>{
  const p=new CloudPacing(),start=p.pixels;
  run(p,95,i=>i%30===7?176:1000/60);
  assert.equal(p.pixels,start);
  for(const ms of [0,10000,-1,NaN])run(p,80,ms);
  run(p,300,i=>i%12===2?1000/30:1000/60);
  assert.equal(p.pixels,start);
});
test('Erst nach stabilen Bildern steigt die Auflösung und ein Fehlversuch verlängert die Wartezeit',()=>{
  const p=new CloudPacing(),start=p.pixels;
  run(p,124,1000/60);assert.equal(p.pixels,start);
  p.sample(1000/60,screen);assert.ok(p.pixels>start);
  run(p,9,1000/30);assert.equal(p.pixels,start);
  run(p,1200,1000/60);assert.equal(p.pixels,start);
  run(p,130,1000/60);assert.ok(p.pixels>start);
});
test('Kleine Ansichten, Schnell und Hohe Qualität halten ihre Auflösungsgrenzen ein',()=>{
  const p=new CloudPacing(),start=p.pixels;
  run(p,500,1000/60,320*520);assert.equal(p.pixels,start);
  run(p,9,1000/30,320*520);assert.ok(p.pixels<320*520);
  p.select('low');const fast=p.pixels;
  run(p,500,1000/90);assert.equal(p.pixels,fast);assert.ok(fast<start);
  run(p,60,55);assert.ok(p.pixels<fast);
  p.select('high');const high=p.pixels;
  run(p,200,70);assert.equal(p.pixels,high);assert.ok(high>screen);
  p.select('auto');assert.equal(p.pixels,start);
});
test('Beide Wolkenschichten driften bei gleicher Modellzeit unabhängig von der Bildrate',()=>{
  const g={lat:14.7,lon:10.9,h:42.7,t:0};
  function advect(fps,pressure){
    let prev=g;const at=new Vector3(0,g.h,0);
    for(let i=1;i<=fps*15;i++){
      const now={...g,t:5*i/fps};
      advectClouds(at,prev,now,pressure);prev=now;
    }
    return at;
  }
  for(const p of [.2,1]){
    const slow=advect(20,p),fast=advect(60,p);
    assert.ok(slow.x>8);
    assert.ok(slow.distanceTo(fast)<1e-5);
  }
  assert.ok(advect(60,.2).distanceTo(advect(60,1))>.01);
});
function mockView(){
  const s=new AirResolve(),camera=new Quaternion(),scene={},calls=[];
  const uniform=value=>({value});
  const sky={
    lampPower:uniform(0),rayScale:uniform(new Vector2()),rayPitch:uniform(0),center:uniform(new Vector2(.53,.5)),
    lens:uniform(new Vector2(1.7,1.2)),height:uniform(42.7),heat:uniform(0),
    colorTune:uniform(new Vector3(0,1,1)),here:uniform(new Vector3(0,1,0)),sun:uniform(new Vector3(.5,.8,.2))
  };
  const renderer={getPixelRatio:()=>1,domElement:{width:1600,height:900},
    setRenderTarget(){},render(pass){
      if(pass===scene)assert.ok(sky.center.value.equals(s.u.principal.value),'Die Abtastung darf die Blickrichtung nicht verschieben');
      calls.push(pass);
    }};
  const v={w:1600,h:900,quality:'auto',aspect:16/9,cloudInterval:0,cloudPoint:{lat:0,lon:0,h:42.7,t:0},renderer,lens:sky.lens.value,u:sky};
  return {s,camera,sky,v,draw(){
    calls.length=0;s.draw(v,scene,sky,camera);return calls.slice();
  }};
}
test('Pause hält genau das letzte Bild. Schwenken, Zoom, Licht und Farben wirken weiterhin sofort',()=>{
  const {s,camera,sky,v,draw}=mockView();
  v.cloudInterval=16.67;
  draw();v.cloudPoint.t+=.01;draw();
  v.cloudInterval=0;
  const last=s.result.value;
  for(let i=0;i<32;i++)assert.deepEqual(draw(),[s.show]);
  assert.equal(s.result.value,last);
  for(const change of [
    ()=>camera.setFromAxisAngle(new Vector3(0,1,0),.5),
    ()=>v.lens.multiplyScalar(1.002),
    ()=>sky.center.value.x+=.02,
    ()=>sky.lampPower.value=1,
    ()=>sky.colorTune.value.x=.007,
    ()=>sky.sun.value.x+=.01,
    ()=>v.cloudPoint.t+=.001,
    ()=>v.quality='high',
    ()=>v.renderer.domElement.width++
  ]){
    change();assert.equal(draw().length,3);assert.equal(s.u.useHistory.value,0);
    assert.equal(sky.rayPitch.value,v.lens.y/s.color.height);
    assert.deepEqual(draw(),[s.show]);
  }
  s.reset();assert.equal(draw().length,3);
  v.cloudInterval=16.67;v.cloudPoint.t+=.01;
  assert.equal(draw().length,3);assert.ok(s.u.useHistory.value>0);
});
test('Die Rekonstruktion behält die Blickrichtung und folgt den Wolken über den 180. Meridian',()=>{
  const {s,v,sky,draw}=mockView();
  v.cloudInterval=16.67;
  const center=sky.center.value.clone();
  const delta=.01/((R+42.7)*RAD);
  v.cloudPoint.lon=180-delta;draw();
  v.cloudPoint.lon=-180+delta;draw();
  assert.ok(Math.abs(s.u.highShift.value.x-.02)<1e-8);
  assert.ok(Math.abs(s.u.lowShift.value.x-.02)<1e-8);
  assert.ok(s.u.useHistory.value>.8);
  assert.ok(sky.center.value.equals(center));
  const size=s.color.width;
  v.cloudInterval=40;
  for(let i=0;i<40;i++){v.cloudPoint.t+=.01;draw()}
  assert.ok(s.color.width<size);
  assert.equal(s.old.width,1600);assert.equal(s.old.height,900);
  assert.ok(sky.center.value.equals(center));
  v.cloudPoint.lon+=8;draw();
  assert.equal(s.u.useHistory.value,0);
});
test('Zeitsprung, Polquerung und großer Schwenk verwerfen das alte Bild',()=>{
  const {s,camera,v,draw}=mockView();
  v.cloudInterval=16.67;
  Object.assign(v.cloudPoint,{lat:89.99999,lon:3});
  draw();v.cloudPoint.t+=.06;draw();assert.ok(s.u.useHistory.value>0);
  v.cloudPoint.lon-=180;draw();assert.equal(s.u.useHistory.value,0);
  v.cloudPoint.t+=1800;draw();assert.equal(s.u.useHistory.value,0);
  v.cloudPoint.t-=.2;draw();assert.equal(s.u.useHistory.value,0);
  v.cloudPoint.t+=.05;draw();assert.ok(s.u.useHistory.value>0);
  camera.setFromAxisAngle(new Vector3(1,0,0),.7);
  draw();assert.equal(s.u.useHistory.value,0);
});
test('Die leere Zeichenebene wird nur beim Umschalten gelöscht',()=>{
  let clears=0;
  const labels=new Labels({getContext:()=>({clearRect(){clears++}})},{});
  const a={page:'air',layout:{}};
  for(let i=0;i<20;i++)labels.draw(a);
  assert.equal(clears,1);
  a.page='planet';a.clean=true;labels.draw(a);
  assert.equal(clears,2);
  a.page='air';labels.draw(a);labels.draw(a);
  assert.equal(clears,3);
});

test('Beim Sinken wächst das Strahlengitter stetig und behält die optische Achse',()=>{
  const {s,v,sky,draw}=mockView();
  draw();
  const texture=s.color.texture,mount=sky.center.value.clone();
  for(const z of [248,215,171,138,103]){
    let before;
    for(const delta of [.01,0,-.01]){
      sky.height.value=v.cloudPoint.h=z+delta;
      draw();
      assert.equal(s.color.texture,texture);
      const {x:w,y:h}=s.u.size.value,scale=sky.rayScale.value;
      const {z:W,w:H}=s.color.viewport;
      assert.ok(Math.abs(w*scale.x-W)<1e-8&&Math.abs(h*scale.y-H)<1e-8);
      assert.ok(Math.abs(sky.rayPitch.value-sky.lens.value.y/h)<1e-12);
      assert.ok(W>=w&&H>=h&&W<=s.color.width&&H<=s.color.height);
      assert.ok(sky.center.value.equals(mount));
      if(before)assert.ok(w>=before&&Math.abs(w-before)<.1);
      before=w;
    }
  }
  v.quality='high';sky.height.value=v.cloudPoint.h=213;draw();
  assert.ok(sky.rayScale.value.equals(new Vector2(1,1)));
});

function finishStill({s,draw,v}){
  const before=s.result.value,budget=s.pacing.pixels;
  let row=0;
  // A fixed camera samples every output row exactly once. No part of a
  // new image replaces the old frame until the result is complete.
  for(let i=0;i<60;i++){
    const calls=draw();
    const [x,y,w,h]=s.color.scissor.toArray();
    assert.equal(x,0);assert.equal(y,row);assert.equal(w,s.color.width);
    assert.ok(h>0&&h*w<=.68*budget+w);
    row+=h;
    if(s.refined){
      assert.equal(calls.length,3);assert.equal(row,v.renderer.domElement.height);
      assert.equal(s.row,0);assert.notEqual(s.result.value,before);
      return;
    }
    assert.equal(calls.length,1);assert.equal(s.row,row);
    assert.equal(s.result.value,before);
    v.stillTime+=.02;
  }
  assert.fail('Standbild unvollständig');
}
test('Bei ruhender Kamera berechnet die Automatik ein einziges Standbild in voller Auflösung',()=>{
  const rig=mockView(),{s,camera,sky,v,draw}=rig;
  sky.fidelity={value:.54};
  const budget=s.pacing.pixels;
  v.cloudInterval=16;draw();
  const width=s.color.width;
  v.cloudInterval=0;v.stillTime=3;
  assert.equal(draw().length,0);
  v.stillTime=3.23;
  assert.equal(draw().length,0);
  v.stillTime=3.26;
  finishStill(rig);
  assert.equal(sky.fidelity.value,1);
  assert.equal(s.color.width,1600);assert.equal(s.pacing.pixels,budget);
  assert.equal(s.u.useHistory.value,0);
  const plate=s.result.value;
  for(let i=0;i<60;i++){
    v.stillTime+=.02;
    assert.equal(draw().length,0);
    assert.equal(s.result.value,plate);
  }
  camera.setFromAxisAngle(new Vector3(1,0,0),.003);
  assert.equal(draw().length,3);assert.equal(s.color.width,width);assert.ok(!s.refined);
  v.stillTime+=.016;assert.equal(draw().length,0);
  v.stillTime+=.27;finishStill(rig);
  v.stillTime=null;v.cloudInterval=16;v.cloudPoint.t+=.015;
  assert.equal(draw().length,3);
  assert.equal(s.color.width,width);assert.equal(s.u.useHistory.value,0);
  v.cloudPoint.t+=.015;draw();assert.ok(s.u.useHistory.value>0);
});
test('Beim Schwenk, Farbwechsel oder Weiterflug verwirft die Grafik ein unfertiges Standbild',()=>{
  for(const change of [
    ({camera})=>camera.setFromAxisAngle(new Vector3(0,1,0),.04),
    ({sky})=>sky.mode.value=0,
    ({sky})=>sky.showGrid.value=1,
    ({sky})=>sky.lampPower.value=1,
    ({v})=>{v.cloudInterval=16;v.cloudPoint.t+=.016;v.stillTime=null}
  ]){
    const rig=mockView(),{s,v,draw,sky}=rig;
    sky.mode={value:1};sky.showGrid={value:0};sky.fidelity={value:.54};
    v.stillTime=1;draw();const previous=s.result.value,width=s.color.width;
    v.stillTime=1.04;draw();
    v.stillTime=1.32;draw();draw();
    assert.ok(s.row>0&&s.color.scissorTest);
    assert.equal(s.result.value,previous);
    change(rig);
    assert.equal(draw().length,3);
    assert.equal(s.row,0);assert.equal(s.color.width,width);
    assert.ok(!s.refined&&!s.color.scissorTest);
    assert.notEqual(s.result.value,previous);
    assert.equal(s.u.useHistory.value,0);
  }
});
test('Schnell und Hoch bleiben unverändert. Licht, Farbe und fremde Ansichten lösen die Pause im Bildspeicher',()=>{
  for(const quality of ['low','high']){
    const {s,sky,v,draw}=mockView();
    v.quality=quality;v.stillTime=1;
    draw();
    v.stillTime+=.02;assert.equal(draw().length,0);
    v.stillTime+=.4;assert.equal(draw().length,0);
    assert.ok(!s.refined);
    sky.lampPower.value=1;assert.equal(draw().length,3);
    sky.colorTune.value.y=.9;assert.equal(draw().length,3);
    sky.heat.value=1;assert.equal(draw().length,3);assert.equal(draw().length,3);
    sky.heat.value=0;sky.height.value=v.cloudPoint.h=191.3;
    assert.equal(draw().length,3);assert.deepEqual(draw(),[s.show]);
    s.reset();assert.equal(draw().length,3);
  }
});
