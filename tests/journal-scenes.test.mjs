import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2,Quaternion} from 'three';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {FreeCamera} from '../src/free-camera.js';
import {Sky} from '../src/ephemeris.js';
import {Journey,flybyMoon} from '../src/journey.js';
import * as system from '../src/moons.js';
import {SUN,STORMS} from '../src/physics.js';
import {TOUR,ROUTE,EXTRAS,savedStop} from '../src/tour.js';
import {createDraft,backup,parseBackup} from '../src/journal-store.js';

// Load the real local scene resources just as the browser bundle does.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const hooks=registerHooks({load(url,ctx,next){
  if(url.endsWith('.bin'))return {format:'module',shortCircuit:true,
    source:"import {readFileSync} from 'node:fs';export default readFileSync(new URL(import.meta.url));"};
  if(!url.endsWith('.glsl'))return next(url,ctx);
  const source='export default '+JSON.stringify(readFileSync(new URL(url),'utf8'));
  return {format:'module',shortCircuit:true,source};
}});
const {snapshot}=await import('../src/scene-record.js');
const {ids,sampleInterior,profiles}=await import('../src/interior.js');
const {references}=await import('../src/size.js');
const {ringNames}=await import('../src/atlas-ui.js');
hooks.deregister();
profiles(readFileSync(new URL('../assets/interior.bin',import.meta.url)));
const sky=new Sky(readFileSync(new URL('../assets/horizons.bin',import.meta.url)));
system.installMoonTracks?.(sky.rows);
const layout=composition(1440,840);
function start(page='planet',topic=page){
  sky.set(0);SUN.copy(sky.planets[0]).normalize();
  const cam=new AtlasCamera(layout);cam.time=0;cam.compose(sky);
  return {page,topic,sky,layout,cam,rate:20,time:0,stop:null,view:{},tune:{lamp:false,mode:0,light:100,saturation:100,hue:0},
    map:false,model:ids[0],ring:0,moon:0,storm:0,planet:3,depth:6400,pause:true};
}
function recorded(scene){
  const c=snapshot(scene);
  const entry=parseBackup(backup([{...createDraft(c),text:'Ansicht'}]))[0];
  assert.ok(entry.context.title,scene.page);
  assert.ok(!JSON.stringify(entry.context.facts).match(/NaN|undefined|Infinity/),scene.page);
  return entry.context;
}
const field=(c,key)=>c.facts.find(([k])=>k[0]===key)?.[1];
test('Jeder Mond, Ring und Himmelskörper bleibt nach der Sicherung erkennbar',()=>{
  let a=start('moons');
  for(const [i,m] of system.moons.entries()){
    a.moon=i;a.cam.orbit('moon',i);a.cam.compose(sky);
    assert.equal(field(recorded(a),'Ausgewählter Mond'),m.name);
  }
  a=start('rings');a.cam.orbit('rings');a.cam.compose(sky);
  for(const [i,r] of ringNames.entries()){
    a.ring=i;
    assert.equal(field(recorded(a),'Ring'),r);
  }
  a=start('system');a.mapTilt=.37;
  for(const map of [false,true])for(let i=0;i<9;i++){
    a.map=map;a.planet=i;
    assert.equal(recorded(a).state.planet,i);
  }
});
test('Stürme, Winddrift, Vergleich und alle Tourtexte erhalten ihren eigenen Kontext',()=>{
  const a=start('planet','storm');
  for(let i=0;i<STORMS.length;i++){
    a.storm=i;assert.ok(field(recorded(a),'Wirbelzentrum'));
  }
  a.topic=a.page='air';a.cam.at(39,15,0,0);a.cam.frame='wind';a.cam.driftKm=123;
  const air=recorded(a);
  assert.equal(air.state.tune.mode,0);
  assert.equal(field(air,'Farbe')[0],'Kontrast');
  assert.equal(field(air,'Vom Wind getragen')[0],'123 km');
  if(air.world==='uranus')assert.equal(field(air,'Wind im Modell')[0],'40 km/h NO');
  for(const [id,ref] of Object.entries(references)){
    a.compare={id,ref,pin:new Vector2(.51,.21),width:4217.43,opacity:88};
    const c=recorded(a);
    assert.equal(c.state.compare.id,id);
    assert.equal(field(c,'Bildbreite')[0],'4.217 km');
    assert.equal(field(c,'Bildbreite')[1],'4,217 km');
  }
  a.compare=null;
  for(const [i,stop] of TOUR.entries()){
    a.stop=i;const c=recorded(a);
    assert.equal(c.title[0],'Tour · '+stop.de[0]);assert.equal(c.title[1],'Tour · '+stop.en[0]);
  }
});
test('Logbuch erhält die Tourtexte in allen Sprachen und die gewählte Variante',()=>{
  const a=start();
  for(const [i,step] of ROUTE.entries())for(const lang of ['de','en','fr','it']){
    a.stop=i;a.tourLang=lang;a.trail={elapsed:6,manual:true,photo:true};
    for(const choice of step.extra?[null,step.extra]:[null]){
      a.extra=choice;
      const c=recorded(a),target=choice?EXTRAS[choice]:step;
      assert.equal(c.state.stopKey,target.id);assert.equal(c.state.tourLang,lang);
      assert.equal(savedStop(c.state),i);assert.equal(c.state.tourView.photo,true);
      assert.equal(c.title[0],'Tour · '+target.de[0]);
    }
  }
});
test('Alle Innenmodelle unterscheiden Querschnitt und Eintauchen',()=>{
  const a=start('interior');
  for(const model of ids)for(const dive of [true,false]){
    a.model=model;a.sample=sampleInterior(model,a.depth);a.dive=dive;
    a.deep={cutZoom:1.75,intoZoom:1,angle:0,look:new Quaternion(),q:new Quaternion()};
    const c=recorded(a);
    assert.equal(c.state.model,model);assert.equal(c.state.dive,dive);
    assert.ok(field(c,'Hypothese')[0].includes(model));assert.ok(field(c,'Temperatur im Modell'));
  }
});
test('Freiflug behält den Weg zurück zur Kamera und zur Ansicht vor dem Flug',()=>{
  for(const id of ['pass','orbit',flybyMoon.name.toLowerCase()]){
    const a=start('flight'),j=new Journey(id,0);
    j.seek(j.turn);a.time=j.turn;sky.set(j.turn);
    a.cam.scene='journey';a.cam.turn=.61;j.compose(a.cam,sky);
    a.journey=j;a.beforeJourney={cam:new AtlasCamera(layout),topic:'home',page:'planet',time:0,lamp:false,pause:false,rate:300};
    const c=recorded(a);
    assert.equal(c.state.journey.time,j.turn);
    a.freeBack={...a};a.page=a.topic='free';a.journey=null;
    a.cam=new FreeCamera({r:a.cam.r,q:a.cam.q,...a.cam.mount},layout,sky,'space',null);
    const free=recorded(a),b=free.state.freeBack;
    assert.equal(b.journey.id,id);assert.equal(b.journey.epoch,j.epoch);assert.equal(b.pause,true);
    assert.equal(b.time,j.turn);assert.equal(b.cam.turn,.61);assert.equal(b.beforeJourney.page,'planet');
  }
});

test('Das Logbuch speichert die Szene ohne vom Weg abhängige Wetterdaten',()=>{
  const a=start('air');
  a.time=182818;sky.set(a.time);a.cam.at(-82.2,89.8,191.3,a.time);a.cam.compose(sky);
  a.view.cloudPoint={lat:12,lon:3,h:99,t:14};
  const original=recorded(a).state;
  assert.equal(original.cloud,undefined);
  assert.equal(original.time,182818);
  assert.equal(original.cam.h,191.3);
  assert.equal(original.cam.lat,89.8);
  a.view.cloudPoint={lat:77,lon:-7,h:420,t:168};
  assert.deepEqual(recorded(a).state,original);
});

test('Das Logbuch unterscheidet Hubble-Karte, Modell und die Kamera hinter dem Menü',async()=>{
  const {pictureChoice,restorePictures}=await import('../src/cloud-compare.js');
  const buttons=['observed','model'].map(disc=>({dataset:{disc},setAttribute(key,state){this.pressed=state}}));
  const images=buttons.map(b=>({dataset:{photo:b.dataset.disc},getBoundingClientRect:()=>({top:153,bottom:400})}));
  const panel={open:false,querySelectorAll:s=>s==='[data-disc]'?buttons:images};
  const menu={
    scrollTop:18,hidden:false,getBoundingClientRect:()=>({top:40,bottom:580}),
    querySelectorAll:()=>[],
    querySelector(s){
      if(s==='.ax-pair')return panel;
      if(s.includes('data-photo'))return images.find(x=>!x.hidden);
      if(panel.open)return buttons.find(x=>x.pressed==='true');
    }
  };
  const old=globalThis.document;
  try{
    globalThis.document={getElementById:id=>id==='ax-menu'?menu:null};
    const a=start('planet');a.menu='sources';
    a.skyPair={date:['1. September 2026','1 September 2026'],position:['19° S · 12° W','19° S · 12° W']};
    const closed=recorded(a);
    for(const disc of ['observed','model']){
      restorePictures(menu,disc);
      const c=recorded(a);
      assert.equal(c.state.disc,disc);assert.equal(c.state.scroll,18);
      assert.deepEqual(c.state.cam,closed.state.cam);
      assert.equal(field(c,'Bild')[0],disc==='observed'?'Hubble-Messkarte':'Modell');
      assert.deepEqual(field(c,'Hubble-Aufnahme'),a.skyPair.date);
      assert.deepEqual(field(c,'Bildmitte'),a.skyPair.position);
      restorePictures(menu,null);assert.equal(pictureChoice(menu),undefined);
      restorePictures(menu,c.state.disc);
      assert.equal(pictureChoice(menu),disc);
      assert.deepEqual(images.filter(x=>!x.hidden).map(x=>x.dataset.photo),[disc]);
    }
    restorePictures(menu,'unknown');
    assert.equal(pictureChoice(menu),undefined);assert.equal(recorded(a).state.disc,undefined);
  }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old}
});
