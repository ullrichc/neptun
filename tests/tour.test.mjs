import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {Vector2,Vector3} from 'three';
import {Comparator} from '../src/size.js';
import {advanceTour,wakeGuide} from '../src/tour/player.js';
import {journalText,localTitle} from '../src/tour/logbook.js';
import {CLOUDS} from '../src/cloud-profile.js';
import {cloudLevels} from '../src/clouds/model.js';
import {SUN as annual} from '../src/solar.js';
import {word} from '../src/tour/labels.js';
import {Sky} from '../src/ephemeris.js';
import {profiles,sampleInterior,depthAtPressure} from '../src/interior.js';
import {AtlasCamera} from '../src/atlas-camera.js';
import {moons} from '../src/moons.js';
import {R,RAD,atmosphere,SUN} from '../src/physics.js';
import {TOUR,EXTRAS,ROUTE,FINALE,LANGS,currentStop,tourWords,tourLanguage,lookupStop,stopFromQuery,savedStop,readingTime} from '../src/tour.js';
import {illustration,descentTable} from '../src/tour/figures.js';
import {AIR_LEVELS,descentHeight,tourLayout,enterScene,evolveScene,guideFrozen,coversScene,placeComparison} from '../src/tour/flight.js';
const sky=new Sky(file(new URL('../assets/horizons.bin',import.meta.url)));
const data=profiles(file(new URL('../assets/interior.bin',import.meta.url)));
const languages=['de','en','it','fr'];
const close=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,String(x)+' ≠ '+y);
const create=(id,w=1280,h=800)=>{
  const stop=lookupStop(id),step=ROUTE[stop],time=step.time||0;
  sky.set(time);SUN.copy(sky.planets[0]).normalize();
  const layout=tourLayout(w,h),cam=new AtlasCamera(layout);
  globalThis.matchMedia=()=>({matches:false});
  const a={layout,cam,stop,sky,time,rate:1,tune:{mode:1},page:'planet',trail:null};
  enterScene(a,step);cam.step(time,0,0);cam.compose(sky);
  return a;
};
test('Sechs Kapitel, 27 Stationen, ein Schlussblick und drei freiwillige Vertiefungen',()=>{
  assert.deepEqual(Object.keys(LANGS),languages);
  assert.deepEqual([0,1,2,3,4,5].map(i=>TOUR.filter(s=>s.chapter===i).length),[5,4,6,6,3,3]);
  assert.equal(ROUTE.at(-1),FINALE);
  const all=[...ROUTE,...Object.values(EXTRAS)];
  assert.equal(new Set(all.map(s=>s.id)).size,31);
  for(const s of all){
    assert.ok(s.sources.length);assert.ok(s.sources.every(([name,url])=>name&&new URL(url).protocol==='https:'));
    for(const lang of languages){
      const [title,copy]=tourWords(s,lang,sky);
      assert.ok(title&&copy.length>180);
      assert.doesNotMatch(copy,/[{}]|https:|undefined|^\*|Anwendung ist weiterhin/m);
      assert.ok(readingTime(s,lang)>=18);
      assert.ok(copy.split('\n\n').length>=2);
      if(s.id==='heat'){
        assert.match(copy,lang==='en'?/2\.7 times.*\n\n.*1\.15 times/:/2,7.*\n\n.*1,15/);
        assert.doesNotMatch(copy,/15 ?%/);
      }
    }
    const a={stop:lookupStop(s.id),extra:EXTRAS[s.id]?s.id:null};
    assert.equal(currentStop(a),s);
    assert.equal(stopFromQuery(s.id),a.stop);
    assert.equal(savedStop({stopKey:s.id,stop:0}),a.stop);
  }
  assert.equal(stopFromQuery('24'),23);
  assert.equal(stopFromQuery('foo'),0);
  assert.equal(tourLanguage('constructor','en'),'en');
  assert.equal(savedStop({}),null);
  for(const [i,id] of ['distances','sun','size','colour','jets','spot','cold','drift','ice','rings','moons','plumes','lifetime'].entries())
    assert.equal(ROUTE[savedStop({stop:i})].id,id);
});
test('Die Höhen, Temperaturen und Drücke stammen aus dem Flugmodell',()=>{
  const expected=[[52,-221,.092],[52,-221,.2],[72,-201,1],[127,-146,5],[154,-119,10]];
  AIR_LEVELS.forEach((h,i)=>{
    const {T,p}=atmosphere(h),[k,c,pressure]=expected[i];
    assert.equal(Math.round(T),k);assert.equal(Math.round(T-273.15),c);close(p,pressure,.001);
    close(descentHeight(i*6),h);
  });
  for(let i=1;i<=240;i++)assert.ok(descentHeight(i*.1)<=descentHeight(i*.1-.1)+1e-7);
  for(const lang of languages)assert.ok(descentTable(lang).includes('−119 °C'));
  const d=sampleInterior('N1',depthAtPressure('N1',25));
  close(d.p,25);assert.ok(d.T>2500);
  close(data.N124.bounds.at(-1)*R*2,10400,20);
});
test('Winddrift, Farbe, Querschnitt und Wolkenanflug wechseln kontinuierlich oder bleiben manuell steuerbar',()=>{
  const a=create('motion');close(a.cam.h,20029.7);
  for(let i=0;i<200;i++){
    const prev=a.cam.h;evolveScene(a,.1);assert.ok(a.cam.h<=prev);
    close(a.cam.pitch+a.cam.horizonAngle,0);
  }
  close(a.cam.h,49.7);
  const d=create('drift');assert.equal(d.cam.frame,'planet');evolveScene(d,7);assert.equal(d.cam.frame,'wind');
  const col=create('colour');evolveScene(col,7);assert.equal(col.tune.mode,0);
  evolveScene(col,7);assert.equal(col.tune.mode,1);
  const b=create('core');assert.equal(b.model,'N124');evolveScene(b,12);assert.equal(b.model,'N3');
  const e=create('ice');e.extra='diamonds';assert.equal(guideFrozen(e),true);
  const previous=JSON.stringify(e.trail);evolveScene(e,10);assert.equal(JSON.stringify(e.trail),previous);
});
test('Station 12 folgt den Wolken nur bis Sekunde 16 und hält dann Länge, Breite und Höhe',()=>{
  for(const rate of [1,30]){
    const a=create('motion'),c=a.cam,initial=c.lon;
    a.rate=rate;
    const tick=dt=>{
      evolveScene(a,dt);
      a.time+=dt*a.rate;
      c.step(a.time,dt*a.rate,dt);
    };
    for(let i=0;i<230;i++)tick(.07);
    const {lat,lon}=c;
    assert.ok(Math.abs(initial-lon)>.001);
    for(const speed of [30,1]){
      a.rate=speed;
      for(let i=0;i<600;i++)tick(1/60);
      close(c.lon,lon,1e-8);close(c.lat,lat,1e-8);close(c.h,CLOUDS.iceHeight+20);
    }
  }
});
test('Tritons Horizont zeigt Neptun aus 200 Metern Höhe im tatsächlichen Winkelmaß',()=>{
  for(const [w,h] of [[320,568],[390,844],[900,630],[1440,840],[2320,1240]]){
    const a=create('horizon',w,h),c=a.cam,at=sky.moons[7];
    const normal=c.r.clone().sub(at);
    close(normal.length(),moons[7].radius+.2);
    assert.ok(normal.dot(SUN)>0);
    const angularSize=2*Math.asin(R/c.r.length())/RAD;
    assert.ok(angularSize>7.9&&angularSize<8.14);
    const altitude=normal.angleTo(c.r)/RAD-90;
    assert.ok(altitude>angularSize/2);
    for(const lang of languages){
      for(const id of ['heat','solar','twins','plumes','magnetism','seasons','capture','descent']){
        a.tourLang=lang;a.pictures={neptune:'n',uranus:'u',plumes:'p'};a.trail.photo=id==='plumes';
        const html=illustration(a,id);
        assert.ok(html.length>150);
        assert.doesNotMatch(html,/undefined|NaN|Infinity/);
      }
    }
  }
});

test('Beim Drehen bleibt der Erdumriss in gleicher Größe relativ zu Neptun am gewählten Ort',()=>{
  for(const id of ['size','spot']){
    const a=create(id);
    const v=a.compare={pose:{center:new Vector2(.5,.5),r:new Vector3(0,0,R*3),lens:new Vector2(1,1)},
      pin:new Vector2(),resizeSection:Comparator.prototype.resizeSection};
    a.tourLang='it';
    placeComparison(a,true);
    close(v.pin.x,a.layout.cx);
    const dy=(v.pin.y-a.layout.cy)*a.layout.h;
    close(dy,id==='spot'?.29*a.layout.radius:0);
    v.pin.add(new Vector2(.04,-.015));
    const offset=()=>new Vector2((v.pin.x-a.layout.cx)*v.pose.lens.x,(v.pin.y-a.layout.cy)*v.pose.lens.y);
    const start=offset();
    for(const [w,h,fold] of [[390,844,false],[853,393,false],[377,730,true],[1920,1080,false]]){
      a.layout=tourLayout(w,h,fold);placeComparison(a);
      close(offset().distanceTo(start),0);
      close(w/v.pose.lens.x,h/v.pose.lens.y);
      close(R*h/Math.sqrt(8*R*R)/v.pose.lens.y,a.layout.radius*(id==='spot'?1.64:1));
      assert.ok(v.pin.x*w>v.guide.left&&v.pin.y*h<v.guide.floor);assert.equal(v.lang,'it');
    }
  }
});

test('Quellenangaben und Messwerte stimmen in Text, Bild und Legende überein',()=>{
  const a=create('heat'),rows=annual.filter(d=>d.year<=2022);
  assert.deepEqual(rows.filter(d=>d.cloud===null).map(d=>d.year),[1999]);
  for(const lang of languages){
    a.tourLang=lang;
    const heat=illustration(a,'heat'),graph=illustration(a,'solar');
    for(const r of [2.7,1.15])assert.ok(heat.includes(r.toLocaleString(lang)+'×'));
    assert.equal((graph.match(/<circle /g)||[]).length,2*rows.length-1);
    assert.ok(graph.includes(word(lang,'gap')));
    assert.ok(graph.includes(word(lang,'bright')));
    assert.equal((graph.match(/ · 100 %/g)||[]).length,2);
    a.trail.photo=true;
    for(const id of ['voyager','plumes','layers','magnetism']){
      a.pictures={[id]:'local-image'};
      const html=illustration(a,id);
      assert.match(html,/local-image/);assert.match(html,/NASA/);
      assert.doesNotMatch(html,/undefined|NaN|Infinity/);
    }
    a.trail.photo=false;
  }
});
test('Das Logbuch zeigt Titel, Innenmodell, Richtungen und Zahlen in der Toursprache',()=>{
  for(const [lang,prefix] of [['fr','Visite guidée'],['it','Visita guidata']]){
    for(const stop of [...ROUTE,...Object.values(EXTRAS)]){
      const ctx={area:'atlas',world:'neptune',state:{stopKey:stop.id}};
      assert.equal(localTitle(ctx,lang),prefix+' · '+stop[lang][0]);
    }
    assert.equal(journalText(lang,'Convective mixture · 21,545 km'),
      (lang==='fr'?'Mélange convectif':'Miscela convettiva')+' · '+(21545).toLocaleString(lang)+' km');
    assert.equal(journalText(lang,'≈ 5.7 g/cm³'),'≈ 5,7 g/cm³');
    assert.equal(journalText(lang,'121.3° W'),'121,3° O');
    assert.equal(journalText(lang,'735 km/h NW'),'735 km/h NO');
    assert.equal(journalText(lang,'0.20 bar'),'0,20 bar');
    assert.equal(journalText(lang,'S/2021 N 1'),'S/2021 N 1');
    assert.equal(journalText(lang,'10 / 27'),'10 / 27');
    assert.equal(localTitle({area:'atlas',world:'neptune',state:{}},lang),null);
  }
  assert.equal(journalText('en','21,545 km'),'21,545 km');
});

test('Automatische Wolkenflüge lassen acht Sekunden nach der Erzählung und reagieren sofort auf Eingaben',()=>{
  const a=create('cold');
  const classes=new Set(),doc=globalThis.document;
  try{
    globalThis.document={getElementById:()=>({
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},querySelector:()=>null
    })};
    let reached=null;
    Object.assign(a,{auto:true,points:new Set(),duration:50,atStop:40,talking:true,guide:i=>{reached=i}});
    advanceTour(a,15);
    close(a.atStop,42);
    assert.equal(classes.size,0);
    a.talking=false;advanceTour(a,2);
    assert.ok(classes.has('gt-rest'));
    wakeGuide(a);assert.equal(classes.size,0);
    a.manualScroll=true;advanceTour(a,3);
    assert.equal(classes.size,0);
    a.tourPanel='sources';advanceTour(a,10);close(a.atStop,47);
    a.tourPanel=null;advanceTour(a,3);
    assert.equal(reached,a.stop+1);
  }finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc}
});

test('Nur bildfüllende Fotos und Grafiken unterbrechen das Zeichnen der 3D-Szene',()=>{
  const a=create('layers');
  assert.equal(coversScene(a),false);
  a.trail.photo=true;assert.equal(coversScene(a),true);
  assert.equal(coversScene(create('descent')),false);
  assert.equal(coversScene(create('solar')),true);
  assert.equal(coversScene({...create('ice'),extra:'diamonds'}),false);
  assert.equal(coversScene({...create('moons'),extra:'capture'}),true);
  assert.equal(coversScene(create('size')),false);
});

test('Station 21 startet mit Licht und behält die Wahl beim Abstieg bei',()=>{
  const a=create('descent');
  assert.equal(a.tune.lamp,true);
  evolveScene(a,12);
  close(a.cam.h,0);
  assert.equal(a.tune.lamp,true);
  a.tune.lamp=false;
  evolveScene(a,12);
  close(a.cam.h,AIR_LEVELS.at(-1));
  assert.equal(a.tune.lamp,false);
  enterScene(a,ROUTE[a.stop]);
  close(a.cam.h,AIR_LEVELS[0]);
  assert.equal(a.tune.lamp,true);
  a.stop=lookupStop('drift');
  enterScene(a,ROUTE[a.stop]);
  assert.equal(a.tune.lamp,false);
});

test('Beim Abstieg lässt sich die Tabelle für den freien Blick in den Lichtkegel ausblenden',()=>{
  const a=create('descent');
  for(const lang of languages){
    a.tourLang=lang;
    for(const key of ['lamp','hideTableAndText','tableAndText'])assert.ok(word(lang,key));
    a.fold=true;
    assert.equal(illustration(a,'descent'),'');
    a.fold=false;
    assert.equal(illustration(a,'descent'),descentTable(lang));
  }
});

test('Station 19 nähert sich der Wolkendecke und bleibt über den höchsten Modellwolken',()=>{
  const tops=CLOUDS.iceHeight+cloudLevels(CLOUDS).iceHalf;
  const a=create('layers'),startPitch=a.cam.pitch;
  close(a.cam.h,create('clouds').cam.h);
  for(let i=0;i<140;i++){
    const height=a.cam.h;
    evolveScene(a,.1);
    assert.ok(a.cam.h<=height&&a.cam.h>tops);
  }
  assert.ok(a.cam.h<tops+1);
  assert.ok(a.cam.pitch>startPitch);
});
