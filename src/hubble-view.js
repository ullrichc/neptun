// Both the tour and the interactive observation archive read the same
// quantised HST WFC3 F467M difference maps. No interpolation between visits.
import {DataTexture,RedFormat,RepeatWrapping,NearestFilter} from 'three';
import {gunzipSync} from 'fflate';
import binary from '../assets/hubble.bin';
import {W,H,N,maps} from './solar.js';
let raw;
export class HubbleView{
  constructor(index=0){
    raw??=gunzipSync(binary);
    this.data=raw;
    const texture=this.texture=new DataTexture(raw.subarray(0,N),W,H,RedFormat);
    texture.wrapS=RepeatWrapping;
    texture.minFilter=texture.magFilter=NearestFilter;
    this.seek(index);
  }
  seek(index){
    if(index===this.index)return;
    const m=maps[index];
    this.index=index;
    this.frame=m;
    this.texture.image.data=this.data.subarray(m.i*N,(m.i+1)*N);
    this.texture.needsUpdate=true;
    this.elapsed=0;
  }
  advance(dt){
    this.elapsed+=dt;
    if(this.elapsed>=1.8)this.seek((this.index+1)%maps.length);
  }
  draw(view){
    const u=view.u;
    u.rotation.value=0;
    u.archiveMap.value=this.texture;
    u.archiveMode.value=2;
    u.mapShift.value=this.frame.aim/360;
    view.drawSky(view.space,false);
  }
  dispose(){this.texture.dispose()}
}
