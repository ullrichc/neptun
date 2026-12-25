import {CLOUDS} from './cloud-profile.js';
import {Vector3 as V,Quaternion} from 'three';
import {atlasJournal,restoreScene} from './scene-record.js';
import {View,aim} from './view.js';
import {Journey,isRoute} from './journey.js';
import {SUN,R,geo,place,clamp,atmosphere,weather,STORMS,stormLon,OMEGA,RAD} from './physics.js';
import {Sky,first,last,DAY,AU,today,NEPTUNE,PLUTO} from './ephemeris.js';
import horizons from '../assets/horizons.bin';
import {makeStarfield} from './starfield.js';
import {AtlasCamera,composition,cloudHeight,skyOverviewZoom} from './atlas-camera.js';
import {FreeCamera} from './free-camera.js';
import {controls,menu,readingsUI,library,$,say as l,number} from './atlas-ui.js';
import {Labels} from './atlas-draw.js';
import {LANGS,currentStop,stopFromQuery,tourLanguage} from './tour.js';
import {advanceTour,changeTourLanguage,leaveTour,readScene,seekObservation,silence,tourAction,visit,wakeGuide} from './tour/player.js';
import {placeComparison,guideFrozen,coversScene,tourLayout} from './tour/flight.js';
import {pictures} from './tour/pictures.js';
import {word} from './tour/labels.js';
import {Archive} from './archive.js';
import {HubbleView} from './hubble-view.js';
import {download} from './download.js';
import {DeepView,interiorHere} from './deep-view.js';
import {sampleInterior} from './interior.js';
import {localize,attachLanguages,chooseLanguage,language} from './i18n.js';
import {capturePose} from './pose.js';
import {Comparator} from './size.js';
import {Soundscape} from './audio.js';
import {ringIntercept} from './rings.js';
import {obscured} from './moons.js';
import {ringNames} from './atlas-ui.js';
import {icon} from './icons.js';
import {dist} from './format.js';

const prefs=()=>({mode:1,hue:0,saturation:100,light:100,lamp:false,quality:'auto',volume:60});

const baseSun=SUN.clone();
const mainPages=['planet','air','interior','rings','moons','system'];
function prepare(){
  const root=$('#root'),world=$('#world'),logo=$('.brand svg');
  const scene=$('#scene'),overlay=$('#overlay'),ink=$('#tracers');
  world.replaceChildren(scene,ink,overlay);ink.hidden=false;
  root.replaceChildren(world,$('#archive'),$('#licenses'),$('#load'));
  root.dataset.state='atlas';root.className='exploring';
  root.insertAdjacentHTML('beforeend',`
    <div id="ax" data-native>
      <div id="ne-tour" data-native hidden></div>
      <div id="ax-shade"></div>
      <div id="ax-top">
        <button id="ax-logo" data-a="home"><span>NEPTUN</span></button>
        <div id="ax-nav" role="navigation"></div><div id="ax-system"></div>
      </div>
      <div id="ax-brief"></div>
      <div id="ax-directions" hidden></div>
      <div id="ax-tags"></div>
      <div id="ax-side" role="region" aria-label="Neptun"></div>
      <div id="ax-expand"></div><div id="ax-rail"></div>
      <button id="ax-attitude" data-a="level" hidden><span>↑</span><b></b><small></small></button>
      <div id="ax-bar"></div><div id="ax-return"></div>
      <div id="ax-menu" role="dialog" aria-labelledby="ax-mtitle" hidden></div>
      <div id="ax-note" role="status" hidden></div>
    </div>`);
  // The fading load screen also contains the emblem. Keep its SVG
  // paint references distinct from the persistent navigation mark.
  $('#ax-logo').insertAdjacentHTML('afterbegin',logo.outerHTML.replaceAll('id="t"','id="ax-t"').replaceAll('id="p"','id="ax-p"').replaceAll('url(#t)','url(#ax-t)').replaceAll('url(#p)','url(#ax-p)'));
  ink.setAttribute('aria-hidden','true');return root;
}
class Atlas{
  constructor(root,bytes){
    this.root=root;this.canvas=$('#scene');
    this.sky=new Sky(bytes);this.tune=prefs();this.audio=new Soundscape(this.tune.volume);
    this.view=new View(this.canvas);this.view.ephemeris=this.sky;
    this.view.stars=makeStarfield(this.view);this.view.u.stellarAtlas.value=1;
    this.view.camOffset=0;
    this.art=new Labels($('#tracers'),$('#ax-tags'));
    this.layout=composition(innerWidth,innerHeight);
    this.cam=new AtlasCamera(this.layout);
    this.time=0;this.model='N124';this.depth=6400;this.deepLight=true;
    this.ecliptic=false;this.mapTilt=0;
    this.moon=7;this.planet=3;this.storm=0;this.ring=4;this.group=1;
    this.labels=true;this.grid=false;this.pause=false;
    this.stop=null;this.tourLang=language();this.pictures=pictures;this.extra=null;
    this.auto=false;this.speech=window.speechSynthesis;this.readAloud=false;
    this.refreshVoice();this.speech?.addEventListener('voiceschanged',()=>this.refreshVoice());
    this.points=new Map();this.keys=new Set();this.pad=new Map();this.frames=0;this.age=0;this.nextUI=0;
    this.resize();
    this.page='planet';this.topic='home';this.rate=300;this.menu=null;this.fold=false;this.clean=false;
  }
  refreshVoice(render=true){
    const voices=this.speech?.getVoices()||[];
    this.voice=voices.find(v=>v.localService&&v.lang.toLowerCase().startsWith(this.tourLang));
    this.speakAvailable=!!this.voice;
    if(render&&this.stop!==null&&this.cam&&this.page)controls(this);
  }
  fit(){
    const w=innerWidth,h=innerHeight;
    this.layout=this.stop===null?composition(w,h,this.clean&&!this.compare):tourLayout(w,h,this.fold);
    this.cam.layout=this.layout;
    const {cx,cy,radius}=this.layout,k=radius/.458;
    this.box={left:w*cx-k/2,top:h*cy-k/2,width:k,height:k};
    if(this.trail&&this.compare&&this.layout.guide)placeComparison(this);
  }
  resize(){
    if(this.journal?.visible){this.pendingResize=true;return}
    const w=innerWidth,h=innerHeight;
    if(!w||!h)return;
    const density=Math.min(this.tune.quality==='low'?1:2,Math.max(.7,Math.min(devicePixelRatio,
        Math.sqrt((this.tune.quality==='high'?6500000:this.tune.quality==='low'?1050000:3100000)/(w*h)))));
    this.fit();
    this.view.size(w,h,density);this.art.resize(w,h);
    if(this.compare?.pose.section)this.compare.resizeSection(this.deep.comparisonPose(this.sample,false,this.box));
    this.archive?.resize();this.view.airResolve.reset();
    if(this.page)controls(this);
  }
  note(txt){
    const elem=$('#ax-note');elem.textContent=txt;elem.hidden=!txt;
    clearTimeout(this.timer);
    if(txt)this.timer=setTimeout(()=>elem.hidden=true,3200);
  }
  position(t){
    this.time=clamp(t,first,last);this.sky.set(this.time);SUN.copy(this.sky.planets[0]).normalize();
  }
  home(){
    this.cam.home();this.topic='home';this.page='planet';this.rate=300;
  }
  open(id,detail=null,guide=false){
    if(this.freeBack)this.leaveFree();
    if(!guide)this.endGuide();
    this.hubble?.dispose();this.hubble=null;
    this.clearCompare();this.journey=null;this.beforeJourney=null;
    this.dive=false;this.map=false;this.pin=null;this.followStorm=false;
    this.winds=false;this.art.tracks=null;
    this.menu=null;this.fold=false;
    const scene=$('#world');
    if(this.started&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      scene.getAnimations().forEach(x=>x.cancel());
      scene.animate([{opacity:.44},{opacity:1}],{duration:380,easing:'ease-out'});
    }
    if(this.clean){this.clean=false;this.resize()}
    this.view.airResolve.reset();
    const cam=this.cam,t=this.time;
    this.home();
    if(id==='air'||id==='clouds'||id==='drift'||id==='here'){
      const sun=geo(SUN,t);
      const point=detail&&typeof detail==='object'?detail:{lon:sun.lon+77,lat:CLOUDS.flightLatitude,h:cloudHeight};
      cam.at(point.lon,point.lat,point.h??cloudHeight,t);cam.heading=-3.94;this.page='air';this.topic='air';this.rate=5;
      if(id==='drift')cam.frame='wind';
    }else if(id==='storm'){
      this.storm=detail??this.storm;
      const s=STORMS[this.storm];
      this.topic='storm';this.followStorm=true;this.rate=120;
      cam.at(stormLon(s,t),s.lat,this.layout.portrait?20700:16000,t);
    }else if(id==='pole'){
      cam.at(12,-83,3500,t);this.topic='detail';this.rate=120;
    }else if(id==='wind'){
      this.topic='wind';this.winds=true;this.rate=600;cam.frame='planet';cam.lat=-26;
    }else if(id==='rings'){
      this.page=this.topic='rings';this.rate=600;cam.orbit('rings');
    }else if(id==='moons'||id==='orbits'||id==='moon'||id==='triton'){
      this.page=this.topic='moons';
      const near=id==='moon'||id==='triton';
      if(id==='triton'||id==='orbits')this.moon=7;
      else this.moon=detail??this.moon;
      this.moonScene(near);
    }else if(id==='system'||id==='sky'||id==='map'){
      this.page=this.topic='system';this.map=id==='map';this.mapZoom=1;this.mapAngle=.32;
      if(this.planet===NEPTUNE&&!this.map)this.planet=3;
      cam.orbit('sky');this.rate=1;
      if(!guide&&!this.map&&this.planet===PLUTO)cam.zoom=skyOverviewZoom;
    }else if(id==='interior'||id==='deep'){
      this.page=this.topic='interior';
      this.deep??=new DeepView(this.view);this.deep.reset();
      this.sample=sampleInterior(this.model,this.depth);
      const r=place(-12,-5,0,t);this.deep.setEntry(r,aim(r,new V()));
    }else if(id==='end'&&guide){
      this.hubble=new HubbleView();
      cam.orbit('hubble');this.topic='hubble';
    }else if(id==='scale'){
      cam.frame='planet';
      this.prepareScene(0,0);
      this.startCompare(true);
    }
    cam.time=this.time;
    if(id==='free'){
      this.toggleFree();return;
    }
    if(this.time>=last)this.pause=true;
    this.updateAudio();controls(this);
  }
  toggleFree(){
    this.keys.clear();this.pad.clear();this.points.clear();this.menu=null;
    this.clearCompare();
    if(this.freeBack)this.leaveFree(true);
    else{
      this.endGuide();
      const c=this.cam,inside=this.page==='interior';
      // A diagram has no perspective camera. Use its matching sky or the
      // selected depth. All other views hand over their exact rendered pose.
      if(this.map||!this.frames)c.compose(this.sky);
      const pose=inside?this.deep.poseAt(this.sample,this.dive):this.map||!this.frames?
        {r:c.r,q:c.q,...c.mount}:capturePose(this.view);
      this.freeBack={cam:c,page:this.page,topic:this.topic,rate:this.rate,fold:this.fold,
        map:this.map,followStorm:this.followStorm,dive:this.dive,journey:this.journey,pin:this.pin,winds:this.winds,
        time:this.time,light:this.tune.lamp,pause:this.pause};
      const moon=c.scene==='moon'&&c.moonGroup<0?c.id:null;
      this.cam=new FreeCamera(pose,this.layout,this.sky,inside?'planet':c.frame,moon);
      if(this.cam.frame==='wind')this.cam.driftKm=c.driftKm;
      this.page=this.topic='free';this.map=this.dive=this.fold=this.followStorm=false;
      this.pin=this.journey=null;this.winds=this.winds&&this.cam.air;
      this.zone=this.cam.zone;
      if(inside)this.tune.lamp=this.deepLight;
      if(this.cam.air)this.rate=Math.min(c.air?120:5,this.rate);
      else if(this.cam.inside)this.rate=1;
      else this.rate=Math.min(120,this.rate);
      if(this.cam.inside)this.sample=interiorHere(this.model,this.cam.r);
    }
    this.updateAudio();controls(this);
  }
  leaveFree(returning=false){
    const {time,light,pause,...back}=this.freeBack;
    const active=this.cam;
    Object.assign(this,back);this.tune.lamp=light;
    this.cam.layout=this.layout;
    if(this.journey){
      this.position(time);this.pause=pause;
      this.journey.seek(this.time);this.journey.compose(this.cam,this.sky);
    }else if(this.page==='air'&&active.air&&(active.frame==='wind'||this.cam.frame==='wind')){
      // The cloud camera can join the parcel at its present position.
      // Restore its viewing angle without rewinding the wind journey.
      this.cam.focus=this.cam.pivot=null;
      this.cam.az=active.lon+OMEGA*this.time/RAD;this.cam.lat=active.lat;
      this.cam.setHeight(active.h,true);this.cam.frame=active.frame;
      this.cam.driftKm=active.driftKm;this.cam.time=this.time;
      if(this.cam.h-active.h>1e-6){
        this.cam.frame='planet';
        if(returning)this.note(l('Der Wolkenflug reicht bis −85 km. Hier hält die Kamera an.',
          'Cloud flight reaches down to −85 km. The camera stops here.'));
      }
    }else{
      // A free trip into space may have skipped months of model time.
      // Leave the cloud viewpoint co-rotating once it loses the parcel.
      if(this.cam.frame==='wind')this.cam.frame='planet';
      this.cam.step(this.time,this.time-time,0);
    }
    this.freeBack=null;this.keys.clear();this.pad.clear();this.art.tracks=null;
    if(this.page==='interior')this.sample=sampleInterior(this.model,this.depth);
  }
  moonScene(near){
    this.group=this.moon<7?0:this.moon===7?1:2;
    this.cam.orbit(near?'moon':'orbits',near?this.moon:this.group,near&&this.moon===7);
    this.rate=near?120:[600,3600,86400][this.group];
  }
  startJourney(id,atTurn=false,epoch=null){
    if(!isRoute(id))return;
    if(this.freeBack)this.leaveFree();
    this.clearCompare();this.endGuide();
    const flight=new Journey(id,this.time,epoch);
    if(!this.journey){
      this.beforeJourney={cam:this.cam,page:this.page,topic:this.topic,fold:this.fold,
        map:this.map,followStorm:this.followStorm,dive:this.dive,pin:this.pin,winds:this.winds,
        time:this.time,rate:this.rate,pause:this.pause,lamp:this.tune.lamp};
    }
    this.journey=flight;this.cam=new AtlasCamera(this.layout);
    this.page=this.topic='flight';this.cam.scene='journey';
    this.map=this.followStorm=this.dive=this.fold=this.winds=false;
    this.pin=this.menu=null;this.art.tracks=null;
    this.rate=flight.moon?20:id==='pass'?120:300;
    this.seekJourney(atTurn?flight.turn:flight.start,atTurn);
    this.view.airResolve.reset();this.updateAudio();controls(this);
  }
  seekJourney(t,paused=true){
    const flight=this.journey;
    if(!flight)return;
    this.position(clamp(t,flight.start,flight.end));flight.seek(this.time);this.pause=paused;
    flight.compose(this.cam,this.sky);this.last=0;this.nextUI=0;
    const play=$('[data-a=pause]');
    if(play){
      play.innerHTML=icon(paused?'play':'pause',16);
      play.title=paused?l('Fortsetzen (Leertaste)','Resume (Space)'):l('Pause (Leertaste)','Pause (Space)');
      play.setAttribute('aria-label',play.title);
    }
    if(this.page==='flight')readingsUI(this);
  }
  endJourney(){
    if(!this.beforeJourney)return this.open('planet');
    const {lamp,time,...back}=this.beforeJourney;
    Object.assign(this,back);this.tune.lamp=lamp;
    this.cam.layout=this.layout;this.journey=this.beforeJourney=null;
    this.position(time);this.last=0;this.view.airResolve.reset();this.updateAudio();controls(this);
  }
  setDepth(d){
    this.depth=clamp(d,0,R);
    this.sample=sampleInterior(this.model,this.depth);
    // Keep focus and pointer capture while a slider crosses a layer boundary.
    readingsUI(this);
  }
  startCompare(tour=false){
    if(this.map||this.page==='system'||this.compare)return;
    const pose=this.page==='interior'?this.deep.comparisonPose(this.sample,this.dive,this.box):capturePose(this.view);
    if(this.freeBack)this.cam.wheel=0;
    if(this.cam.inside)pose.bounds=interiorHere(this.model,pose.r).bounds;
    this.compare=new Comparator($('#overlay'),()=>readingsUI(this),pose,this.time,true);
    if(tour||this.compare.reference.disc&&this.compare.target.shell)this.compare.select('earth');
    if(tour&&this.layout.guide)placeComparison(this,true);
    this.canvas.setAttribute('aria-hidden','true');this.compare.canvas.hidden=false;
    this.fold=false;this.menu=null;
  }
  clearCompare(){
    if(!this.compare)return;
    this.compare.destroy();this.compare=null;this.canvas.removeAttribute('aria-hidden');
  }
  archiveAt(id){
    if(this.archive)return;
    this.menu=null;this.auto=false;this.speech?.cancel();
    this.keys.clear();this.root.classList.add('laboratory','is-archiving');
    this.view.camOffset=0;SUN.copy(baseSun);this.audio.focus(false);
    this.view.u.stellarAtlas.value=0;
    const exit=()=>{
      this.archive.destroy();this.archive=null;
      this.root.classList.remove('laboratory','is-archiving');
      this.view.camOffset=0;this.view.u.stellarAtlas.value=1;
      this.position(this.time);this.audio.focus(true);controls(this);
    };
    this.archive=new Archive({el:$('#archive'),view:this.view,options:this.tune,
      exit,download,book:library()});
    if(id!=='sun')this.archive.select(id==='spot'?true:'alma');
    if(this.hubble&&id==='spot')this.archive.seek(this.hubble.index);
  }
  endGuide(){leaveTour(this)}
  narrate(){readScene(this)}
  guide(i,extra){visit(this,i,extra)}
  choose(id,value){
    const val=Number(value);
    if(id==='tourLang'){
      changeTourLanguage(this,value);
      if(this.stop===null)controls(this);
      return;
    }
    if(id==='gtMosaic')return seekObservation(this,val);
    if(id==='journeyTime'&&this.journey){
      this.seekJourney(this.journey.start+val);return;
    }
    if(id==='height'){
      this.cam.setHeight(val,true);
    }else if(id==='throttle'&&this.freeBack){
      this.cam.throttle=clamp(val,-5,5);this.cam.update();readingsUI(this);return;
    }else if(id==='aimAt'&&this.freeBack){
      this.pointAt(val);controls(this);return;
    }else if(id==='flightFrame'&&this.freeBack){
      this.cam.frame=value;readingsUI(this);return;
    }else if(id==='tilt'){
      this.mapTilt=val*RAD;readingsUI(this);return;
    }else if(id==='mosaic'&&this.hubble){
      this.hubble.seek(val);this.pause=true;
      const play=$('[data-a=pause]');
      if(play){
        play.innerHTML=icon('play',16);play.title=l('Fortsetzen (Leertaste)','Resume (Space)');
        play.setAttribute('aria-label',play.title);
      }
      readingsUI(this);return;
    }else if(id==='rate'){
      if(this.time>=last)this.position(today());
      this.pause=false;this.rate=val;
    }else if(id==='date'){
      this.position(DAY*val);this.pause=true;
      const play=$('[data-a=pause]');
      if(play){
        play.innerHTML=icon('play',16);
        play.title=l('Fortsetzen (Leertaste)','Resume (Space)');
        play.setAttribute('aria-label',play.title);
      }
      readingsUI(this);return;
    }else if(id==='storm')return this.open('storm',val);
    else if(id==='depth'){this.setDepth(val);return}
    else if(id==='model'){this.model=value;this.sample=sampleInterior(value,this.depth)}
    else if(id==='moon'){
      this.moon=val;
      if(this.cam.moonGroup!==2)this.moonScene(this.cam.scene==='moon');
      else this.cam.orbit('orbits',2);
    }
    else if(id==='ring'){this.ring=val;this.cam.orbit('rings');this.labels=true}
    else if(id==='planet'){
      this.selectBody(val);
    }else if(id==='reference'){this.compare.select(value)}
    else if(id==='quality'){this.tune.quality=value;this.resize();return}
    else if(Object.hasOwn(this.tune,id)){this.tune[id]=val;if(id==='volume')this.audio.level(val);return}
    else return;
    if(!['height'].includes(id))controls(this);
    readingsUI(this);
  }
  pointAt(id){
    const c=this.cam;c.aim(id);
    if(c.aimAt!==-1&&c.h>0&&obscured(c.r,c.target))
      this.note(l('Neptun verdeckt das Blickziel.','Neptune blocks the view of this target.'));
  }
  selectBody(id){
    this.planet=id;
    if(this.map){
      if(this.mapZoom>1&&id>4)this.mapZoom=1;
    }else{
      const k=this.cam.zoom;
      this.cam.orbit('sky');
      if(k>1){this.cam.track=id;this.cam.zoom=k}
      else if(id===PLUTO)this.cam.zoom=Math.min(k,skyOverviewZoom);
    }
  }
  reset(){
    if(this.compare)this.compare.resetHere();
    else if(this.journey){Object.assign(this.cam,{turn:0,pitch:0,roll:0,zoom:1})}
    else if(this.freeBack){
      this.cam.wide();this.cam.aim(-1);this.cam.throttle=0;this.cam.wheel=0;
    }
    else if(this.page==='air'){
      this.cam.pitch=this.cam.roll=this.cam.turn=0;
      this.cam.heading=-3.94;this.cam.setHeight(cloudHeight,true);
    }else if(this.page==='interior')this.deep.reset(this.dive);
    else if(this.page==='system'){
      this.mapZoom=1;this.mapAngle=.32;this.mapTilt=0;this.cam.orbit('sky');
      if(!this.map&&this.planet===PLUTO)this.planet=3;
    }
    else if(this.page==='rings'){this.cam.orbit('rings')}
    else if(this.page==='moons')this.moonScene(this.cam.scene==='moon');
    else if(this.stop!==null)this.guide(this.stop);
    else this.open('planet');
  }
  act(id){
    if(!id)return;
    if(this.stop!==null&&tourAction(this,id))return;
    const c=this.cam,parts=id.split('-'),key=parts[0],value=Number(parts[1]);
    if(['system','sky','map'].includes(id)&&this.page!=='system'){
      this.position(today());
      if(this.planet===PLUTO&&id!=='map')this.planet=3;
    }
    if(mainPages.includes(id)||['home','wind','storm','sky','map'].includes(id)){
      if(id==='air'&&this.pin)return this.open('here',this.pin);
      if(id==='air'&&this.topic==='storm')return this.open('here',{lat:c.lat,lon:c.lon});
      return this.open(id);
    }
    if(key==='fly')return this.startJourney(parts[1]);
    if(id==='flightExit')return this.endJourney();
    if(id==='closest'&&this.journey)return this.seekJourney(this.journey.turn);
    if(id==='restart'&&this.journey)return this.seekJourney(this.journey.start,false);
    if(id==='free')return this.toggleFree();
    if(id==='aim')this.pointAt();
    if(id==='wide')c.wide();
    if(key==='stop')return this.guide(value);
    if(key==='archive')return this.archiveAt(parts[1]);
    if(key==='storm')return this.open('storm',value);
    if(key==='moon')return this.open('moon',value);
    if(key==='ring')this.ring=value;
    if(key==='planet'){
      if(this.stop!==null)this.endGuide();
      this.selectBody(value);
    }
    if(key==='group'){
      this.labels=true;
      if(value===2)c.allMoons();
      else{this.moon=value===1?7:Math.min(6,this.moon);this.moonScene(false)}
      c.compose(this.sky);
    }
    if(['sources','settings','modelInfo','dismiss'].includes(id)){
      this.menu=this.menu===id||id==='dismiss'?null:id;
      if(this.menu){this.auto=false;this.keys.clear();this.pad.clear()}
      menu(this);return;
    }
    if(['plus','minus'].includes(id)){this.zoom(id==='plus'?1.53:1/1.53);return}
    if(id==='tour')return this.guide(0);
    if(id==='sunward'){this.planet=0;return this.open('sky')}
    if(id==='exit'){
      if(this.stop!==null)this.endGuide();else this.clearCompare();
    }
    if(id==='reset')this.reset();
    if(id==='diveHere')return this.open('here',this.pin||{lat:c.lat,lon:c.lon});
    if(id==='moonClose')this.moonScene(c.moonGroup!==-1);
    if(id==='arcs'||key==='arc'){this.ring=4;c.orbit(c.scene==='arcs'?'rings':'arcs');this.rate=c.scene==='arcs'?120:600}
    if(id==='natural')Object.assign(this.tune,{mode:1,hue:0,saturation:100,light:100});
    if(id==='inside')this.dive=!this.dive;
    if(id==='level'&&(c.scene==='planet'||this.freeBack))this.cam.level();
    if(id==='dateReset'){this.position(today());this.rate=1;this.pause=false}
    if(id==='focusBody'){
      if(this.map)this.mapZoom=this.mapZoom===1?17:1;
      else if(c.zoom>1){
        c.orbit('sky');
        if(this.planet===PLUTO)c.zoom=skyOverviewZoom;
      }
      else{
        c.orbit('sky');c.track=this.planet;c.zoom=9;
      }
    }
    if(id==='pause'){
      if(this.journey&&this.time>=this.journey.end)return this.seekJourney(this.journey.start,false);
      if(this.time>=last){this.position(today());this.pause=false}
      else this.pause=!this.pause;
    }
    if(id==='light'){if(this.page==='interior')this.deepLight=!this.deepLight;else this.tune.lamp=!this.tune.lamp}
    if(id==='ecliptic')this.ecliptic=!this.ecliptic;
    if(id==='edge')this.mapTilt=this.mapTilt>=89.99*RAD?0:Math.PI/2;
    if(id==='grid')this.grid=!this.grid;
    if(id==='labels'||id==='ringLabels')this.labels=!this.labels;
    if(id==='winds')this.winds=!this.winds;
    if(id==='drift'||id==='frame'&&c.frame==='wind'){
      if(!c.air||this.compare||this.stop!==null||!['air','free'].includes(this.page))return;
      if(c.frame==='wind'){
        c.frame='planet';
        const covered=localize(dist(c.driftKm));
        this.note(l(`Der Wind hat dich ${covered} getragen. Du bleibst jetzt hier.`,`The wind carried you ${covered}. You now hold this position.`));
      }else{
        c.frame='wind';c.driftKm=0;this.followStorm=false;
        if(this.freeBack)c.wheel=0;
        else{c.focus=c.pivot=null;c.setHeight(c.h,true)}
        this.note(this.pause?l('Die Zeit pausiert. Mit ▶ trägt dich der Wind weiter.','Time is paused. Press ▶ to drift with the wind.'):'');
      }
    }else if(id==='frame'&&(c.scene==='planet'||c.scene==='free')&&!this.compare&&this.page!=='interior'){
      this.followStorm=false;
      c.frame=c.frame==='planet'?'space':'planet';
      this.note(c.frame==='planet'?l('Du drehst dich mit Neptun.','Your view rotates with Neptune.'):l('Neptun dreht sich unter dir.','Neptune turns beneath you.'));
    }
    if(id==='compare'&&this.stop===null){
      if(this.compare)this.clearCompare();
      else this.startCompare();
    }
    if(id==='fold')this.fold=!this.fold;
    if(id==='clean'){this.clean=!this.clean;this.menu=null;this.resize()}
    if(id==='lang'){
      const dest=l('en','de');
      document.querySelector('#ax-language').click();
      if(dest!==language())chooseLanguage(dest);
    }
    if(id==='sound'){
      try{
        if(this.audio.on)this.audio.stop();
        else{
          this.audio.start();this.audio.chime();
          this.note(this.stop===null?l('Modellklänge · Wind und Atmosphäre','Synthetic sound · wind and atmosphere'):word(this.tourLang,'audioNote'));
        }
      }catch{this.note(this.stop===null?l('Der Browser unterstützt keinen Ton.','Audio is unavailable in this browser.'):word(this.tourLang,'audioError'))}
    }
    if(id==='fullscreen'){
      const done=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      done?.catch(()=>this.note(l('Vollbild ist hier gesperrt.','Fullscreen is unavailable here.')));
    }
    if(id==='licenses')$('#licenses').click();
    this.updateAudio();controls(this);
  }
  zoom(factor,x,y){
    if(this.compare||this.stop!==null)return;
    if(this.journey)this.cam.zoom=clamp(this.cam.zoom*factor,.48,6);
    else if(this.freeBack)this.cam.approach(factor);
    else if(this.page==='interior')this.deep.zoom(this.dive,factor);
    else if(this.map){
      const wide=this.mapZoom<=1;
      this.mapZoom=clamp(this.mapZoom*factor,.63,65);
      if(wide!==(this.mapZoom<=1))controls(this);
    }
    else{
      const cam=this.cam;
      const wide=cam.zoom<=1;
      cam.approach(factor,true);
      if(cam.scene==='sky'&&wide!==(cam.zoom<=1)){
        if(cam.zoom>1)cam.track=this.planet;
        else cam.track=null;
        cam.turn=cam.pitch=0;controls(this);
      }
      cam.pivot=null;
      if(cam.scene==='planet'&&cam.h>1150&&factor>1){
        if(this.pin){
          cam.focus={az:this.pin.lon+this.time*OMEGA/RAD,lat:this.pin.lat};
          cam.frame='planet';
        }else if(Number.isFinite(x)&&Number.isFinite(y)){
          const r=this.view.hit(x,y);
          if(r)cam.pivot={r,x,y};
        }
      }
      this.followStorm=false;
    }
  }
  drag(dx,dy,rotate=false,pick=null,x=0,y=0){
    if(this.stop!==null&&(guideFrozen(this)||this.cam.onTriton||this.cam.southPole))return;
    if(this.journey){
      const c=this.cam,k=c.mount.lens.y/this.layout.h;
      c.turn+=dx*k;c.pitch=clamp(c.pitch+dy*k,-1.55,1.55);
    }else if(this.map){
      this.mapAngle-=dx*.006;
      this.mapTilt=clamp(this.mapTilt+dy*.005,0,Math.PI/2);
    }
    else if(this.page==='interior')this.deep.move(this.dive,dx*.005,dy*.005,0);
    else{
      this.followStorm=false;
      this.cam.pivot=null;
      if(!pick||rotate||!this.cam.hold(pick,x,y))this.cam.drag(dx,dy,rotate);
      else this.cam.focus=null;
    }
  }
  pick(x,y,twice=false){
    if(this.stop!==null)return;
    if(this.menu){this.menu=null;menu(this);return}
    if(this.freeBack){
      const moon=this.view.moonAt(x,y);
      if(moon!=null){this.cam.aim(moon);controls(this)}
      if(twice)this.zoom(1.75);
      return;
    }
    if(this.page==='interior'){
      const d=!this.dive?this.deep.pick(x,y):null;
      if(d!==null){this.setDepth(d);controls(this)}
      return;
    }
    if(this.page==='system'||this.page==='moons'&&this.cam.moonGroup!==-1){
      const system=this.page==='system';
      const hits=system?this.art.planetHits:this.art.moonHits;
      const hit=hits?.map(({i,p})=>({i,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0];
      if(hit?.d<16)this.act((system?'planet-':'moon-')+hit.i);
      else if(twice)this.zoom(1.7);
      return;
    }
    if(this.page==='rings'){
      const ring=ringIntercept(this.view.pos,this.view.ray(x,y));
      if(ring&&ringNames.includes(ring.name))this.act('ring-'+ringNames.indexOf(ring.name));
      else if(twice)this.zoom(1.75);
      return;
    }
    if(this.page!=='planet'||this.stop!==null){
      if(twice)this.zoom(1.75);
      return;
    }
    const moon=this.view.moonAt(x,y);
    if(moon!=null)return this.open('moon',moon);
    const at=this.view.hit(x,y);
    if(!at)return;
    const {lon,lat}=geo(at,this.time);
    this.pin={lon,lat};this.followStorm=false;this.cam.frame='planet';
    this.topic='detail';this.fold=false;
    if(twice)this.cam.at(lon,lat,this.cam.h*.394,this.time,false);
    controls(this);
  }

  bind(){
    const canvas=this.canvas,points=this.points;
    const wake=()=>{if(this.trail?.idle)wakeGuide(this)};
    for(const ev of ['pointermove','pointerdown','keydown','wheel','focusin'])
      window.addEventListener(ev,wake,{capture:true,passive:true});
    const reset=()=>{
      points.clear();this.keys.clear();this.pad.clear();
      if(this.freeBack)this.cam.wheel=0;
      for(const b of this.root.querySelectorAll('[data-fly].held'))b.classList.remove('held');
    };
    this.root.addEventListener('pointerdown',e=>{
      const b=e.target.closest('button[data-fly]');
      if(!b||!this.freeBack)return;
      e.preventDefault();b.setPointerCapture(e.pointerId);
      this.pad.set(e.pointerId,b.dataset.fly);b.classList.add('held');
    });
    // A card can change when a held key carries us across a layer.
    // Always release the pointer on the window, even if its key was removed.
    for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,e=>{
      this.pad.delete(e.pointerId);e.target.closest?.('[data-fly]')?.classList.remove('held');
    });
    window.addEventListener('resize',()=>this.resize());
    window.addEventListener('blur',reset);
    document.addEventListener('visibilitychange',()=>{
      reset();this.audio.focus(!document.hidden&&!this.archive&&!this.journal?.visible);this.last=0;
      if(document.hidden)silence(this);else if(this.stop!==null)this.narrate();
    });
    this.root.addEventListener('click',e=>{
      const k=e.target.closest('button[data-fly]');
      if(k&&this.freeBack&&e.detail===0){
        this.pad.set(-1,k.dataset.fly);this.move(.12);this.pad.delete(-1);return;
      }
      const b=e.target.closest('button[data-a]');
      if(b){
        const id=b.dataset.a;
        if(!b.closest('#ax-menu')&&!['sources','settings'].includes(id))this.menu=null;
        b.blur();this.act(id);
        if(e.detail===0){
          const scope=this.stop!==null?$('#ne-tour'):this.root;
          const destination=scope.querySelector('[data-a="'+id+'"]')||scope.querySelector('.gt-scroll');
          destination?.focus({preventScroll:true});
        }
      }
    });
    this.root.addEventListener('input',e=>{
      const id=e.target.dataset.input;
      if(id)this.choose(id,e.target.value);
    });
    this.root.addEventListener('change',e=>{
      if(this.freeBack&&e.target.matches('select[data-input="aimAt"],select[data-input="flightFrame"]'))e.target.blur();
    });
    this.root.addEventListener('pointerup',e=>{
      if(e.target.matches('input[type=range]'))e.target.blur();
    });
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('wheel',e=>{
      if(this.archive)return;
      e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?19:e.deltaMode===2?230:1);
      const k=clamp(-delta*.0027,-1,1);
      this.zoom(Math.exp(k),e.clientX,e.clientY);
    },{passive:false});
    canvas.addEventListener('pointerdown',e=>{
      if(this.archive)return;
      if(this.menu){this.menu=null;menu(this);return}
      canvas.setPointerCapture(e.pointerId);
      const grab=this.page==='planet'?this.view.hit(e.clientX,e.clientY):null;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,turn:e.button===2||e.altKey,grab});
      if(points.size>1)for(const p of points.values())p.moved=99;
    });
    canvas.addEventListener('pointermove',e=>{
      const p=points.get(e.pointerId);if(!p)return;
      const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
      p.moved+=Math.hypot(dx,dy);
      if(points.size===1&&p.moved>3)this.drag(dx,dy,p.turn,p.grab,x,y);
      if(points.size===2){
        const b=[...points.values()].find(z=>z!==p);
        const ratio=Math.max(2,Math.hypot(b.x-x,b.y-y))/Math.max(2,Math.hypot(b.x-p.x,b.y-p.y));
        this.zoom(clamp(ratio,.67,1.5),(x+b.x)/2,(y+b.y)/2);
      }
      p.x=x;p.y=y;
    });
    canvas.addEventListener('pointerup',e=>{
      const p=points.get(e.pointerId);
      if(p&&p.moved<5&&!p.turn){
        const t=performance.now(),prev=this.tap;
        const twice=prev&&t-prev.t<395&&Math.hypot(prev.x-p.x,prev.y-p.y)<32;
        this.tap=twice?null:{...p,t};
        this.pick(p.x,p.y,!!twice);
      }
      points.delete(e.pointerId);
    });
    for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>points.delete(e.pointerId));
    addEventListener('keyup',e=>this.keys.delete(e.code));
    addEventListener('keydown',e=>{
      if(this.archive){this.archive.key(e);return}
      if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
      if(e.code==='Escape'){
        if(this.tourPanel)this.act('gt-close');
        else if(this.extra)this.act('gt-return');
        else if(this.menu)this.act('dismiss');
        else if(this.clean)this.act('clean');
        else if(this.compare||this.stop!==null)this.act('exit');
        else if(this.freeBack)this.act('free');
        else if(this.fold)this.act('fold');
        else if(this.journey)this.endJourney();
        else this.open('planet');
        return;
      }
      const flightKey=this.freeBack&&e.target.matches('input[type=range]')&&/^(Key[WASDQEZXGC]|Shift)/.test(e.code);
      if(!flightKey&&e.target.matches('input,select,textarea')||e.target.matches('button,a,summary')&&['Space','Enter'].includes(e.code))return;
      if(this.stop!==null&&['ArrowLeft','ArrowRight'].includes(e.code)){this.act(e.code==='ArrowLeft'?'prev':'next');return}
      if(this.stop!==null&&!['Space','KeyM','KeyF','KeyR','KeyH','KeyG'].includes(e.code)
        &&!(e.code==='KeyL'&&currentStop(this)?.id==='descent'))return;
      const actions={Space:'pause',KeyV:'compare',KeyR:'reset',KeyG:'free',KeyC:'frame',KeyH:'clean',KeyM:'sound',KeyF:'fullscreen',Digit5:'level',
        KeyT:'tour',KeyB:'air',KeyJ:'interior',KeyU:'archive-sun',KeyL:'light',NumpadAdd:'plus',NumpadSubtract:'minus'};
      const id=actions[e.code]||(e.key==='+'?'plus':e.key==='-'?'minus':null);
      if(id){
        e.preventDefault();
        if(!e.repeat||id==='plus'||id==='minus')this.act(id);
      }else if(/^(Key[WASDQEZX]|Arrow|Shift)/.test(e.code)){e.preventDefault();this.keys.add(e.code)}
    });
  }
  move(dt){
    if(this.compare||this.menu||!this.freeBack&&!this.keys.size)return;
    const down=k=>+(this.keys.has(k)||this.pad.size>0&&[...this.pad.values()].includes(k)),key=k=>down('Key'+k);
    const x=key('D')-key('A'),z=key('W')-key('S'),y=key('E')-key('Q');
    const k=down('ShiftLeft')||down('ShiftRight')?4:1;
    const cam=this.cam;
    let dx=down('ArrowRight')-down('ArrowLeft'),dy=down('ArrowDown')-down('ArrowUp');
    if(this.freeBack)return cam.move(dt,x,y,z,dx,dy,key('Z')-key('X'),k);
    if(cam.air&&this.page==='air'){
      const d=dt*k*2.7,a=cam.heading;
      cam.pan((x*Math.cos(a)-z*Math.sin(a))*d,(x*Math.sin(a)+z*Math.cos(a))*d);
      if(y)cam.setHeight(cam.dest+2*y*d,true);
    }else{
      dx+=x;dy-=z;
      if(y)this.zoom(Math.exp(dt*y*k));
    }
    cam.roll+=dt*(key('Z')-key('X'));
    if(dx||dy)this.drag(dx*dt*188,dy*dt*188);
  }
  updateAudio(){
    const s=this.audio;
    if(!s.on)return;
    s.motion(0);
    if(this.dive||this.cam.inside){s.wind(null,false);s.interior(true);s.depth(this.sample);return}
    s.interior(false);
    // At rest in a parcel of air the microphone has no relative headwind.
    if((this.page!=='air'&&!(this.freeBack&&this.cam.air))||this.compare||this.cam.frame==='wind'||this.menu){s.wind(null,false);return}
    const {lat,lon,h}=this.cam,m=atmosphere(h),flow=weather(lat,lon,m.p,this.time);
    // The virtual microphone remains with the rotating atmosphere.
    // Balance the wind in camera coordinates as the listener turns.
    const a=lon*RAD+this.time*OMEGA,b=lat*RAD;
    const dir=new V(Math.cos(a)*flow.east-Math.sin(a)*Math.sin(b)*flow.north,
      Math.cos(b)*flow.north,-Math.sin(a)*flow.east-Math.cos(a)*Math.sin(b)*flow.north);
    const lateral=dir.dot(this.view.u.east.value);
    s.wind({m:{flow,q:.5*m.rho*flow.speed**2,relative:flow.speed},load:.7},!this.pause,lateral);
  }
  prepareScene(advance,dt,cloudInterval){
    const c=this.cam,view=this.view;
    if(!this.compare){
      const oldGroup=c.moonGroup,wasDrifting=c.frame==='wind';
      if(!this.journey)c.step(this.time,advance,dt);
      if(this.freeBack)this.move(dt);
      if(this.followStorm){
        const s=STORMS[this.storm];
        c.az=stormLon(s,this.time)+OMEGA*this.time/RAD;
      }
      if(this.journey){
        this.journey.seek(this.time);this.journey.compose(c,this.sky);
      }else c.compose(this.sky);
      if(wasDrifting&&c.frame!=='wind'){
        this.note(l('Du hast den Rand des Windmodells erreicht. Die Kamera dreht sich jetzt mit Neptun.',
          'You reached the edge of the wind model. The camera now rotates with Neptune.'));
        if(c.air)controls(this);
      }
      if(this.page==='moons'&&oldGroup!==c.moonGroup)controls(this);
      if(this.freeBack){
        if(c.inside)this.sample=interiorHere(this.model,c.r);
        if(this.zone!==c.zone){
          this.zone=c.zone;
          if(c.air)this.rate=Math.min(this.rate,5);
          if(c.inside)this.rate=Math.min(this.rate,1);
          this.art.tracks=null;controls(this);
        }
      }
      if(c.scene==='planet'&&['planet','air'].includes(this.page)){
        if(c.air&&this.page!=='air'){
          this.page=this.topic='air';this.pin=null;
          if(this.stop===null)this.rate=Math.min(this.rate,5);
          controls(this);
        }else if(!c.air&&this.page==='air'){
          this.page='planet';this.topic='detail';controls(this);
        }else if(this.page==='planet'&&this.topic==='home'&&c.h<17500&&this.stop===null){
          this.topic='detail';controls(this);
        }else if(this.page==='planet'&&this.topic==='detail'&&!this.pin&&c.h>24500){
          this.topic='home';controls(this);
        }
      }
    }
    c.grid=this.grid;
    view.update({free:c,display:this.tune.mode,tune:this.tune,elapsed:this.age,dt,time:this.time,cloudInterval,paused:this.pause||!!this.menu,
      compact:this.layout.portrait,hidden:this.clean,comparing:this.compare});
    const bearing=$('#ax-directions');
    const hideBearing=this.page!=='planet'||!!this.compare||this.stop!==null;
    if(bearing.hidden!==hideBearing)bearing.hidden=hideBearing;
    if(!bearing.hidden&&bearing.childElementCount){
      // A bearing, not a projected body. When the Sun is behind the
      // observer its projection on the sensor plane would be reversed.
      const sun=SUN;
      const east=view.u.east.value.dot(sun),up=view.u.zenith.value.dot(sun);
      const arrow=bearing.querySelector('[data-a=sunward]');
      arrow.hidden=!this.labels||c.h<8000;
      if(!arrow.hidden){
        arrow.lastElementChild.style.transform='rotate('+Math.atan2(-up,east)+'rad)';
        if(!arrow.title)arrow.title=number(this.sky.planets[0].length()/AU,2)+l(' AE · Himmelsansicht öffnen',' au · Open sky view');
      }
      const spot=this.pin?place(this.pin.lon,this.pin.lat,0,this.time).normalize():view.u.here.value;
      const night=spot.dot(sun)<.04;
      const lamp=bearing.querySelector('[data-a=light]');
      lamp.hidden=!night&&!this.tune.lamp;
      lamp.firstElementChild.hidden=!night;
    }
    const indicator=$('#ax-attitude');
    const hideIndicator=this.page!=='air'&&!this.freeBack||!!this.compare;
    if(indicator.hidden!==hideIndicator)indicator.hidden=hideIndicator;
    if(!indicator.hidden){
      const verticalAt=c.frame==='moon'?c.localPosition.normalize():view.u.here.value;
      const tilt=Math.asin(clamp(view.u.front.value.dot(verticalAt),-1,1))/RAD;
      const up=Math.atan2(view.u.east.value.dot(verticalAt),view.u.zenith.value.dot(verticalAt));
      const angle=Math.round(tilt),rotation=Math.round(up*10000);
      const vertical=Math.abs(angle)===90;
      const label=vertical?angle>0?l('Zenit','Zenith'):l('Nadir','Nadir'):l('Oben','Up');
      if(indicator.firstElementChild.hidden!==vertical)indicator.firstElementChild.hidden=vertical;
      if(this.lastRoll!==rotation){
        this.lastRoll=rotation;
        indicator.firstElementChild.style.transform='rotate('+rotation/10000+'rad)';
      }
      if(this.lastTilt!==angle||indicator.lastElementChild.textContent!==label){
        this.lastTilt=angle;
        indicator.children[1].textContent=(angle>0?'+':'')+number(angle)+'°';
        indicator.lastElementChild.textContent=label;
        indicator.title=l('Blick waagerecht ausrichten (5)','Level the view (5)');
      }
    }
  }

  frame(now){
    if(document.hidden||this.journal?.visible)return;
    const delta=this.last?Math.max(0,(now-this.last)*.001):0;
    this.last=now;const dt=Math.min(.25,delta);
    if(this.archive){this.archive.draw(dt);return}
    const real=delta<2?delta:dt;
    const grabbing=this.page==='planet'&&this.points.size>0;
    if(this.stop!==null&&this.started)advanceTour(this,real);
    const held=this.stop!==null&&guideFrozen(this);
    const paused=this.pause||held||grabbing||this.compare||this.menu||!this.view.ready||this.frames<2||this.page==='interior';
    if(!paused&&this.hubble)this.hubble.advance(real);
    const increment=paused||this.hubble?0:Math.min(real*this.rate,last-this.time);
    this.position(Math.min(this.time+increment,this.journey?.end??last));
    if(this.journey&&this.time>=this.journey.end&&!this.pause){
      this.pause=true;controls(this);
    }
    if(!this.pause&&this.time>=last){
      this.pause=true;this.note(l('Ende der Bahndaten. Mit ▶ zurück zu heute.','End of orbit data. Press ▶ to return to today.'));controls(this);
    }
    this.age+=dt;
    if(!this.freeBack)this.move(dt);
    if(this.page==='interior'){
      const d=this.compare||this.pause||this.tourPanel?0:dt;
      if(this.extra==='diamonds')this.deep.drawInside(this.diamondSample,true,d,true);
      else if(this.dive)this.deep.drawInside(this.sample,this.deepLight,d);
      else this.deep.drawSection(this.sample,this.box,this.deepLight,d,this.stop===null);
      $('#ax-attitude').hidden=true;$('#ax-directions').hidden=true;
    }else{
      this.prepareScene(increment,dt,paused?0:delta*1000);
      if(this.hubble)this.hubble.draw(this.view);
      else if(this.cam.inside){
        this.deep??=new DeepView(this.view);
        this.cam.rate=this.rate;
        this.deep.drawInside(this.sample,this.tune.lamp,paused?0:dt,false,this.cam);
      }else if(!this.map&&(!this.started||this.stop===null||!coversScene(this))){
        // A photograph or a full-screen diagram covers the whole canvas.
        // Leave the camera ready to resume but skip the hidden cloud pass.
        this.view.draw();
      }
    }
    this.compare?.draw();this.art.draw(this);
    if(now>this.nextUI){
      readingsUI(this);this.updateAudio();this.nextUI=now+120;
    }
    const v=this.view;
    this.frames++;
    if(v.assetError)$('#load-info').textContent=localize(v.assetError);
    if(!this.started&&v.ready&&this.frames>=2){
      this.started=true;this.last=0;$('#load').classList.add('gone');
      // Let the first image reach the screen before precompiling the clouds.
      setTimeout(()=>this.view.warmClouds(),550);
      setTimeout(()=>$('#load').hidden=true,320);
      if(this.pendingRecord){
        const record=this.pendingRecord;this.pendingRecord=null;
        try{restoreScene(this,record)}catch{this.open('planet');this.note(l('Diese Ansicht lässt sich nicht mehr öffnen.','This view is no longer available.'))}
      }else if(this.initialArchive)this.archiveAt(this.initialArchive);
    }
  }
}

export async function startAtlas(params,skyPair=null){
  const root=prepare();
  root.insertAdjacentHTML('beforeend','<button id="ax-language" data-language hidden></button>');
  let bytes=horizons;
  if(typeof bytes==='string'){
    const response=await fetch(bytes);
    if(!response.ok)throw Error('JPL Horizons · '+response.status);
    bytes=new Uint8Array(await response.arrayBuffer());
  }
  const a=new Atlas(root,bytes);
  a.skyPair=skyPair;
  a.position(today());
  a.journal=atlasJournal(a);
  a.bind();
  attachLanguages(root,()=>{
    if(a.stop===null)a.tourLang=language();
    a.refreshVoice(false);a.narrate();controls(a);
    if(a.archive){
      a.archive.resize();
      if(!a.archive.thermal)a.archive.refresh();
      a.archive.updateJournal?.();
    }
  },()=>{
    if(a.stop===null||a.archive)return false;
    const codes=Object.keys(LANGS);
    changeTourLanguage(a,codes[(codes.indexOf(a.tourLang)+1)%codes.length]);
    return true;
  });
  const requested=params.get('view');
  const scene=requested==='probe'?'air':isRoute(requested)||['cabin','dock'].includes(requested)?'planet':requested;
  if(['sky','map','system'].includes(scene)){
    if(params.get('body')==='sun')a.planet=0;
    if(params.get('body')==='pluto')a.planet=PLUTO;
  }
  if(['spot','sun','alma'].includes(scene))a.initialArchive=scene;
  a.tourLang=tourLanguage(params.get('lang'),language());
  a.refreshVoice(false);
  if(scene==='tour'){
    const key=params.get('step');
    a.guide(stopFromQuery(key),key);
  }else a.open(scene||'planet');
  if(isRoute(requested))a.startJourney(requested,true);
  const id=params.get('entry');
  if(id){
    const c=a.journal.load(id,'atlas');
    try{
      const url=new URL(location.href);url.searchParams.delete('entry');url.hash='';
      history.replaceState(history.state,'',url);
    }catch{}
    if(c?.area==='atlas'){
      a.initialArchive=null;
      a.pendingRecord=c.state;
    }
  }
  const paint=t=>{
    try{a.frame(t);requestAnimationFrame(paint)}
    catch(err){console.error(err);$('#load-info').textContent=err.message;a.note(err.message)}
  };
  requestAnimationFrame(paint);
}
