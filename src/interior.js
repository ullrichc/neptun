import {gunzipSync,strFromU8} from 'fflate';
import {R,GM,POLAR,clamp,mix} from './constants.js';
import {num} from './format.js';

// 1 = H/He, 2 = water rich, 3 = C-N-H rich, 4 = rocky core,
// 5 = composition gradient, 6 = rock enriched, 7 = deep mixture, 8 = iron enriched.
// These are schematic colours, not phase boundaries inferred from a temperature.
export const MODELS={
  N124:{name:'Wasserschichten · C',layers:[1,2,3,4],note:'Wärme und Materie können die Grenze zum superionischen Wasser überwinden. Die Temperatur steigt bis knapp 4.850 K am Rand des Kerns.'},
  N126:{name:'Wasserschichten · B',layers:[1,2,3,4],note:'Eine Barriere hemmt die Konvektion am Übergang zum superionischen Wasser. Am Rand des Kerns erreicht das Modell rund 4.300 K.'},
  N1:{name:'Wasserreich · dichter Kern',layers:[1,2,5],note:'Auf fünf Teile Wasser kommt etwa ein Teil Gestein. Im Zentrum hemmen Unterschiede in der Zusammensetzung die Durchmischung.'},
  N2:{name:'Gesteinsreich · heiß',layers:[1,6,8],note:'Gestein überwiegt. Das Modell liefert 28.000 K im Zentrum. Dort macht Eisen rund 18 % der Masse aus.'},
  N3:{name:'Gesteinsreich · gemischt',layers:[1,7],note:'Selbst im Zentrum steuern Wasserstoff und Helium rund 10 % der Masse bei. Dort erreicht die Temperatur etwa 12.000 K.'},
  N4:{name:'Wasserreich · gemischt',layers:[1,5,7],note:'Wasser überwiegt. In der Tiefe transportiert Konvektion Wärme bis weit ins Innere. Die Dichte steigt im Zentrum auf etwa 6,2 g/cm³.'}
};
export const LAYERS=[
  null,
  ['Gashülle','Wasserstoff und Helium dominieren außen. Mit der Tiefe verdichtet sich das Gas. Es gibt keinen festen Boden.'],
  ['Wasserreicher Mantel','Der hohe Druck verändert das Wasser. In einem superionischen Zustand bleiben Sauerstoffatome auf Gitterplätzen. Wasserstoffionen bewegen sich im Gitter.'],
  ['C–N–H-Schicht','Unter dem wasserreichen Mantel sammelt sich im Modell ein Gemisch aus Kohlenstoff, Stickstoff und Wasserstoff.'],
  ['Gesteinskern','Die Tabelle gibt für den Gesteinskern Druck und Dichte an. Die Temperatur bleibt offen. Der Strich bedeutet keine Angabe.'],
  ['Stabile Schichtung','Die Zusammensetzung ändert sich mit der Tiefe. Dichteunterschiede können verhindern, dass warmes Material aufsteigt.'],
  ['Gesteinsreicher Mantel','Die Mischung enthält viel Gestein. Wo sich die Zusammensetzung rasch ändert, kann die Temperatur stark ansteigen.'],
  ['Konvektives Gemisch','Warmes Material steigt auf. Kühleres Material sinkt. Diese Strömung kann Wasser, Gestein und andere Bestandteile mischen.'],
  ['Eisenreiche Tiefe','In diesem Modell nimmt der Eisenanteil zum Zentrum hin zu. Die Dichte steigt an einer inneren Grenze sprunghaft.']
];
export const ids=Object.keys(MODELS);
export const hiRes=id=>id==='N124'||id==='N126';
let db;
export function profiles(bytes){
  if(!db){
    db=JSON.parse(strFromU8(gunzipSync(bytes)));
    for(const id of ids){
      const rows=db[id].rows,last=rows.at(-1);
      db[id].count=rows.length;
      if(last[0]>0)rows.push([0,0,0,last[3],last[4],null]);
    }
  }
  return db;
}
export function radiusFraction(r){
  return clamp(Math.sqrt((r.x*r.x+r.z*r.z)/(R*R)+(r.y/POLAR)**2),0,1);
}
export function depthAtPressure(id,GPa){
  const table=db[id].rows;
  const p=clamp(GPa,table[0][3],table.at(-1)[3]);
  let lo=0,hi=table.length-1;
  while(hi-lo>1){
    const j=(hi+lo)>>1;
    if(table[j][3]>=p)hi=j;else lo=j;
  }
  const a=table[lo],b=table[hi];
  const k=Math.log(p/a[3])/Math.log(b[3]/a[3]);
  return R*(1-mix(a[0],b[0],k));
}
// The atmospheric profile and the separate high-pressure models have
// different equations of state. Join them at 30 bar, easing back to the
// tabulated equatorial depth by 500 km. Use the same invertible linear
// map in both directions so an illuminated dive never moves on entry.
function joinedDepth(id,surface,depth,inverse){
  if(depth>=500||depth<=0)return depth;
  const a=128.9*R/surface,b=depthAtPressure(id,.003);
  const x=inverse?b:a,y=inverse?a:b;
  return depth<x?depth*y/x:y+(depth-x)*(500-y)/(500-x);
}
export function localDepth(id,r){
  const k=radiusFraction(r),d=R*(1-k);
  return joinedDepth(id,k?r.length()/k:R,d,false);
}
export function pointAtDepth(s,surface){
  const d=joinedDepth(s.id,surface.length(),s.depth,true);
  return surface.clone().multiplyScalar(1-d/R);
}
export function sampleInterior(id,depth){
  const {rows,bounds}=db[id];
  const x=clamp(1-depth/R,0,1);
  let lo=0,hi=rows.length-1;
  while(hi-lo>1){
    const j=(hi+lo)>>1;
    if(rows[j][0]<=x)hi=j;else lo=j;
  }
  const a=rows[lo],b=rows[hi],k=clamp((a[0]-x)/(a[0]-b[0]),0,1);
  const i=c=>mix(a[c],b[c],k);
  // m is third order at the origin. Linear interpolation would make g diverge.
  const k3=clamp((a[0]**3-x**3)/(a[0]**3-b[0]**3),0,1);
  const mass=b[0]===0?a[2]*(x/a[0])**3:mix(a[2],b[2],k3);
  const rv=R*i(1);
  const g=rv<1e-8?0:GM*1000*mass/(rv*rv);
  const zone=bounds.filter(v=>x<=v+1.e-12).length;
  const layer=MODELS[id].layers[zone];
  const T=layer===4?null:b[5]===null?a[5]:i(5);
  const p=Math.exp(mix(Math.log(a[3]),Math.log(b[3]),k));
  // Do not turn Militzer's density jumps into a continuous transition.
  const rho=hiRes(id)&&bounds.includes(b[0])?(x<=b[0]+1e-12?b[4]:a[4]):i(4);
  return {id,x,depth:(1-x)*R,p,rho,T,mass,g,rv,layer,zone,bounds};
}
export function readings(s){
  const tight=hiRes(s.id);
  const p=s.p<.1?s.p*10000:s.p;
  const digits=p<.5?4:p<10?2:p<100?1:0;
  const approx=tight?'':'≈ ';
  return {
    p:approx+num(p,digits)+(s.p<.1?' bar':' GPa'),
    rho:approx+num(s.rho,s.rho<.01?5:s.rho<1?3:tight?2:1)+' g/cm³',
    T:s.T===null?'–':approx+num(tight||s.T<500?s.T:Math.round(s.T/50)*50)+' K',
    g:'≈ '+num(s.g,2)+' m/s²',
    mass:num(s.mass*100,2)+' %',depth:num(s.depth,s.depth<1000?1:0)+' km'
  };
}
import {Vector3 as V} from 'three';
// Same oblate spheroid + two clipping planes as section.glsl.
  export function pickSection(layout,rot,x,y){
    if(!layout)return null;
    const {r,x:cx,y:cy}=layout;
    const o=new V((x-cx)/r,(cy-y)/r,2).applyQuaternion(rot);
    const v=new V(0,0,-1).applyQuaternion(rot);
    const a=o.clone(),d=v.clone();a.y*=R/POLAR;d.y*=R/POLAR;
    const t=-a.dot(d)/d.lengthSq(),q=a.addScaledVector(d,t).lengthSq();
    if(q>1)return null;
    const p=o.addScaledVector(v,t-Math.sqrt((1-q)/d.lengthSq()));
    if(p.z<=.81*Math.abs(p.x))return 0;
    const exit=s=>{
      const denom=s*.81*v.x-v.z;
      return denom>.000001?(p.z-s*.81*p.x)/denom:1e5;
    };
    p.addScaledVector(v,Math.min(exit(-1),exit(1)));
    if(p.lengthSq()>1.00001)return null;
    return R*(1-radiusFraction(p.multiplyScalar(R)));
  }
