import test from 'node:test';
import assert from 'node:assert/strict';
import {entryDestination,localView,createDraft,backup,parseBackup} from '../src/journal-store.js';
import {archiveContext,world} from '../src/archive-record.js';
import {windReading} from '../src/wind-reading.js';
import {weather} from '../src/physics.js';

test('Lokale Dateien öffnen eine Ansicht auch mit getrennten Speichern. Der Text bleibt in der Ursprungsdatei.',()=>{
  const files='file:///Demo%20A/Atlas.html',key='saved-42';
  for(const [area,view] of [['atlas',{page:'flight',time:16800,cam:{r:[1.2,2,3],q:[0,0,0,1]}}],
    ['library',{tab:'catalog',term:'Stürme & Wolken #2',work:{id:'ABC',year:1992,doi:'10.1/xy#z'}}],
    ['pair',{seconds:59282.1,axes:true,dayChoice:1}]]){
    const planet=area==='pair'?'pair':world;
    const c={area,world:planet,title:'Test',facts:[],state:view,text:'Privater Text'};
    const url=entryDestination('./Ziel.html?lang=de',c,key,files);
    assert.equal(url.searchParams.get('lang'),'de');
    assert.equal(url.searchParams.get('entry'),key);
    assert.equal(decodeURIComponent(url.href).includes('Privater Text'),false);
    assert.deepEqual(localView(url,area,planet),{area,world:planet,state:view});
    assert.equal(localView(url,'other',planet),null);
    assert.equal(localView(url,area,'other'),null);
    const net=entryDestination('./Ziel.html?lang=de',c,key,'https://example.org/');
    assert.equal(net.hash,'');assert.equal(net.search,'?lang=de&entry=saved-42');
    net.hash=url.hash;assert.equal(localView(net,area,planet),null);
    url.hash='#ice-view=%FF';assert.equal(localView(url,area,planet),null);
    url.hash='#ice-view='+encodeURIComponent(JSON.stringify({area,world:planet,state:{constructor:'invalid'}}));
    assert.equal(localView(url,area,planet),null);
  }
});
test('Der Wind berücksichtigt alle drei Geschwindigkeitsanteile und die gewählte Sprache',()=>{
  assert.equal(windReading(0,0,0,'de'),'0 km/h');
  assert.equal(windReading(-10,0,0,'en'),'36 km/h W');
  assert.equal(windReading(10,10,0,'de'),'51 km/h NO');
  assert.equal(windReading(10,10,0,'en'),'51 km/h NE');
  assert.equal(windReading(0,0,-10,'de'),'36 km/h ↓');
  const v=weather(15,39,1,0);
  const read=lang=>windReading(v.east,v.north,v.vertical,lang);
  assert.ok(read('en').startsWith(Math.round(3.6*v.speed).toLocaleString('en-GB')+' km/h '));
  if(world==='uranus'){
    assert.equal(read('de'),'40 km/h NO');assert.equal(read('en'),'40 km/h NE');
  }
});
const stored=c=>parseBackup(backup([{...createDraft(c),text:'Wie sicher ist das?'}]))[0].context;
const field=(c,key)=>c.facts.find(([k])=>k[0]===key)?.[1];
import {FITS,maps} from '../src/solar.js';
import {ALMA} from '../src/thermal.js';
const ar={index:0,lag:2,fit:FITS[2],model:false,help:{open:false},zoom:1,camera:{lat:12,lon:24}};
test('Sonnenzyklus und Wolken halten beide Jahre fest. Auch Messlücken bleiben erkennbar.',()=>{
  const c=stored(archiveContext(ar));
  assert.equal(field(c,'UV-Messjahr'),'1992');assert.equal(field(c,'Wolkenmessjahr'),'1994');
  assert.equal(field(c,'Versatz in Jahren'),'2');
  const index=ar.fit.data.findIndex(y=>y.cloud==null);
  const gap=stored(archiveContext({...ar,index}));
  assert.equal(field(gap,'Darstellung')[1],'No observation');
  const model=stored(archiveContext({...ar,index,model:true}));
  assert.match(field(model,'Darstellung')[0],/Hypothese/);
  assert.equal(field(model,'Wolkenmesswert')[0],'Keine Daten');
});
test('Hubble und ALMA nennen ihre eigenen Messdaten. ALMA bewahrt das Verfahren und die Unsicherheit.',()=>{
  const c=stored(archiveContext({...ar,spot:true,index:4}));
  assert.equal(field(c,'Aufnahmedatum'),maps[4].start);
  for(const method of [0,1]){
    const note=stored(archiveContext({...ar,thermal:true,therm:{x:0,y:0,method}}));
    assert.equal(note.state.archive.method,method);
    assert.ok(field(note,'Beobachtung').includes('2016-04-30'));
    if(ALMA.levels[0][method][0]){
      assert.ok(field(note,'Untere Grenze (1σ)')[0].endsWith(' K'));
      assert.ok(field(note,'Obere Grenze (1σ)')[0].endsWith(' K'));
    }
  }
});
