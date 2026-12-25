import de from './tour/de.js';
import en from './tour/en.js';
import it from './tour/it.js';
import fr from './tour/fr.js';

export const LANGS={de:'Deutsch',en:'English',it:'Italiano',fr:'Français'};
export const tourLanguage=(choice,fallback='de')=>Object.hasOwn(LANGS,choice)?choice:fallback;
const copy={de,en,it,fr};
export const chapters=[
  ['Neptun im Sonnensystem','Neptune in the Solar System','Nettuno nel Sistema solare','Neptune dans le Système solaire'],
  ['Größe, Zusammensetzung und Erscheinungsbild','Size, composition and appearance','Dimensioni, composizione e aspetto','Taille, composition et apparence'],
  ['Die Dynamik der Atmosphäre','Atmospheric dynamics','La dinamica dell’atmosfera','La dynamique de l’atmosphère'],
  ['Der Flug durch die Atmosphäre','A flight through the atmosphere','Il volo nell’atmosfera','Le vol dans l’atmosphère'],
  ['Der innere Aufbau','Inside Neptune','La struttura interna','La structure interne'],
  ['Das Neptunsystem','The Neptune system','Il sistema di Nettuno','Le système de Neptune']
];
const sources={
  discovery: ['Leibniz-Institut für Astrophysik Potsdam', 'https://www.aip.de/de/news/175th-anniversary-of-the-discovery-of-neptune/'],
  twins: ['NASA/JPL · Solar System Dynamics', 'https://ssd.jpl.nasa.gov/planets/phys_par.html'],
  colour: ['University of Oxford · 2024', 'https://www.ox.ac.uk/news/2024-01-05-new-images-reveal-what-neptune-and-uranus-really-look-0'],
  voyager: ['NASA · Voyager 2', 'https://www.nasa.gov/history/30-years-ago-voyager-2-explores-neptune/'],
  jets: ['NASA · Neptune-GRAM', 'https://ntrs.nasa.gov/citations/20260008847'],
  spot: ['NASA/JPL · Voyager 2 · PIA02210', 'https://www.jpl.nasa.gov/images/pia02210-neptune/'],
  lifetime: ['Wong et al. · 2026', 'https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2026GL122748'],
  solar: ['Chavez et al. · 2023', 'https://arxiv.org/abs/2307.08157'],
  cold: ['Voyager 2 · NASA NTRS', 'https://ntrs.nasa.gov/citations/19920044002'],
  clouds: ['NASA · Neptune', 'https://science.nasa.gov/neptune/neptune-facts/'],
  clouds1: ['Irwin et al. · JGR Planets', 'https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2023JE007980'],
  clouds2: ['NOAA', 'https://www.nesdis.noaa.gov/about/k-12-education/atmosphere/types-of-clouds'],
  layers: ['NASA/JPL · Voyager 2 · PIA00058', 'https://science.nasa.gov/photojournal/neptune-clouds-showing-vertical-relief/'],
  layers1: ['Irwin et al. · JGR Planets', 'https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2022JE007189'],
  core: ['Militzer · The Astrophysical Journal', 'https://iopscience.iop.org/article/10.3847/1538-4357/adef48'],
  core1: ['Morf & Helled', 'https://arxiv.org/abs/2510.00175'],
  heat: ['Wang et al. · 2026', 'https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2026GL124572'],
  heat1: ['NASA · Oxford · Uranus', 'https://science.nasa.gov/science-research/planetary-science/nasa-oxford-discover-warmer-uranus-than-once-thought/'],
  rings: ['Observatoire de Paris', 'https://lte.observatoiredeparis.psl.eu/Discovery-of-a-new-arc-in-one-of-Neptune-s-rings'],
  moons: ['NASA · Triton', 'https://science.nasa.gov/neptune/moons/triton/'],
  plumes: ['USGS · Voyager 2', 'https://pubs.usgs.gov/publication/70015940'],
  plumes1: ['Hofgartner et al. · Icarus', 'https://www.sciencedirect.com/science/article/pii/S0019103521004796'],
  diamonds: ['Frost et al. · Nature Astronomy', 'https://www.nature.com/articles/s41550-023-02147-x'],
  magnetism: ['NASA · James Webb · 2025', 'https://science.nasa.gov/missions/webb/nasas-webb-captures-neptunes-auroras-for-first-time/'],
  capture: ['Agnor & Hamilton · Nature', 'https://www.nature.com/articles/nature04792'],
  horizons:['NASA/JPL · Horizons','https://ssd.jpl.nasa.gov/horizons/'],
  triton:['NASA/JPL · Voyager 2 · PIA14448','https://science.nasa.gov/photojournal/tritons-dark-plume/'],
  satellites:['NASA · Neptune','https://science.nasa.gov/neptune/moons/'],
  opal:['Hubble · OPAL','https://archive.stsci.edu/hlsp/opal'],
  maps:['Hubble · WFC3 · NDS-2018','https://archive.stsci.edu/hlsp/nds-2018']
};

// The sequence is independent of the scene name. Several stops use the same
// camera with a different trajectory, time scale or observation attached.
function stop(id,chapter,scene,refs,options={}){
  const step={id,chapter,scene,sources:refs.split(' ').map(key=>sources[key]),...options};
  for(const [lang,rows] of Object.entries(copy)){
    const [title,...paragraphs]=rows[id];
    step[lang]=[title,paragraphs.join('\n\n')];
  }
  return step;
}
export const TOUR=[
  stop('extremes',0,'planet','clouds jets'),
  stop('distances',0,'map','horizons twins'),
  stop('sun',0,'sky','horizons clouds'),
  stop('discovery',0,'map','discovery horizons'),
  stop('seasons',0,'planet','clouds twins'),
  stop('size',1,'scale','twins clouds'),
  stop('twins',1,'planet','twins heat heat1'),
  stop('colour',1,'planet','colour layers1'),
  stop('voyager',1,'planet','voyager spot opal'),
  stop('spin',2,'planet','clouds jets'),
  stop('jets',2,'wind','jets clouds'),
  stop('motion',2,'planet','clouds jets'),
  stop('spot',2,'storm','spot voyager',{time:3360}),
  stop('lifetime',2,'end','lifetime maps'),
  stop('solar',2,'planet','solar opal'),
  stop('altitude',3,'air','jets cold',{time:0}),
  stop('cold',3,'air','cold jets'),
  stop('clouds',3,'air','clouds clouds1 clouds2'),
  stop('layers',3,'air','layers layers1'),
  stop('drift',3,'drift','jets cold',{time:0}),
  stop('descent',3,'air','cold jets'),
  stop('ice',4,'interior','clouds core',{extra:'diamonds'}),
  stop('core',4,'interior','core core1'),
  stop('heat',4,'planet','heat heat1',{extra:'magnetism'}),
  stop('rings',5,'rings','rings clouds'),
  stop('moons',5,'orbits','moons satellites horizons',{extra:'capture'}),
  stop('plumes',5,'triton','triton plumes plumes1',{time:20*3600})
];
export const FINALE=stop('horizon',5,'triton','moons horizons voyager',{time:20*3600});
export const EXTRAS={
  diamonds:stop('diamonds',4,'interior','diamonds'),
  magnetism:stop('magnetism',4,'planet','magnetism clouds'),
  capture:stop('capture',5,'orbits','capture moons')
};
export const ROUTE=[...TOUR,FINALE];
export function currentStop(a){
  const step=ROUTE[a.stop];
  return a.extra&&step?.extra===a.extra?EXTRAS[a.extra]:step;
}
export function lookupStop(key){
  const i=ROUTE.findIndex(s=>s.id===key||s.extra&&s.extra===key);
  return i>=0?i:null;
}
export function stopFromQuery(key){
  if(/^\d+$/.test(key)&&+key>0&&+key<=ROUTE.length)return +key-1;
  return lookupStop(key)??0;
}
// Journal entries written before stable ids used the 13 original positions.
const oldKeys=['distances','sun','size','colour','jets','spot','cold','drift','ice','rings','moons','plumes','lifetime'];
export function savedStop(state){
  return lookupStop(state.stopKey??(Number.isInteger(state.stop)?oldKeys[state.stop]:null));
}
export function tourWords(step,lang,sky,wind=675){
  const [title,copy]=step[tourLanguage(lang)];
  if(step.id==='drift')return [title,copy.replace('{wind}',Math.round(wind).toLocaleString(lang))];
  if(!copy.includes('{time}'))return [title,copy];
  const earth=sky.metrics(3),minutes=Math.round(earth.light/60);
  const angle=earth.angle.toLocaleString(lang,{minimumFractionDigits:2,maximumFractionDigits:2})+'°';
  const time=Math.floor(minutes/60)+' h '+String(minutes%60).padStart(2,'0')+' min';
  return [title,copy.replace('{angle}',angle).replace('{time}',time)];
}
// Reserve the closing seconds of an automatic cloud flight for the scene.
const VIEW_SECONDS=8;
export function observationTime(step){
  return step.scene==='air'||step.scene==='drift'?VIEW_SECONDS:0;
}
export function readingTime(step,lang){
  const words=step[lang].join(' ').split(/\s+/).length;
  return Math.max(step.scene==='end'?21:18,words*.48+6)+(step===FINALE?VIEW_SECONDS:observationTime(step));
}
