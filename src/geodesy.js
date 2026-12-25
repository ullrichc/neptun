// Geodesics on two separate ellipsoids. GeographicLib uses geodetic
// latitudes. Camera positions and telemetry use planetocentric latitudes.
// Radii, distances and the components of a displacement are in km.
import geodesic from 'geographiclib-geodesic';
import {R,POLAR,DEG,RAD,clamp} from './constants.js';
const {sqrt,atan2,hypot,cos,sin}=Math;
export const EARTH=6378.137,EARTH_POLAR=6356.752314245;
const ellipsoid=(a,b)=>new geodesic.Geodesic.Geodesic(a,(a-b)/a);
const neptune=ellipsoid(R,POLAR),earth=ellipsoid(EARTH,EARTH_POLAR);
const K=R*R/(POLAR*POLAR);
export function drift(lat0,lon0,lat,lon,a=R,b=POLAR,centric=true){
  const globe=a===R&&b===POLAR?neptune:a===EARTH&&b===EARTH_POLAR?earth:ellipsoid(a,b);
  const geodetic=v=>centric?DEG*atan2((a/b)**2*sin(v*RAD),cos(v*RAD)):v;
  const {s12:dist,azi1}=globe.Inverse(geodetic(lat0),lon0,geodetic(lat),lon);
  const az=azi1*RAD;
  return {x:sin(az)*dist,y:cos(az)*dist,dist};
}

// Orthographic projection along the actual observer vector. Screen x and
// y in equatorial radii. The local z direction lies in the equatorial
// plane underneath the observer. Positive visibility means the near side.
export class SurfaceMap {
  constructor(above){
    this.s=clamp(above.y,-1,1);this.c=hypot(above.x,above.z);
    this.axis=hypot(this.s,this.c*POLAR/R);
    this.az=atan2(above.x,above.z);
  }
  pin(point){
    if(!point)return [0,0];
    const {c,s,az}=this;
    const x=point.x*cos(az)-point.z*sin(az),z=point.x*sin(az)+point.z*cos(az);
    const y=point.y,n=hypot(x,sqrt(K)*y,z);
    if(!n||s*K*y+c*z<=0)return [0,0];
    return [x/n,(c*y-s*z)/n];
  }
  bound(x,y){
    const t=Math.max(1,hypot(x,y/this.axis)/.9995);
    return [x/t,y/t];
  }
  // Recover the visible intersection with the pressure reference from
  // a drag on the projected disc. Return geodetic latitude and longitude.
  unproject([x,y]){
    const {s,c}=this,A=c*c+K*s*s;
    const d=(sqrt(Math.max(0,A*(1-x*x)-K*y*y))-(K-1)*c*s*y)/A;
    const Y=c*y+s*d,Z=c*d-s*y;
    return {lat:atan2(K*Y,hypot(x,Z))*DEG,lon:atan2(x,Z)*DEG};
  }
  // Lay each azimuthal-equidistant offset along the corresponding
  // geodesic on Neptune, then project its endpoint onto the camera plane.
  projector(origin){
    const {s,c}=this,{lat,lon}=this.unproject(origin);
    return (east,north)=>{
      const {lat2,lon2}=neptune.Direct(lat,lon,atan2(east,north)*DEG,hypot(east,north));
      const a=lon2*RAD,b=lat2*RAD;
      const r=1/hypot(cos(b),sin(b)*POLAR/R);
      const h=r*cos(b),x=h*sin(a),z=h*cos(a),y=r*sin(b)/K;
      return [x,c*y-s*z,s*K*y+c*z];
    };
  }
}
