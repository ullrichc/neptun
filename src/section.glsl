precision highp float;
varying vec2 uv0;
uniform sampler2D grain,weather;
uniform highp sampler3D vapor;
uniform vec2 planeSize,principal;
uniform mat3 orientation;
uniform vec3 breaks;
uniform vec4 strata;
uniform float cursor,timeSec,lit;
const vec3 shape=vec3(1.,24764./24341.,1.);
const float PI=3.14159265;
const float edge=.81;
const vec3 lamp=vec3(-.408,.48,.774);
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 sky(vec2 d){
  vec2 at=gl_FragCoord.xy*.246;
  float b=hash(floor(at));
  vec2 q=fract(at)-.5;
  float k=exp(-19.*dot(q,q))*smoothstep(.9899,1.,b);
  return vec3(.009,.027,.059)+vec3(.038,.088,.128)*max(.0,1.3-.76*length(d))+
    vec3(.64,.77,.95)*k+vec3(.12,.17,.29)*smoothstep(.9976,1.,hash(gl_FragCoord.xy));
}
vec3 exterior(vec3 p,vec3 ray){
  vec3 uvw=normalize(p);
  vec2 uv=vec2(atan(uvw.x,uvw.z)/(2.*PI)+.57-timeSec*.00018,.5-asin(uvw.y)/PI);
  vec3 map=texture2D(weather,uv).rgb;
  vec3 n=normalize(p*shape*shape);
  float mu=max(0.,dot(-ray,n)),sun=dot(n,lamp);
  vec3 night=vec3(.014,.059,.148);
  float dusk=smoothstep(-.32,.81,sun);
  vec3 ice=mix(vec3(.335,.589,.764),vec3(.703,.894,1.),clamp(map.r*.76+map.b*.31,0.,1.));
  ice=mix(ice,vec3(.965,.989,1.05),smoothstep(.05,.71,map.g));
  vec3 air=ice*(night+(1.-night)*(.72*dusk+.36*sqrt(max(.0,sun))));
  return air+vec3(.25,.32,.5)*pow(1.-mu,3.)*(.44+dusk);
}
vec3 rock(float i,float v){
  if(i<1.5)return mix(vec3(.055,.175,.365),vec3(.445,.85,.987),v);
  if(i<2.5)return mix(vec3(.028,.198,.275),vec3(.314,.883,.799),v);
  if(i<3.5)return mix(vec3(.122,.091,.213),vec3(.72,.568,.86),v);
  if(i<4.5)return mix(vec3(.63,.133,.067),vec3(1.,.817,.351),v);
  if(i<5.5)return mix(vec3(.156,.196,.32),vec3(.863,.65,.49),v);
  if(i<6.5)return mix(vec3(.437,.159,.128),vec3(.964,.714,.517),v);
  if(i<7.5)return mix(vec3(.177,.159,.279),vec3(.941,.708,.495),v);
  return mix(vec3(.551,.064,.03),vec3(.995,.622,.328),v);
}
vec2 cloud(vec3 p){return textureLod(vapor,p,0.).rg;}
vec3 inner(vec3 p,vec3 ray){
  float r=length(p*shape);
  float id=(r>breaks.x)?strata.x:(r>breaks.y)?strata.y:(r>breaks.z)?strata.z:strata.w;
  vec3 k=abs(vec3(r)-breaks);
  float boundary=min(k.x,min(k.y,k.z));
  float phase=timeSec*.008;
  vec3 radial=p/max(.0001,r);
  vec3 f=p*1.72+radial*.27*sin(12.*r)+vec3(phase,.0,.0);
  vec2 a=cloud(f);
  vec2 b=cloud(f*2.7+.23*a.r+vec3(.0,-phase,.0));
  vec2 c=cloud(f*8.15+.22*b.g+.043*a.r);
  vec2 d=cloud(p*54.+b.r+.41*c.g);
  float streak=.5+.5*cos(r*166.+(a.r+.83*b.g+.48*c.g)*5.+timeSec*.133);
  float fine=.5+.5*cos(r*490.+a.r*15.+c.r*2.8+d.r);
  float mixv=.55*(a.r+b.g+c.r*.59)+.267*d.g-.285;
  float amt=mixv*.59+.146*streak+.063*fine;
  if(id<1.5||id==5.)amt=.41*amt+.36*streak+.23*fine;
  vec3 color=rock(id,clamp(amt,.0,1.));
  vec3 normal=normalize(vec3(p.x>0.?-edge:edge,0.,1.));
  float ao=mix(.19,1.,smoothstep(.0,.105,abs(p.x)));
  float shine=max(.0,dot(-ray,normal));
  color*=ao*(.54+.51*shine+.075*normal.x);
  color*=.87+.28*smoothstep(.002,.076,boundary);
  color+=vec3(.57,.801,.959)*(.2*exp(-boundary*222.)+.175*exp(-abs(r-.994)*224.));
  color*=.036+.964*lit;
  color+=vec3(.87,.285,.059)*pow(max(.0,1.-r),4.)*(.065+.36*lit);
  float pen=max(fwidth(r)*.89,.00146);
  float delta=abs(r-cursor);
  vec3 ink=vec3(.976,.99,.818);
  color*=1.-.41*(1.-smoothstep(pen,pen*3.,delta));
  color=mix(color,ink,(1.-smoothstep(.05*pen,1.7*pen,delta))*(.36+.64*lit));
  return color+ink*(.19*lit+.026)*exp(-delta*54.);
}
void main(){
  vec2 v=(uv0-principal)*planeSize;
  vec3 ro=orientation*vec3(v,2.),rd=-orientation[2];
  vec3 o=ro*shape,d=rd*shape;
  float dd=dot(d,d),mid=-dot(o,d)/dd;
  float q=length(o+mid*d);
  float s=mid-sqrt(max(0.,1.-q*q)/dd);
  float px=max(.0004,fwidth(q));
  vec3 col=sky(v);
  col+=vec3(.133,.38,.733)*(.49+.51*max(.0,1.-v.x))*
     (.227*exp(-max(.0,q-1.)*68.)+.08*exp(-max(.0,q-1.)*9.));
  if(q<1.+px){
    vec3 front=ro+rd*s;
    vec3 paint;
    if(front.z>edge*abs(front.x)){
      // Exit the removed wedge on the first of two radial planes.
      float da=edge*rd.x-rd.z,db=-edge*rd.x-rd.z;
      float ta=da>1.e-6?(front.z-edge*front.x)/da:1.e5;
      float tb=db>1.e-6?(front.z+edge*front.x)/db:1.e5;
      vec3 hit=front+rd*min(ta,tb);
      paint=length(hit*shape)<=1.?inner(hit,rd):col;
    }else paint=exterior(front,rd);
    float fill=1.-smoothstep(1.-px,1.+px,q);
    col=mix(col,paint,fill);
  }
  gl_FragColor=vec4(clamp(col+.012*(hash(gl_FragCoord.xy)-.5),0.,1.),1.);
}
