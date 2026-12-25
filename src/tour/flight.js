import {R,RAD,clamp,mix,atmosphere,geo,weather,SUN} from '../physics.js';
import {defaultAltitude} from '../atlas-camera.js';
import {tritonFrame} from '../moons.js';
import {CLOUDS} from '../cloud-profile.js';
import {sampleInterior,depthAtPressure} from '../interior.js';
import {currentStop,ROUTE} from '../tour.js';

const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
export const AIR_LEVELS=[CLOUDS.flightHeight,CLOUDS.iceHeight,0,-45.22,-72.7];
export const RADIATION={neptune:2.7,uranus:1.15};
export const staticPictures=['twins','seasons','heat','solar','magnetism','capture'];
export const scripted=['distances','motion','spot','altitude','descent','plumes','drift','moons','core','colour','voyager','layers'];

// Reserve a rectangle for projected bodies, labels and diagrams. The text
// sheet shares these dimensions with CSS instead of hiding part of the view.
export function tourLayout(w,h,folded=false){
  const portrait=w<740&&h>540||w/h<1.09;
  const short=h<570;
  const edge=portrait?12:clamp(w*.029,14,68);
  const bar=portrait?54:short?52:clamp(h*.085,64,88);
  const side=Math.round(portrait?w-2*edge:Math.min(Math.max(345,w*.342),570,w*.464));
  const split=Math.round(portrait?Math.max(h*.474,Math.min(.522*h,315),bar+170):h);
  const left=portrait||folded?edge:side+edge*1.72;
  const top=bar+(short?5:12);
  const floor=portrait&&!folded?split:h-(folded?54:8);
  const width=w-left-edge,height=Math.max(80,floor-top-(portrait?52:short?49:78));
  const cx=(left+.5*width)/w,cy=(top+.5*height)/h;
  const radius=Math.max(28,Math.min(width*.433,height*.465));
  return {w,h,cx,cy,radius,portrait,short,guide:{left,top,width,height,edge,bar,side,split,floor}};
}

export function enterScene(a,step){
  const c=a.cam;
  const t=a.trail={elapsed:0,manual:false,photo:false,earth:false,wind:675};
  const id=step.id;
  // Set the lamp once on entry or replay. It can be switched off mid-descent.
  a.tune.lamp=id==='descent';
  a.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(step.scene==='air'||step.scene==='drift'){
    a.rate=1;
    if(id==='clouds'){
      c.setHeight(CLOUDS.flightHeight+6,true);
      c.pitch=-.71;
    }
    if(id==='layers'){
      // Approach along the illuminated tops. Even the tallest ice lobes
      // end below flightHeight. Lower passes would look into dense fog.
      c.setHeight(CLOUDS.flightHeight+6,true);c.pitch=-.36;
      if(a.reduced)t.elapsed=12;
      t.photo=a.reduced;
    }
    if(id==='drift'){
      c.frame='planet';c.driftKm=0;
      const speed=weather(c.lat,c.lon,atmosphere(c.h).p,a.time).speed*3.6;
      t.wind=Math.round(speed/5)*5;
    }
  }
  switch(id){
    case 'distances':case 'discovery':case 'sun':
      a.planet=id==='discovery'?7:3;
      a.mapTilt=0;a.rate=1;
      break;
    case 'spin':
      a.grid=true;a.rate=2400;
      break;
    case 'motion':case 'altitude':
      c.at(geo(SUN,a.time).lon+(id==='motion'?55:77),CLOUDS.flightLatitude,20000+CLOUDS.iceHeight,a.time);
      c.heading=-3.94;a.rate=1;
      break;
    case 'spot':
      c.frame='planet';a.rate=30;a.tune.mode=0;
      break;
    case 'voyager':
      t.photo=a.reduced;
      break;
    case 'ice':case 'core':
      setCore(a,'N124');
      if(id==='ice')a.diamondSample=sampleInterior('N1',depthAtPressure('N1',25));
      break;
    case 'rings':
      a.ring=4;a.rate=120;
      break;
    case 'moons':
      a.moon=7;a.group=1;c.orbit('orbits',1);a.rate=3600;
      break;
    case 'plumes':
      c.orbit('moon',7);c.southPole=true;a.rate=1;
      t.photo=a.reduced;
      break;
    case 'horizon':{
      const at=a.sky.moons[7];
      const {x,y}=tritonFrame(at,a.sky.moonAt(7,a.time+30).sub(a.sky.moonAt(7,a.time-30)));
      c.orbit('moon',7);c.onTriton=true;c.horizonX=SUN.dot(x);c.horizonY=SUN.dot(y);a.rate=30;
      break;
    }
  }
  if(a.reduced){
    if(id==='motion'||id==='altitude')t.elapsed=20;
    if(id==='spot')t.elapsed=8;
    if(id==='drift')c.frame='wind';
    a.pause=true;
  }
  evolveScene(a,0);
}

export function setCore(a,model){
  a.model=model;
  a.depth=R*.87;
  a.sample=sampleInterior(model,a.depth);
}
export const APPROACH_SECONDS=16;
export function approachHeight(from,to,t){
  return Math.exp(mix(Math.log(from),Math.log(to),ease(t)));
}
export function descentHeight(seconds){
  // Linger briefly at the levels compared in the text, without jumps.
  const part=clamp(seconds/6,0,4);
  const i=Math.min(3,Math.floor(part));
  return mix(AIR_LEVELS[i],AIR_LEVELS[i+1],ease((part-i-.12)/.86));
}
export function coversScene(a){
  const step=currentStop(a);
  return Boolean(step&&(staticPictures.includes(step.id)||(a.extra?a.extraPhoto:a.trail?.photo)));
}
export function guideFrozen(a){
  return !!(a.tourPanel||a.extra||a.trail?.earth||coversScene(a));
}
export function evolveScene(a,dt){
  const trace=a.trail,step=currentStop(a);
  if(!trace||!step||a.extra||trace.manual)return;
  const c=a.cam,id=step.id,t=trace.elapsed+=dt;
  if(id==='distances')a.mapZoom=a.reduced?1:1+3.1*(1-ease(t/3.5));
  if(id==='motion'){
    // Follow the same parcel horizontally at the model's methane cloud
    // level. The camera height is independent of the cloud's height.
    const follow=Math.min(dt,Math.max(0,APPROACH_SECONDS-(t-dt)));
    if(follow>0){
      const lat=c.lat,p=atmosphere(CLOUDS.iceHeight).p;
      const v=weather(lat,c.lon,p,a.time).east;
      c.az+=follow*a.rate*v/((R+CLOUDS.iceHeight)*1000*Math.cos(lat*RAD)*RAD);
    }
    c.setHeight(CLOUDS.iceHeight+approachHeight(20000,20,t/APPROACH_SECONDS),true);
    c.pitch=-c.horizonAngle;
  }else if(id==='altitude'){
    c.setHeight(approachHeight(12500,CLOUDS.flightHeight,t/13),true);
  }else if(id==='layers'){
    const u=ease(t/12);
    c.setHeight(CLOUDS.flightHeight+mix(6,.65,u),true);
    c.pitch=mix(-.36,-.09,u);
  }else if(id==='descent'){
    c.setHeight(descentHeight(t),true);
    c.pitch=-.17;
  }else if(id==='spot'){
    const from=defaultAltitude(a.layout);
    c.setHeight(approachHeight(from,Math.max(23500,from*.53),t/5),true);
  }else if(id==='drift'&&t>=6){
    c.frame='wind';
  }else if(id==='core'&&t>=10&&a.model!=='N3'){
    setCore(a,'N3');return true;
  }else if(id==='moons'){
    c.zoom=Math.exp(-c.zoomRange*(1-ease((t-4)/8)));
  }else if(id==='plumes'){
    c.zoom=a.reduced?1:1+ease(t/8)*.58;
  }else if(id==='colour'&&dt>0){
    const mode=t>5&&t<12?0:1;
    if(a.tune.mode!==mode){a.tune.mode=mode;return true}
  }
  if((id==='plumes'||id==='voyager')&&!trace.photo&&t>=(id==='plumes'?9:4)){
    trace.photo=true;return true;
  }
  if(id==='spot'&&t>=6&&!trace.earth){
    trace.earth=true;return true;
  }
  if(id==='drift'&&t>=6&&t-dt<6)return true;
  return false;
}

// Reframe the *same* captured view and ruler when a phone is rotated, or
// the reading sheet closes. The outline retains its physical displacement.
export function placeComparison(a,initial=false){
  const v=a.compare,{guide,w,h,cx,cy,radius}=a.layout;
  const spot=ROUTE[a.stop]?.id==='spot';
  const imageRadius=radius*(spot?1.64:1);
  const old=v.pose;
  const lens=old.lens.clone();
  const tangent=Math.sqrt(old.r.lengthSq()-R*R);
  lens.y=R*h/(tangent*imageRadius);lens.x=lens.y*w/h;
  const center=old.center.clone().set(cx,1-cy);
  v.resizeSection({...old,lens,center});
  v.guide=guide;v.lang=a.tourLang;
  if(initial)v.pin.set(cx,cy+(spot?.29*radius/h:0));
}
