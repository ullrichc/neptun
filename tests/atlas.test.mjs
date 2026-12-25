import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Vector3 as V} from 'three';
import {skyBodies,PLUTO,today,Sky,first,last,DAY,dateOf,position,AU,toScene,eclipticPole,skyLatitude,orbitProjection} from '../src/ephemeris.js';
import {AtlasCamera,composition,zoomHeight} from '../src/atlas-camera.js';
import {orbitPath,solarProjection,solarOrbits} from '../src/atlas-draw.js';
import {tracerPosition} from './cloud-reference.js';
import {CLOUDS} from '../src/cloud-profile.js';
import {jet,advectClouds,weather} from '../src/physics.js';
import {orbitLabels,labelBounds} from '../src/orbit-labels.js';
import {place,geo,R,OMEGA,RAD,altitude} from '../src/physics.js';
import {moons,obscured,tritonFrame} from '../src/moons.js';
import {TOUR,tourWords} from '../src/tour.js';
import {referenceAt} from '../src/pose.js';
import {EARTH} from '../src/size.js';
const ephem=file(new URL('../assets/horizons.bin',import.meta.url));
const points=JSON.parse(file(new URL('./horizons.json',import.meta.url)));
const near=(x,y,d=.00001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
const layouts=[[390,844],[360,740],[747,1021],[1024,728],[1366,768],[1883,885],[3440,1440]];
test('Startdatum und Enden des TDB-Intervalls stimmen mit den Horizons-Tabellen überein',()=>{
  const sky=new Sky(ephem);
  assert.equal(dateOf(0).toISOString(),'2026-12-13T00:00:00.000Z');
  assert.equal(dateOf(first).toISOString(),'2026-01-01T00:00:00.000Z');
  assert.equal(dateOf(last).toISOString(),'2035-12-31T23:59:59.000Z');
  for(const time of [first-1,first,first+.001,0,last-.001,last,last+1]){
    sky.set(time);assert.equal(sky.time,Math.max(first,Math.min(last,time)));
    for(const p of sky.moons)assert.ok(Number.isFinite(p.length())&&p.length()>R);
    near(sky.planets[8].length(),0);
    for(let i=0;i<8;i++)assert.ok(sky.metrics(i).d>AU*9);
  }
  assert.throws(()=>new Sky(ephem.slice(0,-24)));
});
test('Heute nutzt den lokalen Kalendertag, auch an Schalt- und Zeitumstellungstagen',()=>{
  for(const [year,month,day] of [[2026,0,1],[2028,1,29],[2031,2,30],[2035,11,31]]){
    for(const hour of [0,23])assert.equal(+dateOf(today(new Date(year,month,day,hour,59))),Date.UTC(year,month,day));
  }
  assert.equal(today(new Date(2025,11,31)),first);
  assert.equal(today(new Date(2036,0,1)),Math.floor(last/DAY)*DAY);
});
test('Die Übersicht enthält alle acht Planeten und die geneigte Bahn des Pluto-Systems',()=>{
  const sky=new Sky(ephem);
  assert.equal(sky.orbitRows[PLUTO-1].id,9);
  for(const time of [first,0,last]){
    sky.set(time);
    const paths=solarOrbits({sky,time}),pluto=paths[PLUTO];
    assert.equal(paths.length,10);
    near(sky.heliocentric[PLUTO].distanceTo(position(sky.rows.find(r=>r.id===999),time)),0);
    const radii=pluto.map(p=>p.length()/AU);
    near(Math.min(...radii),29.66,.25);near(Math.max(...radii),49.3,.3);
    near(Math.max(...pluto.map(p=>Math.asin(p.z/p.length())/RAD)),17.14,.15);
    for(const [w,h] of layouts){
      const layout=composition(w,h),b=labelBounds(layout,true);
      for(const tilt of [0,.8,Math.PI/2]){
        const {project}=solarProjection(layout,paths,.32,tilt,1);
        for(const p of paths.flat()){
          const {x,y}=project(p);
          assert.ok(x>=b.left&&x<=b.right&&y>=b.top&&y<=b.base);
        }
      }
    }
  }
});
test('78 Kontrollwerte von JPL Horizons zwischen den Stützstellen, einschließlich des schnellen inneren Systems',()=>{
  const sky=new Sky(ephem);
  assert.equal(points.length,78);
  for(const track of sky.rows){
    const checks=points.filter(o=>o.id===track.id);
    assert.equal(checks.length,3);
    for(const {time,xyz} of checks){
      assert.ok((time-first)%track.step);
      const ref=new V(...xyz),error=ref.distanceTo(position(track,time));
      const tolerance=!sky.lunarRows.includes(track)?.0001:track.id===801?.00015:track.step<DAY?.003:.057;
      assert.ok(error<tolerance,`${track.id} / ${time} · ${error} km`);
    }
  }
});
test('Die Drehung von der Ekliptik ins Bild erhält Entfernungen, Winkel und Umlaufsinn',()=>{
  const sky=new Sky(ephem);
  near(sky.metrics(3).angle,1.8560992288,1e-8);
  near(sky.metrics(0).au,29.87632127667,1e-8);
  near(sky.metrics(3).light,14809.9890567,1e-7);
  for(let i=0;i<9;i++){
    const direct=sky.heliocentric[i].distanceTo(sky.heliocentric[8]);
    near(sky.planets[i].length(),direct);
  }
  near(toScene(new V(1,0,0)).cross(toScene(new V(0,1,0))).dot(eclipticPole),1,1e-11);
  for(let j=0;j<16;j++){
    const m=moons[j],cross=sky.moonAt(j,0).cross(sky.moonAt(j,54));
    const rate=j<8?cross.y:cross.dot(eclipticPole);
    assert.equal(rate<0,m.retro,m.name);
  }
});
test('Der Standardblick reicht bis Uranus. Beim Herauszoomen kommt Pluto hinzu.',()=>{
  assert.deepEqual(skyBodies,[0,1,2,3,4,5,6,7,9]);
  const sky=new Sky(ephem);
  for(const [w,h] of layouts){
    const cam=new AtlasCamera(composition(w,h));cam.orbit('sky');
    for(let t=first;t<last;t+=5*DAY){
      sky.set(t);cam.orbit('sky');cam.compose(sky);
      const observer=cam.r.clone();
      for(const wide of [false,true]){
        if(wide){cam.approach(1/1.53);cam.compose(sky)}
        near(cam.r.distanceTo(observer),0);
        for(const i of skyBodies){
          const planet=sky.planets[i];
          const front=planet.clone().sub(cam.r).applyQuaternion(cam.q.clone().invert()).z<0;
          const p=cam.screen(planet);
          const visible=front&&p.x>5&&p.x<w-5&&p.y>5&&p.y<h-5&&!obscured(cam.r,planet);
          assert.equal(visible,i!==PLUTO||wide,`${w} × ${h} / ${t} · ${i} · ${p.x}, ${p.y}`);
        }
      }
    }
  }
});

test('Eine Vierteldrehung nach links zeigt Pluto auch ohne Zoom',()=>{
  const sky=new Sky(ephem);
  for(const [w,h] of layouts){
    const cam=new AtlasCamera(composition(w,h));
    for(const t of [first,0,last]){
      sky.set(t);cam.orbit('sky');cam.compose(sky);
      cam.drag(Math.PI*.5*h/cam.mount.lens.y,0);cam.compose(sky);
      const pluto=sky.planets[PLUTO],p=cam.screen(pluto);
      assert.ok(pluto.clone().sub(cam.r).applyQuaternion(cam.q.clone().invert()).z<0);
      assert.ok(p.x>5&&p.x<w-5&&p.y>5&&p.y<h-5&&!obscured(cam.r,pluto));
    }
  }
});
test('Alle 16 aus jeder Nahansicht. Die acht äußeren Monde und das Detailbild haben Platz',()=>{
  const sky=new Sky(ephem);
  for(const [w,h] of [...layouts,[320,568],[568,320]]){
    const l=composition(w,h),cam=new AtlasCamera(l);
    const half=l.portrait||w<740?35:48;
    for(const time of [first,0,9*DAY,80*DAY,120*DAY,180*DAY,300*DAY,last]){
      sky.set(time);
      for(const m of moons){
        cam.orbit('moon',m.i,m.i===7);cam.time=time;cam.allMoons();cam.compose(sky);
        const mid=cam.screen(new V());
        const list=[8,9,10,11,12,13,14,15,16].map(i=>({i,p:i===16?mid:cam.screen(sky.moons[i]),half}));
        assert.ok(list.every(({p})=>p.x>11&&p.x<w-11&&p.y>11&&p.y<h-11));
        const obs=list.map(({p})=>({x:p.x,y:p.y,r:8}));
        obs.push({...mid,r:9});
        assert.equal(orbitLabels(l,false,list,obs).length,9);
      }
    }
  }
});
test('Mondnahansichten und Größenvergleich verwenden zur selben Zeit dieselbe Mondposition',()=>{
  const sky=new Sky(ephem);
  for(const [w,h] of layouts.slice(2,5)){
    const cam=new AtlasCamera(composition(w,h));
    for(let i=0;i<16;i++){
      const m=moons[i];
      cam.orbit('moon',i);cam.compose(sky);
      const p=cam.screen(sky.moons[i]);
      near(p.x,w*cam.layout.cx);near(p.y,h*cam.layout.cy);
      const ref=referenceAt({r:cam.r,q:cam.q,moons:sky.moons},sky.time);
      assert.equal(ref.label,m.name);
      near(ref.range,cam.r.distanceTo(sky.moons[i])-m.radius);
    }
  }
});
test('Hilfsbahnen gehen durch die aktuelle Position und schließen sich',()=>{
  const sky=new Sky(ephem);
  for(const track of sky.rows){
    const p=position(track,0),v=position(track,5).sub(position(track,-5)).divideScalar(10);
    const loop=orbitPath(p,v,!sky.lunarRows.includes(track)?132712440041.27942:6835099.97);
    assert.ok(loop.length>100,track.id);near(loop[0].distanceTo(p),0,.0001);
    near(loop[0].distanceTo(loop.at(-1)),0,.0001);
  }
});
test('Der Wechsel Mit Neptun / Im Raum versetzt weder den Beobachter noch den Blick',()=>{
  const c=new AtlasCamera(composition(1366,768));c.at(-80.2,12.2,42.7,3841.6);c.compose();
  const loc=geo(c.r,3841.6);near(loc.lon,-80.2);near(loc.lat,12.2);near(loc.h,42.7);
  c.step(3941.6,100,.05);c.compose();near(geo(c.r,3941.6).lon,loc.lon);near(c.lon,loc.lon);
  const x=c.r.clone(),q=c.q.clone();
  c.frame='space';c.step(3941.6,0,.05);c.compose();
  near(x.distanceTo(c.r),0);near(q.angleTo(c.q),0);
  c.step(4324.6,383,.05);c.compose();near(x.distanceTo(c.r),0);near(loc.lon-c.lon,383*OMEGA/RAD);
});
test('Die Kamera behält den gegriffenen Punkt bei veränderter Höhe auf demselben Bildpunkt',()=>{
  for(const [w,h] of layouts){
    const c=new AtlasCamera(composition(w,h));c.step(0,0,0);c.compose();
    const point=place(9,-21,0),p=c.screen(point),toX=p.x-13,toY=p.y+9;
    assert.ok(c.hold(point,toX,toY));near(c.screen(point).x,toX,.03);near(c.screen(point).y,toY,.03);
    for(const height of [33500,20500,13200,7000,3100,1250]){
      c.pivot={r:point,x:toX,y:toY};c.setHeight(height,true);c.step(0,0,.1);c.compose();
      near(c.screen(point).x,toX,.05);near(c.screen(point).y,toY,.05);
      near(altitude(c.r),height);
    }
  }
});
test('Die Höhe reagiert monoton und das Mausrad überspringt die Wolkendecke nicht',()=>{
  for(let h=-84;h<1.6e8;h=(h+100)*1.07-100){
    assert.ok(zoomHeight(h,1.2)<h);
    assert.ok(zoomHeight(h,.8)>h);
    near(zoomHeight(h,1),h,.0001);
  }
  assert.ok(zoomHeight(42.7,1.53)>30&&zoomHeight(42.7,1.53)<42);
  assert.ok(zoomHeight(42.7,1.53**-1)<65);
});
test('Die Erde liegt im Größenvergleich der Tour in allen Formaten im selben Maßstab wie Neptuns Scheibe',()=>{
  for(const [w,h] of layouts){
    const c=new AtlasCamera(composition(w,h));c.compose();
    const d=Math.sqrt(c.r.lengthSq()-R**2),earth=EARTH*h/(c.mount.lens.y*d);
    near(c.layout.radius/earth,R/EARTH,1e-9);
  }
});
test('Die Neptun-Tour hat 27 Stationen mit 13 Kameraansichten und vier Textfassungen',()=>{
  assert.equal(TOUR.length,27);
  assert.equal(new Set(TOUR.map(s=>s.scene)).size,13);
  for(const step of TOUR)for(const lang of ['de','en','it','fr']){
    assert.equal(step[lang].length,2);assert.ok(step[lang][0]&&step[lang][1].length>70);
    assert.notEqual(step.de[0],step.en[0]);
  }
});

test('Bei Triton stehen Mond und Planet in einer Perspektive mit rund acht Grad Planetendurchmesser',()=>{
  const sky=new Sky(ephem),m=moons[7],D=2*R;
  for(const time of [first,0,3*DAY,132*DAY,last]){
    sky.set(time);
    const at=sky.moons[7],motion=sky.moonAt(7,time+30).sub(sky.moonAt(7,time-30));
    const {x,y,z}=tritonFrame(at,motion);
    near(x.length(),1);near(y.length(),1);near(z.length(),1);
    near(x.dot(y),0);near(y.dot(z),0);near(z.dot(x),0);
    near(x.clone().cross(y).dot(z),1);near(z.dot(at.clone().normalize()),-1);
    near(y.dot(motion.clone().normalize()),0);
    for(const [w,h] of [...layouts,[320,568],[844,390]]){
      const cam=new AtlasCamera(composition(w,h));cam.orbit('moon',7,true);cam.compose(sky);
      const distance=cam.r.distanceTo(at),apparent=2*Math.asin(D/(2*cam.r.length()))/RAD;
      assert.ok(apparent>7.84&&apparent<7.91);
      const az=at.clone().sub(cam.r).angleTo(cam.r.clone().negate())/RAD;
      assert.ok(az>21&&az<23);
      near(2*Math.asin(m.radius/distance)/RAD,24);
      const moon=cam.screen(at),planet=cam.screen(new V()),r=cam.layout.radius;
      for(const [p,size] of [[moon,.73*r],[planet,.285*r]]){
        assert.ok(p.x>size&&p.y>size&&p.x<w-size&&p.y<h-size);
      }
      assert.ok(moon.distanceTo(planet)>1.1*r);
      const pose={r:cam.r,q:cam.q,moons:sky.moons};
      assert.equal(referenceAt(pose,time).label,'Triton');
      near(referenceAt(pose,time).range,distance-m.radius);
    }
  }
});

test('Die geführte Himmelsansicht bezieht beide Sprachen auf dieselbe Erde wie die Grafik',()=>{
  const sky=new Sky(ephem),step=TOUR.find(t=>t.scene==='sky');
  assert.match(tourWords(step,'de',sky)[1],/1,86°.*4 h 07 min/);
  assert.match(tourWords(step,'en',sky)[1],/1\.86°.*4 h 07 min/);
  for(const t of [first,-1234,0,5e6,21e6,last]){
    sky.set(t);
    const sec=sky.planets[3].length()/299792.458,angle=sky.planets[3].angleTo(sky.planets[0])/RAD;
    for(const lang of ['en','de']){
      const body=tourWords(step,lang,sky)[1];
      assert.ok(body.includes(angle.toLocaleString(lang,{maximumFractionDigits:2,minimumFractionDigits:2})+'°'));
      assert.ok(body.includes(String(Math.round(sec/60)%60).padStart(2,'0')+' min'));
      assert.ok(!body.includes('{'));
    }
  }
});

test('Blick ausrichten stellt im Wolkenflug die Waagerechte und Oben wieder her',()=>{
  const cam=new AtlasCamera(composition(1420,860));
  for(const height of [-80,0,42.7,99,160,301,469]){
    cam.at(-150,54,height,12345);
    cam.drag(241,-93);cam.roll=.73;cam.turn=.82;
    cam.level();cam.compose();
    const up=cam.r.clone().normalize();
    near(new V(0,0,-1).applyQuaternion(cam.q).dot(up),0);
    near(new V(0,1,0).applyQuaternion(cam.q).dot(up),1);
  }
});
test('Näher ansehen hält Pluto, alle sieben Planeten und die Sonne auch am Datumswechsel im Fokus',()=>{
  const cam=new AtlasCamera(composition(1366,768));
  cam.orbit('sky');cam.zoom=9;
  const sky=new Sky(ephem);
  for(const i of skyBodies){
    cam.track=i;
    for(const t of [first,0,3*DAY,103*DAY,247*DAY,last]){
      sky.set(t);cam.compose(sky);
      const p=cam.screen(sky.planets[i]);
      near(p.x,cam.mount.center.x*cam.layout.w);
      near(p.y,(1-cam.mount.center.y)*cam.layout.h);
      assert.ok(!obscured(cam.r,sky.planets[i]));
    }
  }
});

test('Bahnkarten beschriften alle sichtbaren Himmelskörper und lassen ihre Positionen frei',()=>{
  const sky=new Sky(ephem);
  for(const [w,h] of [...layouts,[320,568],[568,320],[844,390]]){
    const l=composition(w,h),{portrait,cx,cy,radius}=l,cam=new AtlasCamera(l);
    const small=portrait||w<740;
    function check(solar,items,obstacles){
      const tags=orbitLabels(l,solar,items,obstacles);
      const {top,base,left,right,height}=labelBounds(l,solar);
      assert.equal(tags.length,items.length,`${w} × ${h}, ${sky.time}, ${solar}`);
      for(const row of tags){
        const {x,y,half}=row;
        const gap=Math.min(x-half-left,right-x-half,y-height/2-top,base-y-height/2);
        assert.ok(gap>=-1e-8,`${gap} px`);
        for(const other of tags)if(other!==row){
          assert.ok(Math.abs(x-other.x)>=half+other.half||Math.abs(y-other.y)>=height);
        }
        for(const p of obstacles)assert.ok(Math.abs(x-p.x)>=half+p.r||Math.abs(y-p.y)>=height/2+p.r);
      }
    }
    for(const t of [first,0,9*DAY,80*DAY,120*DAY,180*DAY,300*DAY,last]){
      sky.set(t);
      const k=radius/(31.5*AU),angle=.32;
      const project=p=>({x:w*cx+(p.x*Math.cos(angle)-p.y*Math.sin(angle))*k,
        y:h*cy-(p.y*Math.cos(angle)+p.x*Math.sin(angle))*k});
      const items=[3,8,0,7,5,6,4,2,1].map(i=>({i,p:project(sky.heliocentric[i]),half:small?27:39}));
      check(true,items,items.map(q=>({...q.p,r:10})));
      for(const [group,list] of [[0,[0,1,2,3,4,5,6]],[1,[4,6,7]],[2,[8,9,10,11,12,13,14,15]]]){
        cam.orbit('orbits',group);cam.compose(sky);
        const bodies=list.filter(i=>!obscured(cam.r,sky.moons[i])).map(i=>({i,p:cam.screen(sky.moons[i]),half:small?37:48}));
        const obs=bodies.map(({p})=>({x:p.x,y:p.y,r:8}));
        obs.push({x:w*cx,y:h*cy,r:Math.max(9,radius*R/[141000,401000,77000000][group])});
        check(false,bodies,obs);
      }
    }
  }
});

test('Beim Halt über Triton liegen beide Scheiben überwiegend im Sonnenlicht',()=>{
  const sky=new Sky(ephem),cam=new AtlasCamera(composition(1366,768));
  cam.orbit('moon',7,true);
  sky.set(TOUR.find(step=>step.scene==='triton').time);
  cam.compose(sky);
  const sun=sky.planets[0].clone().normalize();
  for(const centre of [new V(),sky.moons[7]]){
    assert.ok((1+cam.r.clone().sub(centre).normalize().dot(sun))/2>.8);
  }
  const before=cam.q.clone();cam.drag(0,20,true);cam.compose(sky);
  assert.ok(cam.q.angleTo(before)>.005);
});

test('Sonnenscheiben und Bestrahlungsstärke folgen den Abständen am gewählten Datum',()=>{
  const sky=new Sky(ephem),initial=sky.metrics(0);
  near(initial.earthAngle,32.475574716,1e-6);
  near(initial.neptuneAngle,1.070220709,1e-6);
  near(1/initial.flux,920.79672,.0001);
  for(const time of [first,0,180*DAY,295*DAY,last]){
    sky.set(time);const v=sky.metrics(0),toSine=a=>Math.sin(a*RAD/120);
    near(695700/toSine(v.earthAngle),sky.heliocentric[3].length(),.001);
    near(695700/toSine(v.neptuneAngle),sky.heliocentric[8].length(),.001);
    near(v.flux,(toSine(v.neptuneAngle)/toSine(v.earthAngle))**2,1e-13);
    near(v.flux,sky.metrics(8).flux,1e-15);
  }
});

test('Wolken folgen Ort, Druck und Modellzeit und schließen am 180. Meridian',()=>{
  const base={lat:12.2,lon:97,h:42.7,t:7200};
  const patch=(g,p=CLOUDS.icePressure)=>tracerPosition(CLOUDS,
    place(g.lon,g.lat,g.h,0).normalize(),jet(g.lat,p),g.t);
  near(patch({...base,lon:-180}).distanceTo(patch({...base,lon:180})),0);
  assert.ok(patch({...base,lon:98}).distanceTo(patch(base))>400);
  assert.ok(patch({...base,lat:12.3}).distanceTo(patch(base))>40);
  near(patch({...base,h:20000}).distanceTo(patch(base)),0);
  for(const p of [CLOUDS.icePressure,1]){
    const later={...base,t:base.t+500},flow=weather(base.lat,base.lon,p,base.t+250);
    const a=patch(base,p),b=patch(later,p);
    // Compare the signed distance along the parallel with the local wind.
    const delta=Math.atan2(b.x,b.z)-Math.atan2(a.x,a.z);
    const east=delta*Math.hypot(a.x,a.z);
    near(east,-.5*jet(base.lat,p));
    const moving=advectClouds(new V(),base,later,p);
    near(moving.x,east-.5*flow.extra);
    near(moving.z,.5*flow.north);
  }
});

test('Hubble-Kamera projiziert den Zielmeridian mittig und hält die Nordrichtung frei von Rollwinkeln',()=>{
  const c=new AtlasCamera(composition(1366,768));
  c.orbit('hubble');c.compose();
  const centre=c.screen(place(0,9,0));
  const north=c.screen(place(0,20,0));
  near(centre.x,1366*c.layout.cx);near(centre.y,768*c.layout.cy);
  near(north.x,centre.x);assert.ok(north.y<centre.y);
});

test('Bahnkarte und Himmel verwenden auch die dritte Koordinate der Horizons-Daten',()=>{
  const sky=new Sky(ephem);
  near(sky.metrics(3).latitude,1.39086274,1e-6);
  near(sky.metrics(3).latitude-sky.metrics(0).latitude,.009069,1e-6);
  near(sky.metrics(6).latitude-sky.metrics(0).latitude,-.499495,1e-5);
  for(const time of [first,0,180*DAY,last]){
    sky.set(time);
    for(const angle of [0,.32,1.912]){
      const top=orbitProjection(angle,0,20/AU,100,215);
      const side=orbitProjection(angle,Math.PI/2,20/AU,100,215);
      for(const [i,p] of sky.heliocentric.entries()){
        near(side(p).y,215-20*p.z/AU);
        near(side(p).x,top(p).x);
        near(Math.hypot(top(p).x-100,top(p).y-215,side(p).y-215),20*p.length()/AU);
        if(i!==8){
          const d=p.clone().sub(sky.heliocentric[8]);
          near(skyLatitude(sky.planets[i]),Math.asin(d.z/d.length())/RAD,1e-8);
        }
      }
    }
  }
});
test('Von jedem Mond bis zu allen 16 und zurück, auch mit geneigter Kamera und am Rand der Bahndaten',()=>{
  const sky=new Sky(ephem);
  for(const time of [first,0,241*DAY,last]){
    sky.set(time);
    for(const [w,h] of [...layouts,[320,568],[740,380]]){
      const cam=new AtlasCamera(composition(w,h));
      for(const moon of moons){
        cam.orbit('moon',moon.i,moon.i===7);cam.time=time;cam.compose(sky);
        if(time===first)cam.drag(-190,114);
        if(time===last)cam.drag(130,20,true);
        cam.compose(sky);const start=cam.r.clone(),initial=cam.q.clone(),lens=cam.mount.lens.clone();
        for(let i=0;i<38;i++){
          cam.approach(Math.exp(-.125));
          cam.compose(sky);
          assert.ok(cam.r.length()>R,moon.name+' crossed Neptune');
          near(cam.q.length(),1);
        }
        assert.equal(cam.moonGroup,2);assert.equal(cam.id,moon.i);
        for(const p of sky.moons){
          const q=cam.screen(p);
          assert.ok(q.x>=0&&q.x<w&&q.y>=0&&q.y<h,moon.name+' '+w+'×'+h+' '+q.x+' '+q.y);
          assert.ok(p.clone().sub(cam.r).applyQuaternion(cam.q.clone().invert()).z<0);
        }
        cam.approach(1/cam.zoom);cam.compose(sky);
        near(cam.r.distanceTo(start),0);near(cam.q.angleTo(initial),0);
        near(cam.mount.lens.distanceTo(lens),0);
      }
      for(const group of [0,1,2]){
        cam.orbit('orbits',group);cam.approach(.001,true);
        for(let i=0;i<95;i++)cam.step(time,0,1/60);
        cam.compose(sky);
        assert.equal(cam.moonGroup,2);
        for(const p of sky.moons){
          const q=cam.screen(p);assert.ok(q.x>=0&&q.x<w&&q.y>=0&&q.y<h);
        }
      }
    }
  }
});
