import {CLOUDS} from './cloud-profile.js';
import {CLOUD_LIMIT} from './clouds/model.js';
import {Vector2,Vector3 as V,Quaternion as Q,Matrix4} from 'three';
import {R,RAD,OMEGA,NORTH,clamp,mix,modulo} from './constants.js';
import {place,surfaceRadius} from './physics.js';
import {moons,tritonFrame} from './moons.js';
import {ringPoint} from './rings.js';
import {eclipticPole,skyBodies,PLUTO} from './ephemeris.js';
import {driftAlongWind} from './wind-drift.js';

const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const spin=(axis,r)=>new Q().setFromAxisAngle(axis,r);
const look=(r,p,up=NORTH)=>new Q().setFromRotationMatrix(new Matrix4().lookAt(r,p,up));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export function composition(w,h,clean=false){
  const portrait=w<740&&h>540||w/h<1.09;
  const short=h<570;
  const pad=short?58:h<820?75:89;
  const cy=clean?.5:portrait?clamp(.34-.045*(w/h-.55),.283,.36):.495;
  const cx=clean||portrait?.5:w<740?.707:clamp(.615+(1.68-w/h)*.035,.575,.664);
  const rad=clean?Math.min(.45*h,.45*w):portrait?Math.min(.4*w,h*cy-(w<570?117:132),h*.222):
    Math.min((h-2*pad)*.463,w*(1-cx)-63,w*(cx-.296));
  return {w,h,cx,cy,radius:Math.max(rad,50),portrait,short};
}
export function cameraDistance(radius,f,px,h){
  return radius*Math.hypot(1,h/(2*f*px));
}
const low=-85,upper=165000000;
const delta=(a,b)=>modulo(b-a+180,360)-180;
export const cloudHeight=CLOUDS.flightHeight;
// A logarithmic camera track covers the full system without stepping
// through the thin ice layer on a single wheel notch.
const stops=[...new Set([-85,-50,0,CLOUDS.iceHeight,cloudHeight,74,160,CLOUD_LIMIT,1400,4400,14000,44000,140000,440000,1400000,4400000,14000000,44000000,upper])].sort((a,b)=>a-b);
function track(h){
  let j=0;
  while(j<stops.length-2&&h>stops[j+1])j++;
  return j+Math.log((h+111)/(stops[j]+111))/Math.log((stops[j+1]+111)/(stops[j]+111));
}
function altitudeAt(z){
  const i=Math.min(stops.length-2,Math.floor(z));
  return Math.exp(mix(Math.log(stops[i]+111),Math.log(stops[i+1]+111),z-i))-111;
}
export const zoomHeight=(h,k)=>clamp(altitudeAt(clamp(track(h)-Math.log(k),0,stops.length-1)),low,upper);
export const nearClouds=h=>h<CLOUD_LIMIT;
const fov=.51;
export function defaultAltitude(layout){
  return cameraDistance(R,fov,layout.radius,layout.h)-surfaceRadius(Math.sin(-11*RAD));
}
const orbitSpan=[141000,401000,77000000];
const orbitLens=.131;
// One step out from the sunward view fits the entire group, including Pluto.
export const skyOverviewZoom=1/1.53;
const sunwardBodies=skyBodies.filter(i=>i!==PLUTO);
const logBlend=(d,lo,hi)=>ease(Math.log(d/lo)/Math.log(hi/lo));

export class AtlasCamera{
  constructor(layout){
    this.r=new V();this.q=new Q();
    this.mount={center:new Vector2(),lens:new Vector2(),zoom:1};
    this.zoomFactor=x=>x;
    this.layout=layout;
    this.home();
  }
  home(){
    this.driftKm=0;
    this.nextZoom=null;this.moonGroup=-1;
    this.onTriton=false;this.southPole=false;
    this.scene='planet';this.frame='space';this.paired=false;this.az=-5;this.lat=-11;
    this.heading=-1.02;this.pitch=0;this.roll=0;this.turn=0;
    this.setHeight(defaultAltitude(this.layout),true);
    this.fitted=true;this.focus=null;this.pivot=null;this.id=null;this.zoom=1;
  }
  at(lon,lat,h,t,snap=true){
    this.scene='planet';this.frame='planet';this.time=t;this.pivot=null;
    const az=lon+OMEGA*t/RAD;
    this.focus=snap?null:{az,lat};
    if(snap){this.az=az;this.lat=lat}
    this.setHeight(h,snap);this.pitch=this.roll=this.turn=0;
  }
  setHeight(h,snap=false){
    this.dest=clamp(h,low,upper);
    if(snap)this.h=this.dest;
    this.fitted=false;
  }
  get air(){return this.scene==='planet'&&nearClouds(this.h)}
  get lon(){return modulo(this.az-this.time*OMEGA/RAD+180,360)-180}
  orbit(scene,id=1,paired=false){
    this.onTriton=false;this.southPole=false;
    this.paired=paired&&scene==='moon'&&id===7;this.track=null;
    this.nextZoom=null;this.moonGroup=scene==='orbits'?id:-1;
    this.scene=scene;this.id=id;this.frame='space';this.pivot=null;
    this.zoom=1;this.pitch=this.turn=this.roll=0;this.focus=null;
    this.az=scene==='rings'?-4:-31;this.lat=scene==='rings'?-28:-56;
    if(scene==='hubble'){this.az=0;this.lat=9}
    else if(this.paired)this.az=this.lat=0;
    else if(scene==='moon'){this.az=19;this.lat=id===7?-41:-20}
  }
  get lunar(){return this.scene==='orbits'||this.scene==='moon'}
  get zoomRange(){return this.scene==='moon'?4.25:this.id===2?0:2.55}
  allMoons(){
    if(!this.lunar)return;
    this.nextZoom=null;this.zoom=Math.exp(-this.zoomRange);
    this.pitch=this.turn=this.roll=0;
  }
  approach(factor,animate=false){
    if(this.scene==='planet'){
      this.setHeight(zoomHeight(this.dest,factor));
      if(this.dest<1500&&this.h>=1500)this.frame='planet';
      this.focus=null;
    }else if(this.lunar){
      const target=clamp((this.nextZoom??this.zoom)*factor,Math.exp(-this.zoomRange),this.scene==='moon'?2.4:10);
      if(animate)this.nextZoom=target;
      else{this.zoom=target;this.nextZoom=null}
    }else this.zoom=clamp(this.zoom*factor,.48,this.scene==='sky'?50:this.scene==='hubble'?2.4:10);
  }
  drag(dx,dy,rotate=false){
    const {w,h,radius}=this.layout;
    this.focus=null;
    if(rotate||this.scene==='sky'||this.scene==='arcs'){
      const k=this.mount.lens.y/h;
      this.turn+=dx*k;this.pitch=clamp(this.pitch+dy*k,-1.55,1.55);
    }else if(this.air){
      this.heading+=dx*this.mount.lens.y/h;
      this.pitch=clamp(this.pitch+dy*this.mount.lens.y/h,-1.27,1.68);
    }else{
      const k=this.scene==='planet'?Math.min(3,this.h/R*this.mount.lens.y)/h:1.04/radius/Math.max(this.zoom,this.lunar?1:0);
      const a=this.scene==='planet'?this.tilt:0;
      const x=dx*Math.cos(a)+dy*Math.sin(a),y=-dx*Math.sin(a)+dy*Math.cos(a);
      this.az-=x*k/RAD/Math.max(.4,Math.cos(this.lat*RAD));
      this.lat=clamp(this.lat+y*k/RAD,-89.98,89.98);
    }
  }
  screen(point){
    const local=point.clone().sub(this.r).applyQuaternion(this.q.clone().invert());
    const {w,h}=this.layout,{center,lens}=this.mount;
    return new Vector2(w*(center.x-local.x/local.z/lens.x),h*(1-center.y+local.y/local.z/lens.y));
  }
  // Solve the actual off-axis, oblate projection rather than treating a
  // screen delta as a change of longitude. This keeps small targets under
  // the cursor through changes in height, tilt and principal point.
  hold(point,x,y){
    if(this.scene!=='planet'||this.h<1150||this.h>580000||!point)return false;
    const a=this.az,b=this.lat,d=.00006;
    for(let i=0;i<8;i++){
      this.compose();
      const f=this.screen(point),ex=x-f.x,ey=y-f.y;
      if(Math.hypot(ex,ey)<.03&&this.r.clone().sub(point).dot(point)>0)return true;
      this.az+=d;this.compose();this.az-=d;
      const u=this.screen(point).sub(f).divideScalar(d);
      this.lat+=d;this.compose();this.lat-=d;
      const v=this.screen(point).sub(f).divideScalar(d);
      const det=u.x*v.y-v.x*u.y;
      if(!Number.isFinite(det)||Math.abs(det)<.00001)break;
      this.az+=clamp((v.y*ex-v.x*ey)/det,-16,16);
      this.lat=clamp(this.lat+clamp((u.x*ey-u.y*ex)/det,-12,12),-89.985,89.985);
    }
    this.az=a;this.lat=b;this.compose();return false;
  }
  pan(dx,dy){
    const h=this.h,rad=(surfaceRadius(Math.sin(this.lat*RAD))+h)*RAD;
    this.lat=clamp(this.lat+dy/rad,-89.98,89.98);
    this.az+=dx/(rad*Math.max(.01,Math.cos(this.lat*RAD)));
    this.focus=null;
  }
  step(time,advance,dt){
    this.time=time;
    const riding=this.frame==='wind'&&this.air;
    const spin=this.frame==='planet'||riding?advance*OMEGA/RAD:0;
    this.az=modulo(this.az+spin+180,360)-180;
    if(riding&&advance){
      // The spin above keeps longitude fixed. Wind moves us relative
      // to that longitude, including any local updraft or downdraft.
      const next=driftAlongWind(this,time-advance,advance,low);
      this.az=modulo(next.lon+time*OMEGA/RAD+180,360)-180;
      this.lat=next.lat;
      this.dest=clamp(this.dest+next.h-this.h,low,upper);
      this.h=next.h;this.driftKm+=next.km;
      if(next.boundary)this.frame='planet';
    }
    if(this.lunar&&this.nextZoom!==null){
      this.zoom*=Math.exp(Math.log(this.nextZoom/this.zoom)*(1-Math.exp(-dt*12)));
      if(Math.abs(Math.log(this.nextZoom/this.zoom))<.0005){this.zoom=this.nextZoom;this.nextZoom=null}
    }
    if(this.scene!=='planet')return;
    if(this.fitted)this.dest=this.h=defaultAltitude(this.layout);
    const k=1-Math.exp(-dt*11);
    if(this.focus){
      this.focus.az+=spin;
      this.az+=k*delta(this.az,this.focus.az);
      this.lat=mix(this.lat,this.focus.lat,k);
      if(Math.abs(delta(this.az,this.focus.az))+.01*Math.abs(this.lat-this.focus.lat)<.000001){
        this.az=this.focus.az;this.lat=this.focus.lat;this.focus=null;
      }
    }
    const prev=this.h;
    this.h=Math.exp(mix(Math.log(this.h+111),Math.log(this.dest+111),k))-111;
    if(Math.abs(this.h-this.dest)<.001)this.h=this.dest;
    if(this.pivot){
      const {r,x,y}=this.pivot;
      if(spin)r.applyAxisAngle(NORTH,spin*RAD);
      if(!this.hold(r,x,y)||this.h===this.dest)this.pivot=null;
    }
    if(prev>=CLOUD_LIMIT&&this.h<CLOUD_LIMIT)this.frame='planet';
    // A user looking sideways or straight down must not snap to another
    // direction when leaving the clouds. Release the offset on the return
    // to orbit, in sync with the tilt towards the horizon on descent.
    if(this.h>prev&&prev<1150&&this.h>CLOUD_LIMIT){
      const offset=h=>ease((1150-h)/(1150-CLOUD_LIMIT));
      const keep=offset(this.h)/Math.max(1.e-12,offset(prev));
      this.pitch*=keep;this.turn*=keep;this.roll*=keep;
    }
    if(!this.air&&this.frame==='wind')this.frame='planet';
  }
  get tilt(){return -.286*ease(this.h/19000)}
  get horizonAngle(){return 1.393*ease((1150-this.h)/1040)}
  level(){
    this.pitch=this.air?Math.PI/2-this.horizonAngle:0;
    this.roll=this.turn=0;
  }
  lens(cx,cy,tan){
    const {w,h}=this.layout;
    this.mount.center.set(cx,1-cy);this.mount.lens.set(tan*2*w/h,tan*2);
  }
  compose(sky){
    const {w,h,cx,cy,radius,portrait}=this.layout;
    if(this.scene==='sky')return this.sky(sky);
    if(this.scene==='moon'&&this.onTriton)return this.tritonHorizon(sky);
    if(this.scene==='moon'&&this.southPole)return this.tritonSouth(sky);
    if(this.scene==='arcs'){
      const at=ringPoint(this.time,2);
      this.r.copy(ringPoint(this.time,2+this.az+4,76400,-11700));
      this.q.copy(look(this.r,at));
      this.lens(cx,cy,.824/Math.min(1,w/h)/this.zoom);
    }else if(this.scene==='hubble'){
      this.r.copy(place(this.az,this.lat,0)).setLength(150000);
      this.q.copy(look(this.r,new V()));
      this.lens(cx,cy,h*.5*Math.tan(Math.asin(R/150000))/(radius*this.zoom));
    }else if(this.paired&&this.scene==='moon'){
      this.tritonSky(sky);
    }else if(this.scene==='moon'){
      const at=sky.moons[this.id];
      const dir=place(this.az,this.lat,0).normalize();
      const distance=cameraDistance(moons[this.id].radius,.37,radius*.928,h);
      this.r.copy(at).addScaledVector(dir,distance);
      this.q.copy(look(this.r,at));
      this.lens(cx,cy,.37/Math.max(1,this.zoom));
    }else if(this.scene==='orbits'||this.scene==='rings'){
      const rings=this.scene==='rings';
      const span=rings?66300:orbitSpan[this.id],tan=rings?.206:orbitLens;
      this.r.copy(place(this.az,this.lat,0)).setLength(cameraDistance(span,tan,radius*(rings?1.13:1.04),h));
      this.q.copy(look(this.r,new V())).multiply(spin(Z,rings?-.255:-.115));
      this.lens(cx,cy,tan/(rings?this.zoom:Math.max(1,this.zoom)));
    }else{
      this.r.copy(place(this.az,this.lat,this.h));
      const local=ease((1150-this.h)/1040);
      const near=ease((20500-this.h)/18000);
      const angle=this.horizonAngle+this.pitch;
      this.q.copy(look(this.r,new V()))
        .multiply(spin(Z,this.tilt+this.heading*local))
        .multiply(spin(X,clamp(angle,-1.55,3.126)));
      const y=portrait?.36:.5;
      const off=this.layout.guide?0:near;
      this.lens(mix(cx,portrait?.5:.535,off),mix(cy,y,off),mix(fov,portrait?.96:.61,local));
    }
    const freeLook=this.lunar?this.lunarDistance(sky):1;
    if(this.scene!=='planet')this.q.multiply(spin(X,this.pitch*freeLook));
    this.q.multiply(spin(Y,this.turn*freeLook)).multiply(spin(Z,this.roll)).normalize();
  }
  // A continuous logarithmic dolly takes even a 7 km moon out to the
  // whole system. Keep the chosen body and the close-up rig for the return.
  lunarDistance(sky){
    const fromMoon=this.scene==='moon',at=fromMoon?sky.moons[this.id]:new V();
    this.moonGroup=fromMoon?-1:this.id;
    if(this.zoom>=1)return this.scene==='orbits'&&this.id===2?ease((this.zoom-1)/.75):1;
    const {w,h,cx,cy,radius}=this.layout;
    const u=clamp(-Math.log(this.zoom)/this.zoomRange,0,1),t=ease(u);
    const wide=cameraDistance(orbitSpan[2],orbitLens,radius*1.04,h);
    const distance=Math.exp(mix(Math.log(this.r.distanceTo(at)),Math.log(wide),u));
    const {lens,center}=this.mount;
    this.lens(mix(center.x,cx,t),mix(1-center.y,cy,t),mix(lens.y*.5,orbitLens,t));
    const span=distance*lens.y*radius/h;
    if(fromMoon){
      const body=at.length(),radial=at.clone().normalize();
      const direction=Z.clone().applyQuaternion(this.q);
      // Bend the path round Neptune for a moon on its far side.
      const cosine=direction.dot(radial),minCos=-Math.sqrt(1-(1.14*R/body)**2);
      if(cosine<minCos){
        const away=direction.clone().projectOnPlane(radial);
        if(away.lengthSq()<1e-10)away.copy(Y).applyQuaternion(this.q).projectOnPlane(radial);
        away.normalize().multiplyScalar(Math.sqrt(1-minCos*minCos)).addScaledVector(radial,minCos);
        const turn=new Q().setFromUnitVectors(direction,away);
        this.q.premultiply(new Q().slerp(turn,logBlend(distance,.05*body,.39*body)));
      }
      const retreat=logBlend(distance,body*1.68,Math.min(wide,body*12));
      const orbit=look(place(this.az-36,-51+this.lat*.35,0),new V()).multiply(spin(Z,-.115));
      this.q.slerp(orbit,retreat);
      this.r.copy(at).multiplyScalar(1-retreat);
      if(span>moons[this.id].radius*16)this.moonGroup=-2;
      if(distance>=body*2.9)this.moonGroup=this.id>7?2:span>250000?1:0;
    }else{
      this.r.set(0,0,0);
      if(span>250000)this.moonGroup=1;
    }
    if(span>1400000&&(!fromMoon||distance>2.9*at.length()))this.moonGroup=2;
    this.r.addScaledVector(Z.clone().applyQuaternion(this.q),distance);
    return 1-ease((u-.35)/.65);
  }
  tritonSouth(sky){
    // Use the very same body-fixed axes as the illuminated Voyager mosaic.
    const {h,cx,cy,radius}=this.layout,at=sky.moons[7];
    const {y}=tritonFrame(at,sky.moonAt(7,sky.time+30).sub(sky.moonAt(7,sky.time-30)));
    const from=sky.planets[0].clone().sub(at).projectOnPlane(y).normalize()
      .multiplyScalar(Math.cos(43*RAD)).addScaledVector(y,-Math.sin(43*RAD));
    const distance=cameraDistance(moons[7].radius,.37,radius*.92,h);
    this.r.copy(at).addScaledVector(from,distance);
    this.q.copy(look(this.r,at,y)).multiply(spin(Y,this.turn)).multiply(spin(X,this.pitch));
    this.lens(cx,cy,.37/this.zoom);
  }
  tritonHorizon(sky){
    // Place the eye 200 m above the illuminated limb, near the edge of
    // Triton's Neptune-facing hemisphere. All distances are in km, including
    // the true distance to Neptune. Neither body gets a separate scale.
    const {h,cx,cy,radius}=this.layout,at=sky.moons[7];
    const {x,y,z}=tritonFrame(at,sky.moonAt(7,sky.time+30).sub(sky.moonAt(7,sky.time-30)));
    const normal=x.multiplyScalar(this.horizonX).addScaledVector(y,this.horizonY)
      .normalize().multiplyScalar(Math.cos(6*RAD)).addScaledVector(z,Math.sin(6*RAD));
    this.r.copy(at).addScaledVector(normal,moons[7].radius+.2);
    this.q.copy(look(this.r,new V(),normal)).multiply(spin(Y,this.turn)).multiply(spin(X,this.pitch));
    this.lens(cx,cy-.16*radius/h,h*Math.tan(Math.asin(R/this.r.length()))/(radius*.93*this.zoom));
  }
  tritonSky(sky){
    // Both discs share a camera and focal length. Solve for a sightline
    // with an angular gap from the real Horizons vector (no resizing).
    const {w,h,cx,cy,radius}=this.layout;
    const at=sky.moons[7],D=at.length(),m=moons[7],rho=12*RAD;
    const distance=m.radius/Math.sin(rho);
    const gap=6.2*RAD,delta=rho+gap+Math.asin(R/D);
    const beta=delta+Math.asin(distance/D*Math.sin(delta));
    const radial=at.clone().normalize();
    const east=new V().crossVectors(NORTH,radial).normalize();
    const north=new V().crossVectors(radial,east);
    const offset=east.multiplyScalar(-.65).addScaledVector(north,-.76).normalize();
    const out=radial.clone().multiplyScalar(Math.cos(beta)).addScaledVector(offset,Math.sin(beta));
    const toward=radial.negate().projectOnPlane(out).normalize();
    const across=out.clone().cross(toward);
    const a=39*RAD;
    const right=toward.clone().multiplyScalar(Math.cos(a)).addScaledVector(across,-Math.sin(a));
    const up=out.clone().cross(right);
    this.q.setFromRotationMatrix(new Matrix4().makeBasis(right,up,out));
    this.q.multiply(spin(Y,this.az*RAD)).multiply(spin(X,-this.lat*RAD));
    this.r.set(0,0,distance).applyQuaternion(this.q).add(at);
    const compose=1.-ease((this.zoom-1.)/.68);
    this.lens(cx-.325*radius/w*compose,cy+.22*radius/h*compose,h*Math.tan(rho)/(1.46*radius*Math.max(1,this.zoom)));
  }
  sky(sky){
    const {w,h,portrait,guide,cx,cy}=this.layout;
    const toSun=sky.planets[0].clone().normalize();
    const right=new V().crossVectors(toSun,eclipticPole).normalize();
    const up=new V().crossVectors(right,toSun).normalize();
    const bearing=i=>Math.atan2(sky.planets[i].dot(right),sky.planets[i].dot(toSun));
    const bearings=sunwardBodies.map(bearing);
    const lo=Math.min(...bearings),hi=Math.max(...bearings);
    const span=guide?guide.width*.83/w:portrait?.815:w<740?.446:w<910?.474:.516;
    const fit=width=>Math.max(.31,Math.tan(width*.5+.09)*h/w/span);
    const tan=fit(hi-lo);
    let mid=(lo+hi)*.5,lens=tan/this.zoom;
    if(this.zoom<1){
      // Pluto can be nearly 90 degrees off the original optical axis.
      // Ease the framing toward it without changing the observer's altitude.
      const pluto=bearing(PLUTO),left=Math.min(lo,pluto),rightEdge=Math.max(hi,pluto);
      const t=ease((1-this.zoom)/(1-skyOverviewZoom));
      mid=mix(mid,(left+rightEdge)*.5,t);
      lens=mix(tan,fit(rightEdge-left),t)*Math.max(1,skyOverviewZoom/this.zoom);
    }
    const aim=toSun.clone().multiplyScalar(Math.cos(mid)).addScaledVector(right,Math.sin(mid));
    const sunY=portrait?.308:.477;
    this.lens(guide?cx:portrait?.5:w<740?.71:.618,guide?cy-.045*guide.height/h:sunY,lens);
    // Stand just above the limb at the ecliptic north tangent. The Sun and
    // all other bodies keep their actual sky directions, including Pluto.
    const depression=Math.atan(tan*(portrait?.42:.54));
    this.r.copy(up).setLength(surfaceRadius(up.y)/Math.cos(Math.min(1.13,depression)));
    // A zoomed planet stays centred when the visitor scrubs across dates.
    if(this.track!=null)aim.subVectors(sky.planets[this.track],this.r).normalize();
    this.q.copy(look(new V(),aim,up)).multiply(spin(Y,this.turn)).multiply(spin(X,this.pitch)).normalize();
  }
}
