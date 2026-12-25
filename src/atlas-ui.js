import {pairMarkup,pictureChoice,bindPictures} from './cloud-compare.js';
import {windReading as readWind} from './wind-reading.js';
import {journalButton} from './journal.js';
import {icon} from './icons.js';
import {language,localize} from './i18n.js';
import {num,coord,dist,pressure,period,measure,velocity} from './format.js';
import {moons} from './moons.js';
import {languagePicker,renderGuide,refreshMeasurements} from './tour/ui.js';
import {R,RAD,STORMS,atmosphere,clamp,weather,geo} from './physics.js';
import {MODELS,LAYERS,readings,ids} from './interior.js';
import {references} from './size.js';
import {planetNames,dateOf,first,last,DAY,AU,PLUTO,skyBodies} from './ephemeris.js';

export const say=(de,en)=>language()==='en'?en:de;
export const number=(v,n=0)=>localize(num(v,n));
export const planetName=i=>say(planetNames[i],['Sun','Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'][i]);
export const dateText=t=>dateOf(t).toLocaleDateString(say('de-DE','en-GB'),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
export const library=()=>'./Literatur/Neptun-Literatur.html?lang='+language();
export const $=s=>document.querySelector(s);
const l=say,n=number;
const iButton=(id,ic,title,cls='',size=19,extra='')=>`<button type="button" class="ax-icon ${cls}" data-a="${id}" title="${title}" aria-label="${title}" ${extra}>${icon(ic,size)}</button>`;
const btn=(id,ic,title,cls='',other='')=>`<button type="button" class="ax-btn ${cls}" data-a="${id}" ${other}>${ic?icon(ic,18):''}${title}</button>`;
const pair=(id,ic,title,on)=>btn(id,ic,title,'ax-tog',`aria-pressed="${on}"`);
const out=(id,txt='–')=>`<span data-live="${id}">${txt}</span>`;
const rows=arr=>`<dl class="ax-rows">${arr.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const options=(items,selected)=>items.map(([i,t])=>`<option value="${i}" ${String(i)===String(selected)?'selected':''}>${t}</option>`).join('');
const choose=(id,label,items,selected)=>`<label class="ax-select"><span class="ax-sr">${label}</span><select data-input="${id}" aria-label="${label}">${options(items,selected)}</select>${icon('down',16)}</label>`;
const range=(id,label,lo,hi,value,step=1)=>`<input type="range" min="${lo}" max="${hi}" step="${step}" value="${value}" aria-label="${label}" data-input="${id}">`;
const actions=(...buttons)=>`<div class="ax-actions">${buttons.join('')}</div>`;
const paragraph=txt=>`<p>${txt}</p>`;
const head=(tag,title,extra='')=>`<div class="ax-kicker">${tag}</div><h1>${title}</h1>${extra}`;
const factual=(label,content)=>`<div class="ax-read"><b>${content}</b><span>${label}</span></div>`;
const factline=values=>`<div class="ax-figures">${values.map(([k,v])=>factual(k,v)).join('')}</div>`;
const light=(a,inside=false)=>pair('light','lamp',l('Licht','Light'),inside?a.deepLight:a.tune.lamp);
const clouds=()=>btn('air','wind',l('Wolkenflug','Cloud flight'),'ax-go');
const compare=()=>btn('compare','compare',l('Größe vergleichen','Compare sizes'),'ax-link');
const back=()=>btn('home','left',l('Zum Planeten','Back to planet'),'ax-link');
const dataButton=()=>btn('sources','book',l('Daten & Quellen','Data & sources'),'ax-link');
const menuLabel=()=>l('Farben und Einstellungen','Colours and settings');
const rates=[.25,1,5,20,60,120,300,600,1200,3600,14400,86400,432000];
export function rateLabel(r){return r===1?l('Echtzeit','Real time'):n(r,r<1?2:0)+'×'}
export function controls(a){
  if(a.stop!==null)return renderGuide(a);
  const cam=a.cam,flying=a.page==='free';
  const tabs=[['planet','globe',l('Planet','Planet')],['air','wind',l('Wolkenflug','Cloud flight')],['interior','slice',l('Inneres','Interior')],
    ['rings','map',l('Ringe','Rings')],['moons','moons',l('Monde','Moons')],['system','solar',l('Sonnensystem','Solar system')]];
  const title=l('Ansicht zurücksetzen (R)','Reset view (R)');
  const sound=a.audio.on?l('Ton ausschalten (M)','Mute sound (M)'):l('Ton einschalten (M)','Enable sound (M)');
  const play=a.pause?l('Fortsetzen (Leertaste)','Resume (Space)'):l('Pause (Leertaste)','Pause (Space)');
  const more=l('Daten & Quellen','Data & sources');
  const rateTitle=l('Zeit im Modell','Model time');
  const expand=l('Informationen zeigen','Show information');
  const close=l('Informationen ausblenden','Hide information');
  const nav=$('#ax-nav');
  nav.innerHTML=tabs.map(([id,ic,txt])=>`<button data-a="${id}" ${a.page===id?'aria-current="page"':''}>${icon(ic,18)}<span>${txt}</span></button>`).join('');
  nav.setAttribute('aria-label',l('Ansichten','Views'));
  $('#ax-side').setAttribute('aria-label',l('Neptun','Neptune'));
  const modeName=l('Freiflug','Free flight');
  const flightTitle=flying?l('Freiflug beenden (G)','Exit free flight (G)'):l('Freiflug starten (G)','Start free flight (G)');
  const freeButton=a.compare?'':btn('free','infinity','<span>'+modeName+'</span>','ax-free',`title="${flightTitle}" aria-label="${modeName}" aria-pressed="${flying}"`);
  $('#ax-system').innerHTML=`${freeButton}${journalButton(language())}${iButton('sound',a.audio.on?'volume':'mute',sound,a.audio.on?'active':'')}${iButton('sources','book',more)}${iButton('settings','settings',menuLabel())}
    <button class="ax-lang" data-a="lang" aria-label="${l('Auf Englisch wechseln','Switch to German')}" title="${l('English','Deutsch')} (Y)"><b>${l('DE','EN')}</b>${icon('down',13)}</button>`;
  $('#ax-logo span').textContent=localize('NEPTUN');
  $('#ax-logo').title=l('Zurück zu Neptun','Back to Neptune');
  const viewport=a.compare?false:!a.map;
  $('#ax-rail').innerHTML=`${flying&&!a.compare?iButton('aim','aim',l('Blickziel zentrieren','Centre target')):iButton('home','aim',l('Neptun zentrieren','Centre Neptune'))}
    <i></i>${iButton('plus','add',flying&&!a.compare?l('Vorwärts (+)','Fly forward (+)'):l('Vergrößern (+)','Zoom in (+)'))}${iButton('minus','sub',flying&&!a.compare?l('Rückwärts (−)','Fly backwards (−)'):l('Verkleinern (−)','Zoom out (−)'))}
    ${iButton('reset','back',title)}`;
  $('#ax-rail').hidden=!!a.compare;
  const isDeep=a.page==='interior';
  const free=!a.compare;
  const side=$('#ax-side');
  const refocusDrift=document.activeElement?.matches('.ax-drift-toggle:focus-visible');
  const scroll=side.querySelector('.ax-drift')&&$('#ax').dataset.page===a.page?side.firstElementChild.scrollTop:0;
  side.hidden=a.fold;
  side.className=[a.page==='planet'&&a.topic==='home'&&!a.compare?'intro':'',
    flying||a.journey||a.page==='air'||cam.scene==='planet'&&cam.h<21500||a.dive?'over':'',a.compare?'comparing':''].join(' ');
  const info=a.compare?sizePanel(a):flying?freePanel(a):a.journey?journeyPanel(a):a.page==='planet'?planet(a):a.page==='air'?air(a):
    a.page==='interior'?deep(a):a.page==='rings'?rings(a):a.page==='moons'?satellites(a):system(a);
  side.innerHTML=`<div class="ax-sheet">${info}${a.compare?'':iButton('fold','collapse',close,'ax-fold',16)}</div>`;
  if(scroll&&side.querySelector('.ax-drift'))side.firstElementChild.scrollTop=scroll;
  if(refocusDrift)side.querySelector('.ax-drift-toggle')?.focus({preventScroll:true});
  const reveal=$('#ax-expand');
  reveal.hidden=!a.fold;
  reveal.innerHTML=btn('fold','info',expand);
  const isLow=cam.air;
  const speedCap=a.journey?(a.journey.moon?120:1200):isLow?120:cam.scene==='planet'&&a.page==='planet'?14400:432000;
  const clock=a.hubble?`<div class="ax-clock ax-hst">${iButton('pause',a.pause?'play':'pause',play,'ax-pause',16)}
    ${range('mosaic',l('Hubble-Aufnahme','Hubble observation'),0,10,a.hubble.index)}${out('observed')}</div>`:!isDeep&&!a.compare?`<div class="ax-clock">${iButton('pause',a.pause?'play':'pause',play,'ax-pause',16)}
    ${choose('rate',rateTitle,rates.filter(i=>i<=speedCap||a.rate===i).map(i=>[i,rateLabel(i)]),a.rate)}</div>`:'';
  const context=free&&!isDeep&&(cam.scene==='planet'||flying)&&!a.compare;
  const lock=cam.frame==='planet';
  const frame=context&&cam.frame==='wind'?btn('frame','wind',l('Im Wind','Drifting'),'ax-frame ax-in-wind',
    `title="${l('Drift beenden und mit Neptun drehen (C)','Stop drifting and rotate with Neptune (C)')}"`):
    flying&&context&&cam.moon!==null?choose('flightFrame',l('Bezugssystem','Reference frame'),
    [['moon',l('Mit ','With ')+moons[cam.moon].name],['space',l('Im Raum','In space')],['planet',l('Mit Neptun','With Neptune')]],cam.frame):context?btn('frame',lock?'globe':'rotation',lock?l('Mit Neptun','With Neptune'):l('Im Raum','In space'),'ax-frame',`title="${l('Standpunkt wechseln · Mit Neptun drehen oder im Raum bleiben (C)','Switch between co-rotating and fixed in space (C)')}" aria-pressed="${lock}"`):'';
  const hint=a.hubble?l('Messkarte drehen','Rotate the map'):a.compare?l('Umriss ziehen','Drag the outline'):a.map?l('Planet anklicken','Select a planet'):a.journey?l('Ziehen zum Umsehen','Drag to look around'):a.page==='interior'&&!a.dive?l('Schicht anklicken','Select a layer'):a.page==='moons'?a.cam.moonGroup===-1?l('Um den Mond drehen','Orbit the moon'):l('Mond wählen','Select a moon'):a.page==='system'?l('Markierung anklicken','Select a marker'):a.page==='rings'?l('Ring anklicken','Select a ring'):a.page==='air'?l('Ziehen zum Umsehen','Drag to look around'):l('Ort anklicken','Click to inspect');
  const hints=flying&&!a.compare?`<div id="ax-hints"><span>${icon('drag',15)}${l('Ziehen zum Umsehen','Drag to look around')}</span><span>${icon('pointer',16)}${l('Scrollen zum Fliegen','Scroll to fly')}</span><span>⇧ ${l('Schneller','Faster')}</span></div>`:`<div id="ax-hints">${!a.hubble&&!a.compare&&!a.map&&a.page!=='air'?`<span>${icon('drag',15)}${l('Ziehen zum Drehen','Drag to rotate')}</span>`:''}
      ${!a.compare?`<span>${icon('pointer',16)}${l('Scrollen zum Zoomen','Scroll to zoom')}</span>`:''}
      <span>${icon('pointerTip',16)}${hint}</span></div>`;
  const full=document.fullscreenElement;
  const compareBtn=free&&viewport&&a.topic!=='home'&&a.page!=='system'?iButton('compare','compare',l('Größenvergleich (V)','Size comparison (V)')):'';
  const fullBtn=document.fullscreenEnabled?iButton('fullscreen',full?'unfull':'full',l('Vollbild (F)','Fullscreen (F)')):'';
  $('#ax-bar').innerHTML=`<div class="ax-clockwrap">${clock}${frame}${isDeep?light(a,true):''}</div>
    ${hints}
    <div class="ax-bottom-tools">${free&&!flying&&(!side.classList.contains('intro')||a.fold)?iButton('tour','tour',l('Tour starten','Start tour'),'ax-tour-icon',21):''}
      ${compareBtn}${iButton('clean','eye',l('Anzeigen ausblenden (H)','Hide controls (H)'))}${fullBtn}</div>`;
  $('#ax-return').innerHTML=journalButton(language())+iButton('clean','eye',l('Anzeigen einblenden (H)','Show controls (H)'));
  $('#ax-brief').hidden=!free||!['moons','system'].includes(a.page)||a.fold;
  $('#ax-directions').innerHTML=`<button data-a="sunward" hidden><span class="ax-sun"></span>${l('Zur Sonne','Towards the Sun')}${icon('arrow',17)}</button>
    <button data-a="light" aria-pressed="${a.tune.lamp}" hidden><span>${l('Nachtseite','Night side')} · </span>${a.tune.lamp?l('Licht aus','Light off'):l('Licht an','Light on')}</button>`;
  $('#ax-brief').innerHTML=`<span>JPL Horizons</span>${out('date')}`;
  $('#ax').dataset.page=a.page;
  $('#ax').classList.toggle('ax-card',side.classList.contains('over'));
  $('#ax').classList.toggle('ax-sky',a.page==='system');
  $('#ax').classList.toggle('ax-lunar',a.page==='moons'&&cam.moonGroup!==-1);
  $('#ax').classList.toggle('ax-quiet-mode',a.clean);
  $('#ax').classList.toggle('ax-folded',a.fold);
  const go=$('#ax-nav [aria-current]');
  if(go&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=Math.max(0,go.offsetLeft-(nav.clientWidth-go.clientWidth)/2);
  menu(a);
  readingsUI(a);
}

export function routeName(j){
  return j.id==='orbit'?l('Tiefer Orbit','Low orbit'):j.moon?
    l('Vorbeiflug an ','Flyby of ')+j.moon.name:l('Vorbeiflug','Flyby');
}
export function phaseLabel(j){
  return ({approach:l('Anflug','Approach'),circle:l('Kreisbahn','Circular orbit'),closest:l('Tiefster Punkt','Closest approach'),
    departure:l('Abflug','Departure'),end:l('Flug beendet','Flight complete')})[j.phase];
}
export const durationText=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(i=>String(i).padStart(2,'0')).join(':');
function journeyPanel(a){
  const j=a.journey,orbit=j.id==='orbit',moon=j.moon;
  const destination=orbit?l('Zur Kreisbahn','Jump to orbit'):l('Zum tiefsten Punkt','Closest approach');
  const desc=moon?l('Du siehst die halbe Stunde rund um die größte Annäherung. Abstand und Tempo beziehen sich auf den Mond.',
    'Watch the half hour around closest approach. Distance and speed are relative to the moon.'):
    orbit?l('In 2.000 km Höhe beginnt die Kreisbahn. Du überquerst die Nachtseite und kehrst ins Sonnenlicht zurück. Mit „Licht“ siehst du auch im Dunkeln.',
       'The circular orbit begins at an altitude of 2,000 km. Cross the night side and return to sunlight. Use “Light” to see in the dark.'):
      l('Du siehst den Vorbeiflug auf der Tagseite. In 800 km Höhe fliegst du am schnellsten. Danach steigt die Kamera wieder auf.',
       'Watch the sunlit part of the flyby. You reach top speed at an altitude of 800 km, then climb away.');
  return head(l('Berechnete Flugbahn','Modelled path')+' · '+out('leg',phaseLabel(j)),routeName(j))+
    paragraph(desc)+rows([[moon?l('Über der Oberfläche','Above the surface'):l('Höhe über 1 bar','Altitude above 1 bar'),out('j-alt')],
       [l('Geschwindigkeit','Speed'),out('j-speed')],[l('Sonne über dem Horizont','Sun elevation'),out('j-light')]])+
    `<div class="ax-depth ax-flight-time" style="--turn:${100*(j.turn-j.start)/(j.end-j.start)}%"><div>${l('Flugzeit','Flight time')}${out('j-time')}</div>
    ${range('journeyTime',l('Zeit im Flug','Flight position'),0,(j.end-j.start).toFixed(2),j.time-j.start,.01)}</div>`+
    actions(btn('closest','aim',destination,'ax-go'),light(a))+
    actions(btn('restart','rotateView',l('Neustart','Restart'),'ax-link'),btn('flightExit','left',l('Flug verlassen','Leave flight'),'ax-link'));
}

function planet(a){
  const {pin,topic}=a;
  if(topic==='storm'){
    const s=STORMS[a.storm];
    return head(l('Atmosphärenmodell','Atmosphere model'),localize(s.title))+paragraph(localize(s.blurb))+
      factline([[a.storm===2?l('Breite des Sturms','Storm width'):l('Breite des Wirbels','Vortex width'),n(s.a*2)+' km'],[l('Drift nach Westen','Westward drift'),n(-s.drift*3.6)+' km/h']])+
      choose('storm',l('Wirbel','Vortex'),STORMS.map((v,i)=>[i,localize(v.title)]),a.storm)+
      actions(clouds())+actions(back(),compare());
  }
  if(pin||topic==='detail'){
    return head(l('Lokales Modell · 1 bar','Local model · 1 bar'),l('Wolkenbänder','Cloud bands'))+
      `<div class="ax-loc">${icon('pin',16)}${out('place')}</div>`+
      rows([[l('Höhe der Kamera','Camera altitude'),out('alt')],[l('Wind am Ort','Local wind'),out('wind')],[l('Temperatur','Temperature'),out('temp')]])+
      actions(btn('diveHere','wind',l('Hier eintauchen','Dive here'),'ax-go'))+
      actions(pair('winds','wind',l('Windfeld','Wind field'),a.winds),compare())+actions(back());
  }
  if(topic==='wind'){
    return head(l('Modell · 1 bar','Model · 1 bar'),l('Windbänder','Wind bands'))+
      paragraph(l('Am Äquator strömt die Luft nach Westen, nahe den Polen nach Osten. Die Pfeile zeigen den Weg in zwei Stunden. Klick auf ein Band für den Wind am Ort.',
        'Air flows west near the equator and east near the poles. Arrows trace two hours of motion. Select a band to check the wind there.'))+
      windKey()+actions(clouds(),btn('storm','rotation',l('Wirbel','Vortex')))+actions(back());
  }
  return head(l('Eisriese · 8. Planet','Ice giant · 8th planet'),l('Neptun','Neptune'))+
    factline([[l('Ø am Äquator','Equatorial diameter'),n(R*2)+' km'],[l('Ein Tag','One day'),'16 h 07 min']])+
    actions(btn('tour','play',a.tourLang==='fr'?'Visite guidée':a.tourLang==='it'?'Visita guidata':a.tourLang==='en'?'Start tour':'Tour starten','ax-go ax-start'),languagePicker(a.tourLang,true))+
    `<div class="ax-actions ax-trips">${btn('fly-orbit','orbit',l('Tiefer Orbit','Low orbit'))}${btn('fly-pass','pass',l('Vorbeiflug','Flyby'))}</div>`+
    actions(compare())+
    `<div class="ax-option">${btn('wind','wind',l('Windfeld','Wind field'),'ax-link')}${btn('storm','rotation',l('Wirbel','Vortices'),'ax-link')}</div>`;
}
const windKey=()=>`<div class="ax-key"><span>← ${l('Westen','West')}</span><span>${l('Osten','East')} →</span></div>`;
function driftControl(a){
  const active=a.cam.frame==='wind';
  const title=l('Mit dem Wind treiben','Drift with the wind');
  const hint=active?l('Drift beenden und an diesem Ort bleiben','Stop drifting and hold this position'):
    l('Folge der Luft an deinem Standort, auch auf- und abwärts.','Follow the local air, including updrafts and downdrafts.');
  return `<div class="ax-drift">
    ${btn('drift','wind',`<span>${title}</span><i aria-hidden="true"></i>`,'ax-drift-toggle',`aria-pressed="${active}" title="${hint}"`)}
    ${active?`<div class="ax-drift-distance">${l('Vom Wind getragen','Carried by wind')}${out('windDistance')}</div>`:''}
  </div>`;
}
const windLabel=a=>a.cam.frame==='wind'||a.cam.frame==='space'?l('Wind auf Neptun','Wind on Neptune'):l('Wind','Wind');
const flowKey=a=>a.winds?`<div class="ax-key ax-flow">
  ${a.cam.frame!=='planet'?`<div>${l('Relativ zu dir','Relative to you')}</div>`:''}
  <span>${out('below','')}</span><span>${out('around','')}</span></div>`:'';
function air(a){
  return head(l('Atmosphärenmodell','Atmosphere model'),l('Wolkenflug','Cloud flight'))+
    `<div class="ax-loc">${icon('pin',16)}${out('place')}</div>`+
    rows([[windLabel(a),out('wind')],[l('Druck','Pressure'),out('pressure')],[l('Temperatur','Temperature'),out('temp')]])+
    driftControl(a)+
    `<div class="ax-depth"><div>${l('Höhe über 1 bar','Altitude above 1 bar')}${out('alt')}</div>${range('height',l('Höhe','Altitude'),-80,160,clamp(a.cam.dest,-80,160),.1)}</div>`+
    '<div class="ax-actions ax-air-tools">'+light(a)+
    pair('winds','eye',l('Wind zeigen','Show wind'),a.winds)+back()+'</div>'+flowKey(a);
}
function freePanel(a){
  const cam=a.cam;
  const target=choose('aimAt',l('Blickziel','Look at'),[[-1,planetName(8)],[-2,planetName(0)],...moons.map((m,i)=>[i,m.name])],cam.aimAt);
  const keys=(pair,hint,left,right)=>`<div><div>${[...pair].map((k,i)=>`<button data-fly="Key${k}" aria-label="${i?right:left} (${k})" title="${i?right:left}">${k}</button>`).join('')}</div><span>${hint}</span></div>`;
  const pad=`<div class="ax-pilot">
    ${keys('WS',l('Vor · zurück','Forward · back'),l('Vorwärts','Forward'),l('Rückwärts','Back'))}
    ${keys('AD',l('Links · rechts','Left · right'),l('Nach links','Move left'),l('Nach rechts','Move right'))}
    ${keys('QE',l('Ab · auf','Down · up'),l('Nach unten','Move down'),l('Nach oben','Move up'))}
    ${keys('ZX',l('Rollen','Roll'),l('Links rollen','Roll left'),l('Rechts rollen','Roll right'))}</div>`;
  const extra=cam.inside?[[l('Tiefe','Depth'),out('depth')],[l('Druck','Pressure'),out('dp')]]:
    [[l('Höhe über 1 bar','Altitude above 1 bar'),out('alt')],...(cam.air?[[windLabel(a),out('wind')]]:
      cam.aimAt>=0?[[l('Höhe über ','Altitude over ')+moons[cam.aimAt].name,out('range')]]:[])];
  return head(cam.inside?l('Hypothese','Hypothesis')+' · '+a.model:icon('infinity',19)+l('Freie Kamera','Free camera'),l('Freiflug','Free flight'))+
    `<div class="ax-loc">${icon('pin',16)}${out('place')}</div>`+
    rows(extra)+(cam.air?driftControl(a):'')+
    `<div class="ax-depth"><div>${cam.frame==='wind'?l('Tempo mit WASD','WASD speed'):l('Kameratempo','Camera speed')}${out('flySpeed')}</div>${range('throttle',l('Kameratempo','Camera speed'),-5,5,cam.throttle,.25)}</div>`+
    pad+
    `<div class="ax-lunar-choice">${target}${btn('aim','aim',l('Anpeilen','Look at'))}</div>`+
    actions(light(a),btn('level','north',l('Waagerecht','Level')),
      cam.air?pair('winds','eye',l('Wind','Wind'),a.winds):btn('wide','eye',l('Weitwinkel','Wide view')))+
    (cam.air?flowKey(a):'')+
    actions(btn('free','left',l('Freiflug beenden','Exit free flight'),'ax-link'));
}
function sizePanel(a){
  const c=a.compare,grid=c.id==='square';
  const dimension=grid?l('Rasterabstand','Grid spacing'):c.ref.radius?l('Durchmesser','Diameter'):l('Breite × Höhe ca.','Approx. width × height');
  const data=[[l('Bezugsebene','Reference plane'),localize(c.reference.label)]];
  if(!c.target.contact&&!c.reference.disc)data.push([l('Virtuelle Entfernung','Virtual distance'),localize(measure(c.distance))]);
  data.push([l('Bildbreite','View width'),out('span')],[dimension,out('extent')]);
  return '<div class="ax-compare-body">'+head(l('Am aktuellen Standort','At this viewpoint'),l('Größenvergleich','Size comparison'))+
    choose('reference',l('Vergleichsgröße','Reference'),Object.entries(references).map(([id,f])=>[id,localize(f.title)]),c.id)+
    rows(data)+paragraph(localize(c.ref.note))+paragraph(localize(c.hint))+'</div>'+
    '<div class="ax-size-tools">'+btn('exit','close',l('Vergleich schließen','Close comparison'),'ax-local-exit')+
    btn('reset','aim',l('Zentrieren','Centre'),'ax-link')+'</div>';
}
function deep(a){
  const s=a.sample,d=readings(s);
  return head(l('Hypothese','Hypothesis')+' · '+s.id,out('layerTitle',localize(LAYERS[s.layer][0])))+
    choose('model',l('Modell','Model'),ids.map(id=>[id,id+' · '+localize(MODELS[id].name)]),s.id)+
    `<div class="ax-depth"><div>${l('Tiefe','Depth')}${out('depth',localize(d.depth))}</div>${range('depth',l('Tiefe','Depth'),0,R,s.depth)}</div>`+
    rows([[l('Druck','Pressure'),out('dp',localize(d.p))],[l('Temperatur','Temperature'),out('dT',localize(d.T))],[l('Dichte','Density'),out('rho',localize(d.rho))]])+
    paragraph(out('layerNote',localize(LAYERS[s.layer][1])))+
    actions(btn('inside',a.dive?'slice':'eye',a.dive?l('Querschnitt','Cutaway'):l('Eintauchen','Dive inside'),'ax-go'),
    btn('modelInfo','info',l('Zum Modell','Model details')))+actions(compare());
}
function rings(a){
  const facts=[
    [41900,l('Der innerste Hauptring ist ein breites, feines Staubband.','The innermost main ring forms a broad, faint belt of dust.')],
    [53200,l('Despina kreist knapp innerhalb dieses schmalen Rings.','Despina orbits just inside this narrow ring.')],
    [55200,l('Dieser diffuse Staubschleier füllt den Raum zwischen Le Verrier und Arago.','A diffuse sheet of dust fills the gap between Le Verrier and Arago.')],
    [57200,l('Eine schmale Aufhellung begrenzt das breite Lassell-Band.','A narrow brightening marks the edge of the wide Lassell band.')],
    [62933,l('Im äußersten Hauptring ballt sich Staub in Bögen. Galatea umkreist Neptun knapp innerhalb des Rings.','Dust gathers in arcs in the outermost main ring. Galatea orbits Neptune just inside the ring.')]];
  const [radius,text]=facts[a.ring];
  return head(l('Kontrast verstärkt','Enhanced contrast'),l('Ringe','Rings'))+
    choose('ring',l('Ring auswählen','Select a ring'),ringNames.map((x,i)=>[i,x]),a.ring)+paragraph(text)+
    factline([[l('Radius','Radius'),n(radius)+' km']])+
    actions(pair('ringLabels','eye',l('Ringe markieren','Label rings'),a.labels),btn('arcs','map',a.cam.scene==='arcs'?l('Alle Ringe','All rings'):l('Ringbögen','Ring arcs')))+actions(compare());
}
export const ringNames=['Galle','Le Verrier','Lassell','Arago','Adams'];
function satellites(a){
  const selected=a.moon,m=moons[selected],group=a.cam.moonGroup,near=group===-1;
  const selector=choose('moon',l('Mond auswählen','Select a moon'),moons.map((f,i)=>[i,f.name]),selected);
  const close=btn('moonClose',near?'map':'aim',near?l('Umlaufbahnen','Orbits'):l('Nahansicht','Close up'),'ax-go');
  const all=l('Alle 16','All 16');
  const groups=`<div class="ax-segments">${[l('Innere','Inner'),l('Bis Triton','To Triton'),all].map((t,i)=>pair('group-'+i,'',t,group===i)).join('')}</div>`;
  if(group===2){
    // Separate scale at the same epoch. The first eight moons would share
    // a couple of screen pixels in a 154-million-km-wide field.
    return head(l('Neptunsystem','Neptune system'),l('16 Monde','16 moons'))+groups+
      `<div class="ax-lunar-choice">${selector}${close}</div>`+
      `<figure id="ax-inner"><figcaption>${l('Naiad bis Triton · vergrößert','Naiad to Triton · enlarged')}</figcaption>
        <div><canvas width="720" height="320" aria-hidden="true"></canvas>
        ${moons.slice(0,8).map((b,i)=>btn('moon-'+i,'',b.name,i===selected?'chosen':'')).join('')}</div></figure>`+
      rows([[l('Zum Zentrum','To Neptune’s centre'),out('lunar')]])+
      paragraph(l('Die große Karte zeigt die acht äußeren Monde. Wähle einen Namen für die Nahansicht.','The main map shows the eight outer moons. Select a name for a close-up.'));
  }
  return head(near?l('Neptunmond','Moon of Neptune'):l('Neptunsystem','Neptune system'),near||group===-2?m.name:group===1?l('Tritons Bahn','Triton’s orbit'):l('Innere Monde','Inner moons'))+
    (near?selector:groups+selector)+
    paragraph(localize(m.fact))+
    rows([[l('Durchmesser','Diameter'),(m.approx?'≈ ':'')+n(m.radius*2,m.i===7?1:0)+' km'],[l('Umlaufzeit','Orbital period'),localize(period(m.days))],[l('Zum Zentrum','To Neptune’s centre'),out('lunar')]])+
    actions(close,near?btn('group-2','moons',all):'')+
    (selected===7?actions(btn('fly-triton','pass',l('Vorbeiflug an ','Flyby of ')+m.name,'ax-link')):'')+
    (near?actions(light(a),compare()):'');
}
function solarScale(){
  const title=l('Scheinbare Größe der Sonne','Apparent size of the Sun');
  const disc=(id,name)=>`<div><svg viewBox="-18 -18 36 36" aria-hidden="true">
      <circle id="ax-disc-${id}" fill="#ffdfa1" r="0"/></svg>
      <div>${name}${out(id+'Angle')}</div></div>`;
  return `<figure class="ax-discs"><figcaption>${title}</figcaption>
    ${disc('earth',planetName(3))}${disc('neptune',planetName(8))}</figure>`;
}
function system(a){
  const selected=a.planet;
  const title=a.map?l('Sonnensystem','Solar system'):l('Von Neptun aus','From Neptune');
  const tilt=l('Blickwinkel','Viewing angle');
  const plane=a.map?`<div class="ax-tilt"><div class="ax-depth"><div>${tilt}${out('tilt')}</div>${range('tilt',tilt,0,90,Math.round(a.mapTilt/RAD))}</div>${btn('edge','',out('perspective'))}</div>`:'';
  return head(a.map?l('Bahnen im Raum','Orbits in space'):l('Blick in den Himmel','Sky view'),title)+
    `<div class="ax-segments">${pair('sky','eye',l('Himmel','Sky'),!a.map)}${pair('map','map',l('Bahnen','Orbits'),a.map)}</div>`+
    choose('planet',l('Himmelskörper','Celestial body'),(a.map?planetNames.map((_,i)=>i):skyBodies).map(i=>[i,i===PLUTO?l('Pluto · Zwergplanet','Pluto · dwarf planet'):planetName(i)]),selected)+
    rows([[selected===8?l('Zur Sonne','From Sun'):l('Zu Neptun','From Neptune'),out('distance')],
      [l('Lichtlaufzeit','Light travel time'),out('light')],...(selected&&selected!==8?[[l('Winkel zur Sonne','Angle from Sun'),out('angle')]]:[[l('Licht relativ zur Erde','Light relative to Earth'),out('flux')]]),
      ...(!a.map?[[l('Ekliptikale Breite','Ecliptic latitude'),out('latitude')]]:[])])+
    (selected===0||selected===8?solarScale():'')+
    (selected===PLUTO?rows([[l('Abstand zur Sonne','Distance from Sun'),out('plutoAU')]]):'')+
    `<div class="ax-depth"><div>${l('Datum','Date')}${out('calendar')}</div>${range('date',l('Datum','Date'),first/DAY,Math.floor(last/DAY),Math.floor(a.time/DAY))}</div>`+
    plane+
    (a.map?paragraph(l('Bei 90° siehst du die Bahnen von der Seite. Alle Achsen haben denselben Maßstab. Die Punkte sind vergrößert.','At 90° you see the orbits edge-on. All axes share a scale. Dots are enlarged.')):

      a.ecliptic?paragraph(l('Die gestrichelte Linie markiert die Ebene der Erdbahn. ','The dashed line marks Earth’s orbital plane. ')+
        (selected?l('Breitenunterschied zur Sonne ','Latitude difference from the Sun ')+out('deltaLatitude'):l('Die Breite misst den Winkel zu dieser Ebene.','Latitude measures the angle from this plane.'))):
      paragraph(out('skyHint','')))+
    actions(btn('focusBody','aim',a.map?a.mapZoom>1?l('Alle Planeten','All planets'):l('Innere Planeten','Inner planets'):a.cam.zoom>1?l('Gesamter Himmel','Sky overview'):l('Näher ansehen','Zoom in')),a.map?'':pair('ecliptic','',l('Ekliptik','Ecliptic'),a.ecliptic),btn('dateReset','back',l('Heute','Today'),'ax-link'));
}
const windReading=(east,north,vertical)=>readWind(east,north,vertical,language());
export function readingsUI(a){
  if(a.stop!==null)return refreshMeasurements(a);
  const set=(key,v)=>{
    const el=$('[data-live="'+key+'"]');
    if(el&&el.textContent!==v)el.textContent=v;
  };
  if(a.compare){
    const c=a.compare;
    set('span',localize(measure(c.width)));
    set('extent',localize(c.id==='square'?measure(c.scale):c.dimensions));
  }
  if(a.hubble){
    const stamp=a.hubble.frame.start;
    set('observed',stamp.slice(5,7)+' / '+stamp.slice(0,4));
    const input=$('[data-input=mosaic]');if(input)input.value=a.hubble.index;
  }
  if(a.journey){
    const j=a.journey;
    set('leg',phaseLabel(j));set('j-alt',n(j.alt,1)+' km');
    set('j-speed',n(j.speed,2)+' km/s');set('j-light',n(j.light,1)+'°');
    const t=durationText(j.time-j.start);
    set('j-time',t+' / '+durationText(j.end-j.start));
    const input=$('[data-input=journeyTime]');
    if(input){
      input.value=j.time-j.start;input.setAttribute('aria-valuetext',t);
    }
  }
  if(a.cam.frame==='wind')set('windDistance',localize(dist(a.cam.driftKm)));
  if(a.cam.air&&a.winds&&a.art.tracks){
    const f=a.art.tracks;
    const speed=({rel:v})=>windReading(v.x*1000,-v.z*1000,v.y*1000);
    set('around',f.showLocal?l('Hier','Here')+' · '+speed(f.primary):'');
    set('below',f.showDeck?(f.deck===0?'1':n(.2,1))+' bar · '+speed(f.secondary):'');
  }
  if(a.page==='free'){
    const c=a.cam;
    set('flySpeed',localize(velocity(c.speed*c.boost)));
    set('range',localize(dist(c.range)));
    set('place',localize(coord(c.lat,true)+' · '+coord(c.lon)));
    set('alt',localize(dist(c.h)));
    if(c.air){
      const flow=weather(c.lat,c.lon,atmosphere(c.h).p,a.time);
      set('wind',windReading(flow.east,flow.north,flow.vertical));
    }
    if(c.inside){
      const d=readings(a.sample);set('depth',localize(d.depth));set('dp',localize(d.p));
    }
  }else if(a.page==='air'||a.page==='planet'){
    const cam=a.cam;
    const g={lat:cam.lat,lon:cam.lon,h:cam.h};
    const {lat,lon}=a.page==='planet'&&a.pin?a.pin:g;
    const {p,T}=atmosphere(a.page==='air'?g.h:0);
    const flow=weather(lat,lon,p,a.time);
    set('alt',localize(dist(g.h)));
    set('wind',windReading(flow.east,flow.north,flow.vertical));
    set('pressure',localize(pressure(p)));
    set('temp',n(T,1)+' K');
    set('place',localize(coord(lat,true)+' · '+coord(lon)));
    const input=$('[data-input=height]');
    if(input&&document.activeElement!==input){
      input.min=Math.min(-80,Math.floor(cam.dest));input.max=Math.max(160,Math.ceil(cam.dest));
      input.value=cam.dest;
    }
  }else if(a.page==='interior'){
    const d=readings(a.sample),layer=LAYERS[a.sample.layer];
    set('layerTitle',localize(layer[0]));set('layerNote',localize(layer[1]));
    set('depth',localize(d.depth));set('dp',localize(d.p));set('dT',localize(d.T));set('rho',localize(d.rho));
  }else if(a.page==='system'){
    const m=a.sky.metrics(a.planet===8?0:a.planet);
    const time=Math.round(m.light/60);
    set('distance',n(m.d/1e9,3)+l(' Mrd. km',' bn km'));
    set('light',Math.floor(time/60)+' h '+String(time%60).padStart(2,'0')+' min');
    set('latitude',(m.latitude>0?'+':'')+n(m.latitude,3)+'°');
    if(a.ecliptic&&!a.map&&a.planet){
      const offset=m.latitude-a.sky.metrics(0).latitude;
      set('deltaLatitude',(offset>=.0005?'+':'')+n(offset,3)+'°');
    }
    if(a.map){
      const tilt=Math.round(a.mapTilt/RAD);
      set('tilt',n(tilt)+'°');set('perspective',a.mapTilt>=89.99*RAD?l('Draufsicht','Top view'):l('Von der Seite','Side view'));
      const slider=$('[data-input=tilt]');
      if(slider&&document.activeElement!==slider)slider.value=tilt;
    }
    set('angle',n(m.angle,2)+'°');set('flux','1/'+n(1/m.flux));
    if(a.planet===0||a.planet===8){
      for(const id of ['earth','neptune']){
        const arc=m[id+'Angle'];
        set(id+'Angle',n(arc,2)+'′');
        $('#ax-disc-'+id)?.setAttribute('r',arc/2);
      }
    }
    if(!a.map&&!a.ecliptic)set('skyHint',a.art.planetHits?.some(o=>o.i===PLUTO)
      ?l('Der orange Punkt markiert den Zwergplaneten Pluto. Wie alle Lichtpunkte erscheint er hier vergrößert.','The orange dot marks the dwarf planet Pluto. Like all the points of light here, it is enlarged.')
      :l('Die Lichtpunkte sind vergrößert. Zoome heraus oder wähle Pluto in der Liste, um ihn zu sehen.','The points of light are enlarged. Zoom out or select Pluto in the list to see it.'));
    if(a.planet===PLUTO)set('plutoAU',n(a.sky.heliocentric[PLUTO].length()/AU,2)+l(' AE',' au'));
    set('calendar',dateText(a.time));
    const input=$('[data-input=date]');if(input&&document.activeElement!==input)input.value=Math.floor(a.time/DAY);
  }else if(a.page==='moons'){
    set('lunar',n(a.sky.moons[a.moon].length())+' km');set('calendar',dateText(a.time));
  }
  if(['system','moons'].includes(a.page))set('date',dateText(a.time)+' · '+dateOf(a.time).toISOString().slice(11,16)+' TDB');
}
const link=(url,txt)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${txt} ↗</a>`;
export function menu(a){
  const el=$('#ax-menu');
  const selected=a.menu==='sources'&&a.skyPair?pictureChoice(el):null;
  el.hidden=!a.menu;
  if(!a.menu)return;
  const t=a.tune,m=a.menu;
  const heading=m==='sources'?l('Daten & Quellen','Data & sources'):m==='modelInfo'?l('Inneres','Interior')+' · '+a.model:menuLabel();
  const close=l('Schließen','Close');
  const label=(title,key,min,max)=>`<label class="ax-field">${title}${range(key,title,min,max,t[key])}</label>`;
  const source=(title,de,en,url,source)=>`<div class="ax-cite"><b>${title}</b><p>${l(de,en)}</p>${link(url,source)}</div>`;
  const item=(id,title,sub)=>`<button class="ax-study" data-a="archive-${id}"><span><strong>${title}</strong><small>${sub}</small></span>${icon('arrow',18)}</button>`;
  let content='';
  if(m==='settings'){
    content=`<div class="ax-code">
      ${link('https://github.com/ullrichc/neptun',l('Quellcode auf GitHub','Source code on GitHub'))}
      <span>Apache 2.0</span>
    </div>
    <div class="ax-field">${l('Farbe','Colour')}
      ${choose('mode',l('Farbe','Colour'),[[1,l('Naturnah','Natural')],[0,l('Kontrast','Contrast')],[2,l('Falschfarbe','False colour')],[3,l('Windkarte','Wind map')]],t.mode)}</div>
      <p>${l('„Naturnah“ zeigt die blassen Farben im sichtbaren Licht. Mit „Kontrast“ erkennst du feine Wolkenbänder leichter.','Natural approximates the pale colours seen by the human eye. Contrast makes faint cloud bands easier to see.')}</p>
      ${label(l('Farbton','Hue'),'hue',-180,180)}${label(l('Sättigung','Saturation'),'saturation',0,200)}${label(l('Helligkeit','Brightness'),'light',30,170)}
      ${actions(btn('natural','back',l('Farben zurücksetzen','Reset colours'),'ax-link'))}
      <div class="ax-field">${l('Grafik','Graphics')}${choose('quality',l('Grafik','Graphics'),[['auto',l('Automatisch','Automatic')],['high',l('Hohe Qualität','High quality')],['low',l('Schnell','Fast')]],t.quality)}</div>
      ${label(l('Lautstärke','Volume'),'volume',0,100)}
      ${actions(light(a),pair('grid','grid',l('Gradnetz','Grid'),a.grid))}
      ${actions(pair('labels','pin',l('Beschriftung','Labels'),a.labels),btn('fullscreen','full',l('Vollbild','Fullscreen')))}
      <p>${l('Zieh mit der Maus oder einem Finger. Mit zwei Fingern zoomst du. G startet oder beendet den Freiflug. Mit WASD fliegst du, mit Q und E bewegst du dich abwärts und aufwärts. Z und X rollen die Kamera. Die Pfeiltasten drehen den Blick. Mit C wechselst du den Bezugspunkt. H blendet die Anzeigen aus.','Drag with the mouse or one finger. Pinch to zoom. G toggles free flight. Fly with WASD, move down or up with Q and E, roll with Z and X. Use the arrow keys to look around. C changes the reference frame. H hides the controls.')}</p>
      <p>${l('Im Wolkenflug und Freiflug trägt dich der Wind auch auf und ab. Die Strecke zählt nur, wie weit dich die Luft bewegt. C beendet die Drift am erreichten Ort.','In cloud flight and free flight the wind can lift you or carry you down. The distance counts only how far the air carries you. Press C to stop drifting at the current location.')}</p>
      <p>${l('Mit N öffnest du das Logbuch. Es merkt sich die Ansicht und die Werte, die du gerade siehst.','Press N for the logbook. It records the current view and readings with your note.')}</p>
      ${actions(dataButton())}`;
  }else if(m==='modelInfo'){
    content=paragraph(localize(MODELS[a.model].note))+paragraph(l('Druck und Dichte stammen aus Modellprofilen. Farben, Materialstrukturen und Sichtweite veranschaulichen die Hypothese.','Pressure and density come from model profiles. Colours, textures and visibility illustrate the hypothesis.'))+
      (a.model.length>2?link('https://zenodo.org/records/15848859','Militzer · 2025'):link('https://doi.org/10.1051/0004-6361/202556911','Morf & Helled · 2025'))+actions(dataButton());
  }else{
    content=`<div class="ax-kicker">${l('Messdaten ansehen','View observations')}</div>
      ${pairMarkup(a.skyPair,l,icon,link)}
      ${item('spot',l('Dunkler Fleck','Dark spot'),'Hubble · 2018–2022')}
      ${item('sun',l('Wolken und Sonnenzyklus','Clouds and the solar cycle'),l('28 Jahre im Vergleich','Compare 28 years'))}
      ${item('alma',l('Temperaturen','Temperatures'),'ALMA')}
      <div class="ax-kicker">${l('Woher die Ansichten stammen','About these views')}</div>
      ${source(l('Himmel und Monde','Sky and moons'),'Die Bahndaten von JPL reichen von 2026 bis Ende 2035. „Heute“ wählt das lokale Kalenderdatum um 00:00 Uhr in der Zeitskala der Bahndaten (TDB). Alle Positionen gelten für denselben Zeitpunkt, ohne Lichtlaufzeit.','JPL positions cover 2026 through 2035. Today selects the local calendar date at 00:00 on the ephemeris time scale (TDB). Positions are simultaneous, without a light-time correction.','https://ssd.jpl.nasa.gov/horizons/manual.html','JPL Horizons')}
      ${source(l('Sonnenscheibe','Solar disc'),'Der Vergleich zeigt den Winkeldurchmesser der Sonne in Bogenminuten (′). Beide Scheiben nutzen denselben Maßstab und die Entfernungen am gewählten Datum. Die Lichtleistung pro Fläche sinkt mit dem Quadrat der Entfernung.','The comparison shows the Sun’s angular diameter in arcminutes (′). Both discs use one scale and the distances on the selected date. Light per unit area follows the inverse-square law.','https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7','IAU · B3')}
      ${source('Triton','Die Grafik nutzt Aufnahmen von Voyager 2 und ergänzt Lücken im Norden. Von der Rückseite aus zeigt das Mosaik weniger Details. Die übrigen Monde haben modellierte Oberflächen.','The view uses Voyager 2 images and fills gaps in the north. The far side of the mosaic shows less detail. The other moons have modelled surfaces.','https://astrogeology.usgs.gov/search/map/triton_voyager_2_global_color_mosaic_600m','USGS · Voyager 2')}
      ${source(l('Sterne','Stars'),'9.096 Sternpositionen aus dem Yale-Katalog (J2000). Lichtpunkte und Ringkontraste sind verstärkt.','9,096 star positions from the Yale catalogue (J2000). Light points and ring contrast are enhanced.','https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50','Hoffleit & Warren · V/50')}
      ${source(l('Wie blau ist Neptun?','How blue is Neptune?'),'Neptun wirkt blassblau, weil Methan einen Teil des roten Lichts aufnimmt. Viele bekannte Bilder zeigen kräftigere Farben. So lassen sich feine Wolkenzüge leichter erkennen. Probiere dafür die Einstellung „Kontrast“.','Neptune looks pale blue because methane absorbs some of the red light. Many familiar images use stronger colours to bring out fine clouds. Try the Contrast setting to see the effect.','https://academic.oup.com/mnras/article/527/4/11521/7511973','Irwin et al. · 2024')}
      ${source(l('Wolken aus verschiedenen Jahren','Clouds from different years'),'Hubble hat die Helligkeit der Bänder und einzelne helle Wolken gemessen. Die Simulation greift Beispiele aus verschiedenen Jahren auf. Du siehst eine mögliche Wetterlage. Zum Nordpol hin ergänzt das Modell fehlende Messwerte.','Hubble measured the brightness of bands and individual clouds. The simulation draws on examples from different years. It shows one possible weather pattern. The model fills gaps near the north pole.','https://archive.stsci.edu/hlsp/opal/opal-neptune-cycle-33','Hubble · OPAL 2026')}
      ${source(l('Eine Welle am Südpol','A wave near the south pole'),'Bei etwa 60° Süd verläuft ein dunkles Band in leichten Wellen um Neptun. Von 2019 bis 2021 wanderte dieses Muster täglich knapp fünf Längengrade nach Osten. Das Modell übernimmt dieses Tempo. Wo die Welle heute steht, lässt sich daraus nicht sicher ableiten.','A dark band undulates around Neptune near 60° south. From 2019 to 2021 the pattern drifted east by nearly five degrees of longitude per day. The model uses that rate. The present position of the wave remains uncertain.','https://doi.org/10.1016/j.icarus.2023.115604','Chavez et al. · 2023')}
      ${source(l('Atmosphärenmodell','Atmosphere model'),'Die Winde hängen von Breite und Druck ab. Die Wirbel folgen historischen Vorbildern. Das Modell berechnet die feinen Wolkenstrukturen und erzeugt die Windgeräusche.','Winds depend on latitude and pressure. Historical storms inspired the vortices. The model simulates small cloud features and wind sounds.','https://ntrs.nasa.gov/citations/20260008847','NASA · Neptune-GRAM')}
      ${source(l('Was offenbleibt','What remains uncertain'),'Der Zusammenhang zwischen Sonnenaktivität und Wolken ist Gegenstand der Forschung. Die Sonne schaltet im Modell keine Stürme ein oder aus. Sechs Hypothesen zeigen, wie Neptun innen aussehen könnte.','The relationship between solar activity and clouds is under study. The Sun does not switch storms on or off in the model. Six hypotheses illustrate possible interiors.','https://doi.org/10.1016/j.icarus.2023.115667','Chavez et al. · 2023')}
      ${actions(link(library(),l('Literatur durchsuchen','Search references')),btn('licenses','file',l('Lizenzen','Licences'),'ax-link'))}`;
  }
  el.innerHTML=`<div class="ax-menu-title"><h2 id="ax-mtitle">${heading}</h2>${iButton('dismiss','close',close)}</div>${content}`;
  if(a.skyPair&&m==='sources')bindPictures(el,selected);
}
