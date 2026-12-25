precision highp float;
varying vec2 uv0;
uniform vec2 center;
uniform vec3 source;
uniform vec3 off;
uniform float height,aspect,clock,exposure,lens,lampPower;
uniform mat3 orientation;
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
float hash(vec2 p){return fract(52.982*.01*fract(dot(p,vec2(.06711056,.00583715)))*100.);}
/*VOLUME*/
void main(){
  vec2 p=uv0-center;
  vec3 ray=orientation*normalize(vec3(p*vec2(lens*aspect,lens),-1.));
  vec3 sky=skyTone(ray,source,height);
  vec3 eye=vec3(off.x,height,off.z);
  float angle=length(p*vec2(aspect,1.))*lens;
  vec3 col=volumeColor(ray,eye,source,sky,angle);
  col+=(hash(gl_FragCoord.xy)-.5)/512.;
  gl_FragColor=vec4(col*exposure,rangeCode);
}
