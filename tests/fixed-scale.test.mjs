import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2,Vector3,Quaternion} from 'three';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {R,place} from '../src/physics.js';
import {Comparator,EARTH,references} from '../src/size.js';
import {comparisonScale,referenceAt} from '../src/pose.js';
import {moons} from '../src/moons.js';
import {english} from '../src/i18n.js';

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,`${x} ≠ ${y}`);
const viewport=(w=1500,h=880)=>{globalThis.innerWidth=w;globalThis.innerHeight=h};
function comparison(pose,atlas=true){
  const canvas=Object.assign(new EventTarget(),{getContext:()=>({}),setPointerCapture(){}});
  return new Comparator(canvas,()=>{},pose,0,atlas);
}
const pointer=(c,type,x,y)=>c.canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:1,clientX:x,clientY:y}));

test('Alle Umrisse und das Raster behalten eine gemeinsame, feste Bezugsebene',()=>{
  viewport();
  for(const altitude of [42.7,580,10500,72000]){
    const c=new AtlasCamera(composition(innerWidth,innerHeight));c.at(-80,10,altitude,0);c.compose();
    for(const atlas of [true,false]){
      const m=comparison({r:c.r,q:c.q,...c.mount},atlas);
      const distance=m.distance,width=m.width,scale=m.scale,angle=c.mount.lens.clone();
      for(const id of Object.keys(references)){
        m.select(id);
        const extent=m.dimensions;
        m.zoom(1);m.zoom(3);m.zoom(-2);
        const wheel=Object.assign(new Event('wheel',{cancelable:true}),{deltaY:-300});
        m.canvas.dispatchEvent(wheel);assert.ok(wheel.defaultPrevented);
        pointer(m,'pointerdown',735,430);pointer(m,'pointermove',820,475);pointer(m,'pointerup',820,475);
        near(m.pin.x,c.mount.center.x+85/innerWidth);near(m.pin.y,1-c.mount.center.y+45/innerHeight);
        m.resetHere();
        near(m.pin.x,c.mount.center.x);near(m.pin.y,1-c.mount.center.y);
        assert.equal(m.dimensions,extent);near(m.distance,distance);near(m.width,width);near(m.scale,scale);
        near(angle.distanceTo(c.mount.lens),0);
      }
      assert.equal(m.fit,undefined);assert.throws(()=>{m.distance=distance*2},TypeError);
      m.destroy();
    }
  }
});
test('Europa bleibt bei engem Bildausschnitt groß und lässt sich über den Rand ziehen',()=>{
  viewport(390,844);
  const c=new AtlasCamera(composition(innerWidth,innerHeight));c.at(15,0,42.7,0);c.compose();
  const m=comparison({r:c.r,q:c.q,...c.mount});
  m.select('eu');
  near(m.limits[0],5150,.5);near(m.limits[1],4586,.5);
  assert.ok(m.cropped);assert.match(english(m.hint),/beyond the view/);
  const width=m.width;
  for(let i=0;i<4;i++){pointer(m,'pointerdown',340,200);pointer(m,'pointerup',15,200)}
  assert.ok(m.pin.x<0);near(m.width,width);
  m.select('berlin');near(m.pin.x,c.mount.center.x);near(m.width,width);
  m.select('square');assert.ok(!m.cropped&&!m.subpixel);
  m.destroy();
});
test('Am Planeten und an allen 16 Monden entspricht die Projektion dem sichtbaren Durchmesser',()=>{
  viewport(1820,930);
  const camera=new AtlasCamera(composition(innerWidth,innerHeight));camera.compose();
  const m=comparison({r:camera.r,q:camera.q,...camera.mount});
  assert.ok(m.reference.disc);near(innerHeight*R/m.length,camera.layout.radius);
  m.select('earth');near(m.limits[0]*innerHeight/m.length,2*camera.layout.radius*EARTH/R);
  m.select('berlin');assert.ok(m.subpixel);assert.match(english(m.hint),/smaller than one pixel/);
  m.destroy();
  const sky={moons:moons.map((_,i)=>new Vector3(0,0,(i+1)*1e6))};
  for(const moon of moons){
    camera.orbit('moon',moon.i);camera.compose(sky);
    const pose={r:camera.r,q:camera.q,...camera.mount,...sky};
    const target=referenceAt(pose,0),scale=comparisonScale(pose,target);
    assert.ok(scale.disc);assert.equal(scale.label,moon.name);
    near(innerHeight*moon.radius/(scale.range*pose.lens.y),camera.layout.radius*.928,.0001);
  }
});
test('Im Schnitt bleibt ein verschobener Umriss auch nach dem Drehen des Displays maßstäblich',()=>{
  const section=(w,h,radius,cx,cy)=>({section:true,r:place(0,0,R),q:new Quaternion(),
    center:new Vector2(cx,cy),lens:new Vector2(w/radius,h/radius)});
  viewport(1366,768);
  const m=comparison(section(1366,768,310,.6,.5));m.select('eu');
  m.pin.set(.65,.48);
  const x=.05*m.width,y=-.02*m.length;
  viewport(390,844);
  m.resizeSection(section(390,844,158,.5,.677));
  near((m.pin.x-.5)*m.width,x);near((m.pin.y-.323)*m.length,y);
  near(R*innerHeight/m.length,158);near(m.distance,R);
  m.destroy();
});
