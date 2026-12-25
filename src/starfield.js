// Bright Star Catalogue, 5th revised edition (V/50). Catalogue magnitudes
// drive a display curve. Marker widths and bloom do not encode angular size.
import * as T from 'three';
import catalog from '../assets/stars.bin';
import {fromICRF} from './ephemeris.js';
import {R,POLAR,clamp} from './constants.js';

export function makeStarfield(view){
  const scene=new T.Scene(),v=new T.Vector3(),buffer=new DataView(catalog.buffer,catalog.byteOffset,catalog.byteLength);
  const vectors=[],stars=[];
  for(let i=0;i<catalog.length;i+=10){
    const ra=buffer.getFloat32(i,true),dec=buffer.getFloat32(i+4,true);
    const mag=buffer.getInt8(i+8)*.1,bv=buffer.getInt8(i+9)*.05;
    fromICRF(v.set(Math.cos(ra)*Math.cos(dec),Math.sin(ra)*Math.cos(dec),Math.sin(dec)));
    vectors.push(v.x,v.y,v.z);
    const light=clamp(10**(.19*(3.28-mag)),.12,3);
    stars.push(light,clamp((bv+.18)/1.8,0,1));
  }
  // Seven extra points for the planets. They remain at their true bearings.
  let start=vectors.length;
  for(let j=1;j<=7;j++){
    vectors.push(0,0,0);stars.push([0,.42,.9,1.05,.48,1.05,.86,.55][j],[0,.4,.7,.08,1,.48,.72,0][j]);
  }
  const geo=new T.BufferGeometry();
  const pos=new T.Float32BufferAttribute(vectors,3);
  geo.setAttribute('position',pos);
  geo.setAttribute('photometry',new T.Float32BufferAttribute(stars,2));
  const res={value:1};
  const mat=new T.ShaderMaterial({
    uniforms:{eye:view.u.eye,density:res,height:view.u.height},
    depthTest:false,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float density,height;
      uniform vec3 eye;
      attribute vec2 photometry;
      varying vec3 tint;
      varying float pointSpan,energy;
      void main(){
        const vec3 shape=vec3(1.,${(R/POLAR).toFixed(9)},1.);
        vec3 ray=position*shape,o=eye*shape;
        float t=-dot(o,ray)/dot(ray,ray);
        float b=length(o+t*ray);
        if(t>0. && b<1.002){gl_Position=vec4(0.,0.,4.,1.);gl_PointSize=1.;return;}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position*500.,1.);
        float m=photometry.x;
        tint=mix(vec3(.64,.82,1.),vec3(1.,.945,.851),smoothstep(.0,.48,photometry.y));
        tint=mix(tint,vec3(1.,.65,.4),smoothstep(.5,1.,photometry.y)*.71);
        energy=m*(t<0.?1.:smoothstep(1.002,1.055,b))*smoothstep(88.,415.,height);
        pointSpan=7.+m*4.;
        gl_PointSize=density*pointSpan;
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float pointSpan,energy;
      void main(){
        vec2 p=(gl_PointCoord-.5)*pointSpan;
        float r=length(p);
        float core=exp(-dot(p,p)/(.48+.21*energy));
        float haze=exp(-r*1.11)*(.13+.09*energy);
        gl_FragColor=vec4(tint*(core+haze)*energy,1.);
      }`
  });
  const points=new T.Points(geo,mat);
  points.frustumCulled=false;scene.add(points);
  return ()=>{
    if(view.u.height.value<88||view.u.parallelView.value)return;
    for(let i=1;i<=7;i++){
      v.copy(view.ephemeris.planets[i]).sub(view.pos).normalize();
      v.toArray(pos.array,start+3*(i-1));
    }
    pos.clearUpdateRanges();pos.addUpdateRange(start,21);pos.needsUpdate=true;
    res.value=view.renderer.getPixelRatio();
    view.renderer.render(scene,view.screen);
  };
}
