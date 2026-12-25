import {Vector3 as V} from 'three';
import {R,POLAR,GM,J2,J4,RREF,OMEGA,HOME,RAD,DEG,clamp,mix,modulo} from './constants.js';
import {addTides,moons,moonPosition,moonVelocity,triton} from './moons.js';
import {TRITON} from './triton-transfer.js';
export * from './constants.js';
const Q=.5*J2*RREF**2,F=-.375*J4*RREF**4;
const G0=9.80665;
const ISP=900, WET=5000, DRY=2900;
export const CAPACITY=G0*ISP*Math.log(WET/DRY)/1000;

// Hydrostatic profile [km, bar, K, g/mol]. Voyager temperatures in the
// middle range. Extensions in the thermosphere and below 6.27 bar are models.
export const PROFILE=[
  [-128.9,30,211,2.68],[-106.1,20,188,2.68],[-72.7,10,154.3,2.68],
  [-53.6,6.26792,135,2.68],[-45.3,5.01187,127.2,2.68],[-29.7,3.16228,110.4,2.68],
  [-16.4,1.99526,94.4,2.68],[-10.5,1.58489,85.8,2.66],[-5,1.25893,77.9,2.63],
  [0,1,72,2.6],[4.7,.79433,66.4,2.53],[13.6,.50119,58.8,2.43],
  [21.8,.31623,54.3,2.4],[29.7,.19953,52.3,2.38],[37.4,.12589,51.7,2.38],
  [41.2,.1,51.8,2.38],[52.9,.05012,54.1,2.38],[69.9,.01995,60.4,2.38],
  [84.4,.01,69.7,2.38],[101.9,.00501,87.4,2.38],[115.9,.00316,100.4,2.38],
  [131.6,.002,112.3,2.38],[158.2,.001,123.9,2.38],[201.6,.00035,130.6,2.38],
  [257.9,1e-4,145,2.38],[367.6,1e-5,145,2.38],[482.6,1e-6,156,2.38],
  [620.9,1e-7,200,2.35],[794.6,1e-8,232,2.28],[1005.7,1e-9,268,2.2],
  [1262.9,1e-10,311,2.14],[1575,1e-11,360,2.1],[1926.3,1e-12,360,2.05],
  [2294.8,1e-13,360,2.02],[2677,1e-14,360,2.02],[3070.9,1e-15,360,2.02],[3477,1e-16,360,2.02]
];
// Approximate readings from Figure 2 of NASA Neptune-GRAM 2026 at 2°
// intervals, mirrored at the equator. Round to 5 m/s, zero at the pole.
// The same samples drive the shader, the flight and both experiments.
export const WIND_1_BAR=[
  -405,-405,-400,-395,-390,-380,-370,-360,-345,-335,-320,-300,-285,-265,-245,-225,
  -205,-190,-170,-150,-130,-110,-95,-75,-60,-40,-20,0,30,55,90,120,155,190,220,
   245,265,270,260,235,200,155,100,45,10,0
];
export function wind(lat) {
  const x=clamp(Math.abs(lat),0,90)*.5;
  const i=Math.min(44,Math.floor(x));
  return mix(WIND_1_BAR[i],WIND_1_BAR[i+1],x-i);
}
export function atmosphere(h,column=PROFILE){
  if(h>column[column.length-1][0] || h < column[0][0])return {p:0,T:null,rho:0,sound:0,M:null};
  let l=0,r=column.length-1;
  while(r>l+1){
    const c=(l+r)>>1;
    if(column[c][0]<h)l=c; else r=c;
  }
  const a=column[l],b=column[r],k=(h-a[0])/(b[0]-a[0]);
  const p=a[1]*(b[1]/a[1])**k,T=mix(a[2],b[2],k),M=mix(a[3],b[3],k);
  const rho=p*1e5*M/(8314.462618*T);
  return {p,T,M,rho,sound:Math.sqrt(1.4*p*1e5/rho)};
}
export function altAtPressure(p,column=PROFILE){
  let i=1;
  p=clamp(p,1e-16,30);
  while(column[i][1]>p)i++;
  const a=column[i-1],b=column[i];
  return mix(a[0],b[0],Math.log(p/a[1])/Math.log(b[1]/a[1]));
}
export function surfaceRadius(y){
  return 1/Math.sqrt((1-y*y)/R**2+(y/POLAR)**2);
}
export function altitude(r){
  const len=r.length();
  return len - surfaceRadius(r.y/(len||1));
}
export function geo(r,t){
  const d=r.length();
  return {lat:Math.asin(clamp(r.y/(d||1),-1,1))*DEG,
    lon:modulo((Math.atan2(r.x,r.z)-OMEGA*t)*DEG+180,360)-180,
    h:altitude(r)};
}
export function place(lon,lat,h,t=0){
  const a=lon*RAD+OMEGA*t,b=lat*RAD;
  return new V(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
    .multiplyScalar(surfaceRadius(Math.sin(b))+h);
}

// Tangent displacement in km for motion compensation between two frames.
// The 3D weather itself is sampled in planet coordinates at absolute time.
export function advectClouds(origin,from,to,pressure){
  const dt=to.t-from.t;
  const lat=(to.lat+from.lat)/2,h=(to.h+from.h)/2;
  const dl=modulo(to.lon-from.lon+180,360)-180;
  const slope=lat*RAD,radial=surfaceRadius(Math.sin(slope))+h;
  const flow=weather(lat,from.lon+.5*dl,pressure??atmosphere(h).p,from.t+.5*dt);
  origin.x+=dl*RAD*radial*Math.cos(slope)-.001*dt*flow.east;
  origin.y=to.h;
  origin.z+=-(to.lat-from.lat)*RAD*radial+.001*dt*flow.north;
  return origin;
}
export function gravity(r,out=new V()){
  const d2=r.lengthSq();
  if(d2<1.e-6)return out.set(0,0,0);
  const w=3*Q/d2,s=r.y*r.y/d2,b=F/(d2*d2);
  const k=1+w*(1-5*s)+b*(105*s*s-70*s+5);
  const ky=k+2*w+b*(20-140*s/3);
  return out.set(r.x*k,r.y*ky,r.z*k).multiplyScalar(-GM/(d2*Math.sqrt(d2)));
}
export function potential(r){
  const d=r.length(),s=(r.y/d)**2;
  return -GM/d*(1+Q/d**2*(1-3*s)+F/d**4*(1-10*s+35*s*s/3));
}
export const circular=d=>Math.sqrt(GM/d*(1+3*Q/d**2+5*F/d**4));
export const RATE=circular(HOME)/HOME;
export const initialPosition=t=>new V(Math.sin(RATE*t),0,Math.cos(RATE*t)).multiplyScalar(HOME);
export const initialVelocity=t=>new V(Math.cos(RATE*t),0,-Math.sin(RATE*t)).multiplyScalar(circular(HOME));
// Synthetic weather patterns inspired by historical observations. All winds
// in m/s relative to the 16.11 h reference rotation. Pattern drift is NOT a
// second wind. The longitudes set the scenario, not an actual observation.
export const STORMS=[
  {id:'south',title:'Dunkler Wirbel',short:'Südwirbel',lat:-19.35,lon:-12,drift:-308,a:7650,b:3250,peak:35,
    blurb:'Vorbild ist der Große Dunkle Fleck von 1989. Seine dunklen Teilchen liegen vermutlich mehrere Bar tief. Helle Methaneiswolken begleiten den Wirbel.'},
  {id:'north',title:'Nördlicher Wirbel',short:'Nordwirbel',lat:15.53,lon:24,drift:-346.7,a:3515.5,b:1883.5,peak:20,
    blurb:'Als Vorbild dient NDS-2018 im Dezember 2020. Hubble maß die Bewegung des Flecks. Wie schnell sich das Gas darin dreht, lässt sich bisher nur modellieren.'},
  {id:'equator',title:'Heller Äquatorsturm',short:'Äquator',lat:0,lon:101.15,drift:-237.4,a:4250,b:4250,peak:0,
    blurb:'Dieser helle Wolkenkomplex ähnelt dem Äquatorsturm von 2017. Im Modell bremsen lokale Aufwinde den Abstieg. Ein dunkler Wirbel ist hier nicht belegt.'}
];
export function stormLon(s,t){
  return modulo(s.lon+s.drift*t*DEG/(1000*R*Math.cos(s.lat*RAD))+180,360)-180;
}
export function jet(lat,p){
  const u=wind(lat);
  return Math.sign(u)*Math.max(0,Math.abs(u)-200*clamp(1-p,0,1));
}
export function weather(lat,lon,p,t=0,kind='storm'){
  const zonal=kind==='calm'?0:jet(lat,p);
  let e=0,n=0,w=0,storm=null,scale=0;
  if(kind==='storm'&&p>1e-9){
    for(const s of STORMS){
      const y=(lat-s.lat)*RAD*R;
      if(Math.abs(y)>3*s.b)continue;
      const x=(modulo(lon-stormLon(s,t)+180,360)-180)*RAD*R*Math.cos(s.lat*RAD);
      const X=x/s.a,Y=y/s.b,d2=X*X+Y*Y;
      if(d2>=9)continue;
      const den=Math.exp(-.5*d2);
      const core=Math.exp(-.5*Math.log(p/10)**2);
      const high=Math.exp(-.5*(Math.log(p/.48)/1.04)**2);
      // Elliptical stream function. Analytically non-divergent in a tangent
      // plane. Anticyclonic sense reverses at the equator.
      const amp=Math.sign(s.lat)*s.peak*den*Math.exp(.5)*core;
      e+=amp*Y;n-=amp*X*s.b/s.a;
      // Unresolved convection and gusts. Deterministic phase, continuous
      // at all positions and times. These amplitudes are model parameters.
      const zone=s.peak?Math.exp(-((Math.sqrt(d2)-.97)**2)/.26):den;
      const f=zone*(high+.22*core);
      const pulse=Math.sin(.011*x-.017*y+t*.0061)+.52*Math.cos(.034*x+.021*y-t*.035);
      const cross=Math.sin(.021*x+.038*y-t*.0087)+.39*Math.cos(.054*x-.08*y+t*.021);
      e+=f*(7*pulse+3*cross);n+=f*(6*cross-3*pulse);
      w+=f*(s.peak?2+4*pulse:7.8+3.9*pulse)-core*den*1.6;
      if(den>scale&&d2<2.8){storm=s;scale=den}
    }
  }
  return {zonal,east:zonal+e,north:n,vertical:w,extra:e,storm,scale,speed:Math.hypot(zonal+e,n,w)};
}
const northAir=new V(),eastAir=new V(),upAir=new V();
export function windVector(r,t=0,kind='storm',p=atmosphere(altitude(r)).p,out=new V()){
  const d=r.length(),latitude=Math.asin(clamp(r.y/d,-1,1))*DEG;
  const lon=(Math.atan2(r.x,r.z)-OMEGA*t)*DEG;
  const flow=weather(latitude,lon,p,t,kind);
  eastAir.set(r.z,0,-r.x).normalize();
  upAir.copy(r).multiplyScalar(1/d);
  northAir.crossVectors(upAir,eastAir);
  return out.set(r.z*OMEGA,0,-r.x*OMEGA)
      .addScaledVector(eastAir,.001*flow.east)
      .addScaledVector(northAir,.001*flow.north)
      .addScaledVector(upAir,.001*flow.vertical);
}

// Carroll & Brandis (2022), H2/He stagnation-point convective fit, MW/m².
// Below 7 km/s match the fit to a cubic tail. No radiative heating.
export function convective(rho,v,Rn=.4) {
  if(!rho || v<=0)return 0;
  const u=Math.max(7000,v),x=u/45000;
  return 74.954*(x*x-.1237*x)*Rn**(-.019)*
    Math.max(.2,-.2*Math.log10(rho))**(-.0309)*Math.sqrt(.94*rho*u*u/(101325*Rn))*(v/u)**3;
}

export const ROUTES={
  orbit:{rp:R+2000,radial:0},
  pass:{rp:R+800,radial:-1.85},
  triton:{moon:true}
};
export function injection(id){
  if(id==='triton')return TRITON;
  if(id==='manual')return {along:0,radial:0,dv:0};
  const {rp,radial}=ROUTES[id];
  const U=d=>-GM/d*(1+Q/d**2+F/d**4);
  // Energy + angular momentum conserved in the equatorial J2 + J4 potential.
  const vt=Math.sqrt((2*(U(HOME)-U(rp))+radial**2)/((HOME/rp)**2-1));
  const along=vt-circular(HOME);
  const second=id==='orbit'?vt*HOME/rp-circular(rp):0;
  return {along,radial,second,dv:Math.hypot(along,radial)+second};
}
export function instruments(r,v,t=0,kind='storm',column=PROFILE){
  const pos=geo(r,t),atm=atmosphere(pos.h,column);
  const air=windVector(r,t,kind,atm.p),rel=v.clone().sub(air),u=rel.length()*1000;
  const q=.5*atm.rho*u*u;
  return {...atm,h:pos.h,g:gravity(r).length()*1000,speed:v.length(),radial:v.dot(r)/r.length(),
     relative:u,mach:atm.sound?u/atm.sound:0,q,drag:q/220,load:q/220/G0,
     heat:convective(atm.rho,u),wind:wind(pos.lat),flow:weather(pos.lat,pos.lon,atm.p,t,kind)};
}

// Inertial step with a constant applied thrust vector. Drag is recomputed at
// all four RK stages, including the altitude, density and rotation of the gas.
const ve=new V();
function acceleration(p,v,force,beta,out,time,kind,tides,column){
  gravity(p,out);
  if(tides)addTides(p,time,out);
  if(p.lengthSq()<(R+3477)**2){
    const a=atmosphere(altitude(p),column);
    if(a.rho>0){
      windVector(p,time,kind,a.p,ve).negate().add(v);
      out.addScaledVector(ve,-.5*a.rho*ve.length()*1000/beta);
    }
  }
  if(force)out.add(force);
  return out;
}
const a1=new V(),a2=new V(),a3=new V(),a4=new V(),p0=new V(),v2=new V(),v3=new V(),v4=new V();
export function step(p,v,dt,force=null,beta=220,time=0,kind='storm',tides=false,column=PROFILE){
  const t=dt/2;
  acceleration(p,v,force,beta,a1,time,kind,tides,column);
  v2.copy(v).addScaledVector(a1,t);
  acceleration(p0.copy(p).addScaledVector(v,t),v2,force,beta,a2,time+t,kind,tides,column);
  v3.copy(v).addScaledVector(a2,t);
  acceleration(p0.copy(p).addScaledVector(v2,t),v3,force,beta,a3,time+t,kind,tides,column);
  v4.copy(v).addScaledVector(a3,dt);
  acceleration(p0.copy(p).addScaledVector(v3,dt),v4,force,beta,a4,time+dt,kind,tides,column);
  p.addScaledVector(v,dt/6).addScaledVector(v2,dt/3).addScaledVector(v3,dt/3).addScaledVector(v4,dt/6);
  v.addScaledVector(a1,dt/6).addScaledVector(a2,dt/3).addScaledVector(a3,dt/3).addScaledVector(a4,dt/6);
}
export function orbitalAxes(r,v){
  const up=r.clone().normalize(),normal=new V().crossVectors(r,v).normalize();
  return {up,forward:new V().crossVectors(normal,up),normal};
}
// Predict the equatorial periapsis with the J2 + J4 effective potential.
// Inclined trajectories carry an approximate two-body readout only.
function lowTurningPoint(r,v,h2,fallback){
  if(Math.abs(r.y)>1e-6||Math.abs(v.y)>1e-7)return fallback;
  const energy=potential(r)+.5*v.lengthSq();
  const max=h2/GM;
  if(max*max<=12*Q)return fallback;
  let high=(max+Math.sqrt(max*max-12*Q))*.5;
  for(let i=0;i<3;i++)high-= (high+3*Q/high+5*F/high**3-max)/(1-3*Q/high**2-15*F/high**4);
  let low=R*.2;
  const radial2=d=>2*(energy+GM/d*(1+Q/d**2+F/d**4))-h2/d**2;
  if(low>=high||radial2(low)>0)return fallback;
  if(radial2(high)<1e-12)return high-R;
  for(let i=0;i<45;i++){
    const m=(low+high)*.5;
    if(radial2(m)>0)high=m;else low=m;
  }
  return high-R;
}
export function elements(p,v){
  const h=new V().crossVectors(p,v);
  const e=new V().crossVectors(v,h).multiplyScalar(1/GM).sub(p.clone().normalize()).length();
  const a=1/(2/p.length()-v.lengthSq()/GM);
  return {e,a,low:lowTurningPoint(p,v,h.lengthSq(),h.lengthSq()/GM/(1+e)-R),high:e<1?a*(1+e)-R:Infinity,
    period:e<1?2*Math.PI*Math.sqrt(a**3/GM):Infinity,
    inc:Math.acos(clamp(h.y/(h.length()||1),-1,1))*DEG};
}
export function maxStep(h){
  return h>1800 ? 4 : h>850 ? 1.5 : h>500 ? .45 : h>320 ? .16 : h>180 ? .075 : .11;
}

// Relative position and velocity in the same inertial coordinate system.
export function encounter(r,v,t,m=triton){
  const pos=r.clone().sub(moonPosition(m,t)),vel=v.clone().sub(moonVelocity(m,t));
  const d=pos.length();
  return {d,h:d-m.radius,speed:vel.length(),rate:pos.dot(vel)/d,gravity:1000*m.gm/(d*d)};
}
const moonTest=new V();
function impacts(pos,time){
  const r=pos.length();
  if(r<47700)return null;
  for(const m of moons){
    if(Math.abs(r-m.a)>m.a*m.e+m.radius)continue;
    if(moonPosition(m,time,moonTest).distanceToSquared(pos)<=m.radius*m.radius)return m;
  }
  return null;
}

export class Flight {
  constructor(epoch=0,tides=true){
    this.tides=tides;
    this.epoch=epoch;this.elapsed=0;
    this.r=initialPosition(epoch);this.v=initialVelocity(epoch);
    this.phase='ready';this.route=null;this.pilot=false;this.dv=CAPACITY;
    this.events=[];this.history=[];this.outcome='';
    this.low=HOME-R;this.maxG=0;this.maxHeat=0;this.heatLoad=0;
    this.thrust=0;
  }
  get time(){return this.epoch+this.elapsed}
  get fuel(){return clamp(100*(DRY*Math.exp(this.dv*1000/(G0*ISP))-DRY)/(WET-DRY),0,100)}
  get reading(){return this.readingAt(0)}
  readingAt(dt){return instruments(this.r,this.v,this.time+dt)}
  launch(id,trim=true){
    if(this.phase!=='ready')return;
    if(id!=='manual'&&!Object.hasOwn(ROUTES,id))throw Error('Unbekannte Flugroute');
    let {along,radial,normal=0}=injection(id);
    if(id==='triton'){
      this.epoch=TRITON.epoch;
      this.r=initialPosition(this.time);this.v=initialVelocity(this.time);
      this.closest=Infinity;
    }
    if(trim&&(id==='orbit'||id==='pass')){
      // Differential correction at the actual launch epoch, with all tides.
      // First variation dr_peri/dv_t from the equatorial effective potential.
      const trial=new Flight(this.epoch,this.tides);
      trial.launch(id,false);trial.events=[];trial.advance(11000);
      const target=ROUTES[id].rp;
      const vt=circular(HOME)+along;
      const drdv=vt*((HOME/target)**2-1)*target/((vt*HOME/target)**2-circular(target)**2);
      along+=(target-trial.low-R)/drdv;
    }
    this.route=id;this.phase=id==='manual'?'manual':id==='triton'?'cruise':'transfer';
    this.pilot=id!=='manual';
    this.v.addScaledVector(this.r.clone().normalize(),radial)
          .addScaledVector(initialVelocity(this.time).normalize(),along);
    this.v.y+=normal;
    this.dv-=Math.hypot(along,radial,normal);
    this.history.push(this.r.clone());
    this.events.push('start');
  }
  manual(){
    if(!['transfer','circle','climb','manual','cruise','approach','near','outbound'].includes(this.phase))return false;
    this.pilot=false;this.phase='manual';return true;
  }
  advance(s,input=null){
    if(this.phase==='ready'){
      this.epoch+=s;
      this.r=initialPosition(this.time); this.v=initialVelocity(this.time); return;
    }
    const before=this.elapsed;
    while(s>1e-8&&this.phase!=='end'){
      const h=altitude(this.r);
      let dt=Math.min(s,maxStep(h));
      let force=null;
      this.thrust=0;
      if(input && this.phase==='manual' && this.dv>1e-9){
        const b=orbitalAxes(this.r,this.v);
        const dir=b.forward.multiplyScalar(input.along||0)
            .addScaledVector(b.up,input.up||0).addScaledVector(b.normal,input.normal||0);
        const magnitude=Math.min(1,dir.length())*(input.fine?.001:.012);
        if(magnitude>0){
          this.thrust=Math.min(magnitude,this.dv/dt);
          force=dir.normalize().multiplyScalar(this.thrust);
          this.dv=Math.max(0,this.dv-this.thrust*dt);
          if(this.dv<=1e-9)this.events.push('empty');
        }
      }
      const toward=this.r.dot(this.v)<0;
      const oldR=this.r.clone(),oldV=this.v.clone();
      step(this.r,this.v,dt,force,220,this.time,'storm',this.tides);
      // Locate changes of flight regime inside a step, independent of the frame rate.
      const turn=toward&&this.r.dot(this.v)>=0&&this.phase==='transfer';
      const flyby=this.phase==='near'&&encounter(this.r,this.v,this.time+dt).rate>=0;
      if(turn||flyby){
        let a=0,b=dt;
        for(let i=0;i<24;i++){
          const m=(a+b)*.5;
          step(this.r.copy(oldR),this.v.copy(oldV),m,force,220,this.time,'storm',this.tides);
          const over=turn?this.r.dot(this.v)>=0:encounter(this.r,this.v,this.time+m).rate>=0;
          if(over)b=m;else a=m;
        }
        dt=b;
        step(this.r.copy(oldR),this.v.copy(oldV),dt,force,220,this.time,'storm',this.tides);
      }
      this.elapsed+=dt;s-=dt;
      const now=altitude(this.r);
      this.low=Math.min(now,this.low);
      if(this.elapsed>=this.nextLog){
        this.history.push(this.r.clone());this.nextLog=this.elapsed+(this.route==='triton'?70:24);
        if(this.history.length>2100)this.history.shift();
      }
      if(this.route==='triton'&&this.pilot){
        const m=encounter(this.r,this.v,this.time);
        this.closest=Math.min(this.closest,m.h);
        if(this.phase==='cruise'&&m.d<=45000){
          this.phase='approach';this.events.push('approach');
        }else if(this.phase==='approach'&&m.d<=10000){
          this.phase='near';this.events.push('near');
        }else if(flyby){
          this.phase='outbound';this.meeting={...m,t:this.elapsed};
          this.events.push('flyby');
        }
      }
      const hit=impacts(this.r,this.time);
      if(hit){this.hit=hit.name;this.end('impact')}
      if(turn){
        if(this.route==='orbit'){
          const {forward}=orbitalAxes(this.r,this.v);
          const target=forward.multiplyScalar(circular(this.r.length()));
          this.dv-=target.distanceTo(this.v); this.v.copy(target);
          this.phase='circle';this.events.push('orbit');
        }else{
          this.phase='climb';this.events.push('pass');
        }
      }
      if(now<1800){
        const m=this.reading;
        this.maxG=Math.max(this.maxG,m.load);
        this.maxHeat=Math.max(this.maxHeat,m.heat);
        this.heatLoad+=m.heat*dt;
        if(m.heat>1.5||m.load>6||now<0){
          this.end('lost');
        }
      }
      if(this.r.length()>2e6)this.end('range');
      // Stop an accelerated tick exactly at an event so the UI can change warp.
      if(this.events.length && this.events.at(-1)!=='start')break;
    }
    return this.elapsed-before;
  }
  end(id){this.phase='end';this.outcome=id;this.pilot=false;this.events.push(id)}
}

// Sample the orbit without mutating the live simulation. Stop at first
// periapsis, then sample the departure or one orbit.
export function plan(id,epoch=0){
  const s=new Flight(epoch);
  s.launch(id);s.events=[];
  const path=[s.r.clone()];
  if(id==='triton'){
    const interval=80;
    for(let i=1;i<=1300&&!s.meeting;i++){
      const at=i*interval;
      while(s.elapsed<at-1e-6&&!s.meeting&&s.phase!=='end'){
        s.events=[];s.advance(at-s.elapsed);
      }
      path.push(s.r.clone());
      if(s.phase==='end')break;
    }
    if(!s.meeting)throw Error('Triton liegt außerhalb der geplanten Bahn.');
    const arr=s.elapsed,point=s.r.clone(),past=[point];
    s.events=[];
    for(let i=0;i<200;i++){s.advance(interval);past.push(s.r.clone())}
    return {...TRITON,path,past,arr,point,interval,epoch:s.epoch,closest:s.meeting.h};
  }
  for(let i=0;i<1450;i++){
    s.advance(12);path.push(s.r.clone());
    if(s.events.length)break;
  }
  const arr=s.elapsed,point=s.r.clone();
  const past=[];
  if(id==='pass'||id==='orbit'){
    const end=id==='orbit'?2*Math.PI*point.length()/s.v.length():arr;
    s.events=[];
    for(let i=0;i<end/24;i++){s.advance(24);past.push(s.r.clone())}
  }
  return {path,past,arr,point,epoch,...injection(id),dv:CAPACITY-s.dv,interval:12};
}
