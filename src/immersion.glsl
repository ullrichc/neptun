precision highp float;
varying vec2 uv0;
uniform highp sampler3D vapor;
uniform mat3 orientation;
uniform vec2 planeSize,principal;
uniform vec3 offset;
uniform float timeSec,lit,medium,pressureK,heat,crystals,quality;
float jitter(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 cell(vec3 p){return textureLod(vapor,p,0.).rg;}
vec3 pigment(float v,float highlight){
  vec3 c=vec3(.24,.54,.91),h=vec3(.791,.939,.995);
  if(medium==2.){c=vec3(.043,.33,.41);h=vec3(.36,.993,.863);}
  if(medium==3.){c=vec3(.294,.171,.472);h=vec3(.92,.674,.991);}
  if(medium==4.){c=vec3(.522,.053,.012);h=vec3(1.,.794,.37);}
  if(medium==5.){c=vec3(.179,.209,.354);h=vec3(.985,.716,.567);}
  if(medium==6.){c=vec3(.475,.114,.064);h=vec3(.994,.735,.524);}
  if(medium==7.){c=vec3(.233,.146,.338);h=vec3(.999,.879,.839);}
  if(medium==8.){c=vec3(.433,.063,.034);h=vec3(.994,.521,.26);}
  return mix(c,h,clamp(.24*v+highlight,.0,1.));
}
float facets(vec3 p){
  p=vec3(p.x*3.,p.y*2.+timeSec*.37,p.z*3.);
  vec3 index=floor(p);
  float q=jitter(index.xy+12.37*index.z);
  vec3 a=fract(p)-.5-.55*(fract(q*vec3(6.89,85.135,56.72))-.5);
  a.y*=1.333;
  float t=timeSec*.71+q*80.;
  a.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*a.xz;
  a.xy=mat2(cos(q*15.),sin(q*15.),-sin(q*15.),cos(q*15.))*a.xy;
  float sd=dot(abs(a),vec3(.94,1.,.78));
  return smoothstep(.47,.67,q)*(1.-smoothstep(.059,.122,sd))*(.2+.65*step(.0,a.x)+1.08*step(.0,a.y));
}
void main(){
  vec2 screen=(uv0-principal)*planeSize;
  vec3 ray=orientation*normalize(vec3(screen,-1.));
  float cone=length(screen);
  float lamp=lit*(.148+.44*exp(-cone*cone*3.9)+.35*(1.-smoothstep(.49,1.05,cone)));
  float time=timeSec*.036;
  float steps=25.+21.*quality;
  vec3 ambient=vec3(.004,.012,.029);
  vec3 thermal=mix(vec3(.352,.105,.043),vec3(.872,.343,.066),heat);
  vec3 lightDir=orientation*normalize(vec3(-.25,.34,-.934));
  float seed=jitter(gl_FragCoord.xy);
  vec3 color=vec3(0.);
  float tr=1.,prev=0.;
  float stable=(medium==5.||medium==1.)?.67:1.;
  float rock=(medium==4.||medium==8.)?1.:0.;
  for(int j=0;j<46;j++){
    if(float(j)>=steps)break;
    float f=(float(j)+1.)/steps;
    float next=(.27*f+.73*f*f)*7.;
    float ds=next-prev;
    float d=prev+ds*(.17+.66*seed);
    prev=next;
    vec3 loc=offset+ray*d;
    vec3 p=loc*vec3(stable,1.,.78);
    vec3 sweep=p*.143+vec3(time,-.38*time,.0);
    vec2 a=cell(sweep);
    vec2 b=cell(2.45*sweep+.28*a.r+vec3(-time,.0,time*.46));
    vec3 q=p*.943+vec3(.065*b.g+.108*a.r,.13*a.g,.103*b.r);
    vec2 fine=cell(q-vec3(time,.47*time,.0));
    vec2 dust=cell(q*4.77+fine.r*.189);
    float v=.933*a.r+.72*b.g+.211*a.g+.67*fine.r+.163*dust.g;
    float lines=sin(dot(p,vec3(.64,5.6,1.87))+5.*b.r+1.66*fine.g+.58*a.g);
    float billows=smoothstep(.988,1.61,v+.116*lines);
    float vein=1.-smoothstep(.04,.31,abs(lines+.22*dust.g));
    float flow=mix(billows,.313*billows+.514*vein,rock);
    float scatter=.082+.723*flow+.21*vein*flow;
    float shade=clamp(.58+(fine.r-cell(q+.073*lightDir).r)*1.95,.1,.97);
    float luminous=vein*.71*(.1+.75*flow)+.3*shade;
    vec3 tint=pigment(flow,luminous);
    float crystalsHere=crystals>.5?facets(loc):.0;
    float fleck=smoothstep(.72,.99,dust.y)*smoothstep(.56,.81,dust.x);
    vec3 scattered=(.32+.92*shade)*tint;
    scattered+=vec3(.772,.906,.996)*(fleck*2.+crystalsHere*4.5);
    float alpha=1.-exp(-ds*(.107+.141*pressureK+1.44*scatter+crystalsHere*1.72));
    vec3 col=ambient+scattered*(lamp*(.239+1.081/(.79+d*.48))+.036);
    col+=thermal*(.035+.18*heat)*(.14+1.44*luminous)*pressureK;
    color+=tr*alpha*col;
    tr*=1.-alpha;
    if(tr<.016)break;
  }
  color=1.-exp(-color*1.24);
  color*=1.-.26*smoothstep(.44,1.55,cone);
  gl_FragColor=vec4(clamp(color+.008*(seed-.5),0.,1.),1.);
}
