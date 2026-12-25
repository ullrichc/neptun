import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ALMA,validLatitude,retrieval,makeColumn,baseline} from '../src/thermal.js';
import {altAtPressure,atmosphere} from '../src/physics.js';
const near=(x,y,d=.000001)=>assert.ok(Math.abs(x-y)<d,`${x} ≠ ${y} (±${d})`);
test('Figur 6. Alle 143 Messpunkte erhalten ihre Temperatur und Unsicherheit',()=>{
 let count=0;
 for(const [j,l] of ALMA.levels.entries())for(const [m,c] of l.entries()){
  assert.equal(c.length,13);
  for(const [i,[T,low,high]] of c.entries()){
   assert.ok(T>=low&&T<=high);
   const latitude=ALMA.lat[i],p=ALMA.p[j];
   assert.equal(retrieval(latitude,j,m),T);
   near(retrieval(latitude,j,m,1),low);near(retrieval(latitude,j,m,2),high);
   const column=makeColumn(latitude,m);
   near(atmosphere(altAtPressure(p,column),column).T,T);
   near(altAtPressure(1,column),0);
   near(atmosphere(0,column).T,m?baseline(1):retrieval(latitude,5));
   for(let k=1;k<column.length;k++)assert.ok(column[k][0]>column[k-1][0]);
   count++;
  }
 }
 assert.equal(count,143);near(retrieval(-80,4),45.1);near(retrieval(-80,4,1),48.3);
 assert.equal(retrieval(-80,5,1),null);assert.equal(retrieval(74,5),null);
 assert.ok(!validLatitude(53.01));assert.throws(()=>makeColumn(63),RangeError);
});
test('Bei 80° S zeigen die beiden ALMA-Profile andere Druckhöhen als Voyager 2',()=>{
 const target=altAtPressure(.1);
 for(const method of [0,1]){
  const column=makeColumn(-80,method);
  assert.ok(atmosphere(target,column).p<.09);
  assert.ok(altAtPressure(.1,column)<target);
  near(altAtPressure(1,column),0);
 }
});
