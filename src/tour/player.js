import {today} from '../ephemeris.js';
import {language} from '../i18n.js';
import {ROUTE,FINALE,currentStop,lookupStop,tourWords,tourLanguage,readingTime,observationTime} from '../tour.js';
import {maps} from '../solar.js';
import {word} from './labels.js';
import {enterScene,setCore,evolveScene,guideFrozen} from './flight.js';
import {renderGuide,refreshMeasurements,refreshPause} from './ui.js';

export function updateLink(a){
  try{
    const url=new URL(location.href);
    if(a.stop===null){
      if(url.searchParams.get('view')!=='tour')return;
      url.searchParams.delete('view');url.searchParams.delete('step');url.searchParams.set('lang',language());
    }else{
      url.searchParams.set('view','tour');
      url.searchParams.set('lang',a.tourLang);
      url.searchParams.set('step',currentStop(a).id);
    }
    history.replaceState(history.state,'',url);
  }catch{} // file: and sandboxed viewers may disable history.
}

export function silence(a){
  a.narration=(a.narration||0)+1;
  a.talking=false;
  a.speech?.cancel();
}
export function readScene(a){
  silence(a);
  if(!a.readAloud||!a.voice||a.stop===null||a.tourPanel)return;
  const [title,copy]=tourWords(currentStop(a),a.tourLang,a.sky,a.trail.wind);
  const paragraphs=[title,...copy.split('\n\n')],ticket=a.narration;
  // Short utterances avoid the length limits of individual system voices.
  function speak(){
    if(ticket!==a.narration)return;
    const phrase=paragraphs.shift();
    if(!phrase){a.talking=false;return}
    const u=new SpeechSynthesisUtterance(phrase);
    u.voice=a.voice;u.lang=a.voice.lang;u.rate=.97;
    u.onend=speak;
    u.onerror=()=>{
      if(ticket!==a.narration)return;
      a.readAloud=a.talking=false;
      a.note(word(a.tourLang,'voiceError'));renderGuide(a);
    };
    a.talking=true;
    try{a.speech.speak(u)}catch{u.onerror()}
  }
  speak();
}

export function leaveTour(a){
  if(a.stop===null)return;
  silence(a);
  const step=currentStop(a);
  a.stop=null;a.auto=false;a.extra=null;a.tourPanel=null;a.trail=null;a.fold=false;
  a.clearCompare();
  if(a.hubble){a.hubble.dispose();a.hubble=null;a.home()}
  a.pause=false;
  if(a.cam.onTriton||a.cam.southPole)a.moonScene(true);
  if(a.tourPrefs){
    const {tune,grid,labels,deepLight}=a.tourPrefs;
    if(step.id!=='colour')Object.assign(a.tune,tune);
    for(const [node,label] of a.tourPrefs.labels3D)node.setAttribute('aria-label',label);
    document.getElementById('world').removeAttribute('data-native');
    document.getElementById('load').removeAttribute('data-native');
    a.grid=grid;a.labels=labels;a.deepLight=deepLight;a.tourPrefs=null;
  }
  a.fit();
  const host=document.getElementById('ne-tour');
  host.hidden=true;host.replaceChildren();delete host.dataset.key;
  host.parentElement.className='';
  document.getElementById('ax-tags').inert=false;
  document.documentElement.lang=language();document.title=word(language(),'neptune');
  updateLink(a);
}

export function visit(a,index,extra=null){
  if(!Number.isInteger(index))return;
  if(index>=ROUTE.length){a.open('planet');return}
  if(index<0)return;
  if(a.freeBack)a.leaveFree();
  if(a.stop===null){
    const {mode,hue,saturation,light,lamp}=a.tune;
    // The explorer's legacy DE/EN translator must not reinterpret tour labels.
    document.getElementById('world').setAttribute('data-native','');
    document.getElementById('load').setAttribute('data-native','');
    const labels3D=[...document.querySelectorAll('#scene,#world,#overlay')].map(node=>[node,node.getAttribute('aria-label')]);
    a.tourPrefs={labels3D,tune:{mode,hue,saturation,light,lamp},labels:a.labels,grid:a.grid,deepLight:a.deepLight};
  }
  silence(a);
  const step=ROUTE[index];
  a.stop=index;a.extra=step.extra&&extra===step.extra?extra:null;
  a.extraPhoto=false;a.fold=false;a.clean=false;a.menu=null;a.tourPanel=null;
  a.trail=null;a.manualScroll=false;a.tourScroll=0;
  a.keys.clear();a.points.clear();a.pad.clear();a.tap=null;
  a.grid=false;a.labels=true;a.deepLight=true;
  Object.assign(a.tune,{mode:1,hue:0,saturation:100,light:100});
  a.fit();
  if(!index||step.scene==='map'||step.id==='sun')a.position(today());
  else if(step.time!=null)a.position(step.time);
  if(!index){a.planet=3;a.storm=0;a.ring=4}
  if(step.scene==='storm')a.storm=0;
  if(step.scene==='interior'){a.model='N124';a.depth=6400}
  a.pause=false;a.atStop=0;
  a.duration=readingTime(step,a.tourLang);
  if(step===FINALE)a.auto=false;
  a.open(step.scene,null,true);
  enterScene(a,step);
  if(a.trail.earth){a.prepareScene(0,0,0);a.startCompare(true)}
  updateLink(a);renderGuide(a);readScene(a);
}
export function changeTourLanguage(a,value){
  a.tourLang=tourLanguage(value,language());
  a.refreshVoice(false);
  if(a.stop===null)return;
  a.atStop=0;a.duration=readingTime(ROUTE[a.stop],a.tourLang);
  a.art.tagSet=null;
  updateLink(a);renderGuide(a);readScene(a);
  if(a.readAloud&&!a.speakAvailable)a.note(word(a.tourLang,'voiceMissing'));
}

export function tourAction(a,id){
  const step=currentStop(a);
  if(!step)return false;
  const [,cmd,arg]=id.split('-');
  const on=arg==='1';
  if(id==='prev'||id==='next'){
    if(a.tourPanel)return tourAction(a,'gt-close');
    if(a.extra)return tourAction(a,'gt-return');
    a.guide(a.stop+(id==='next'?1:-1));return true;
  }
  if(id==='speech'){
    if(!a.voice){a.note(word(a.tourLang,'voiceMissing'));return true}
    a.readAloud=!a.readAloud;readScene(a);
  }else if(id==='auto'){
    a.auto=!a.auto;
    if(a.auto&&a.pause)a.pause=false;
  }else if(id==='pause'){
    if(a.extra)return true;
    a.pause=!a.pause;
  }else if(id==='light'&&step.id==='descent'){
    a.tune.lamp=!a.tune.lamp;
  }else if(id==='gt-index'||id==='gt-sources'||id==='gt-close'){
    const panel=id==='gt-close'||a.tourPanel===cmd?null:cmd;
    if(panel&&!a.tourPanel){
      a.tourScroll=0;silence(a);
      a.lastReadScroll=document.querySelector('#ne-tour .gt-scroll')?.scrollTop||0;
    }
    a.tourPanel=panel;
    if(!panel){a.tourScroll=a.lastReadScroll;readScene(a)}
    renderGuide(a);
    if(panel)document.querySelector('#ne-tour .gt-scroll')?.focus({preventScroll:true});
    return true;
  }else if(id==='gt-more'||id==='gt-return'||cmd==='open'){
    const key=cmd==='open'?arg:step.extra;
    if(cmd==='open'&&ROUTE[a.stop].extra!==key){a.guide(lookupStop(key),key);return true}
    if(!a.extra&&!a.tourPanel)a.trail.scroll=document.querySelector('#ne-tour .gt-scroll')?.scrollTop||0;
    a.extra=cmd==='return'?null:key;a.extraPhoto=false;
    a.tourScroll=a.extra?0:a.trail.scroll;
    a.tourPanel=null;a.fold=false;a.fit();
    updateLink(a);readScene(a);
  }else if(id==='gt-fold'||id==='clean'){
    if(!a.fold){
      a.tourScroll=document.querySelector('#ne-tour .gt-scroll')?.scrollTop||0;
      if(!a.extra)a.trail.scroll=a.tourScroll;
    }
    a.fold=!a.fold;
    a.fit();
    if(!a.fold&&a.extra===null)a.tourScroll=a.trail.scroll;
  }else if(id==='gt-replay'||id==='reset'){
    a.guide(a.stop,a.extra);return true;
  }else if(id==='gt-today'){
    a.position(today());
  }else if(id==='gt-earth'){
    a.trail.manual=true;
    if(a.compare){a.clearCompare();a.trail.earth=false}
    else{a.prepareScene(0,0,0);a.startCompare(true);a.trail.earth=true}
  }else if(id.startsWith('gt-')){
    const c=a.cam;
    if(cmd==='photo'&&a.extra)a.extraPhoto=on;
    else{
      if(cmd!=='speed')a.trail.manual=true;
      switch(cmd){
        case 'photo':a.trail.photo=on;break;
        case 'colour':a.tune.mode=on?0:1;break;
        case 'speed':a.rate=on?30:1;a.pause=false;break;
        case 'drift':c.frame=on?'wind':'planet';a.pause=false;break;
        case 'core':setCore(a,on?'N3':'N124');break;
        case 'rings':c.orbit(on?'arcs':'rings');break;
        case 'moons':c.orbit('orbits',1);if(!on)c.allMoons();c.compose(a.sky);break;
      }
    }
  }else return false;
  renderGuide(a);
  return true;
}

// A quiet interval after reading. Keep the camera still relative to the UI
// while fading its controls, and wake them on the first mouse, touch or key input.
export function wakeGuide(a){
  if(a.stop===null||!a.trail)return;
  a.trail.idle=0;
  if(a.trail.faded){
    a.trail.faded=false;
    document.getElementById('ne-tour').classList.remove('gt-rest');
  }
}
function settleView(a,dt,cloud=false){
  const t=a.trail;
  if(a.reduced||a.talking||t.faded)return;
  t.idle=(t.idle||0)+dt;
  if(t.idle<(cloud?.4:a.fold?5:a.duration+7))return;
  if(cloud&&a.manualScroll)return;
  const host=document.getElementById('ne-tour'),sheet=host.querySelector('.gt-scroll');
  if(sheet&&sheet.scrollTop+sheet.clientHeight<sheet.scrollHeight-2)return;
  if(host.querySelector(':focus-visible'))return;
  host.classList.add('gt-rest');t.faded=true;
}
export function advanceTour(a,dt){
  if(a.pause||a.extra||a.tourPanel||!a.trail||a.points.size)return;
  const step=ROUTE[a.stop];
  if(step===FINALE)settleView(a,dt);
  if(!guideFrozen(a)&&evolveScene(a,dt)){
    if(a.trail.earth&&!a.compare){a.prepareScene(0,0,0);a.startCompare(true)}
    renderGuide(a);
  }
  if(a.auto){
    const speaking=a.talking||a.speech?.speaking,quiet=observationTime(step);
    const readUntil=a.duration-quiet;
    a.atStop=speaking?Math.min(readUntil,a.atStop+dt):a.atStop+dt;
    if(quiet&&!speaking&&a.atStop>=readUntil)settleView(a,dt,true);
    if(a.atStop>=a.duration&&!speaking)a.guide(a.stop+1);
  }
}

export function seekObservation(a,value){
  if(!a.hubble||!Number.isInteger(value)||!maps[value])return;
  a.hubble.seek(value);
  // Replacing the whole sheet here would release the slider's pointer.
  if(!a.pause){a.pause=true;refreshPause(a)}
  refreshMeasurements(a);
}
