// Independent double-precision checks against the model and camera geometry.
import {WEATHER_LIFE} from '../src/clouds/model.js';
const TWO_PI=2*Math.PI,frac=x=>x-Math.floor(x);
export function bandVelocity(profile,z){
  return Math.sign(z)*Math.max(0,Math.abs(z)*profile.jetScale-profile.jetLoss);
}
// A camera-independent chart: neighbouring points converge at either pole.
// The shader uses the same meridian and the same radial height convention.
export function tracerPosition(profile,unit,z,time,level=0){
  const c=Math.hypot(unit.x,unit.z);
  const r=profile.radius/Math.hypot(c,unit.y*profile.radius/profile.polar);
  const turns=time/WEATHER_LIFE,epoch=Math.floor(turns)+level;
  const phase=frac(epoch*.321789)*TWO_PI+z*(turns-epoch)*WEATHER_LIFE/(1000*r*Math.max(c,1e-6));
  const ca=Math.cos(phase),sa=Math.sin(phase);
  return unit.clone().set(unit.x*ca-unit.z*sa,unit.y,unit.z*ca+unit.x*sa).multiplyScalar(r);
}
// The 1-bar surface is an ellipsoid. Adding an altitude here means moving
// out along the radius, just like place() and altitude(), not scaling a ball.
// Start with the quadratic in scaled space, then solve for the actual
// radius at the intercept. The small root avoids subtraction at low altitude.
export function cloudIntersection(profile,eye,dir,level){
  const ratio=profile.radius/profile.polar;
  const o=eye.clone(),v=dir.clone();
  o.y*=ratio;v.y*=ratio;
  const a=v.lengthSq(),b=o.dot(v);
  if(!a||b>=0)return null;
  let scale=o.length()/eye.length(),d=0;
  const q=eye.clone();
  for(let i=0;i<5;i++){
    const r=profile.radius+level*scale;
    const c=(o.length()-r)*(o.length()+r);
    const det=b*b-a*c;
    if(det<0||c<0)return null;
    d=c/(Math.sqrt(det)-b);
    q.copy(eye).addScaledVector(dir,d).normalize();
    scale=Math.sqrt(1+(ratio*ratio-1)*q.y*q.y);
  }
  return d;
}
