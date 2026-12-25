import {journalButton} from './journal.js';
import {Vector3} from 'three';
import {HubbleView} from './hubble-view.js';
import {FITS,SUN,cloudMax,maps,gridValue,csvSolar,csvVortex} from './solar.js';
import {R,POLAR,clamp,RAD} from './constants.js';
import {Observation} from './observation.js';
import {num,coord} from './format.js';
import {langButton,language} from './i18n.js';
import {icon} from './icons.js';
import {ThermalPanel,thermalGuide} from './thermal-panel.js';
import {solarPlot,vortexPlot,cutouts} from './archive-plot.js';

const anchor=35;
const link=(url,caption)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${caption}</a>`;
const axis=maps.map(m=>new Date(m.start+'T12:00:00Z').toLocaleDateString('de-DE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}));
const btn=(action,text,symbol='',css='',attrs='')=>`<button type="button" class="${css}" data-arch="${action}" ${attrs}>${symbol?icon(symbol,18):''}${text}</button>`;
const tool=(id,name,sym)=>btn(id,'',sym,'icon-btn','aria-label="'+name+'" title="'+name+'"');
const metric=(label,cls)=>`<div><span>${label}</span><b data-val="${cls}">–</b></div>`;
const hue=['UV-Licht','Wolkensignal','UV-Modell'];
const solarGuide=`
  <h3>Wie reagiert Neptun auf die Sonne?</h3>
  <p>Die Sonne strahlt im Lauf ihres etwa elfjährigen Zyklus unterschiedlich viel UV-Licht ab. UV-Photonen spalten Methan. Daraus können Vorläufer für Dunst und Kondensationskeime entstehen. Wie schnell das geschieht und wie sich die Wolken verändern, ist offen.</p>
  <p><b>Gold</b> zeigt die solare Lyman-α-Strahlung bei 121,6 nm in mW/m², bezogen auf eine astronomische Einheit. Bei zwei Jahren Versatz liest du unter 2002 den UV-Wert aus 2000. Das Jahr 2026 reicht bis zum 10. Dezember.</p>
  <p><b>Blau</b> zeigt, wie stark die Wolken im nahen Infrarot reflektieren. Wir ziehen den Hintergrund ab und zeigen den normierten Reflexionswert I/F in Tausendsteln. Für die Jahresmittel haben wir 498 Markierungen aus Abb. 8 ausgelesen. Weiße Wolken auf der Kugel veranschaulichen die Stärke des Signals. Ihre Lage ist erfunden.</p>
  <p><b>Rosa</b> zeigt eine lineare Anpassung an dieselben 28 Jahrespaare. Für 1999 und ab 2023 fehlen Wolkenwerte in dieser Reihe. Das Modell liefert dort nur eine Schätzung. Die zeitliche Abfolge der Messpunkte und ungleiche Stichproben schränken den Vergleich ein.</p>
  <p>Chavez und das Forschungsteam nennen für die ganze Reihe r = 0,72 ohne Versatz und r = 0,56 nach zwei Jahren. Einige Tiefpunkte passen mit Versatz besser. Unsere Jahresmittel weichen durch die grafische Auslese, die zeitliche Gruppierung und die UV-Datenreihe etwas ab. Ein gemeinsamer Verlauf beweist keine Ursache.</p>
  <p>Auch kosmische Strahlung, Jahreszeiten, Blickwinkel und aufsteigendes Gas könnten die Helligkeit beeinflussen. Die Zahl dunkler Wirbel und die Windstärke lassen sich aus dieser Reihe nicht ableiten.</p>
  <p>${link('https://doi.org/10.1016/j.icarus.2023.115667','Chavez et al. (2023)')} · ${link('https://lasp.colorado.edu/lisird/data/composite_lyman_alpha/','LASP / LISIRD')} · ${link('https://doi.org/10.1029/2025JE009520','Enghoff et al. (2026)')}</p>`;
const vortexGuide=`
  <h3>Was hat Hubble gesehen?</h3>
  <p>Die Weitwinkelkamera WFC3 hat Neptun durch den blauen Filter F467M beobachtet. Das Team um Michael Wong entfernte die Verdunkelung am Rand und die mittlere Helligkeit der Breitenbänder. Auf der Kugel siehst du die verbleibende Differenz ΔI/F.</p>
  <p>Die Karten zeigen Messwerte in Falschfarben. Dunkelblau markiert dunklere Stellen, Gelb hellere. Schraffierte Flächen hat Hubble nicht abgedeckt. Der dünne Strich in den Ausschnitten markiert den Äquator. Die elf Aufnahmen liegen unterschiedlich weit auseinander.</p>
  <p>Wir mitteln die Daten auf ein Raster mit 0,5° Abstand. In jeder Aufnahme richtet sich der Blick auf die ungefähre Länge des Flecks. So erkennst du seine Wanderung nach Süden. Im September 2022 hält die Kamera die letzte Ausrichtung. Hubble konnte den Fleck nicht mehr nachweisen.</p>
  <p>Die Größen und Unsicherheiten bis Dezember 2020 stammen aus den Tabellen 3–5 von Wong et al. Die Breiten sind planetografisch. Sie beziehen sich auf die Flächennormale des abgeplatteten Planeten. Die Ost-West- und Nord-Süd-Ausdehnung geben die Breite beim halben Kontrast an. Der relative Kontrast in Prozent hat eine andere Skala als ΔI/F.</p>
  <p>Die Drift beschreibt die Bewegung des ganzen Flecks nach Westen. Wie schnell das Gas im Innern kreist, hat noch niemand direkt gemessen. Der letzte beobachtete Breitenbereich ist gerundet.</p>
  <p>NASA / ESA Hubble, WFC3, OPAL und M. H. Wong et al. · ${link('https://doi.org/10.17909/99vs-b998','MAST NDS-2018')} · ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}. Für diese Ansicht haben wir die Daten gemittelt, quantisiert, eingefärbt und auf Neptun projiziert.</p>
  <p>${link('https://doi.org/10.1016/j.icarus.2022.115123','Wong et al. (2022)')} · ${link('https://doi.org/10.1029/2026GL122748','Wong et al. (2026)')} · ${link('https://stdatu.stsci.edu/hlsp/nds-2018','Originalkarten')}</p>`;


export class Archive{
  constructor({el,view,options,exit,download,book}){
    Object.assign(this,{el,view,options,exit,download,book});
    this.camera=new Observation(0);
    this.camera.grid=false;this.camera.paused=true;this.camera.lon=anchor;
    this.camera.layout=(w,h)=>this.layout(w,h);
    this.sunIndex=2002-1994;this.spotIndex=4;this.lag=0;
    this.playing=false;this.model=false;this.zoom=1;
    this.ac=new AbortController();
    this.el.hidden=false;this.el.className='';
    this.el.innerHTML=`
    <div class="arch-top">
      <strong>${icon('scan',21)}<span>Forschungsarchiv</span></strong>
      <div class="choice" role="group" aria-label="Messreihe">${btn('sun','Sonnenzyklus','sun')+btn('spot','Nordwirbel','wind')+btn('alma','ALMA','thermometer')}</div>
      <div class="arch-actions">${journalButton(language())}${link(book,icon('book',18)+'<span>Literatur</span>').replace('<a ','<a aria-label="Literatur" ')}${langButton+tool('help','Messmethode und Quellen','info')+tool('close','Archiv schließen','close')}</div>
    </div>
    <div class="arch-main">
      <div class="arch-side">
        <div class="arch-stamp">
          <div class="eyebrow"></div>
          <h2></h2>
        </div>
        <div id="arch-meta"></div>
      </div>
      <div class="arch-stage">
        <div id="arch-globe" role="img"></div>
        <div class="arch-scale"><span></span><i></i></div>
        <output id="arch-sample" hidden></output>
        <div class="arch-focus">${tool('minus','Verkleinern','sub')+tool('reset','Blick zurücksetzen','aim')+tool('plus','Vergrößern','add')}</div>
      </div>
    </div>
    <div class="arch-bar">
      <div class="arch-line">
        <div class="arch-legend"></div>
        <div class="arch-utils">${btn('csv','CSV','file','quiet','title="Messwerte als CSV speichern"')+btn('explain','Daten und Quellen','info','quiet')}</div>
      </div>
      <canvas id="arch-graph" aria-label="Messverlauf"></canvas>
      <div class="arch-timeline">
        ${tool('prev','Vorherige Messung','slower')+tool('run','Zeitreihe abspielen','play')+tool('next','Nächste Messung','faster')}
        <input aria-label="Zeitpunkt" type="range" min="0" step="1">
        <output id="arch-time"></output>
      </div>
    </div>
    <div class="arch-thermal" hidden></div>
    <dialog id="arch-help" aria-labelledby="arch-info-title"><div><h2 id="arch-info-title">Messmethode und Quellen</h2>${journalButton(language())}${tool('back','Hinweise schließen','close')}</div><article></article></dialog>`;
    const find=this.find=s=>el.querySelector(s);
    this.graph=find('#arch-graph');this.globe=find('#arch-globe');this.range=find('input');this.help=find('dialog');
    this.therm=new ThermalPanel(find('.arch-thermal'),download,this.ac.signal);
    this.handle();
    this.select(false);
    this.resizeObserver=new ResizeObserver(()=>this.resize());
    this.resizeObserver.observe(this.graph);this.resizeObserver.observe(this.globe);
    find('[data-arch=sun]').focus({preventScroll:true});
  }
  updateJournal(){
    for(const node of this.el.querySelectorAll('[data-journal]'))node.outerHTML=journalButton(language());
  }
  get index(){return this.spot?this.spotIndex:this.sunIndex}
  get last(){return this.spot?maps.length-1:SUN.length-1}
  get fit(){return FITS[this.lag]}
  btn(id){return this.find('[data-arch="'+id+'"]')}
  select(spot){
    this.thermal=spot==='alma';
    this.el.classList.toggle('thermal',this.thermal);
    this.therm.el.hidden=!this.thermal;
    this.btn('alma').setAttribute('aria-pressed',String(this.thermal));
    if(this.thermal){
      this.play(false);this.therm.update();
      for(const k of ['sun','spot'])this.btn(k).setAttribute('aria-pressed','false');
      this.find('article').innerHTML=thermalGuide;
      return;
    }
    this.spot=spot;
    this.el.classList.toggle('spot',spot);
    this.play(false);this.reset();
    if(spot&&!this.arr){
      this.hubble=new HubbleView(this.spotIndex);
      this.arr=this.hubble.data;
      this.images=cutouts(this.arr);
    }
    this.btn('sun').setAttribute('aria-pressed',String(!spot));
    this.btn('spot').setAttribute('aria-pressed',String(spot));
    this.range.max=this.last;
    this.find('.eyebrow').textContent=spot?'NDS-2018 · Hubble':'Sonne und Wolken';
    this.find('#arch-meta').innerHTML=spot?`
      <div class="arch-metrics">${metric('Breite','latitude')+metric('Kontrast','contrast')+metric('Ost–West','extent')+metric('Nord–Süd','breadth')}</div>
      <p class="arch-fact" id="arch-fact"></p>
      <p class="arch-blurb">Der Fleck driftet als Ganzes nach Westen. Der Wind im Inneren ist unbekannt. Die Miniaturen zeigen immer denselben Breitenbereich.</p>
      <div class="arch-origin">NASA / ESA · HST WFC3 · Wong et al. · ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</div>`:`
      <div class="arch-metrics">${metric('Sonne','light')+metric('Wolken','cloud')+metric('UV-Modell','fit')+metric('Korrelation','corr')}</div>
      <div class="arch-toggles">
        <div class="choice">${btn('obs','Messreihe')+btn('model','UV-Hypothese')}</div>
        <div class="arch-delay"><span>Versatz in Jahren</span><div class="choice">${[0,1,2,3].map(i=>btn('lag'+i,i)).join('')}</div></div>
      </div>
      <p class="arch-fact" id="arch-fact"></p>
      <p class="arch-blurb">Vergleiche das UV-Licht mit den hellen Wolken. Der Zusammenhang ist offen. Die Messreihe sagt nichts über die Windstärke aus.</p>`;
    this.find('.arch-legend').innerHTML=spot?'Spur nach Süden <span>31° N – 5° S · Äquator gestrichelt</span>':
      hue.map((v,i)=>`<span class="serie s${i}">${v}<small>${i===0?'mW/m²':'I/F × 1.000'}</small></span>`).join('');
    this.graph.setAttribute('aria-label',spot?'Elf Ausschnitte von Hubble mit Äquatorlinie':'UV-Licht und Wolkenhelligkeit von 1994 bis 2026');
    this.find('article').innerHTML=spot?vortexGuide:solarGuide;
    this.refresh();
  }

  refresh(){
    const box=this.camera,spot=this.spot,m=maps[this.spotIndex],y=this.fit.data[this.sunIndex];
    const label=spot?axis[this.index]:String(y.year);
    this.find('.arch-stamp h2').textContent=label;
    this.find('#arch-time').textContent=label;
    this.range.value=this.index;this.range.setAttribute('aria-valuetext',label);
    const val=(id,text)=>this.find('[data-val='+id+']').textContent=text;
    const fact=this.find('#arch-fact'),scale=this.find('.arch-scale span');
    this.find('#arch-sample').hidden=true;
    if(spot){
      this.hubble.seek(this.spotIndex);
      box.archiveMode=2;box.archiveMap=this.hubble.texture;box.mapShift=(m.aim-anchor)/360;
      val('latitude',m.caption||num(m.lat,2)+'° N');
      val('extent',m.width?num(m.width)+' km':'–');val('breadth',m.height?num(m.height)+' km':'–');
      val('contrast',m.contrast?num(m.contrast,1)+' %':'–');
      fact.textContent=m.west?`Drift nach Westen ${num(m.west,1)} ± ${num(m.dwest,1)} m/s. Die Ost-West-Breite hat eine Unsicherheit von ± ${num(m.dw)} km.`:
        m.i===0?'Erster Nachweis. Die Breite ist noch unsicher. Hubble sieht einen schwachen dunklen Fleck neben einer hellen Wolke.':
        m.i===10?'Kein dunkler Fleck mehr erkennbar. Damit bleibt offen, ob sich auch der Wirbel im Gas aufgelöst hat.':
        'Der Fleck nähert sich dem Äquator und verblasst. Für diesen Termin zeigt das Archiv nur die ungefähre Breite.';
      scale.innerHTML='<b>ΔI/F</b> <em>−0,10</em><u></u><em>+0,04</em>';
      this.globe.setAttribute('aria-label','Hubble-Differenzkarte vom '+label+'. Schraffierte Flächen ohne Daten. '+fact.textContent);
    }else{
      const v=this.model?y.model:y.cloud,missing=v===null;
      box.archiveMode=missing?3:1;
      box.archiveMap=null;box.cloudLevel=clamp(v/cloudMax,0,1.08);
      val('light',num(y.input.uv,2));val('cloud',num(y.cloud,2));
      val('fit',num(y.model,2));val('corr','r = '+num(this.fit.r,2));
      this.find('[data-val=light]').previousElementSibling.textContent='UV '+y.input.year;
      this.find('[data-val=cloud]').previousElementSibling.textContent='Wolken '+y.year;
      this.btn('model').setAttribute('aria-pressed',String(this.model));
      this.btn('obs').setAttribute('aria-pressed',String(!this.model));
      FITS.forEach((f,i)=>this.btn('lag'+i).setAttribute('aria-pressed',String(i===this.lag)));
      fact.textContent=y.n?`${y.n} Messpunkte im Jahr ${y.year}. Die Korrelation umfasst 28 Jahrespaare.`:
        `${y.year} fehlt in der Wolkenreihe. ${this.model?'Die Kugel zeigt eine Schätzung.':'Wähle die UV-Hypothese für eine Schätzung.'}`;
      scale.textContent=missing?'Kein Messwert für '+y.year:this.model?'UV-Hypothese · Illustration':'Nahinfrarot · Illustration';
      this.globe.setAttribute('aria-label',scale.textContent+'. '+fact.textContent);
    }
    this.btn('minus').disabled=this.zoom<=.8;
    this.btn('plus').disabled=this.zoom>=1.8;
    this.redraw=true;this.paintGraph();
  }
  play(value){
    this.timer=0;this.playing=value;
    const b=this.btn('run');
    b.setAttribute('aria-label',value?'Zeitreihe anhalten':'Zeitreihe abspielen');
    b.setAttribute('title',b.getAttribute('aria-label'));b.innerHTML=icon(value?'pause':'play',19);
  }
  seek(i,stop=true){
    if(stop)this.play(false);
    const v=clamp(i,0,this.last);
    if(this.spot)this.spotIndex=v;else this.sunIndex=v;
    this.refresh();
  }
  reset(){
    this.zoom=1;this.camera.lat=this.spot?6:9;this.camera.lon=anchor;
    this.redraw=true;
  }
  layout(w,h){
    const area=this.globe.getBoundingClientRect();
    const cx=(area.x+.5*area.width)/w,cy=(area.y+.5*area.height)/h;
    const rad=Math.max(1,Math.min(area.width*.464,area.height*.47)*this.zoom);
    return {cx,cy,tan:.5*Math.tan(Math.asin(R/this.camera.coords.length()))*h/rad};
  }
  resize(){this.redraw=true;this.paintGraph()}
  paintGraph(){
    if(this.thermal)return;
    this.scrub=this.spot?vortexPlot(this.graph,this.images,this.index):solarPlot(this.graph,this.fit,this.index);
  }
  showSample(e){
    const out=this.find('#arch-sample');out.hidden=true;
    if(!this.spot||this.grab||this.redraw)return;
    const a=this.view.pos.clone(),b=this.view.ray(e.clientX,e.clientY);
    const k=R/POLAR;a.y*=k;b.y*=k;
    const t=-a.dot(b)/b.lengthSq(),near2=a.clone().addScaledVector(b,t).lengthSq();
    if(near2>R*R)return;
    a.addScaledVector(b,t-Math.sqrt((R*R-near2)/b.lengthSq()));
    const graphic=Math.atan2(a.y*k,Math.hypot(a.x,a.z))/RAD;
    const val=gridValue(this.arr,this.index,Math.atan2(a.x,a.z)/RAD+maps[this.index].aim-anchor,graphic);
    out.hidden=false;out.textContent=coord(graphic,true)+'  ·  '+(val===null?'Keine Daten':'ΔI/F '+num(val,3));
  }
  draw(dt){
    if(this.thermal)return;
    if(this.playing&&(this.timer+=dt)>(this.spot?1.95:1.04)){
      this.timer=0;this.seek(this.index===this.last?0:this.index+1,false);
    }
    if(!this.redraw)return;
    this.redraw=false;
    const {view,camera:watch}=this;
    view.update({watch,display:1,tune:{...this.options,hue:0,saturation:100,light:100},time:0,dt,compact:false,hidden:false,elapsed:0});
    view.drawSky(view.space,false);
  }

  key(e){
    if(this.help.open)return;
    if(e.code==='Escape'||e.code==='KeyU'){e.preventDefault();this.exit();return}
    if(e.code==='Digit1'||e.code==='Digit2'){this.select(e.code==='Digit2');return}
    if(e.code==='Digit3'){this.select('alma');return}
    if(this.thermal){this.therm.key(e);return}
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)this.play(!this.playing);return}
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();this.seek(this.index+(e.code==='ArrowLeft'?-1:1));
    }
  }
  handle(){
    const on=(root,type,fn)=>root.addEventListener(type,fn,{signal:this.ac.signal});
    on(this.el,'click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const a=b.dataset.arch;if(!a)return;
      if(a==='alma'){this.select('alma');return}
      if(a==='sun'||a==='spot'){this.select(a==='spot');return}
      if(a==='close'){this.exit();return}
      if(a==='prev'||a==='next'){this.seek((this.index+(a==='next'?1:this.last))%(this.last+1));return}
      if(a==='run'){this.play(!this.playing);return}
      if(a==='csv'){this.download(...(this.spot?csvVortex():csvSolar(this.fit)));return}
      if(a==='help'||a==='explain'){
        this.play(false);this.help.showModal();this.help.scrollTop=0;return;
      }
      if(a==='back'){this.help.close();return}
      if(a==='obs'||a==='model')this.model=a==='model';
      if(a==='plus'||a==='minus')this.zoom=clamp(Math.round((this.zoom+(a==='plus'?.2:-.2))*10)/10,.8,1.8);
      if(a==='reset')this.reset();
      if(a?.startsWith('lag'))this.lag=Number(a.slice(3));
      this.refresh();
    });
    on(this.range,'input',()=>this.seek(this.range.valueAsNumber));
    on(this.graph,'pointerdown',e=>{this.graph.setPointerCapture(e.pointerId);this.seek(this.scrub(e.clientX))});
    on(this.graph,'pointermove',e=>{
      if(!this.graph.hasPointerCapture(e.pointerId))return;
      const i=this.scrub(e.clientX);if(this.index!==i)this.seek(i);
    });
    on(this.globe,'pointerdown',e=>{
      this.globe.setPointerCapture(e.pointerId);this.showSample(e);this.grab={x:e.clientX,y:e.clientY};
    });
    on(this.globe,'pointermove',e=>{
      if(!this.grab){this.showSample(e);return}
      this.find('#arch-sample').hidden=true;
      const sensitivity=1.86/(this.zoom*Math.min(this.globe.clientWidth,this.globe.clientHeight));
      this.camera.rotate((e.clientX-this.grab.x)*sensitivity,(e.clientY-this.grab.y)*sensitivity);
      this.redraw=true;this.grab={x:e.clientX,y:e.clientY};
    });
    on(this.globe,'pointerleave',e=>{if(e.pointerType==='mouse')this.find('#arch-sample').hidden=true});
    on(this.globe,'lostpointercapture',()=>this.grab=null);
  }
  destroy(){
    this.ac.abort();this.resizeObserver.disconnect();
    this.hubble?.dispose();this.el.hidden=true;this.el.replaceChildren();
  }
}
