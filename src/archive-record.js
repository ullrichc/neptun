import {ALMA,baseline} from './thermal.js';
import {FITS,maps} from './solar.js';
import {clamp} from './physics.js';
export const world='neptune';
const formatted=(v,unit,d=1)=>Number.isFinite(v)?['de-DE','en-GB'].map(l=>v.toLocaleString(l,{maximumFractionDigits:d})+unit):['Keine Daten','No data'];
export function archiveContext(ar){
  const tab=ar.thermal?'alma':ar.spot?'spot':'sun';
  const archive={tab,index:ar.index,lag:ar.lag,model:ar.model,help:ar.help.open,scroll:ar.help.scrollTop??0,
    zoom:ar.zoom,lat:ar.camera.lat,lon:ar.camera.lon};
  const facts=[],add=(de,en,val)=>facts.push([[de,en],val]);
  let title,subtitle;
  if(tab==='alma'){
    const {x,y,method}=ar.therm;
    Object.assign(archive,{x,y,method});
    title=['Temperatur aus ALMA-Daten','Temperature from ALMA data'];
    const lat=ALMA.lat[x];
    subtitle=formatted(ALMA.p[y],' bar',3).map(pressure=>Math.abs(lat)+'°'+(lat===0?'':lat<0?' S':' N')+' · '+pressure);
    add('Beobachtung','Observation','ALMA · 2016-04-30');
    add('Verfahren','Method',method?['Einzelpunkte','Individual points']:['Polynom','Polynomial']);
    const t=ALMA.levels[y][method]?.[x];
    add('Abgeleitete Temperatur','Retrieved temperature',formatted(t?.[0],' K'));
    if(t){add('Untere Grenze (1σ)','Lower bound (1σ)',formatted(t[1],' K'));add('Obere Grenze (1σ)','Upper bound (1σ)',formatted(t[2],' K'))}
    add('Standardprofil','Baseline profile',formatted(baseline(ALMA.p[y]),' K'));
  }else if(tab==='spot'){
    const m=maps[ar.index];
    title=['Nordwirbel · Hubble','Northern vortex · Hubble'];subtitle=m.start;
    add('Aufnahmedatum','Image date',m.start);
    add('Darstellung','Display',['Differenzkarte in Falschfarben. Die Schraffur zeigt Datenlücken.','False-colour difference map. Hatching marks gaps in the data.']);
    add('Breite','Latitude',m.caption?[m.caption,ar.index===10?'No detection':ar.index===7?'About 14° N':'About 6–7° N']:formatted(m.lat,'° N',2));
    add('Ost–West','East–west',formatted(m.width,' km'));add('Nord–Süd','North–south',formatted(m.height,' km'));
    add('Kontrast','Contrast',formatted(m.contrast,' %'));
  }else{
    const y=ar.fit.data[ar.index];
    title=['Sonnenzyklus und Wolken','Solar cycle and clouds'];
    subtitle=['UV '+y.input.year+' · Wolken '+y.year,'UV '+y.input.year+' · Clouds '+y.year];
    add('UV-Messjahr','UV year',String(y.input.year));add('Wolkenmessjahr','Cloud data year',String(y.year));
    add('Versatz in Jahren','Lag in years',String(ar.lag));
    add('UV-Messwert','UV reading',formatted(y.input.uv,' mW/m²',2));
    add('Wolkenmesswert','Cloud reading',formatted(y.cloud,' I/F × 1 000',2));
    add('Angepasste Kurve','Fitted curve',formatted(y.model,' I/F × 1 000',2));
    add('Korrelation','Correlation',formatted(ar.fit.r,'',2));
    add('Darstellung','Display',ar.model?['UV-Hypothese · Wolken frei platziert','UV hypothesis · illustrative cloud positions']:
      y.cloud==null?['Messlücke','No observation']:['Messwert · Wolken frei platziert','Measurement · illustrative cloud positions']);
  }
  if(ar.help.open)add('Geöffneter Text','Open panel',['Messmethode und Quellen','Methods and sources']);
  return {world,area:'atlas',title,subtitle,facts,state:{page:'planet',time:0,archive}};
}
export function returnToArchive(a,s){
  if(!['alma','spot','sun'].includes(s.tab)||!Number.isInteger(s.index))return;
  a.archiveAt(s.tab);
  const ar=a.archive;
  if(ar.thermal){
    for(const [k,max] of [['x',ALMA.lat.length],['y',ALMA.p.length],['method',2]]){
      if(Number.isInteger(s[k])&&s[k]>=0&&s[k]<max)ar.therm[k]=s[k];
    }
    ar.therm.update();
  }else{
    if(Number.isInteger(s.lag))ar.lag=clamp(s.lag,0,FITS.length-1);
    ar.model=!!s.model;
    if(Number.isFinite(s.zoom))ar.zoom=clamp(s.zoom,.8,1.8);
    if(Number.isFinite(s.lat))ar.camera.lat=clamp(s.lat,-89,89);
    if(Number.isFinite(s.lon))ar.camera.lon=s.lon;
    ar.seek(s.index);
  }
  if(s.help){
    ar.help.showModal();
    if(Number.isFinite(s.scroll))ar.help.scrollTop=clamp(s.scroll,0,1e6);
  }
}
