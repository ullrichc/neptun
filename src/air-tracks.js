// Virtual wind markers. A local box of tracers at the observer's pressure
// plus a reference sheet attached to the same material coordinates as the
// volumetric cloud deck. Positions are in the rotating east/up/south frame.
import {Vector3 as V} from 'three';
import {OMEGA,RAD,clamp,geo,atmosphere,weather,advectClouds,surfaceRadius} from './physics.js';
import {CLOUDS} from './cloud-profile.js';
import {localCamera} from './local.js';
export {inAir} from './wind-drift.js';

const wrap=(x,L)=>x-L*Math.round(x/L);
export function movingAir(g,pressure,frame){
  const w=weather(g.lat,g.lon,pressure,g.t);
  const a=g.lat*RAD;
  const spin=frame==='space'?OMEGA*(surfaceRadius(Math.sin(a))+g.h)*Math.cos(a):0;
  const rel=new V(w.east*.001+spin,w.vertical*.001,-w.north*.001);
  return {rel,w};
}
const seeds=(()=>{
  let seed=34182;
  const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296-.5;
  return Array.from({length:520},()=>[rand(),rand(),rand()]);
})();
export class AirTracks{
  constructor(pos,time){
    this.local=true;
    this.from={...geo(pos,time),t:time};
    this.prime=this.from.lon;
    this.offset=new V();this.sheet=new V();this.lat=this.from.lat;
    this.time=this.epoch=time;
    this.move(pos,time,'planet');
  }
  move(pos,time,frame){
    const g={...geo(pos,time),t:time},h=g.h;
    const pressure=atmosphere(h).p;
    const upper=h>19;
    const p=upper?CLOUDS.icePressure:CLOUDS.deckPressure,deck=upper?CLOUDS.iceHeight:0;
    this.primary=movingAir(g,pressure,frame);
    this.secondary=movingAir({...g,h:deck},p,frame);
    this.secondary.rel.y=0;
    const dt=time-this.from.t;
    // The local markers are a sampling volume with one representative
    // wind, not natural dust. Horizontal cloud markers follow the shader.
    const vertical=.5*(this.prevVy??this.primary.rel.y)+.5*this.primary.rel.y;
    this.prevVy=this.primary.rel.y;
    if(frame==='wind'){
      // Relative arrows: the air at the camera is at rest. The cloud
      // deck follows its own horizontal flow at its own pressure.
      this.secondary.rel.sub(this.primary.rel);
      this.primary.rel.set(0,0,0);
    }
    const y=this.offset.y+h-this.from.h-dt*vertical;
    advectClouds(this.offset,this.from,g,pressure);this.offset.y=y;
    if(this.deck!==deck)this.sheet.set(0,h,0);
    else advectClouds(this.sheet,this.from,g,p);
    const suggested=Math.max(80,Math.abs(h-deck)*5.8);
    if(!this.sheetScale||suggested<this.sheetScale*.55||suggested>this.sheetScale*1.5)this.sheetScale=suggested;
    this.showLocal=h<99;
    this.showDeck=h> -22&&Math.abs(h-deck)>3.5;
    this.deck=deck;this.from=g;this.time=time;
  }
  draw(c,view){
    const inv=localCamera(view.pos,view.rot).invert();
    const w=view.w,h=view.h,lens=h/view.lens.y;
    const cx=w*view.center.x,cy=h*(1-view.center.y);
    const d=new V(),v=new V();
    c.save();c.lineCap='round';c.lineJoin='round';
    const layer=(local,flow,offset,color)=>{
      const dh=this.deck-this.from.h;
      const scale=local?88:this.sheetScale;
      const stationary=flow.rel.length()<.0005;
      // The tip is the advected parcel. Clip the tail length for legibility.
      v.copy(flow.rel).applyQuaternion(inv);
      const count=local?395:138;
      for(let i=0;i<count;i++){
        const [u,a,b]=seeds[i];
        d.set(wrap(u*scale-offset.x,scale),local?wrap(a*scale-offset.y,scale):dh,wrap(b*scale-offset.z,scale));
        const norm=d.length()/scale;
        if(norm>.497||norm<.051)continue;
        d.applyQuaternion(inv);
        const z=-d.z;
        if(z<=.005)continue;
        const k=lens/z,x=cx+d.x*k,y=cy-d.y*k;
        if(x< -22||y< -22||x>w+22||y>h+22)continue;
        const clear=clamp((Math.hypot((x-cx)*1.58,y-cy)-62)/40,0,1);
        const edge=clamp(Math.min((y-70)/25,(h-86-y)/30),0,1);
        const fade=clear*edge*clamp(Math.min((.497-norm)*13,(norm-.051)*14),0,1);
        if(fade<.03)continue;
        c.globalAlpha=fade*(local?.93:.83);
        // A tracer moving with the camera has a position but no arrow
        // direction. The same dot starts moving when drift is switched off.
        if(stationary){
          c.beginPath();c.arc(x,y,2.1,0,Math.PI*2);
          c.strokeStyle='#04142fa8';c.lineWidth=2;c.stroke();
          c.fillStyle=color;c.fill();continue;
        }
        const a1=k*(v.x+d.x*v.z/z),a2=-k*(v.y+d.y*v.z/z);
        const speed=Math.hypot(a1,a2);
        if(speed<.009)continue;
        const dx=a1/speed,dy=a2/speed,length=clamp(speed*4,9,36);
        c.beginPath();c.moveTo(x-length*dx,y-length*dy);c.lineTo(x,y);
        c.moveTo(x-4*dx+2.7*dy,y-4*dy-2.7*dx);c.lineTo(x,y);
        c.lineTo(x-4*dx-2.7*dy,y-4*dy+2.7*dx);
        c.strokeStyle='#04142fa8';c.lineWidth=3.6;c.stroke();
        c.strokeStyle=color;c.lineWidth=1.65;c.stroke();
      }
    };
    if(this.showDeck)layer(false,this.secondary,this.sheet,'#ffc471');
    if(this.showLocal)layer(true,this.primary,this.offset,'#79fff0');
    c.restore();
  }
}
