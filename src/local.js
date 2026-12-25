import {Vector3 as V,Matrix4,Quaternion} from 'three';
import {DEG,modulo,NORTH,clamp} from './constants.js';
// Right-handed east–up–south basis. Matches the atmosphere shader.
// Use the same radial vertical as the altitude convention.
const axis=new Matrix4();
export function tangentFrame(pos){
  const u=pos.clone().normalize(),e=new V().crossVectors(NORTH,u);
  if(e.lengthSq()<1e-12)e.set(1,0,0);else e.normalize();
  return new Quaternion().setFromRotationMatrix(axis.makeBasis(e,u,new V().crossVectors(e,u)));
}
export function localCamera(pos,rot){
  return tangentFrame(pos).invert().multiply(rot).normalize();
}
export function bearing(q){
  const forward=new V(0,0,-1).applyQuaternion(q);
  const x=new V(1,0,0).applyQuaternion(q),y=new V(0,1,0).applyQuaternion(q);
  let azimuth=Math.atan2(forward.x,-forward.z);
  const vertical=Math.hypot(forward.x,forward.z)<1e-5;
  if(vertical)azimuth=Math.atan2(x.z,x.x);
  return {heading:modulo(azimuth*DEG,360),pitch:Math.asin(clamp(forward.y,-1,1))*DEG,
    roll:vertical?0:Math.atan2(x.y,y.y)*DEG,vertical,azimuth};
}
export function leveled(q){
  return new Quaternion().setFromAxisAngle(NORTH,-bearing(q).azimuth);
}
