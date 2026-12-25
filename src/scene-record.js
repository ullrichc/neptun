import {pictureChoice,restorePictures} from './cloud-compare.js';
import {windReading} from './wind-reading.js';
import {measure,pressure} from './format.js';
import {Vector2,Vector3,Quaternion} from 'three';
import {R,STORMS,atmosphere,clamp,weather,stormLon} from './physics.js';
import {moons} from './moons.js';
import {dateOf,planetNames,first,last,skyBodies} from './ephemeris.js';
import {FreeCamera} from './free-camera.js';
import {MODELS,LAYERS,readings,sampleInterior} from './interior.js';
import {interiorHere} from './deep-view.js';
import {references} from './size.js';
import {controls,readingsUI,ringNames,durationText,library} from './atlas-ui.js';
import {english,language} from './i18n.js';
import {LANGS,TOUR,currentStop,savedStop} from './tour.js';
import {journalText,localTitle} from './tour/logbook.js';
import {guideFrozen} from './tour/flight.js';
import {isRoute} from './journey.js';
import {attachJournal,entryDestination} from './journal.js';
import {archiveContext,returnToArchive,world} from './archive-record.js';

const label={planet:['Planet','Planet'],air:['Wolkenflug','Cloud flight'],interior:['Inneres','Interior'],
  free:['Freiflug','Free flight'],rings:['Ringe','Rings'],moons:['Monde','Moons'],system:['Sonnensystem','Solar system'],
  wind:['Windfeld','Wind field'],storm:['Wirbel','Vortex'],detail:['Wolkenbänder','Cloud bands'],
  flight:['Flugbahn','Flight path'],sources:['Daten und Quellen','Data and sources'],modelInfo:['Zum Modell','Model details'],
  settings:['Farben und Einstellungen','Colours and settings']};
const phase={approach:['Anflug','Approach'],circle:['Kreisbahn','Circular orbit'],closest:['Tiefster Punkt','Closest approach'],departure:['Abflug','Departure'],end:['Flug beendet','Flight complete']};
const deEn=de=>[String(de),english(String(de))];
const num=(n,unit='',digits=1)=>['de-DE','en-GB'].map(loc=>n.toLocaleString(loc,{maximumFractionDigits:digits})+unit);
const pair=(a,b)=>[0,1].map(i=>[a,b].map(t=>Array.isArray(t)?t[i]:t).join(' · '));
const latLon=({lat,lon})=>[0,1].map(i=>num(Math.abs(lat),'°',3)[i]+(lat<0?' S':' N')+' · '+num(Math.abs(lon),'°',3)[i]+(lon<0?' W':i?' E':' O'));
const tag=(s,max=360)=>typeof s==='string'?s.slice(0,max):'';
const flag=v=>v?['an','on']:['aus','off'];
const snap=(obj,keys)=>Object.fromEntries(keys.split(' ').filter(k=>obj[k]!=null&&['string','number','boolean'].includes(typeof obj[k])).map(k=>[k,obj[k]]));
const cameraKeys='scene frame az lat h pitch heading roll turn zoom id track moonGroup paired voyager fitted driftKm throttle aimAt moon';
function poseState(c){
  return {...snap(c,cameraKeys),r:c.r.toArray(),q:c.q.toArray(),lens:c.mount.lens.toArray(),center:c.mount.center.toArray()};
}
function saveScene(a){
  // Free flight and a flight path each have a back button. Keep their
  // return views too. Neither snapshot may refer back to the current camera.
  const prior=b=>saveScene({...a,...b,freeBack:null,beforeJourney:b.journey?a.beforeJourney:null,
    journey:b.journey??null,tune:{...a.tune,lamp:b.light??b.lamp},stop:null,compare:null,menu:null});
  const c=a.cam;
  const state={...snap(a,'page topic time rate pause depth model deepLight dive moon group planet storm ring map mapAngle mapZoom mapTilt ecliptic grid labels winds followStorm fold menu'),
    tune:snap(a.tune,'mode lamp hue saturation light'),cam:poseState(c),
    width:a.layout.w,height:a.layout.h,stop:a.stop};
  if(a.stop!==null){
    state.stopKey=currentStop(a).id;
    state.tourLang=a.tourLang;
    state.tourView={...snap(a.trail||{},'manual elapsed photo earth wind scroll'),extraPhoto:!!a.extraPhoto};
  }
  if(a.freeBack)state.freeBack=prior(a.freeBack);
  else if(a.journey&&a.beforeJourney)state.beforeJourney=prior(a.beforeJourney);
  if(a.hubble)state.hubble=a.hubble.index;
  if(a.pin)state.pin=snap(a.pin,'lat lon');
  if(a.journey)state.journey=snap(a.journey,'id epoch time');
  if(a.compare)state.compare={id:a.compare.id,pin:a.compare.pin.toArray(),opacity:a.compare.opacity};
  if(a.page==='interior'){
    const d=a.deep;
    state.deep={...snap(d,'cutZoom intoZoom angle'),look:d.look.toArray(),q:d.q.toArray()};
  }
  if(a.menu){
    const pane=document.getElementById('ax-menu');
    state.scroll=pane.scrollTop;
    const disc=a.skyPair&&a.menu==='sources'&&pictureChoice(pane);
    if(disc)state.disc=disc;
  }
  return state;
}
export function snapshot(a){
  if(a.archive){
    const c=archiveContext(a.archive);
    c.state.from=saveScene(a);
    if(a.stop!==null)c.facts.push([['Tourabschnitt','Tour stop'],String(a.stop+1)+' / '+TOUR.length]);
    return c;
  }
  const c=a.cam,state=saveScene(a),facts=[];
  const add=(de,en,value)=>facts.push([[de,en],value]);
  const position=(p)=>add('Breite und Länge','Latitude and longitude',latLon(p));
  const titleAt=()=>label[a.topic]||label[a.page];
  let title=titleAt(),subtitle=null;
  if(a.journey){
    const j=a.journey;
    title=j.moon?['Vorbeiflug an '+j.moon.name,'Flyby of '+j.moon.name]:j.id==='orbit'?['Tiefer Orbit','Low orbit']:['Vorbeiflug','Flyby'];
    subtitle=pair(phase[j.phase],num(j.alt,' km'));
    add('Flugzeit','Flight time',durationText(j.time-j.start));
    add('Flugphase','Phase',phase[j.phase]);
    add(j.moon?'Höhe über dem Mond':'Höhe über 1 bar',j.moon?'Altitude above moon':'Altitude above 1 bar',num(j.alt,' km'));
    add(j.moon?'Tempo relativ zum Mond':'Bahngeschwindigkeit',j.moon?'Speed relative to moon':'Orbital speed',num(j.speed,' km/s',2));
    add('Sonnenhöhe','Sun elevation',num(j.light,'°'));
    add('Flugbahn','Trajectory',['Berechnetes Modell','Calculated model']);
  }else if(a.hubble){
    title=['Hubble-Aufnahmen','Hubble images'];
    subtitle=a.hubble.frame.start;
    add('Aufnahmedatum','Image date',subtitle);
    add('Darstellung','Display',['Falschfarben','False colour']);
  }else if(a.page==='moons'){
    const m=moons[a.moon];
    const scene=c.moonGroup;
    subtitle=pair(m.name,scene===-1?['Nahansicht','Close-up']:scene===2?['Alle Bahnen','All orbits']:['Umlaufbahnen','Orbits']);
    add('Ausgewählter Mond','Selected moon',m.name);
    add('Durchmesser','Diameter',num(m.radius*2,' km',2));
    add('Abstand zum Zentrum','Distance to centre',num(a.sky.moons[m.i].length(),' km',0));
    if(c.voyager)add('Licht','Lighting',['Voyager-Seite · künstlich','Voyager view · artificial']);
  }else if(a.page==='rings'){
    subtitle=ringNames[a.ring];
    add('Ring','Ring',subtitle);add('Darstellung','Display',['Kontrast verstärkt','Enhanced contrast']);
    add('Perspektive','View',c.scene==='rings'?['Übersicht','Overview']:['Nahansicht','Close-up']);
  }else if(a.page==='system'){
    const index=a.planet;
    const body=[planetNames[index],['Sun','Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'][index]];
    subtitle=pair(a.map?['Bahnen','Orbits']:['Himmel','Sky'],body);
    add('Himmelskörper','Body',body);
    const distance=a.sky.planets[index].length();
    if(distance>1)add('Entfernung','Distance',num(distance,' km',0));
    if(a.map)add('Neigung der Karte','Map tilt',num(a.mapTilt*180/Math.PI,'°'));
    else add('Ekliptik','Ecliptic',flag(a.ecliptic));
  }else if(a.page==='interior'||c.inside){
    const s=a.extra==='diamonds'&&a.diamondSample?a.diamondSample:a.sample,d=readings(s);
    subtitle=pair(deEn(LAYERS[s.layer][0]),deEn(d.depth));
    add('Hypothese','Hypothesis',pair(s.id,deEn(MODELS[s.id].name)));
    add('Tiefe','Depth',deEn(d.depth));
    add('Druck im Modell','Model pressure',deEn(d.p));
    add('Temperatur im Modell','Model temperature',a.stop!==null&&s.T!==null?
      deEn(Math.round(s.T-273.15)+' °C · '+Math.round(s.T)+' K'):deEn(d.T));
    add('Dichte im Modell','Model density',deEn(d.rho));
    add('Blick','View',a.dive||c.inside||a.extra==='diamonds'?['In der Schicht','Inside the layer']:['Querschnitt','Cutaway']);
  }else if(a.page==='free'||a.page==='planet'||a.page==='air'){
    const p=a.pin||{lat:c.lat,lon:c.lon,h:c.h};
    if(c.aimAt>=0&&a.page==='free'){
      subtitle=moons[c.aimAt].name;
      add('Blickziel','Target',subtitle);add('Höhe über dem Mond','Altitude above the moon',num(c.range,' km',2));
    }
    if(a.topic==='storm'){
      subtitle=deEn(STORMS[a.storm].title);add('Atmosphärenmodell','Atmosphere model',subtitle);
      add('Wirbelzentrum','Vortex centre',latLon({lat:STORMS[a.storm].lat,lon:stormLon(STORMS[a.storm],a.time)}));
    }
    if(a.pin||c.air||a.topic==='detail'||a.page==='free'||a.topic==='wind'){
      position(p);
      if(!subtitle)subtitle=latLon(p);
      add('Kamerahöhe über 1 bar','Altitude above 1 bar',num(c.h,' km',2));
    }
    if(c.air||a.pin||a.topic==='detail'||a.topic==='wind'){
      const h=a.page==='air'||a.page==='free'&&c.air?c.h:0;
      if(a.page==='planet')add('Ort der Modellwerte','Location of readings',['Am ausgewählten Ort bei 1 bar','At the selected location at 1 bar']);
      const m=atmosphere(h),flow=weather(p.lat,p.lon,m.p,a.time);
      add('Druck im Modell','Model pressure',deEn(pressure(m.p)));
      add('Temperatur im Modell','Model temperature',a.stop!==null&&m.T!=null?
        pair(num(m.T-273.15,' °C'),num(m.T,' K')):num(m.T,' K'));
      add('Wind im Modell','Model wind',['de','en'].map(lang=>windReading(flow.east,flow.north,flow.vertical,lang)));
    }
    if(c.frame==='wind'){
      subtitle=pair(['Im Wind','Drifting'],num(c.driftKm,' km',2));
      add('Vom Wind getragen','Carried by wind',num(c.driftKm,' km',3));
    }
    add('Standpunkt','Reference frame',c.frame==='wind'?['Im Wind','Drifting']:c.frame==='space'?['Im Raum','In space']:c.frame==='moon'?['Mit dem Mond','With the moon']:['Mit dem Planeten','With the planet']);
  }
  if(a.compare){
    const v=a.compare;
    add('Ansicht','View',title);
    title=['Größenvergleich','Size comparison'];
    subtitle=deEn(v.ref.title);
    add('Vergleichsgröße','Reference',subtitle);
    if(v.reference?.label)add('Bezugsebene','Reference plane',deEn(v.reference.label));
    if(v.id==='square'&&Number.isFinite(v.scale))add('Rasterabstand','Grid spacing',deEn(measure(v.scale)));
    else if(v.dimensions)add('Größe des Umrisses','Outline dimensions',deEn(v.dimensions));
    add('Bildbreite','View width',deEn(measure(v.width)));
  }
  if(a.stop!==null){
    const step=currentStop(a);
    add('Tourabschnitt','Tour stop',a.stop===TOUR.length?['Abschluss','Conclusion']:
      String(a.stop+1)+' / '+TOUR.length);
    if(LANGS[a.tourLang])add('Sprache der Tour','Tour language',LANGS[a.tourLang]);
    if(a.extra)add('Vertiefung','In depth',[step.de[0],step.en[0]]);
    if(a.extra?a.extraPhoto:a.trail?.photo)add('Bild','Image',a.extra?'Hubble + Webb':'Voyager 2');
    title=pair(['Tour','Tour'],[step.de[0],step.en[0]]);
  }
  if(a.menu){
    add('Geöffnet über','Opened from',title);
    title=label[a.menu]||title;
    const pane=document.getElementById('ax-menu'),box=pane.getBoundingClientRect();
    const item=[...pane.querySelectorAll('.ax-cite b,.ax-study strong')].find(x=>x.getBoundingClientRect().bottom>=box.top&&x.getBoundingClientRect().top<=box.bottom);
    if(item)subtitle=tag(item.textContent);
    if(state.disc){
      const image=pane.querySelector('[data-photo]:not([hidden])')?.getBoundingClientRect();
      if(image&&image.bottom>=box.top&&image.top<=box.bottom){
        subtitle=['Hubble und Modell vergleichen','Compare Hubble and model'];
        add('Bild','Image',state.disc==='model'?['Modell','Model']:['Hubble-Messkarte','Hubble map']);
        add('Hubble-Aufnahme','Hubble observation',a.skyPair.date);
        add('Bildmitte','Centre of image',a.skyPair.position);
      }
    }
  }
  if(!a.hubble&&a.page!=='interior'){
    const time=dateOf(a.time);
    add('Zeit im Modell','Model time',['de-DE','en-GB'].map(locale=>time.toLocaleString(locale,
      {timeZone:'UTC',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' TDB'));
    add('Zeitablauf','Playback',a.pause||a.menu||a.compare||a.stop!==null&&guideFrozen(a)?['Pausiert','Paused']:num(a.rate,'×',2));
  }
  if(!a.map){
    const colours=[['Kontrast','Contrast'],['Naturnah','Natural'],['Falschfarbe','False colour'],['Windkarte','Wind map']];
    if(!a.hubble&&a.page!=='interior'&&a.page!=='system'&&colours[a.tune.mode])add('Farbe','Colour',colours[a.tune.mode]);
    add('Zusatzlicht','Extra light',flag(a.page==='interior'?a.deepLight:a.tune.lamp));
    const direction=new Vector3(0,0,-1).applyQuaternion(c.q);
    const az=Math.atan2(direction.x,direction.z)*180/Math.PI,el=Math.asin(clamp(direction.y,-1,1))*180/Math.PI;
    if(a.page!=='interior')add('Blickrichtung im Raum (Länge · Breite)','View direction in space (longitude · latitude)',pair(num(az,'°'),num(el,'°')));
  }
  return {world,area:'atlas',title,subtitle,facts,state};
}
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e11);
const valid=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const index=(v,limit)=>Number.isInteger(v)&&v>=0&&v<limit;
function pickNumbers(dest,src,keys,min=-1e6,max=1e6){
  for(const key of keys.split(' '))if(valid(src?.[key],min,max))dest[key]=src[key];
}
function pickFlags(dest,src,keys){
  for(const key of keys.split(' '))if(typeof src?.[key]==='boolean')dest[key]=src[key];
}
// Only replay known view fields, never HTML, URLs, selectors or arbitrary keys
// supplied by a backup. A restored observation starts still so it can be read.
export function restoreScene(a,s,level=0){
  const restoreParent=b=>{
    if(!b||level>=2||b.page==='free'||b.archive||b.stop!=null||b.page==='flight'&&s.page==='flight')return;
    restoreScene(a,b,level+1);
    a.pause=b.pause!==false;
  };
  if(!s||!valid(s.time,first,last)||!['planet','air','free','rings','moons','system','flight','interior'].includes(s.page))throw Error('View unavailable');
  if(a.archive){a.archive.help?.close();a.archive.exit()}
  a.keys.clear();a.points.clear();a.pad.clear();a.last=0;
  a.open('planet');
  if(s.archive){
    if(level===0&&s.from&&!s.from.archive)restoreScene(a,s.from);
    returnToArchive(a,s.archive);return;
  }
  const c=s.cam;
  if(!c||!vector(c.r,3)||!vector(c.q,4)||!vector(c.lens,2)||!vector(c.center,2))throw Error('Unknown camera');
  if(index(s.moon,moons.length))a.moon=s.moon;
  if(index(s.storm,STORMS.length))a.storm=s.storm;
  if(index(s.ring,ringNames.length))a.ring=s.ring;
  if(index(s.planet,planetNames.length))a.planet=s.planet;
  if(index(s.group,3))a.group=s.group;
  if(typeof s.model==='string'&&Object.hasOwn(MODELS,s.model))a.model=s.model;
  if(valid(s.depth,0,R))a.depth=s.depth;
  a.position(s.time);
  const restoredStop=savedStop(s);
  if(restoredStop!==null){
    const voice=a.readAloud;a.readAloud=false;
    if(Object.hasOwn(LANGS,s.tourLang)){a.tourLang=s.tourLang;a.refreshVoice(false)}
    a.guide(restoredStop,s.stopKey);a.readAloud=voice;a.auto=false;
    if(s.tourView){
      pickFlags(a.trail,s.tourView,'manual photo earth');
      pickNumbers(a.trail,s.tourView,'elapsed wind scroll',0,1e7);
      a.extraPhoto=!!s.tourView.extraPhoto;a.tourScroll=a.trail.scroll;
    }
    a.clearCompare();a.position(s.time);
    if(a.hubble&&index(s.hubble,11))a.hubble.seek(s.hubble);
  }else if(s.page==='flight'&&isRoute(s.journey?.id)){
    restoreParent(s.beforeJourney);
    a.startJourney(s.journey.id,true,s.journey.epoch);
    a.seekJourney(s.time);
  }else if(s.page==='free'){
    const moon=index(c.moon,moons.length)?c.moon:null;
    restoreParent(s.freeBack);
    a.toggleFree();
    a.position(s.time);
    const q=new Quaternion().fromArray(c.q).normalize();
    const lens=new Vector2().fromArray(c.lens);
    lens.y=clamp(lens.y,.001,35);
    const pose={r:new Vector3().fromArray(c.r),q,center:new Vector2().fromArray(c.center),lens};
    a.cam=new FreeCamera(pose,a.layout,a.sky,'space',moon);
    a.zone=a.cam.zone;
    if(Number.isInteger(c.aimAt)&&valid(c.aimAt,-2,moons.length-1))a.cam.aimAt=c.aimAt;
  }else if(s.page==='planet'){
    a.open(s.topic==='wind'?'wind':s.topic==='storm'?'storm':'planet',a.storm);
    if(s.topic==='detail')a.topic='detail';
  }else if(s.page==='moons')a.open(c.scene==='moon'?'moon':'moons',a.moon);
  else if(s.page==='system')a.open(s.map?'map':'sky');
  else if(['interior','rings','air'].includes(s.page))a.open(s.page);
  a.pause=true;
  const cam=a.cam;
  if(a.page==='moons'&&c.scene==='orbits'&&index(c.id,3))cam.orbit('orbits',c.id);
  if(a.page==='rings'&&['ringPass','arcs'].includes(c.scene))cam.orbit(world==='uranus'?'ringPass':'arcs');
  if(cam.scene!=='free'){
    pickNumbers(cam,c,'az lat pitch heading roll turn');pickNumbers(cam,c,'zoom',.001,300);
    pickFlags(cam,c,'voyager paired fitted');
    if(cam.scene==='planet'&&valid(c.h,-92,1e10)){cam.h=c.h;cam.dest=c.h}
    if(cam.scene==='sky'&&skyBodies.includes(c.track))cam.track=c.track;
    cam.pivot=cam.focus=cam.nextZoom=null;
  }else pickNumbers(cam,c,'throttle',-5,5);
  if(['space','planet','wind'].includes(c.frame)||c.frame==='moon'&&cam.tether)cam.frame=c.frame;
  pickNumbers(cam,c,'driftKm',0,1e12);
  cam.time=a.time;
  if(s.pin&&valid(s.pin.lat,-90,90)&&valid(s.pin.lon,-360,360))a.pin={lat:s.pin.lat,lon:s.pin.lon};
  pickNumbers(a,s,'mapAngle mapTilt');pickNumbers(a,s,'mapZoom',.6,65);
  pickNumbers(a,s,'rate',.25,432000);pickFlags(a,s,'ecliptic labels grid winds followStorm fold deepLight');
  pickFlags(a.tune,s.tune,'lamp');if(index(s.tune?.mode,4))a.tune.mode=s.tune.mode;
  pickNumbers(a.tune,s.tune,'saturation',0,200);pickNumbers(a.tune,s.tune,'light',30,170);pickNumbers(a.tune,s.tune,'hue',-180,180);
  if(a.page==='interior'){
    const d=s.deep;
    a.sample=sampleInterior(a.model,a.depth);a.dive=!!s.dive;
    if(vector(d?.q,4))a.deep.q.fromArray(d.q).normalize();
    if(vector(d?.look,4))a.deep.look.fromArray(d.look).normalize();
    pickNumbers(a.deep,d,'cutZoom intoZoom',.4,4);pickNumbers(a.deep,d,'angle');
  }else{
    if(cam.inside)a.sample=interiorHere(a.model,cam.r);
    // Older entries may contain camera-relative cloud offsets. The saved
    // position and simulation clock identify the whole atmosphere now.
    a.prepareScene(0,0,0);
  }
  if(s.compare&&typeof s.compare.id==='string'&&Object.hasOwn(references,s.compare.id)){
    a.startCompare(a.stop!==null);
    if(a.compare){
      a.compare.select(s.compare.id);
      if(vector(s.compare.pin,2))a.compare.pin.fromArray(s.compare.pin);
      pickNumbers(a.compare,s.compare,'opacity',0,100);
    }
  }
  if(['sources','modelInfo','settings'].includes(s.menu))a.menu=s.menu;
  if(restoredStop!==null){
    a.fit();
    if(s.model&&Object.hasOwn(MODELS,s.model)&&a.page==='interior'){
      a.model=s.model;a.sample=sampleInterior(a.model,a.depth);
    }
    a.trail.earth=!!a.compare&&currentStop(a).id==='spot';
    const scroll=document.querySelector('#ne-tour .gt-scroll');
    if(scroll)scroll.scrollTop=a.tourScroll||0;
  }
  a.view.airResolve.reset();a.last=0;controls(a);readingsUI(a);
  if(a.menu==='sources'&&a.skyPair)restorePictures(document.getElementById('ax-menu'),s.disc);
  if(a.menu&&valid(s.scroll,0,1e6))document.getElementById('ax-menu').scrollTop=s.scroll;
}

export function atlasJournal(a){
  let talking=false;
  const journalLang=()=>a.stop===null?language():a.tourLang;
  const book=attachJournal({
    world,lang:journalLang,translate:journalText,localTitle,snapshot:()=>snapshot(a),
    freeze(){
      a.keys.clear();a.pad.clear();a.points.clear();a.tap=null;
      if(a.freeBack)a.cam.wheel=0;
      a.audio.focus(false);
      talking=!!(a.readAloud&&a.stop!==null&&a.speech?.speaking&&!a.speech.paused);
      if(talking)a.speech.pause();
    },
    unfreeze(){
      a.last=0;
      if(talking)a.speech?.resume();
      a.audio.focus(!document.hidden&&!a.archive);
      if(a.pendingResize){a.pendingResize=false;a.resize()}
    },
    canRestore(c){
      if(c.area==='pair'&&world==='uranus')return journalLang()==='de'?'Vergleich öffnen':journalText(journalLang(),'Open comparison');
      if(c.world!==world)return '';
      if(c.area==='library')return journalLang()==='de'?'In der Bibliothek öffnen':journalText(journalLang(),'Open in library');
      if(c.area==='atlas'&&c.state?.page)return journalLang()==='de'?'Ansicht wieder öffnen':journalText(journalLang(),'Reopen view');
    },
    restore(c,id){
      if(c.area==='library')location.assign(entryDestination(library(),c,id));
      else if(c.area==='pair')location.assign(entryDestination((document.documentElement.dataset.giants||'./eisriesen.html')+'?lang='+language(),c,id));
      else restoreScene(a,c.state);
    }
  });
  return book;
}
