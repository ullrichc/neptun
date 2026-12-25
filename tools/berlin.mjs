// Natural Earth Admin 1, 1:10m. https://www.naturalearthdata.com/
import {writeFile} from 'node:fs/promises';
const response=await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson');
if(!response.ok)throw Error(response.statusText);
const source=await response.json();
const berlin=source.features.find(f=>f.properties.iso_3166_2==='DE-BE');
if(!berlin)throw Error('Missing Berlin');
const {type,coordinates}=berlin.geometry;
const rings=(type==='Polygon'?[coordinates]:coordinates).map(([p])=>p.map(([x,y])=>[+x.toFixed(5),+y.toFixed(5)]));
if(rings.flat().length<15)throw Error('Berlin polygon too small');
console.log(berlin.properties.name,rings.length,rings[0].length);
await writeFile('assets/berlin.json',JSON.stringify(rings));
