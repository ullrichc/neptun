import * as T from 'three';
import {opticalMaps} from './optics.js';
import geometry from './geometry.glsl';
import field from './field.glsl';
import orbit from './orbit.glsl';
import volume from './volume.glsl';
import {cloudConstants,CHART_HALF_KM,cloudLevels} from './model.js';

const common=`
  precision highp float;
  varying vec2 uv0;
  uniform vec3 eye,front,east,zenith,sun,here,flow;
  uniform vec3 chartX,chartZ,chartX2,chartZ2;
  uniform float chartBlend;
  uniform vec2 lens,center;
  uniform float height,rotation,archiveMode,lampPower,mode;
  uniform float windBands[46];
  uniform sampler2D weather,grain,vortices;
  const float PI=3.14159265359;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
`;
const cacheShader=`
  layout(location = 1) out vec4 windSample;
  void main(){
    float u=uv0.x*3.;
    int i=min(2,int(u));
    float size=c_chartHalf[i];
    bool north=uv0.y<.5;
    vec2 grid=fract(vec2(u,uv0.y*2.))*2.-1.;
    vec2 q=grid*(size/R);
    vec3 axisX=north?chartX:chartX2,axisZ=north?chartZ:chartZ2;
    vec3 n=here*sqrt(max(0.,1.-dot(q,q)))+axisX*q.x+axisZ*q.y;
    float km=4.*size*abs(dFdy(uv0.y));
    vec4 drift;
    gl_FragColor=weatherColumn(n,km,true,drift);
    windSample=packDrift(drift);
  }
`;
export function skyProgram(source,profile){
  return source.replace('/*CLOUD_CONSTANTS*/',cloudConstants(profile))
    .replace('/*CLOUD_GEOMETRY*/',geometry).replace('/*CLOUD_FIELD*/',field)
    .replace('/*CLOUD_ORBIT*/',orbit);
}
export function volumeProgram(profile){
  return common+cloudConstants(profile)+geometry+field+volume;
}
// Three nested orthographic views of the same continuous field. The cache
// is a performance optimisation: its origin never enters the cloud function.
// Both the reference deck and elevated ice are identified by their radial
// direction, not by an offset on a plane tangent to the camera.
export class WeatherCache{
  constructor(profile,uniforms,quad,vertexShader){
    const {zonal,ice}=opticalMaps(profile.visible);
    uniforms.iceFrame={value:0};
    uniforms.waveLongitude={value:0};
    uniforms.bandReflectance={value:zonal};
    uniforms.iceTracers={value:ice};
    this.output=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,stencilBuffer:false,
      magFilter:T.LinearFilter,minFilter:T.LinearFilter,generateMipmaps:false});
    this.scene=new T.Scene();
    const mesh=new T.Mesh(quad,new T.ShaderMaterial({uniforms,vertexShader,
      fragmentShader:common+cloudConstants(profile)+geometry+field+cacheShader,
      depthWrite:false,depthTest:false}));
    mesh.frustumCulled=false;this.scene.add(mesh);
    this.levels=cloudLevels(profile);
    this.lastUp=new T.Vector3();
    uniforms.weatherCache.value=this.output.textures[0];
    uniforms.stormFlow.value=this.output.textures[1];
    this.lastTime=null;
  }
  draw(view,refine=false){
    const u=view.u,n=u.here.value;
    const size=refine||view.quality==='high'?384:view.quality==='low'?144:224;
    // From inside the volume the longest ray is 416 km. The third
    // tile only receives samples from a very oblique solar projection.
    const solar=u.sun.value.dot(n);
    const wide=this.levels.hazeTop>44||u.height.value>this.levels.hazeTop||(solar>-.04&&solar<.28);
    if(this.lastWide===wide&&this.lastTime===view.modelTime&&this.lastMode===u.archiveMode.value&&this.output.height===size*2&&
      n.distanceToSquared(this.lastUp)<1e-24)return;
    // Each hemisphere has its own nonsingular chart. Blend a narrow belt
    // around the equator. Only draw both rows inside this overlap.
    const blend=T.MathUtils.smoothstep(-n.y,-.038,.038);
    u.chartBlend.value=blend;
    const basis=(s,x,z)=>{
      const a=-1/(s+n.y),b=n.x*n.z*a;
      x.set(1+s*n.x*n.x*a,-s*n.x,s*b);
      z.set(b,-n.z,s+n.z*n.z*a);
    };
    if(blend<1)basis(1,u.chartX.value,u.chartZ.value);
    else basis(-1,u.chartX.value,u.chartZ.value);
    if(blend>0)basis(-1,u.chartX2.value,u.chartZ2.value);
    else basis(1,u.chartX2.value,u.chartZ2.value);
    this.output.setSize(size*CHART_HALF_KM.length,size*2);
    this.output.scissorTest=true;
    this.output.scissor.set(0,blend===1?size:0,wide?this.output.width:2*size,blend>0&&blend<1?2*size:size);
    view.renderer.setRenderTarget(this.output);
    view.renderer.render(this.scene,view.skyCam);
    this.lastWide=wide;
    this.lastUp.copy(n);this.lastTime=view.modelTime;this.lastMode=u.archiveMode.value;
  }
}
