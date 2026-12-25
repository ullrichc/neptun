import * as T from 'three';
import shell from './section.glsl';
import inside from './immersion.glsl';
import {Crystals} from './crystals.js';
import {MODELS,pickSection,profiles,sampleInterior,localDepth,pointAtDepth} from './interior.js';
import {clamp,R} from './constants.js';
import packed from '../assets/interior.bin';

const V=T.Vector3,X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const vertexShader='varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }';
function scene(uniforms,fragmentShader){
  const scene=new T.Scene();
  const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,vertexShader,fragmentShader});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  quad.frustumCulled=false;scene.add(quad);return scene;
}
function turn(q,dx,dy,roll){
  const spin=(axis,r)=>new T.Quaternion().setFromAxisAngle(axis,r);
  q.multiply(spin(Y,dx)).multiply(spin(X,dy)).multiply(spin(Z,roll)).normalize();
}
const ready=()=>profiles(packed);
export function interiorHere(id,r){
  ready();
  return sampleInterior(id,localDepth(id,r));
}

export class DeepView{
  constructor(view){
    ready();
    this.view=view;
    this.q=new T.Quaternion();this.look=new T.Quaternion();
    this.cutZoom=1;this.intoZoom=1;this.angle=0;this.reset();
    const settings={
      orientation:new T.Matrix3(),timeSec:0,lit:0,pressureK:0,heat:0,medium:1,crystals:0,quality:1,
      offset:new V(),planeSize:new T.Vector2(),principal:new T.Vector2(),breaks:new V(),strata:new T.Vector4(),cursor:1
    };
    this.u=Object.fromEntries(Object.entries(settings).map(([k,value])=>[k,{value}]));
    Object.assign(this.u,{vapor:view.u.vapor,grain:view.u.grain,weather:view.u.weather});
    this.cutaway=scene(this.u,shell);
    this.within=scene(this.u,inside);
  }
  reset(immersion=false){
    if(immersion){this.look.identity();this.intoZoom=1;return}
    this.q.setFromEuler(new T.Euler(-.116,-.317,.225,'YXZ'));this.cutZoom=1;
  }
  move(immersion,dx,dy,roll){
    if(immersion)turn(this.look,dx,dy,roll);
    else turn(this.q,-dx,-dy,roll);
  }
  zoom(immersion,k){
    if(immersion)this.intoZoom=clamp(this.intoZoom*k,.75,3.8);
    else this.cutZoom=clamp(this.cutZoom*k,.61,3.5);
  }
  orient(q){this.u.orientation.value.setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q))}
  sectionLayout(box){
    const r=Math.max(50,Math.min(box.width,box.height)*.458*this.cutZoom);
    return {r,x:box.left+box.width*.5,y:box.top+box.height*.5};
  }
  comparisonPose(s,dive,box){
    if(dive)return {...this.poseAt(s,true),bounds:s.bounds};
    const {w,h}=this.view;
    const {r,x,y}=this.sectionLayout(box);
    // The section is orthographic. One screen radius spans R kilometres.
    return {section:true,r:Z.clone().multiplyScalar(2*R).applyQuaternion(this.q),
      q:this.q.clone(),zoom:1,center:new T.Vector2(x/w,1-y/h),lens:new T.Vector2(w/r,h/r)};
  }
  drawSection(s,box,lit,dt,markDepth=true){
    const {view,u}=this;
    this.angle+=dt;
    u.timeSec.value=this.angle;
    u.lit.value=+lit;u.cursor.value=markDepth?s.x:-1;
    u.strata.value.fromArray([...MODELS[s.id].layers,0,0,0]);
    u.breaks.value.fromArray([...s.bounds,-1,-1]);
    this.orient(this.q);
    this.layout=this.sectionLayout(box);
    const {r,x,y}=this.layout;
    u.planeSize.value.set(view.w/r,view.h/r);
    u.principal.value.set(x/view.w,1-y/view.h);
    view.drawSky(this.cutaway,false);
  }
  pick(x,y){return pickSection(this.layout,this.q,x,y)}
  setEntry(surface,down,pose){
    this.surface=surface;this.down=down;
    this.principal=pose?.center.clone()??new T.Vector2(.5,.5);
    this.reset(true);
    if(pose){
      this.look.copy(down).invert().multiply(pose.q);
      this.intoZoom=1.55/pose.lens.y;
    }
  }
  poseAt(s,dive){
    const lens=dive?1.55/this.intoZoom:1.55;
    const q=this.down.clone();
    if(dive)q.multiply(this.look).normalize();
    return {r:pointAtDepth(s,this.surface),q,zoom:1,
      center:dive?this.principal.clone():new T.Vector2(.5,.5),
      lens:new T.Vector2(lens*this.view.aspect,lens)};
  }
  drawInside(s,lit,dt,lab=false,free=null){
    const {u,view}=this;
    const k=free?clamp(free.rate,0,3):1;
    this.angle+=dt*k;
    u.timeSec.value=this.angle;
    u.lit.value=+lit;
    u.pressureK.value=clamp(Math.log10(s.p*1.e4)/7,0,1);
    u.heat.value=s.T===null?.47:clamp((s.T-1650)/9600,0,1);
    u.medium.value=s.layer;
    u.crystals.value=+(lab&&s.p>=19&&s.p<=27&&s.T>2500);
    u.quality.value=view.quality==='low'?0:view.quality==='high'?1:.52;
    const pose=free?{q:view.rot,r:view.pos,lens:view.lens,center:view.center}:this.poseAt(s,true);
    u.principal.value.copy(pose.center);
    u.planeSize.value.copy(pose.lens);
    this.orient(pose.q);
    // Material coordinates are illustrative. No known optical mean free path
    // at this scale. This camera shows textures, not optically clear cavities.
    u.offset.value.copy(pose.r).multiplyScalar(.0027);
    view.drawInterior(this.within,dt);
    if(u.crystals.value&&lit){
      this.crystals??=new Crystals();
      this.crystals.draw(view.renderer,this.look,u.planeSize.value,this.angle);
    }
  }
}
