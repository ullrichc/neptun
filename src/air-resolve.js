import * as T from 'three';
import shader from './resolve.glsl';
import {advectClouds,modulo} from './physics.js';
import {CLOUDS} from './cloud-profile.js';
import {cloudLevels} from './clouds/model.js';
import {CloudPacing} from './cloud-pacing.js';
const vertexShader='varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }';
function surface(){
  return new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
}
function screen(uniforms,fragmentShader){
  const scene=new T.Scene();
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false}));
  mesh.frustumCulled=false;scene.add(mesh);return scene;
}

function relativeShift(out,prev,point,pressure){
  // Motion vectors belong to the immediately preceding frame only.
  // They never determine the position or density of a new cloud.
  out.set(0,0,0);
  if(prev&&point){
    advectClouds(out,prev,point,pressure);
    out.y-=prev.h;
  }
  return out;
}
// Reproject optical-depth-weighted cloud distances rather than blending
// frames in screen space. Suppress stale history on fast pans and time jumps.
export class AirResolve{
  constructor(composite=null,resolved=null){
    this.hazeTop=cloudLevels(CLOUDS).hazeTop;
    this.color=surface();this.old=surface();this.current=surface();
    this.pacing=new CloudPacing();this.reset();
    this.previousPose=new T.Quaternion();
    this.oldPoint=null;
    this.oldSun=new T.Vector3();this.oldHere=new T.Vector3();this.oldTone=new T.Vector3();
    this.temp=new T.Matrix4();this.q=new T.Quaternion();
    this.u={nowMap:{value:this.color.texture},historyMap:{value:this.old.texture},size:{value:new T.Vector2()},
      lens:{value:new T.Vector2()},principal:{value:new T.Vector2()},
      lastLens:{value:new T.Vector2()},lastPrincipal:{value:new T.Vector2()},
      viewToLocal:{value:new T.Matrix3()},localToPrevious:{value:new T.Matrix3()},
      highShift:{value:new T.Vector3()},lowShift:{value:new T.Vector3()},alt:{value:0},useHistory:{value:0}};
    this.resolve=screen(this.u,shader);
    this.result=resolved??{value:null};
    this.show=composite??screen({resolved:this.result},'varying vec2 uv0; uniform sampler2D resolved; void main(){gl_FragColor=vec4(texture2D(resolved,uv0).rgb,1.);}');
  }
  reset(){this.last=null;this.oldPoint=null;this.restingAt=null;this.refined=false;this.wasLocal=false;this.row=0;this.pacing.rest()}
  draw(view,scene,sky,camera){
    const u=this.u,r=view.renderer,pixelRatio=r.getPixelRatio();
    const W=r.domElement.width,H=r.domElement.height;
    this.pacing.select(view.quality);
    if(this.last===scene)this.pacing.sample(view.cloudInterval,W*H);
    else this.pacing.rest();
    const point=view.cloudPoint,old=this.oldPoint;
    const hs=relativeShift(u.highShift.value,old,point,CLOUDS.icePressure);
    const ls=relativeShift(u.lowShift.value,old,point,CLOUDS.deckPressure);
    const dt=old&&point?point.t-old.t:Infinity;
    const lonChange=old&&point?Math.abs(modulo(point.lon-old.lon+180,360)-180):180;
    const dist=Math.max(hs.length(),ls.length());
    const motion=Math.max(0,1.0-dist/2.5);
    const use=this.last===scene&&Math.abs(dt)<2&&lonChange<1&&this.old.width===W&&this.old.height===H&&
      this.lastLight===sky.lampPower.value&&this.previousQuality===view.quality&&
      this.lastMode===sky.mode?.value&&this.lastGrid===sky.showGrid?.value;
    u.principal.value.copy(sky.center.value);
    if(typeof sky.lens.value==='number')u.lens.value.set(view.aspect*sky.lens.value,sky.lens.value);
    else u.lens.value.copy(view.lens);
    // A real pause in the atlas is different from the first frame after a
    // resize, a test snapshot, a comparison or an interrupted animation.
    const local=sky===view.u&&sky.heat.value<=.02;
    const stable=local&&this.wasLocal&&use&&dt===0&&view.cloudInterval===0&&dist<1e-9&&
      camera.equals(this.previousPose)&&u.principal.value.equals(u.lastPrincipal.value)&&
      u.lens.value.equals(u.lastLens.value)&&this.oldHere.equals(sky.here.value)&&
      this.oldSun.equals(sky.sun.value)&&this.oldTone.equals(sky.colorTune.value)&&
      u.alt.value===sky.height.value&&this.lastArchive===sky.archiveMode?.value;
    // Refine one settled Auto view. Preserve the flight budget and fixed
    // material coordinates. Never seed a moving frame with the still image.
    const pause=Number.isFinite(view.stillTime);
    if(!stable||!pause)this.restingAt=null;
    if(stable&&pause&&this.restingAt===null)this.restingAt=view.stillTime;
    const refine=stable&&pause&&view.quality==='auto'&&view.stillTime-this.restingAt>=.25;
    if(stable&&(!refine||this.refined)){
      // Below the haze the cloud pass fills the entire screen. There are
      // no stars or moons to composite here. Leave the canvas untouched.
      if(pause&&sky.height.value<=Math.min(this.hazeTop,50))return false;
      r.clear?.();r.render(this.show,view.skyCam);return;
    }
    const afterStill=this.refined||this.row>0;
    this.refined=false;
    if(!refine)this.row=0;
    this.lastGrid=sky.showGrid?.value;this.lastMode=sky.mode?.value;
    this.wasLocal=local;this.previousQuality=view.quality;
    this.lastArchive=sky.archiveMode?.value;
    if(local){
      this.oldHere.copy(sky.here.value);this.oldSun.copy(sky.sun.value);
      this.oldTone.copy(sky.colorTune.value);
    }
    const budget=this.pacing.pixels;
    // In a pause use the full canvas. The automatic preset already
    // limits this to about 3.1 MP. Complete one strip at a time so that
    // turning the camera can cancel the still without a long GPU stall.
    const pixels=refine?Infinity:budget;
    const k=Math.min(pixelRatio,Math.sqrt(pixels/(view.w*view.h)));
    const W0=Math.max(2,Math.floor(k*view.w)),H0=Math.max(2,Math.floor(k*view.h));
    // Keep the frame buffer allocated. A fractional ray grid shrinks
    // continuously as the full-resolution orbital projection takes over.
    // The guard covers the reconstruction kernel at the upper/right edge.
    const density=refine||view.quality==='high'?1:1-.59*T.MathUtils.smoothstep(sky.height.value,103,248);
    const w=Math.max(2,W0*density),h=Math.max(2,H0*density);
    const x=Math.min(W0,Math.ceil(w)+3),y=Math.min(H0,Math.ceil(h)+3);
    u.size.value.set(w,h);
    if(refine)sky.fidelity.value=1;
    u.alt.value=sky.height.value;
    u.viewToLocal.value.setFromMatrix4(this.temp.makeRotationFromQuaternion(camera));
    u.localToPrevious.value.setFromMatrix4(this.temp.makeRotationFromQuaternion(this.q.copy(this.previousPose).invert()));
    // When the user edits a paused view, render the change completely
    // before holding it. Never freeze a blend with the previous settings.
    const accumulate=use&&!afterStill&&view.cloudInterval>0&&dt>=0&&camera.angleTo(this.previousPose)<.24;
    u.useHistory.value=accumulate?.84*motion:0;
    // A subpixel pitch change moves a grazing ray by tens of kilometres.
    // Keep pixel centres fixed even while clouds move. Integrate the pixel
    // cone in the volume and reproject actual motion into the history.
    sky.rayPitch.value=u.lens.value.y/h;
    view.cloudCache?.draw(view,refine);
    this.color.setSize(W0,H0);
    this.color.viewport.set(0,0,x,y);
    const rows=refine?Math.min(y-this.row,Math.max(1,Math.ceil(.68*budget/x))):y;
    this.color.scissorTest=refine&&rows<y;
    this.color.scissor.set(0,this.row,x,rows);
    sky.rayScale.value.set(x/w,y/h);
    this.current.setSize(W,H);
    u.historyMap.value=this.old.texture;r.setRenderTarget(this.color);
    r.render(scene,view.skyCam);
    if(refine){
      this.row+=rows;
      if(this.row<y){
        // Keep the last complete frame on screen until all rows match.
        r.setRenderTarget(null);
        if(sky.height.value<=Math.min(this.hazeTop,50))return false;
        r.clear?.();r.render(this.show,view.skyCam);return;
      }
      this.row=0;this.refined=true;
    }
    r.setRenderTarget(this.current);r.render(this.resolve,view.skyCam);
    r.setRenderTarget(null);this.result.value=this.current.texture;r.clear?.();r.render(this.show,view.skyCam);
    [this.current,this.old]=[this.old,this.current];
    u.lastLens.value.copy(u.lens.value);u.lastPrincipal.value.copy(u.principal.value);
    this.oldPoint=point&&{...point};this.previousPose.copy(camera);
    this.last=scene;this.lastLight=sky.lampPower.value;
  }
}
