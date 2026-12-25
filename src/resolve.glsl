precision highp float;
uniform sampler2D nowMap,historyMap;
uniform vec2 size,lens,principal,lastLens,lastPrincipal;
uniform vec3 highShift,lowShift;
uniform float useHistory,alt;
uniform mat3 viewToLocal,localToPrevious;
varying vec2 uv0;
void main(){
  vec2 inv=1./vec2(textureSize(nowMap,0));
  vec2 pos=uv0*(size*inv);
  vec4 a=texture2D(nowMap,pos);
  vec3 b=texture2D(nowMap,pos+vec2(inv.x,0.)).rgb;
  vec3 c=texture2D(nowMap,pos-vec2(inv.x,0.)).rgb;
  vec3 d=texture2D(nowMap,pos+vec2(0.,inv.y)).rgb;
  vec3 e=texture2D(nowMap,pos-vec2(0.,inv.y)).rgb;
  vec3 lo=min(a.rgb,min(min(b,c),min(d,e)));
  vec3 hi=max(a.rgb,max(max(b,c),max(d,e)));
  // Contrast-adaptive detail recovery. Keep existing silhouettes, but
  // bring out smaller curls after antialiasing and adaptive upsampling.
  vec3 wide=texture2D(nowMap,pos+inv*vec2(2.,2.)).rgb+
    texture2D(nowMap,pos-inv*vec2(2.,2.)).rgb+
    texture2D(nowMap,pos+inv*vec2(-2.,2.)).rgb+
    texture2D(nowMap,pos+inv*vec2(2.,-2.)).rgb;
  float contrast=length(hi-lo);
  // Near the horizon a single ray spans several kilometres of cloud.
  // Stop boosting unresolved detail while preserving the sharp sky.
  float farCloud=smoothstep(.39,.515,a.a)*(1.-smoothstep(.988,1.,a.a));
  vec3 hp=a.rgb*4.-b-c-d-e,pass=a.rgb*4.-wide;
  // Partial occlusion can bring the mean depth of two paired distant
  // rays close to the camera. Suppress their alternating residual even
  // here. Opposite neighbours agree at a checker pattern but differ
  // across a true, resolved cloud edge.
  float gradient=length(b-c)+length(d-e);
  float alternating=smoothstep(.72,2.1,length(hp)/(.033+gradient));
  farCloud=max(farCloud,alternating*smoothstep(.22,.38,a.a));
  float detail=(1.-smoothstep(.19,.62,contrast))*(1.-farCloud);
  vec3 base=clamp(a.rgb-.125*farCloud*hp+detail*(.128*hp+.087*pass),lo-.006,hi+.006);
  if(useHistory>.001){
    vec3 local=viewToLocal*normalize(vec3((uv0-principal)*lens,-1.));
    float range=exp2(a.a*13.)-1.;
    vec3 point=local*range;
    vec3 move=mix(lowShift,highShift,smoothstep(7.,16.,alt+point.y));
    vec3 previous=localToPrevious*(point+(a.a>.997?vec3(0.):move));
    vec2 sampleAt=lastPrincipal+previous.xy/max(.0001,-previous.z)/max(vec2(.0001),lastLens);
    if(previous.z<-.01&&all(greaterThan(sampleAt,vec2(0.)))&&all(lessThan(sampleAt,vec2(1.)))){
      vec4 hist=texture2D(historyMap,sampleAt);
      float depthError=abs(log2(1.+length(previous))/13.-hist.a);
      float amount=useHistory*(1.-smoothstep(.004,.036,depthError));
      amount*=1.-smoothstep(.05,.242,length(hist.rgb-base));
      // Reject disoccluded rays and constrain old samples to current detail.
      vec3 pad=vec3(.014)+(hi-lo)*.125;
      base=mix(base,clamp(hist.rgb,lo-pad,hi+pad),amount);
    }
  }
  gl_FragColor=vec4(base,a.a);
}
