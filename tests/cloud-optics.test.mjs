import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils,Vector3,Vector4} from 'three';
import {readFileSync} from 'node:fs';
import {CLOUDS as planet} from '../src/cloud-profile.js';
import {setStormUniforms} from '../src/cloud-motion.js';
import {cloudConstants,waveDrift} from '../src/clouds/model.js';
import {opticalMaps} from '../src/clouds/optics.js';
import {VISIBLE as obs} from '../src/sky-observations.js';

const manifest=JSON.parse(readFileSync(new URL('../tools/visible-sources.json',import.meta.url)));
const u=manifest.planet==='uranus';
const near=(x,y,e=.0001)=>assert.ok(Math.abs(x-y)<=e,`${x} vs. ${y} (±${e})`);
const bands=lat=>obs.bands[2*(90+lat)].map(x=>x/10000);
function linear(lat){
  const rgb=bands(lat);
  return obs.matrix.map(row=>row.reduce((total,x,i)=>total+x*rgb[i],0));
}
function minimum(from,to){
  let low=from;
  for(let i=from;i<=to;i+=.5)if(bands(i)[0]<bands(low)[0])low=i;
  return low;
}
test('Die Daten für sichtbares Licht tragen die Prüfsummen der Hubble-Karten und Spektren',()=>{
  let count=0;
  for(const entry of Object.values(manifest.visits)){
    for(const f of [entry.guide,...Object.values(entry.files)]){
      const asset=manifest.inputs[f];
      assert.match(asset.sha256,/^[a-f0-9]{64}$/);
      assert.match(asset.url,/^https:\/\//);
      if(f.endsWith('.fits'))count++;
    }
  }
  assert.equal(count,u?30:21);
  assert.ok(manifest.inputs[u?'stis2002.fits':'neptune-stis.zip']);
  for(const f of ['F467M.dat','F547M.dat','F657N.dat','ASTMG173.csv'])assert.ok(manifest.inputs[f]);
  assert.deepEqual(obs.minnaert,u?[.85,.80,.57]:[.88,.80,.5]);
  assert.equal(obs,planet.visible);
});
test('Die natürlichen Farben steigen von Rot über Grün zu Blau an der Äquatorlinie',()=>{
  const [r,g,b]=linear(0);
  assert.ok(r>.25 && r<.46 && g>.53 && b<.75 && r<g && g<b);
  for(const y of [-90,-70,-35,0,35,70,90]){
    const rgb=linear(y);
    assert.ok(rgb.every(q=>Number.isFinite(q)&&q>0&&q<1));
  }
  if(u){
    assert.ok(linear(82)[0]-r>.22);
    assert.ok(bands(42)[2]<bands(46)[2]);
    assert.ok(Math.abs(bands(-90)[2]-bands(-31)[2])<.008);
    assert.equal(obs.wave,undefined);
  }else{
    near(minimum(-72,-48),-62,1.5);
    near(minimum(8,28),19,2);
    assert.ok(bands(-62)[0]+.02<bands(-49)[0]);
    assert.ok(Math.abs(bands(90)[0]-bands(30)[0])<.01);
  }
  for(let lat=-90;lat<90;lat+=.5){
    bands(lat).forEach((value,i)=>near(value,bands(lat+.5)[i],.008));
  }
});
test('Die Karte folgt der Flächennormalen. Die Position der Kamera bezieht sich auf den Mittelpunkt',()=>{
  const {radius:r,polar:p}=planet;
  const centric=Math.atan(Math.tan(44*Math.PI/180)*(p/r)**2)*180/Math.PI;
  near(centric,u?42.67:43.01,.035);
  const lookup=Math.atan2(Math.sin(centric*Math.PI/180)*(r/p)**2,Math.cos(centric*Math.PI/180))*180/Math.PI;
  near(lookup,44);
  const {zonal,ice}=opticalMaps(obs);
  assert.equal(zonal.image.width,361);
  for(let i=0;i<361;i++){
    const row=obs.bands[i];
    for(let j=0;j<3;j++){
      near(DataUtils.fromHalfFloat(zonal.image.data[i*4+j]),row[j]/10000,.0005);
    }
  }
  const {data,width,height}=ice.image;
  assert.equal(width,360);assert.equal(height,181);
  const count=data.reduce((n,x)=>n+(x>0),0);
  assert.ok(count>100&&count<.06*data.length);
  assert.equal(data.length,width*height*4);
  assert.ok(data.slice(0,4*width*24).every(x=>x===0));
  assert.ok(data.slice(-4*width*24).every(x=>x===0));
  const strength=lat=>Math.max(...data.slice((lat+90)*1440,(lat+91)*1440));
  assert.ok(u?strength(35)>80:strength(-40)>110);
});
test('Die Welle am Südpol wandert unabhängig vom Wind. Ihr Winkel bleibt auch rückwärts stetig',()=>{
  const uniform=value=>({value});
  const vectors=()=>uniform(Array.from({length:planet.stormCount},()=>new Vector4()));
  const uniforms={iceFrame:uniform(0),tiles:vectors(),eddies:vectors(),flow:uniform(new Vector3()),waveLongitude:uniform(0)};
  const day=86400;
  for(const t of [0,day,-day,21*day,110*day,-9800*day]){
    setStormUniforms(uniforms,t);
    const expected=(u?0:4.866)*Math.PI*t/(day*180);
    near(Math.cos(uniforms.waveLongitude.value),Math.cos(expected),1e-8);
    near(Math.sin(uniforms.waveLongitude.value),Math.sin(expected),1e-8);
  }
  for(let t=-8;t<9;t++){
    setStormUniforms(uniforms,t*36000-.001);
    const previous=uniforms.iceFrame.value;
    setStormUniforms(uniforms,t*36000+.001);
    assert.equal(uniforms.iceFrame.value,(previous+1)%4);
  }
  near(waveDrift(1e6),0);
  if(!u){
    const [south,amplitude,phase]=obs.wave;
    near(south,-62.5,.5);near(amplitude,1.45,.1);near(phase,132.84,.5);
  }
});
test('Ein weiterer Planet kann ohne Hubble-Daten starten und lehnt beschädigte Profile ab',()=>{
  const alt={...planet,visible:null,companions:null,stormCount:0};
  const source=cloudConstants(alt);
  assert.ok(source.includes('hasOptics=false'));
  assert.ok(!source.includes('NaN'));
  const {zonal,ice}=opticalMaps(null);
  assert.equal(zonal.image.width,1);assert.equal(ice.image.data[0],0);
  assert.throws(()=>opticalMaps({...obs,bands:[]}));
  assert.throws(()=>opticalMaps({...obs,runs:[[[1,-9]]]}));
  assert.throws(()=>opticalMaps({...obs,runs:[[[360*181,200]]]}));
  assert.throws(()=>cloudConstants({...planet,visible:{...obs,matrix:[[0,1,2]]}}));
  assert.throws(()=>cloudConstants({...planet,companions:[[1,0]]}));
});
