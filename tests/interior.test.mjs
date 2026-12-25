import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Quaternion} from 'three';
import {R,POLAR} from '../src/constants.js';
import {ids,profiles,sampleInterior,depthAtPressure,pickSection,radiusFraction,pointAtDepth,localDepth} from '../src/interior.js';
const db=profiles(readFileSync(new URL('../assets/interior.bin',import.meta.url)));
const near=(x,y,d=.000001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
test('Der Schnitt wählt die richtige Tiefe für Punkte auf beiden Ebenen',()=>{
 const box={x:490,y:408,r:291},q=new Quaternion();
 for(const x of [0,.025,.21,.56,.81,.9,1]){
  const mid=box.r*x/Math.sqrt(1+.81**2);
  for(const sign of [-1,1])near(pickSection(box,q,box.x+sign*mid,box.y),R*(1-x));
  near(pickSection(box,q,box.x,box.y+x*POLAR/R*box.r),R*(1-x));
 }
 near(pickSection(box,q,box.x+box.r*.935,box.y),0);
 assert.equal(pickSection(box,q,box.x+box.r*1.1,box.y),null);
 near(radiusFraction(new Vector3(0,POLAR/2,0)),.5);
});
test('6 Modelle liefern monotone Drücke, Gravitation verschwindet im Zentrum',()=>{
 assert.equal(ids.length,6);
 for(const id of ids){
  const first=sampleInterior(id,0);
  near(first.p,.0001);near(first.T,72);near(first.mass,1);
  let prev=first;
  for(let i=1;i<=2000;i++){
   const s=sampleInterior(id,R*i/2000);
   assert.ok(s.p>=prev.p&&s.mass<prev.mass);assert.ok(s.g>=0&&s.g<33);
   assert.ok(s.rho>0&&s.layer>=1);
   if(s.layer!==4)assert.ok(s.T>0);
   prev=s;
  }
  near(prev.g,0);near(prev.mass,0);near(sampleInterior(id,R-.001).g,0,.0001);
  for(const p of [.0001,.003,.1,19,23,27,400,810])near(sampleInterior(id,depthAtPressure(id,p)).p,p);
 }
});
test('Militzer B und C erhalten Tabellensprünge, keine fiktive Temperatur im Gesteinskern',()=>{
 for(const id of ['N124','N126']){
  assert.equal(db[id].count,4097);
  const a=sampleInterior(id,R*(1-db[id].rows[3583][0]));
  const b=sampleInterior(id,R*(1-db[id].rows[3584][0]));
  near(a.T,id==='N124'?4846.7187:4299.5451);assert.equal(a.layer,3);
  assert.equal(b.T,null);assert.equal(b.layer,4);assert.ok(b.rho>10&&a.rho<6);
  assert.equal(sampleInterior(id,R).T,null);
 }
});
test('Morf & Helled, Abbildung 4. Integrierte Zentraldrücke innerhalb von 2 %, Dichten und Temperaturen wie publiziert',()=>{
 for(const [id,p,T,rho] of [['N1',1300,18000,18.4],['N2',1600,28000,10.9],['N3',910,12000,5.8],['N4',950,13000,6.2]]){
  const c=sampleInterior(id,R);
  near(c.T,T);near(c.p,p,p*.02);near(c.rho,rho);
 }
});
test('Freiflug hält die gewählte Tiefe beim Wechsel zwischen Atmosphäre und Innenmodell',()=>{
 for(const id of ids)for(const lat of [0,.45,1.3,Math.PI/2]){
  const surface=new Vector3(R*Math.cos(lat),POLAR*Math.sin(lat),0);
  for(const d of [0,5,50,128.9,138,311,499.6,500,700,5015,24761,R]){
   const point=pointAtDepth(sampleInterior(id,d),surface);
   near(localDepth(id,point),d,1e-8);
  }
  const boundary=pointAtDepth(sampleInterior(id,depthAtPressure(id,.003)),surface);
  near(surface.length()-boundary.length(),128.9,1e-7);
 }
});

import {layerRange,referenceAt} from '../src/pose.js';
test('Tiefenmaßstab trifft die nächste Grenzfläche des aktiven Modells nach innen und außen.',()=>{
 for(const id of ids)for(const lat of [0,.5,1.3,Math.PI/2]){
   const s=sampleInterior(id,6150),surface=new Vector3(0,POLAR*Math.sin(lat),R*Math.cos(lat));
   const r=pointAtDepth(s,surface),out=surface.clone().normalize();
   for(const sign of [-1,1]){
     const d=out.clone().multiplyScalar(sign);
     const q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),d);
     const goal=referenceAt({r,q,bounds:s.bounds},0);
     const nearest=sign===1?Math.min(...s.bounds.filter(x=>x>s.x),1):Math.max(...s.bounds.filter(x=>x<s.x));
     near(goal.range,Math.abs(s.x-nearest)*surface.length());
     near(radiusFraction(goal.contact),nearest);
     near(goal.contact.distanceTo(r.clone().addScaledVector(d,goal.range)),0);
   }
 }
});
test('Maßstab in Zentrum und Schichtgrenze bleibt stabil. Das Schnittbild behält den Äquatorradius.',()=>{
 const r=new Vector3(),q=new Quaternion();
 near(referenceAt({r,q,bounds:[.8,.4]},0).range,.4*R);
 near(referenceAt({r,q,section:true},0).range,R);
 near(layerRange(new Vector3(0,.4*POLAR,0),new Vector3(0,-1,0),.4),.8*POLAR);
 assert.equal(layerRange(new Vector3(0,POLAR,0),new Vector3(0,1,0),1),null);
 assert.equal(layerRange(new Vector3(0,R,R),new Vector3(1,0,0),.96),null);
});
