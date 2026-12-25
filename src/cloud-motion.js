// The generated tiles use the same positions and horizontal scale as the
// physical field. No normalised image coordinates are baked into the shader.
import {R,RAD,OMEGA,modulo} from './constants.js';
import {STORMS,stormLon,jet,surfaceRadius} from './physics.js';

import {CLOUDS,STORM_RECTS} from './cloud-profile.js';
import {setCloudPhase} from './clouds/model.js';

export const MAP_WIDTH=6144, MAP_HEIGHT=MAP_WIDTH/2, ATLAS_SIZE=2048;
export const DAY=2*Math.PI/Math.abs(OMEGA), RING_LENGTH=2*Math.PI*R*1000;
if(STORM_RECTS.length!==STORMS.length)throw Error('Missing storm atlas region');
export const STORM_TILES=STORMS.map((s,i)=>{
  const [x,y,w,h]=STORM_RECTS[i];
  const ax=s.a*1000/(RING_LENGTH*Math.cos(s.lat*RAD)),ay=s.b*1000/RING_LENGTH;
  const u=(.5+s.lon/360)*MAP_WIDTH,v=(.5-s.lat/180)*MAP_HEIGHT;
  const left=Math.round(u-w/2),top=Math.round(v-h/2);
  return {x,y,w,h,ax,ay,left,top,
    sample:[x+(u-left),y+(v-top),MAP_WIDTH*ax,MAP_WIDTH*ay].map(n=>n/ATLAS_SIZE)};
});
export function cloudSpeed(lat,p){
  const a=lat*RAD;
  const parallel=surfaceRadius(Math.sin(a))*Math.max(1e-6,Math.cos(a));
  return jet(lat,p)/(2*Math.PI*1000*parallel);
}
export function longitudeAt(origin,lat,p,elapsed){
  return modulo(origin+cloudSpeed(lat,p)*360*elapsed+180,360)-180;
}
// Backward trajectory of an elliptical anticyclone. Its orientation
// follows both hemisphere and the sign of the planet's spin.
export function vortexPhase(s,elapsed){
  return Math.sign(OMEGA*s.lat)*s.peak*elapsed/(s.a*1000);
}
export function setStormUniforms(uniforms,time){
  for(const [j,s] of STORMS.entries()){
    const item=STORM_TILES[j];
    uniforms.tiles.value[j].set(.5+stormLon(s,time)/360,.5-s.lat/180,item.ax,item.ay*2);
    const peak=vortexPhase(s,1)*s.a*1000*Math.exp(.5);
    uniforms.eddies.value[j].set(s.a,s.b,peak,vortexPhase(s,time));
  }
  setCloudPhase(uniforms,time,R,CLOUDS.waveRate);
}
