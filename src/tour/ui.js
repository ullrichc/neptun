import {icon} from '../icons.js';
import {journalButton} from '../journal.js';
import {dateOf,AU,PLUTO} from '../ephemeris.js';
import {maps} from '../solar.js';
import {R,atmosphere,clamp} from '../physics.js';
import {CLOUDS} from '../cloud-profile.js';
import {LANGS,TOUR,ROUTE,EXTRAS,FINALE,chapters,currentStop,tourWords} from '../tour.js';
import {word,planet,number,date,languageIndex} from './labels.js';
import {APPROACH_SECONDS,scripted,AIR_LEVELS,staticPictures} from './flight.js';
import {illustration} from './figures.js';

// Keep a number with its unit at narrow reading widths.
const typeset=text=>text.replace(/(\d) (°C|K|bar|km(?:\/[hs])?|m|%)\b/g,'$1\u00a0$2');
const pad=x=>String(x).padStart(2,'0');
const out=(key,unit='')=>`<span data-gt="${key}"></span>${unit}`;
const button=(id,title,ico='',style='',options='')=>
  `<button type="button" class="${style}" data-a="${id}" ${options}>${ico?icon(ico,17):''}${title}</button>`;
const glyph=(id,name,title,more='')=>
  button(id,'',name,'gt-icon',`title="${title}" aria-label="${title}" ${more}`);
const pressed=on=>`aria-pressed="${!!on}"`;
export function languagePicker(lang,small=false){
  return `<label class="gt-language" title="${word(lang,'language')}">
    <span aria-hidden="true">${small?lang.toUpperCase():LANGS[lang]}</span>${icon('down',15)}
    <select data-input="tourLang" aria-label="${word(lang,'language')}">${Object.entries(LANGS).map(([v,title])=>
      `<option lang="${v}" value="${v}" ${lang===v?'selected':''}>${title}</option>`).join('')}</select>
  </label>`;
}
function indexPanel(a,l){
  const lang=a.tourLang,ix=languageIndex(lang);
  const jump=step=>{
    const i=ROUTE.indexOf(step),extra=i<0;
    const pos=extra?String.fromCharCode(65+Object.keys(EXTRAS).indexOf(step.id)):step===FINALE?'✧':pad(i+1);
    const id=extra?'gt-open-'+step.id:'stop-'+i;
    return button(id,`<b>${pos}</b><span>${step[lang][0]}</span>`,'','gt-chapter-link',currentStop(a)===step?'aria-current="step"':'');
  };
  return `<nav class="gt-index" aria-label="${l('contents')}">
    ${chapters.map((names,i)=>`<h2>${names[ix]}</h2>${TOUR.filter(s=>s.chapter===i).map(jump).join('')}`).join('')}
    ${jump(FINALE)}<h2>${l('extras')}</h2>${Object.values(EXTRAS).map(jump).join('')}</nav>`;
}
function reading(a,step,l){
  const [title,copy]=tourWords(step,a.tourLang,a.sky,a.trail.wind);
  if(a.tourPanel==='index')return indexPanel(a,l);
  if(a.tourPanel==='sources')return `<h1>${title}</h1><div class="gt-sources">${step.sources.map(([name,url])=>
    `<a href="${url}" rel="noreferrer noopener" target="_blank">${icon('book',19)}<span>${name}<small>${new URL(url).hostname}</small></span></a>`).join('')}</div>`;
  const more=step.extra?button('gt-more',`<span>${l('more')}<strong>${EXTRAS[step.extra][a.tourLang][0]}</strong></span>`,'add','gt-more'):'';
  const finish=step===FINALE?`<div class="gt-options">${button('tour',l('restart'),'rewind')}${button('air',l('flight'),'wind')}</div>`:'';
  return `<h1 id="gt-title">${title}</h1>${copy.split('\n\n').map((p,i)=>
    `<p${step.id==='sun'&&i===3||step.id==='distances'&&i===3?' data-gt="dynamic"':''}>${typeset(p).replace(/(\d[.,]\d+-Fache|\d[.,]\d+ (?:times|volte|fois))/g,'<strong>$1</strong>')}</p>`).join('')}
    ${more}${finish}`;
}
function sheet(a,step,l){
  const ix=languageIndex(a.tourLang),final=step===FINALE;
  const panel=a.tourPanel,extra=a.extra;
  const count=extra?l('extra'):final?l('finale'):pad(a.stop+1)+' / '+TOUR.length;
  const title=panel?l(panel==='index'?'contents':'sources'):chapters[step.chapter][ix];
  const buttons=panel?button('gt-close',l('close'),'close','gt-go'):extra?
    button('gt-return',l('return'),'back','gt-go'):
    `${button('prev',l('back'),'','gt-prev',a.stop===0?'disabled':'')}
      ${button(final?'exit':'next',l(final?'exit':a.stop===TOUR.length-1?'finale':'next'),'','gt-go')}
      ${final?'':glyph('auto',a.auto?'pause':'play',l(a.auto?'manual':'play'),pressed(a.auto))}`;
  const speech=glyph('speech','narration',a.speakAvailable?l(a.readAloud?'quiet':'listen'):l('voiceMissing'),
    pressed(a.readAloud&&a.voice)+(a.speakAvailable?'':' data-unavailable'));
  return `<section class="gt-card" aria-label="${l('tour')}">
    <div class="gt-head"><b>${count}</b><span>${title}</span>${panel?'':glyph('gt-fold','collapse',l(step.id==='descent'?'hideTableAndText':'hide'))}</div>
    ${panel?'':`<div class="gt-progress" aria-hidden="true">${TOUR.map((s,i)=>`<i class="${i===a.stop?'here':i<a.stop?'done':''}${TOUR[i-1]?.chapter!==s.chapter?' gap':''}"></i>`).join('')}</div>`}
    <div class="gt-scroll" tabindex="0">${reading(a,step,l)}</div>
    <div class="gt-footer">${buttons}<span></span>${panel?'':speech+glyph('gt-sources','book',l('sources'))}</div>
    <div class="gt-timer" ${a.auto&&!panel&&!extra?'':'hidden'}></div>
  </section>`;
}
function infoBar(a,step,l,n){
  const id=step.id,c=a.cam,photo=a.extra?a.extraPhoto:a.trail.photo;
  const pair=(x,y,k,on)=>`<div class="gt-switch">${button('gt-'+k+'-0',x,'','',pressed(!on))}${button('gt-'+k+'-1',y,'','',pressed(on))}</div>`;
  const frame=(body,cls='')=>`<div class="gt-readout ${cls}">${body}</div>`;
  const paused=glyph('pause',a.pause?'play':'pause',l(a.pause?'resume':'pause'));
  const replay=glyph('gt-replay','rewind',l('replay'));
  const controls=scripted.includes(id)?replay:'';
  const rate=`<span>${a.rate===1?l('realtime'):n(a.rate)+'×'}</span>`;
  const altitude=`<span title="${l('modelAltitude')}">${out('height',' km')}</span>`;
  const clock=paused+rate;
  const dateLine=`<time>${out('date')}</time>`;
  if(['layers','voyager','plumes','magnetism'].includes(id)){
    return frame(pair(id==='magnetism'?l('diagram'):l('model'),id==='magnetism'?'Hubble + Webb':'Voyager 2','photo',photo)+(photo?'':controls));
  }
  switch(id){
    case 'distances':case 'discovery':
      return frame(dateLine+button('gt-today',l('today'))+
        `<span class="gt-neptune">${l('neptune')} · ${out('au')} ${l('au')}</span>`+
        `<span class="gt-pluto">${planet(a.tourLang,PLUTO)} · ${out('plutoAU')} ${l('au')}</span>`+controls);
    case 'sun':{
      const {earthAngle,neptuneAngle}=a.sky.metrics(3);
      return frame(`<div class="gt-suns" title="${l('angle')}"><span>${l('viewEarth')}<b>${n(earthAngle,2)}′</b></span>
        <svg viewBox="0 0 116 48" role="img" aria-label="${l('angle')}"><circle cx="25" cy="24" r="23"/><circle cx="94" cy="24" r="${23*neptuneAngle/earthAngle}"/></svg>
        <span>${l('viewNeptune')}<b>${n(neptuneAngle,2)}′</b></span></div>`);
    }
    case 'size':return frame(`${icon('drag',19)} ${l('drag')}`);
    case 'seasons':return frame(`<span>${l('orbit')}<b>≈ 165 ${l('year')}</b></span><span>${l('season')}<b>≈ 41 ${l('year')}</b></span>`,'gt-periods');
    case 'colour':return frame(pair(l('natural'),l('contrast'),'colour',a.tune.mode===0)+controls);
    case 'spin':return frame(`<span>${l('rotation')} · 16 h 07 min</span>`+clock);
    case 'jets':return frame(`<span class="gt-west">${l('west')}</span>${clock}<span class="gt-east">${l('east')}</span>`);
    case 'motion':return frame(controls+`<span title="${l('layerDistance')}"><span class="gt-distance">${out('motionState')} · </span>${out('toCloud',' km')}</span>`+pair(l('realtime'),'30×','speed',a.rate>1)+paused);
    case 'spot':return frame(`<span>1989 · ${l('contrast')}</span>`+button('gt-earth',l(a.compare?'hideEarth':'showEarth'),'compare','',pressed(a.compare))+controls);
    case 'lifetime':return frame(`${paused}<div><b data-gt="hubble"></b>
      <input data-input="gtMosaic" aria-label="${l('visits')}" type="range" min="0" max="${maps.length-1}" value="${a.hubble?.index??0}">
      <small>${l('hubble')}</small></div>`,'gt-hubble');
    case 'altitude':case 'cold':case 'clouds':case 'descent':{
      const lamp=id==='descent'?glyph('light','lamp',l('lamp'),pressed(a.tune.lamp)+' aria-keyshortcuts="L"'):'';
      return frame(controls+altitude+`<span>${out('pressure')}</span><span>${out('temp')}${out('kelvin')}</span>`+lamp+paused,'gt-air');
    }
    case 'drift':
      return frame(pair(l('fixed'),l('drifting'),'drift',c.frame==='wind')+`<span title="${l('distance')}">${out('km')} km</span>`+paused);
    case 'ice':return frame(`<span>${l('model')} · N124</span><span>${l('mantle')}</span>`);
    case 'diamonds':{
      const s=a.diamondSample;
      return frame(`<span>N1 · ${n(s.p*1e4)} bar</span><span>${n(s.T-273.15)} °C · ${n(s.T)} K</span>`);
    }
    case 'core':return frame(pair(l('rock'),l('mixed'),'core',a.model==='N3')+`<span>${a.model}</span>`+controls);
    case 'rings':return frame(pair(l('rings'),l('arcs'),'rings',c.scene==='arcs')+paused);
    case 'moons':return frame(pair(l('allMoons'),l('orbitTriton'),'moons',c.moonGroup!==2)+controls);
    case 'horizon':return frame(`<span>${l('surface')}</span><span>${out('angular')}°</span>`);
    default:return staticPictures.includes(id)?'':frame(`<span>${l('model')}</span>`+clock);
  }
}

export function renderGuide(a){
  const host=document.getElementById('ne-tour'),ax=host.parentElement;
  const lang=a.tourLang,l=k=>word(lang,k),n=(v,d)=>number(lang,v,d);
  const step=currentStop(a),g=a.layout.guide;
  if(!a.trail||!g||!step)return;
  ax.className='is-touring';
  ax.dataset.page=a.page;
  document.getElementById('ax-tags').inert=true;
  const key=step.id+':'+(a.tourPanel||'body');
  const same=host.dataset.key===key;
  const old=host.querySelector('.gt-scroll');
  const scroll=same?old?.scrollTop||0:a.tourScroll||0;
  const active=host.contains(document.activeElement)?document.activeElement:null;
  host.dataset.key=key;
  document.documentElement.lang=lang;
  document.title=step[lang][0]+' · '+l('neptune');
  host.lang=lang;host.hidden=false;
  host.className=[a.layout.portrait?'gt-portrait':'',a.fold?'gt-folded':'',a.layout.short?'gt-short':'',
    a.pause||a.tourPanel?'gt-still':'',a.tourPanel?'gt-panel':'',a.trail.faded?'gt-rest':''].join(' ');
  host.dataset.scene=step.id;
  host.classList.toggle('gt-arrive',!same);
  for(const [k,v] of Object.entries(g))host.style.setProperty('--gt-'+k,v+'px');
  const display=illustration(a,step.id);
  if(a.compare)a.compare.lang=lang;
  if(!a.started){
    document.querySelector('#load .brand strong').textContent=l('neptune').toLocaleUpperCase(lang);
    document.querySelector('#load-info').textContent=l('loading');
  }
  document.querySelector('#overlay').setAttribute('aria-label',l('comparison'));
  document.querySelector('#scene').setAttribute('aria-label',l('scene'));
  document.querySelector('#world').setAttribute('aria-label',l('scene'));
  const bg=display&&step.id!=='descent';
  const sound=l(a.audio.on?'soundOff':'soundOn');
  const logo=document.querySelector('#ax-logo svg').outerHTML.replaceAll('ax-t','gt-t').replaceAll('ax-p','gt-p');
  host.innerHTML=`<div class="gt-scrim"></div>
    ${bg?'<div class="gt-background"></div>':''}
    <header>
      <span class="gt-brand">${logo}<span>${l('neptune')}</span></span>
      ${button('gt-index',l('contents'),'book','gt-contents',`aria-expanded="${a.tourPanel==='index'}"`)}
      <span class="gt-spacer"></span>
      ${languagePicker(lang,a.layout.w<660)}
      ${glyph('sound',a.audio.on?'volume':'mute',sound,pressed(a.audio.on))}
      ${journalButton(lang)}
      ${button('exit','<span>'+l('exit')+'</span>','close','gt-end',`title="${l('exit')}" aria-label="${l('exit')}"`)}
    </header>
    ${display?`<div class="gt-stage">${display}</div>`:''}
    ${step.id==='altitude'?`<div class="gt-gauge" aria-hidden="true"><i></i><b>0 km</b></div>`:''}
    <div class="gt-dock">${infoBar(a,step,l,n)}</div>
    ${a.fold&&!a.tourPanel?`<div class="gt-peek">${button('gt-fold',l(step.id==='descent'?'tableAndText':'show'),'info')}
      ${a.extra?button('gt-return',l('return')):step===FINALE?button('tour',l('restart'),'rewind'):button('next',l('next'),'','gt-go')}</div>`:sheet(a,step,l)}`;
  const scroller=host.querySelector('.gt-scroll');
  if(scroller){
    if(!same&&a.tourPanel==='index'){
      const chosen=scroller.querySelector('[aria-current]');
      if(chosen)scroller.scrollTop=Math.max(0,chosen.offsetTop-scroller.clientHeight*.42);
    }else scroller.scrollTop=scroll;
    a.tourScroll=0;
    scroller.onscroll=()=>{
      if(a.trail&&!a.tourPanel&&!a.extra&&scroller.isConnected)a.trail.scroll=scroller.scrollTop;
    };
    scroller.addEventListener('wheel',()=>{a.manualScroll=true},{passive:true});
    scroller.addEventListener('touchstart',()=>{a.manualScroll=true},{passive:true});
  }
  if(active){
    const target=active.dataset.a?host.querySelector('[data-a="'+active.dataset.a+'"]'):
      active.dataset.input?host.querySelector('[data-input="'+active.dataset.input+'"]'):scroller;
    target?.focus({preventScroll:true});
  }
  refreshMeasurements(a);
}

export function refreshPause(a){
  const btn=document.querySelector('#ne-tour [data-a=pause]');
  if(!btn)return;
  btn.closest('#ne-tour').classList.toggle('gt-still',a.pause);
  btn.innerHTML=icon(a.pause?'play':'pause',17);
  btn.setAttribute('aria-label',btn.title=word(a.tourLang,a.pause?'resume':'pause'));
}

export function refreshMeasurements(a){
  const host=document.getElementById('ne-tour'),lang=a.tourLang;
  const id=currentStop(a)?.id,c=a.cam,n=(v,d)=>number(lang,v,d);
  if(!host||host.hidden||!id)return;
  const set=(key,v)=>{
    const el=host.querySelector('[data-gt="'+key+'"]');
    if(el&&el.textContent!==v)el.textContent=v;
  };
  if(id==='distances'||id==='discovery'||id==='sun'){
    set('date',date(lang,dateOf(a.time)));
    set('au',n(a.sky.metrics(0).au,2));
    set('plutoAU',n(a.sky.heliocentric[PLUTO].length()/AU,2));
    set('dynamic',typeset(tourWords(currentStop(a),lang,a.sky)[1].split('\n\n').at(-1)));
  }else if(id==='lifetime'&&a.hubble){
    const f=a.hubble.frame;
    set('hubble',date(lang,f.start)+(f.i===maps.length-1?' · '+word(lang,'noSpot'):''));
    const range=host.querySelector('[data-input=gtMosaic]');
    if(range&&+range.value!==f.i)range.value=f.i;
  }else if(id==='drift'){
    set('km',n(c.driftKm||0,2));
  }else if(id==='horizon'){
    set('angular',n(360*Math.asin(R/c.r.length())/Math.PI,1));
  }else if(['altitude','motion','cold','clouds','descent'].includes(id)){
    const {p,T}=atmosphere(c.h);
    set('height',n(c.h,c.h>100?0:1));
    if(id==='motion')set('motionState',word(lang,a.trail.elapsed>=APPROACH_SECONDS&&!a.trail.manual?'fixedCloud':'layerDistance'));
    set('toCloud',n(c.h-CLOUDS.iceHeight,c.h>129?0:1));
    set('pressure',p===0?'':(p<.001?'< '+n(.001,3):n(p,p<.15?3:p<1?2:1))+' bar');
    set('temp',T===null?'':n(T-273.15)+' °C');
    set('kelvin',T===null?'':' · '+n(T)+' K');
    if(id==='altitude'){
      const el=host.querySelector('.gt-gauge i');
      if(el)el.style.top=(100-99*clamp(Math.log1p(c.h/25)/Math.log1p(12500/25),0,1))+'%';
    }
    if(id==='descent'){
      const closest=AIR_LEVELS.reduce((a,b)=>Math.abs(a-c.h)<Math.abs(b-c.h)?a:b);
      for(const row of host.querySelectorAll('[data-air]'))row.classList.toggle('chosen',AIR_LEVELS[row.dataset.air]===closest);
    }
  }
  const timer=host.querySelector('.gt-timer');
  if(timer&&a.auto){
    const progress=clamp(a.atStop/a.duration,0,1);
    timer.style.transform='scaleX('+progress+')';
    if(!a.manualScroll&&!a.tourPanel&&!a.extra&&!a.reduced){
      const scroll=host.querySelector('.gt-scroll');
      if(scroll)scroll.scrollTop=clamp((progress-.12)/.65,0,1)*(scroll.scrollHeight-scroll.clientHeight);
    }
  }
}
