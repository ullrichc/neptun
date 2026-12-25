import * as T from 'three';
import {arcs,arcLongitude,ringPoint} from './rings.js';
import sky from './cosmos.glsl';
import weatherMap from '../assets/weather.webp';
import vortexMap from '../assets/storms.webp';
import {localCamera,tangentFrame} from './local.js';
import {shellRange} from './pose.js';
import {AirResolve} from './air-resolve.js';
import {STORM_TILES,setStormUniforms} from './cloud-motion.js';
import {advanceExplorer,defaultFrame,setReference,localClock,flightDirection} from './observation.js';
import noiseMap from '../assets/noise.webp';
import { R,WIND_1_BAR,OMEGA,NORTH,SUN,clamp,altitude,mix,RAD,place,STORMS,stormLon,geo } from './physics.js';
import {makeTurbulence} from './turbulence.js';
import {CLOUDS} from './cloud-profile.js';
import {CLOUD_LIMIT,VOLUME_LIMIT} from './clouds/model.js';
import {WeatherCache,skyProgram,volumeProgram} from './clouds/program.js';
import { moons, moonPosition, moonWaypoint } from './moons.js';
import { Satellites } from './satellites.js';

const V=T.Vector3,Q=T.Quaternion;
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const cos=Math.cos,sin=Math.sin,PI=Math.PI;
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const spin=(axis,r)=>new Q().setFromAxisAngle(axis,r);
export const STORM=STORMS[0];
export function localFrame(r){
  const z=r.clone().normalize();
  const x=new V().crossVectors(NORTH,z);
  if(x.lengthSq()<1e-10)x.copy(X);else x.normalize();
  const y=new V().crossVectors(z,x);
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
export function attitude(r,h,tilt=true){
  const q=localFrame(r);
  const a=tilt?ease((13500-h)/10300):0;
  const pitch=clamp(Math.asin(clamp(R/r.length(),0,1))-.32,0,1.26);
  return q.multiply(spin(Z,mix(-.246,-PI/2,a))).multiply(spin(X,pitch*a));
}
export function aim(pos,point){
  return new Q().setFromRotationMatrix(new T.Matrix4().lookAt(pos,point,NORTH));
}
export const DESTINATIONS={
  planet:{title:'Neptun',note:'Gesamtansicht'},
  storm:{title:'Dunkler Wirbel',note:'4.500 km Höhe'},
  air:{title:'Wolkendecke',note:'80 km Höhe'},
  clouds:{title:'Wolkenflug',note:'42,7 km · Sonnenseite'},
  pole:{title:'Südpol',note:'3.500 km Höhe'},
  rings:{title:'Adams-Ring',note:'Drei Ringbögen · Webb 2022'}
};
export function destination(id,t){
  const planet=new V();
  let r,q,speed=1200;
  if(id==='storm'){
    r=place(stormLon(STORM,t),STORM.lat,4500,t);
    q=localFrame(r); speed=340;
  }else if(id==='pole'){
    r=place(12,-83,3500,t);q=attitude(r,3500);speed=240;
  }else if(id==='air'){
    r=place(38,7,80,t);q=attitude(r,80);speed=3;
  }else if(id==='clouds'){
    // A repeatable day-side sightline, 12.2 degrees north. Local tilt
    // puts the high methane clouds between the observer and the horizon.
    r=place(5-t*OMEGA/RAD,12.2,42.70,t);
    q=localFrame(r).multiply(spin(Z,-.32)).multiply(spin(X,1.191)).multiply(spin(Z,.071));
    speed=.5;
  }else if(id==='rings'){
    r=ringPoint(t,2,76400,13200);q=aim(r,ringPoint(t,2));speed=700;
  }else if(id.startsWith('m:')){
    const m=moons[Number(id.slice(2))];
    r=moonWaypoint(m,t);
    q=aim(r,moonPosition(m,t));speed=m.radius*.23;
  }else{
    r=place(14,11,22000,t);q=aim(r,planet);
  }
  return {r,q,speed};
}

export class Explorer{
  constructor(pos,q,time=0,anchor=null){
    this.r=pos.clone();this.q=q.clone();this.speed=1200;
    this.travel=0;this.speedNow=0;this.dir=new V();
    this.time=this.epoch=time;this.anchor=anchor;this.tracks=null;this.grid=false;
    setReference(this,defaultFrame(anchor,this.r));
    this.rate=anchor||altitude(this.r)<CLOUD_LIMIT?1:localClock(this);
  }
  jump(id,t){
    const dest=destination(id,t);
    this.time=t;this.anchor=id;this.mount=null;this.payload=null;this.prime=null;
    this.r.copy(dest.r);this.q.copy(dest.q);this.speed=dest.speed;
    this.grid=false;this.tracks=null;
    setReference(this,defaultFrame(id,this.r));
    this.rate=id==='clouds'?20:id==='rings'?120:id.startsWith('m:')||altitude(this.r)<CLOUD_LIMIT?1:localClock(this);
  }
  zoomFactor(zoom){return zoom/this.mount.zoom}
  turn(dx,dy,roll=0){
    this.q.multiply(spin(Y,dx)).multiply(spin(X,dy)).multiply(spin(Z,roll)).normalize();
  }
  move(dt,keys,elapsed=dt){
    advanceExplorer(this,elapsed);
    const dir=flightDirection(this,keys).multiplyScalar(this.speed*(keys.boost?5:keys.fine?.075:1));
    this.dir.lerp(dir,1-Math.exp(-dt*17));
    if(this.dir.length()<this.speed*.0004)this.dir.set(0,0,0);
    this.r.addScaledVector(this.dir,dt);this.speedNow=this.dir.length();
    this.travel+=dt*this.speedNow;
  }
  stop(){this.dir.set(0,0,0);this.speedNow=0}
}

export class View {
  constructor(canvas){
    this.canvas=canvas;
    this.rotation=new Q();this.pos=new V();this.rot=new Q();
    this.center=new T.Vector2(.61,.52);this.lens=new T.Vector2();
    this.fov=93;this.zoom=1;this.camOffset=1;
    this.rx=0;this.ry=0;
    this.screen=new T.PerspectiveCamera(93,1,.04,30000);
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.autoClear=false;
    this.ready=false;
    const loader=new T.TextureLoader();
    const tex=url=>{
      const t=loader.load(url,()=>{this.loaded++;
        // A paused or restored camera may have rendered before the three
        // physical maps arrived. Never keep that provisional frame.
        this.cloudCache.lastTime=null;
        this.airResolve.reset();
        if(this.loaded===3)this.ready=true},undefined,()=>{
        this.assetError='Der Browser konnte die Wolkentextur nicht lesen. Lade die Seite bitte neu.';
      });
      t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
    };
    this.loaded=0;
    const u={
      lens:this.lens,center:this.center,arcCenter:0,stellarAtlas:0,
      ringArcs:arcs.map(a=>new V(a.offset,a.halfWidth,a.strength)),
      eye:new V(),east:new V(),zenith:new V(),front:new V(),sun:SUN,colorTune:new V(0,1,1),here:new V(),
      weather:tex(weatherMap),grain:tex(noiseMap),clock:0,rotation:0,mode:0,heat:0,height:14500,
      archiveMap:null,archiveMode:0,cloudLevel:0,mapShift:0,
      tiles:STORM_TILES.map(()=>new T.Vector4()),atlas:STORM_TILES.map(t=>new T.Vector4(...t.sample)),
      vortices:tex(vortexMap),flow:new V(),showGrid:0,prime:0,
      windBands:new Float32Array(WIND_1_BAR),parallelView:0,lampPower:0,gust:new V(),chartX:new V(),chartZ:new V(),chartX2:new V(),chartZ2:new V(),chartBlend:0,
      waveTime:new T.Vector4(),eddies:STORM_TILES.map(()=>new T.Vector4()),
      rayScale:new T.Vector2(1,1),stormFlow:null,weatherCache:null,resolvedClouds:null,useVolume:0,vapor:makeTurbulence(),fidelity:1,rayPitch:0
    };
    this.u=Object.fromEntries(Object.entries(u).map(([k,value])=>[k,{value}]));
    const mat=new T.ShaderMaterial({
      uniforms:this.u,depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:skyProgram(sky,CLOUDS)
    });
    this.moons=new Satellites(u.grain);
    this.space=new T.Scene();this.skyCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const skyPlane=new T.Mesh(new T.PlaneGeometry(2,2),mat);skyPlane.frustumCulled=false;
    this.space.add(skyPlane);
    // Keep the 3D ray marcher out of the default (orbital) program.
    // The full shader only runs offscreen when we enter the atmosphere.
    this.atmosphere=new T.Scene();
    const airPlane=new T.Mesh(skyPlane.geometry,new T.ShaderMaterial({
      uniforms:this.u,depthTest:false,depthWrite:false,vertexShader:mat.vertexShader,
      fragmentShader:volumeProgram(CLOUDS)
    }));
    airPlane.frustumCulled=false;this.atmosphere.add(airPlane);
    // Clouds are expensive and diffuse. Sample their volume in a separate
    // pass and reconstruct before adding full-resolution meshes.
    this.fogLayer=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    this.cloudCache=new WeatherCache(CLOUDS,this.u,skyPlane.geometry,mat.vertexShader);
    this.airResolve=new AirResolve(this.space,this.u.resolvedClouds);
    canvas.addEventListener('webglcontextrestored',()=>{
      this.airResolve.reset();
      this.cloudCache.lastTime=null;
    });
    this.cloudInterval=0;
    this.interiorScale=1;this.interiorLoad=0;
    this.blend=new T.Scene();
    this.pixelStep=new T.Vector2();
    const composite=new T.Mesh(skyPlane.geometry,new T.ShaderMaterial({
      uniforms:{fogLayer:{value:this.fogLayer.texture},pixelStep:{value:this.pixelStep}},
      depthWrite:false,depthTest:false,vertexShader:mat.vertexShader,
      fragmentShader:`
        varying vec2 uv0;
        uniform sampler2D fogLayer;
        uniform vec2 pixelStep;
        void main(){
          vec2 d=pixelStep;
          vec3 a=texture2D(fogLayer,uv0).rgb;
          vec3 c=texture2D(fogLayer,uv0+d).rgb+texture2D(fogLayer,uv0-d).rgb;
          d.x=-d.x;
          c+=texture2D(fogLayer,uv0+d).rgb+texture2D(fogLayer,uv0-d).rgb;
          gl_FragColor=vec4(.22*a+.195*c,1.);
        }`
    }));
    composite.frustumCulled=false;this.blend.add(composite);
    this.pitch=0;this.yaw=0;
  }
  size(width,height,density){
    this.w=width;this.h=height;this.aspect=this.w/this.h;
    this.renderer.setPixelRatio(density);this.renderer.setSize(this.w,this.h,false);
  }
  centerCamera(){
    this.pitch=0;this.yaw=0;this.zoom=1;this.inside=false;this.levelHeading=null;
  }
  turn(dx,dy){
    this.yaw+=dx;this.pitch=clamp(this.pitch+dy,-1.55,1.55);
  }
  update({free,display,tune,elapsed,dt,compact,hidden,comparing,watch=null,time,paused=false,cloudInterval=dt*1000}){
    this.stillTime=paused&&this.ready&&!comparing&&!watch?elapsed:null;
    this.cloudInterval=this.ready&&!comparing?cloudInterval:0;
    this.quality=tune.quality;
    this.pos.copy(watch?watch.coords:free.r);
    let h=altitude(this.pos),tan=.825/this.zoom;
    this.center.set(.5,.5);
    if(watch){
      const layout=watch.layout(this.w,this.h,compact,hidden,this.zoom);
      this.rot.copy(aim(this.pos,new V()));
      this.center.set(layout.cx,1-layout.cy);tan=layout.tan;
    }else this.rot.copy(free.q);
    const parallel=comparing&&comparing.mode!=='here';
    this.u.parallelView.value=parallel?1:0;
    if(!watch&&free?.anchor==='rings'&&!free.mount){
      tan=.78/Math.min(1,this.aspect)/this.zoom;
      this.center.set(!compact&&!hidden?.611:.5,.49);
    }
    if(free?.mount&&!watch){
      tan=free.mount.lens.y*.5/free.zoomFactor(this.zoom);
      this.center.copy(free.mount.center);
    }
    if(comparing&&!parallel){
      const pose=comparing.pose;
      this.pos.copy(pose.r);this.rot.copy(pose.q);this.center.copy(pose.center);
      h=altitude(this.pos);tan=pose.lens.y*.5;
    }
    // Both the analytic ray shader and the mesh camera need the final
    // projection, including the captured optical axis and vertical FOV.
    this.lens.set(2*this.aspect*tan,2*tan);
    this.fov=2*Math.atan(tan)/RAD;
    if(parallel){
      const {cx,cy,ratio}=comparing.layout(this.w,this.h,compact);
      this.lens.set(this.aspect/ratio,1/ratio);
      this.center.set(cx,cy);
      this.pos.copy(comparing.above).multiplyScalar(R*2);this.rot.copy(aim(this.pos,new V()));h=R;
    }
    this.screen.fov=this.fov;this.screen.aspect=this.aspect;
    this.screen.setViewOffset(this.w,this.h,(.5-this.center.x)*this.w,(this.center.y-.5)*this.h,this.w,this.h);
    this.screen.quaternion.copy(this.rot);this.screen.updateMatrixWorld();
    const u=this.u;
    u.eye.value.copy(this.pos).multiplyScalar(1/R);u.height.value=h;
    u.here.value.copy(this.pos).normalize();
    u.colorTune.value.set(tune.hue*RAD,tune.saturation/100,tune.light/100);
    setStormUniforms(u,time);
    u.showGrid.value=(watch?watch.grid:free?.grid)&&!hidden&&!comparing?1:0;
    u.prime.value=(watch?.prime??free?.tracks?.prime??free?.prime??0)/360;
    u.lampPower.value=!watch&&tune.lamp?1:0;
    this.moons.place(this,time);
    u.front.value.set(0,0,-1).applyQuaternion(this.rot);
    u.east.value.copy(X).applyQuaternion(this.rot);
    u.zenith.value.copy(Y).applyQuaternion(this.rot);
    u.arcCenter.value=arcLongitude(time);
    u.clock.value=elapsed%3600;u.rotation.value=time*OMEGA%(2*PI);
    u.mode.value=display;
    u.archiveMode.value=watch?.archiveMode??0;
    u.archiveMap.value=watch?.archiveMap||u.grain.value;
    u.cloudLevel.value=watch?.cloudLevel??0;
    u.mapShift.value=watch?.mapShift??0;
    u.fidelity.value=tune.quality==='low'?0:tune.quality==='high'?1:.54;
    this.modelTime=time;
    this.cloudPoint=h<CLOUD_LIMIT?{...geo(this.pos,time),t:time}:null;
    u.heat.value=0;
  }
  warmClouds(){
    const r=this.renderer;
    if(this.triedClouds||!r.extensions.has('KHR_parallel_shader_compile'))return;
    this.triedClouds=true;
    const target=r.getRenderTarget();
    try{
      r.setRenderTarget(this.cloudCache.output);
      r.compileAsync(this.cloudCache.scene,this.skyCam).catch(()=>{});
      r.setRenderTarget(this.airResolve.color);
      r.compileAsync(this.atmosphere,this.skyCam).catch(()=>{});
      r.compileAsync(this.airResolve.resolve,this.skyCam).catch(()=>{});
      r.setRenderTarget(null);
      r.compileAsync(this.airResolve.show,this.skyCam).catch(()=>{});
    }finally{r.setRenderTarget(target)}
  }
  drawSky(scene,volume=true){
    const r=this.renderer;
    volume=volume&&this.u.height.value<VOLUME_LIMIT;
    this.inVolume=volume;
    this.u.useVolume.value=volume?1:0;
    if(!volume){this.airResolve.reset();r.clear();r.render(scene,this.skyCam);return}
    this.triedClouds=true;
    return this.airResolve.draw(this,this.atmosphere,this.u,localCamera(this.pos,this.rot));
  }
  drawInterior(scene,dt){
    const r=this.renderer;
    r.clear();this.inVolume=true;this.airResolve.reset();
    // The interior uses a different shader. Its budget must never set the
    // resolution of a subsequent flight through the clouds.
    if(this.quality==='auto'&&dt>0){
      this.interiorLoad=clamp(this.interiorLoad+(dt>.055?1:dt<.024?-.5:-.08),-34,8);
      if(this.interiorLoad>=8&&this.interiorScale>.57){
        this.interiorScale=Math.max(.57,this.interiorScale*.78);this.interiorLoad=0;
      }
      if(this.interiorLoad<=-34&&this.interiorScale<2){
        this.interiorScale=Math.min(2,this.interiorScale*1.15);this.interiorLoad=0;
      }
    }
    const budget=this.quality==='high'?1790000:this.quality==='low'?210000:585000*this.interiorScale;
    const k=Math.min(r.getPixelRatio(),Math.sqrt(budget/(this.w*this.h)));
    const w=Math.max(2,Math.floor(k*this.w)),h=Math.max(2,Math.floor(k*this.h));
    this.fogLayer.setSize(w,h);
    this.pixelStep.set(.74/w,.74/h);
    r.setRenderTarget(this.fogLayer);
    r.render(scene,this.skyCam);
    r.setRenderTarget(null);
    r.render(this.blend,this.skyCam);
  }
  draw(){
    const r=this.renderer;
    if(this.drawSky(this.space,this.u.height.value<CLOUD_LIMIT)===false)return;
    this.stars?.();
    if(this.u.parallelView.value<.5&&this.u.height.value>50)r.render(this.moons.scene,this.screen);
  }
  project(point){
    const local=point.clone().sub(this.pos).applyQuaternion(this.rot.clone().invert());
    return {x:this.w*(this.center.x-local.x/local.z/this.lens.x),
      y:this.h*(1-this.center.y+local.y/local.z/this.lens.y),front:local.z<0};
  }
  ray(x,y){
    return new V((x/this.w-this.center.x)*this.lens.x,
      (1-y/this.h-this.center.y)*this.lens.y,-1).normalize().applyQuaternion(this.rot);
  }
  moonAt(x,y){
    if(this.u.height.value<50)return;
    const ray=this.ray(x,y);
    let best=Infinity,hit=null;
    for(const obj of this.moons.bodies){
      if(!obj.mesh.visible||obj.distance>=best)continue;
      const d=obj.at.clone().sub(this.pos);
      const p=ray.dot(d);
      if(p<0)continue;
      const limit=Math.max(obj.m.radius,4*this.lens.y*obj.distance/this.h);
      if(d.addScaledVector(ray,-p).lengthSq()<=limit*limit){best=obj.distance;hit=obj.m.i}
    }
    return hit;
  }
  hit(x,y){
    // A pick follows the visible ice. Using the deeper 1-bar ellipsoid
    // displaces oblique targets by tens or even hundreds of kilometres.
    const d=this.ray(x,y);
    const near=shellRange(this.pos,d,CLOUDS.iceHeight);
    return near==null?null:this.pos.clone().addScaledVector(d,near);
  }
}
