// Public domain. Natural Earth 1:110m admin 0, country polygons.
import {readFile,writeFile} from 'node:fs/promises';
const source=process.argv[2] ? JSON.parse(await readFile(process.argv[2],'utf8')) :
  await (await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson')).json();
const map=[];
for(const f of source.features){
  const key=f.properties.CONTINENT==='Africa'?'af':f.properties.NAME==='Germany'?'de':f.properties.CONTINENT==='Europe'?'eu':'';
  const geometry=f.geometry;
  const ps=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  for(const [p] of ps){
    const coords=p.map(([x,y])=>[Math.round(x*100)/100,Math.round(y*100)/100]);
    if(coords.length<3)continue;
    map.push([key,coords]);
  }
}
// A more detailed local layer for the true-scale outline of Europe.
const detail=process.argv[3] ? JSON.parse(await readFile(process.argv[3],'utf8')) :
  await (await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson')).json();
function clip(nodes,i,edge,sign){
  if(!nodes.length)return nodes;
  const inside=p=>sign*(p[i]-edge)>=0;
  let a=nodes.at(-1),result=[];
  for(const b of nodes){
    if(inside(a)!==inside(b)){
      const k=(edge-a[i])/(b[i]-a[i]);
      result.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);
    }
    if(inside(b))result.push(b);a=b;
  }
  return result;
}
const europe=[];
for(const f of detail.features){
  const de=f.properties.NAME==='Germany';
  const {type,coordinates}=f.geometry;
  for(let [points] of (type==='Polygon'?[coordinates]:coordinates)){
    if(!points.some(([x,y])=>x>-33&&x<54&&y>25&&y<74))continue;
    for(const bounds of [[0,-33,1],[0,54,-1],[1,25,1],[1,74,-1]])points=clip(points,...bounds);
    if(points.length<4)continue;
    const ring=points.map(([x,y])=>[Math.round(x*100)/100,Math.round(y*100)/100]);
    europe.push([de?'de':'eu',ring]);
  }
}
await writeFile('assets/earth.json',JSON.stringify(map.filter(([key])=>key!=='de').concat(europe.filter(([key])=>key==='de'))));
