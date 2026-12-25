// JPL planetary satellite mean elements, NEP098/104/105. These are models
// for a simulation epoch. No real-time ephemeris is implied by the phases.
import {Vector3 as V} from 'three';
import { RAD, NORTH, SUN, R, POLAR, modulo } from './constants.js';
const { PI,cos,sin,sqrt }=Math;
// Planetary Satellite Physical Parameters, JPL, NEP097, km³/s².
const GMdata=[.00853,.02359,.11673,.18990,.25484,0,2.58342,1428.49546];
const RAW=[
  // name, radius, a, e, argument of pericentre, mean anomaly, inclination, node, days
  ['Naiad',29,48300,.001,144.5,6.1,4.7,38.7,.2951],
  ['Thalassa',40,50100,.001,223.6,3,.2,124.7,.3118],
  ['Despina',74,52600,.001,182.1,354.1,0,0,.3347],
  ['Galatea',79,62000,.001,113.9,12,0,0,.4292],
  ['Larissa',96,73600,.001,222,215.1,.2,317.4,.5549],
  ['Hippocamp',17,105300,.001,323.3,322.3,.3,4,.9507],
  ['Proteus',208,117700,.001,357.2,297.4,.6,355.5,1.1229],
  ['Triton',1352.6,354800,0,0,63,157.3,177.7,5.8792],
  ['Nereid',170,5513900,.751,296.8,318.5,5.1,319.5,360.133039],
  ['Halimede',30,16590500,.521,157.9,135.8,119.6,198.5,1879],
  ['Sao',20,22239900,.296,93.5,178.5,50.2,41.8,2919],
  ['S/2002 N 5',11.5,23414700,.433,59.1,303.2,46.3,258.3,3151],
  ['Laomedeia',20,23499900,.419,146.2,248.1,36.9,57.6,3168],
  ['Psamathe',20,47646600,.413,148.2,183.2,127.8,302.9,9149],
  ['Neso',30,49897800,.455,89.8,13.8,128.4,55.4,9805],
  ['S/2021 N 1',7,50700200,.503,90.4,237.1,135.2,258.9,10043]
];
const facts=[
  'Naiad ist der innerste bekannte Mond. Seine geneigte Bahn führt ihn abwechselnd über und unter die Bahn von Thalassa.',
  'Thalassa und Naiad umkreisen Neptun in weniger als acht Stunden. Ihre Bahnen liegen besonders dicht beieinander.',
  'Despina läuft knapp innerhalb des schmalen Le-Verrier-Rings um Neptun.',
  'Galatea kreist knapp innerhalb des Adams-Rings. Seine Schwerkraft beeinflusst das Material im Ring.',
  'Larissa liegt außerhalb der Hauptringe. Voyager 2 nahm auf seiner unregelmäßigen Oberfläche mehrere Krater auf.',
  'Hippocamp ist der kleinste bekannte innere Mond. Forschende entdeckten ihn auf älteren Hubble-Aufnahmen.',
  'Proteus ist Neptuns zweitgrößter Mond. Trotz seines Durchmessers von über 400 km ist er unregelmäßig geformt.',
  'Triton kreist entgegen Neptuns Rotation. Vermutlich fing Neptun ihn ein. Voyager 2 beobachtete 1989 dunkle Fontänen über dem Stickstoffeis.',
  'Nereid durchläuft eine stark gestreckte Ellipse. Seine Entfernung von Neptun schwankt um mehr als den Faktor sieben.',
  'Halimede umkreist Neptun rückläufig. Seine Bahn führt weit über und unter die Ebene der inneren Monde.',
  'Sao zählt zu den äußeren Monden mit rechtläufiger Bahn. Ein Umlauf dauert etwa acht Erdjahre.',
  'Die erste Beobachtung gelang 2002. Erst weitere Aufnahmen sicherten die Bahn. Der Durchmesser ist geschätzt.',
  'Laomedeia umkreist Neptun auf einer geneigten Ellipse. Ein Umlauf dauert fast neun Erdjahre.',
  'Psamathe kreist rückläufig um Neptun. Ein Umlauf dauert etwa 25 Erdjahre.',
  'Neso gehört zu einer Gruppe weit entfernter Monde mit ähnlichen rückläufigen Bahnen.',
  'Dieser lichtschwache Mond braucht rund 27 Erdjahre für einen Umlauf. Forschende schätzen seinen Durchmesser auf etwa 14 km.'
];
const origin=new V(0,0,1);
const poleICRF=new V(cos(43.46*RAD)*cos(299.36*RAD),cos(43.46*RAD)*sin(299.36*RAD),sin(43.46*RAD));
const ascICRF=new V().crossVectors(new V(0,0,1),poleICRF).normalize();
const eastICRF=new V().crossVectors(poleICRF,ascICRF);
function equator(v){
  // Convert from ecliptic to the Neptune equator. X points east in the scene.
  const w=new V(v.z,v.x,v.y).applyAxisAngle(new V(1,0,0),23.43928*RAD);
  return new V(w.dot(eastICRF),w.dot(poleICRF),w.dot(ascICRF));
}
export const moons=RAW.map(([name,radius,a,e,peri,M,inc,node,days],i)=>{
  const outer=i>7;
  const transform=v=>{
    v.applyAxisAngle(NORTH,peri*RAD).applyAxisAngle(origin,inc*RAD).applyAxisAngle(NORTH,node*RAD);
    if(outer)v=equator(v);
    return v.applyAxisAngle(NORTH,.331);
  };
  return {i,name,radius,a,e,peri,M,inc,node,days,outer,gm:GMdata[i]||0,
    x:transform(new V(0,0,1)),y:transform(new V(1,0,0)),
    retro:inc>90,fact:facts[i],approx:i>=9||i===5};
});
export function ellipse(m,E,out=new V()){
  return out.copy(m.x).multiplyScalar(m.a*(cos(E)-m.e)).addScaledVector(m.y,m.a*sqrt(1-m.e*m.e)*sin(E));
}
export function eccentric(m,t){
  const mean=modulo(m.M*RAD+2*PI*t/(m.days*86400),2*PI);
  let u=mean;
  for(let j=0;j<10;j++){
    const step=(u-m.e*sin(u)-mean)/(1-m.e*cos(u));
    u-=step;if(Math.abs(step)<1.e-13)break;
  }
  return u;
}
export function moonPosition(m,t,out=new V()){return ellipse(m,eccentric(m,t),out)}
export function moonVelocity(m,t,out=new V()){
  const u=eccentric(m,t),rate=2*PI/(86400*m.days*(1-m.e*cos(u)));
  return out.copy(m.x).multiplyScalar(-m.a*sin(u)*rate).addScaledVector(m.y,m.a*sqrt(1-m.e*m.e)*cos(u)*rate);
}
export const triton=moons[7];
// The USGS equirectangular map places zero longitude in the centre.
// The prime meridian follows Neptune. Geographic north lies on the north
// side of the ecliptic, opposite Triton's angular momentum.
export function tritonFrame(position,velocity=null){
  const y=velocity?new V().crossVectors(velocity,position).normalize():
    new V().crossVectors(triton.y,triton.x).normalize();
  const z=position.clone().negate().normalize();
  const x=new V().crossVectors(y,z).normalize();
  y.crossVectors(z,x);
  return {x,y,z};
}
const solar=SUN.clone().multiplyScalar(30.07*149597870.7);
const solarGM=132712440041.27942;
const gravitating=moons.filter(m=>m.gm>0);
const previous=gravitating.map(()=>new V());
let lastT=NaN;
function tidal(p,o,mu,radius2,out){
  const dx=o.x-p.x,dy=o.y-p.y,dz=o.z-p.z;
  const r2=Math.max(radius2,dx*dx+dy*dy+dz*dz);
  const d=o.lengthSq(),a=mu/(r2*sqrt(r2)),b=mu/(d*sqrt(d));
  out.x+=dx*a-o.x*b;out.y+=dy*a-o.y*b;out.z+=dz*a-o.z*b;
}
// In a Neptune-centred frame the part acting on Neptune itself cancels.
export function addTides(p,t,out){
  tidal(p,solar,solarGM,1,out);
  for(let i=0;i<gravitating.length;i++){
    const m=gravitating[i],o=previous[i];
    if(t!==lastT)moonPosition(m,t,o);
    tidal(p,o,m.gm,m.radius*m.radius,out);
  }
  lastT=t;
  return out;
}
export function eclipse(p){
  const proj=p.dot(SUN);
  return proj<0&&p.lengthSq()-proj*proj<R*R;
}
// Segment-ellipsoid test. Dot products in double precision for distant moons.
export function obscured(origin,target){
  const q=R/POLAR;
  const o=origin.clone(),d=target.clone().sub(o);
  o.y*=q;d.y*=q;
  const t=-d.dot(o)/d.lengthSq();
  return t>0&&t<1&&o.addScaledVector(d,t).lengthSq()<R*R;
}
export function moonWaypoint(m,t){
  const at=moonPosition(m,t);
  const towards=SUN.clone().multiplyScalar(1.42).addScaledVector(at.clone().normalize(),.48)
    .addScaledVector(NORTH,m.i===7?-1.57:-.6).normalize();
  return at.addScaledVector(towards,m.radius*2.39);
}
