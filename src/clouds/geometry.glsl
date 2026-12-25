// Distances in km. Positive longitudes turn from +Z towards +X.
const float R=c_radius;
const vec3 shape=vec3(1.,R/c_polar,1.);
const float flatten2=shape.y*shape.y-1.;
float radialScale(vec3 n){return sqrt(1.+flatten2*n.y*n.y);}
float radialRadius(vec3 n){return R/radialScale(n);}
float latitude(vec3 n){return atan(n.y,max(length(n.xz),1.e-10));}
// OPAL latitude is measured along the ellipsoid normal. The wind law
// and navigation continue to use planetocentric latitude.
float graphicLatitude(vec3 p){return latitude(p*shape*shape);}
vec2 coord(vec3 p){
  float lon=dot(p.xz,p.xz)<1.e-18?0.:atan(p.x,p.z);
  return vec2((lon-rotation)/(2.*PI)+.5,.5-latitude(p)/PI);
}
vec3 shiftWest(vec3 p,float angle){
  float a=cos(angle),b=sin(angle);
  return vec3(p.x*a-p.z*b,p.y,p.z*a+p.x*b);
}
// Positive root from the 1-bar surface. Correct the shell radius at the
// actual ice intercept, including oblique incidence and the Sun's direction.
vec3 atIce(vec3 p,vec3 outward){
  vec3 o=p*shape,d=outward*shape;
  float a=dot(d,d),b=dot(o,d);
  float level=c_iceHeight*radialScale(normalize(p));
  float c=level*(2.*R+level);
  float t=c/max(.001,b+sqrt(max(.0,b*b+a*c)));
  vec3 q=p+t*outward;
  level=c_iceHeight*radialScale(normalize(q));
  c=level*(2.*R+level);
  return p+outward*(c/max(.001,b+sqrt(max(.0,b*b+a*c))));
}
// The skyline of the elevated ice can extend past the 1-bar limb.
// Work in planet radii here, as for both perspective and parallel rays.
vec3 iceLimb(vec3 camera,vec3 ray,float tangent,float closest2,float dd){
  vec3 foot=camera+tangent*ray;
  float level=1.+c_iceHeight/R*radialScale(normalize(foot));
  vec3 q=foot-ray*sqrt(max(0.,level*level-closest2)/dd);
  level=1.+c_iceHeight/R*radialScale(normalize(q));
  return normalize(foot-ray*sqrt(max(0.,level*level-closest2)/dd));
}
// Stable even when only a few metres separate the camera and a layer.
// The factored difference avoids subtracting two planet-size distances.
float altitudeAlong(vec3 origin,vec3 ray,float d,float h0,vec3 n){
  float r0=length(origin);
  float dl=d*(2.*dot(origin,ray)+d)/(r0+length(origin+ray*d));
  float a=radialScale(origin/r0),b=radialScale(n);
  return h0+dl+R*flatten2*(n.y*n.y-sq(origin.y/r0))/(a*b*(a+b));
}
float enterClouds(vec3 origin,vec3 ray,float h0){
  if(h0<=c_hazeTop)return 0.;
  vec3 o=origin*shape,d=ray*shape;
  float a=dot(d,d),b=dot(o,d);
  if(b>=0.)return -1.;
  float base=radialScale(normalize(origin));
  float scale=base,t=0.;
  // The target radius in scaled space varies weakly with latitude.
  for(int j=0;j<3;j++){
    float c=(h0*base-c_hazeTop*scale)*(2.*R+h0*base+c_hazeTop*scale);
    float det=b*b-a*c;
    if(j==2&&det<0.)return -1.;
    t=c/(sqrt(max(0.,det))-b);
    scale=radialScale(normalize(origin+ray*t));
  }
  return t;
}
