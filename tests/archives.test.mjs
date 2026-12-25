import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {years,FITS,gridValue,maps,N,W,H,csvSolar,csvVortex} from '../src/solar.js';
import {english} from '../src/i18n.js';
test('28 Beobachtungsjahre, 498 Messungen und die publizierten Datenlücken',()=>{
  assert.equal(years.reduce((sum,y)=>sum+y.n,0),498);
  assert.equal(years.find(y=>y.year===1999).cloud,null);
  assert.equal(years.at(-1).year,2026);
  assert.ok(years.at(-1).days>=344);
  for(const f of FITS){
    assert.equal(f.n,28);assert.ok(Math.abs(f.r-[.7412,.7663,.5578,.1832][f.lag])<.00005);
    assert.ok(f.data.every(y=>y.year-y.input.year===f.lag));
    const [file,fields,data]=csvSolar(f);
    assert.ok(file.endsWith('.csv'));assert.equal(data.length,f.data.length);
    assert.ok(data.every(r=>r.length===fields.length));
    assert.equal(data.find(r=>r[0]===1999)[5],'');
  }
});
test('Elf HST-Mosaike, Nullwerte und F467M-Kontrast bleiben voneinander getrennt',()=>{
  const bytes=gunzipSync(readFileSync(new URL('../assets/hubble.bin',import.meta.url)));
  assert.equal(bytes.length,N*11);assert.equal(maps.length,11);assert.equal(W,720);assert.equal(H,360);
  assert.equal(maps[6].width,7031);assert.equal(maps[6].contrast,-16.6);
  assert.equal(maps[6].west,346.7);assert.equal(maps[10].caption,'Kein Nachweis');
  for(const map of maps){
    assert.ok(map.file.endsWith('.fits'));
    assert.equal(gridValue(bytes,map.i,13,7),gridValue(bytes,map.i,373,7));
    assert.ok(bytes.subarray(map.i*N,map.i*N+N).some(v=>v>128));
  }
  const sample=new Uint8Array(N);
  assert.equal(gridValue(sample,0,0,-90),null);
  sample[0]=128;assert.equal(gridValue(sample,0,0,-90),0);
  sample[0]=8;assert.equal(gridValue(sample,0,0,-90),-.1);
  const [,fields,data]=csvVortex();assert.equal(data.length,11);assert.ok(data.every(r=>r.length===fields.length));
});
test('Flug, Maßstab, Wind und Fehlwerte in englischer Sprache',()=>{
  const terms={'Wind vor Ort':'Local wind','Vergleichen':'Compare',
    'Künstlicher Horizont':'Artificial horizon','Maße anzeigen':'Show measurements',
    '12,2° N · 80,2° W':'12.2° N · 80.2° W','2.000 km':'2,000 km','0,2 bar':'0.2 bar','00:03:00':'00:03:00'};
  for(const [de,en] of Object.entries(terms))assert.equal(english(de),en);
});
