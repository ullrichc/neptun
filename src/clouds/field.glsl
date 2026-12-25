// A weather column is evaluated in the rotating planetary frame. It has
// no observer, altitude switch, local patch origin or screen-space randoms.
// R = deep albedo, G = detached ice, B = aerosol, A = ice bank / updraft.
uniform highp sampler3D vapor;
uniform vec3 gust;
uniform vec4 tiles[stormSlots],atlas[stormSlots],eddies[stormSlots];
uniform vec4 waveTime;
// Horizontal part of physics.weather, evaluated in the moving storm.
// xy = steady stream function at unit vertical response (m/s)
// zw = primitive of the travelling gusts at fixed storm coordinates (km)
// Never accumulate per-view offsets. The pressure factors are applied
// separately for each layer, after filtering this small vector field.
vec4 stormFlowAt(vec2 d,float r2,vec3 s){
  vec2 xy=d*s.xy;
  vec4 phase=xy.x*vec4(.011,.034,.021,.054)+xy.y*vec4(-.017,.021,.038,-.08)+waveTime;
  float amplitude=exp(-.5*r2);
  vec2 steady=s.z*amplitude*vec2(d.y,-d.x*s.y/s.x);
  float zone=s.z!=0.?exp(-sq(sqrt(r2)-.97)/.26):amplitude;
  float pulse=-cos(phase.x)/.0061-.52*sin(phase.y)/.035;
  float roll=cos(phase.z)/.0087+.39*sin(phase.w)/.021;
  vec2 wave=.001*zone*vec2(7.*pulse+3.*roll,6.*roll-3.*pulse);
  return vec4(steady,wave)*(1.-smoothstep(8.15,9.,r2));
}
const vec4 driftScale=vec4(3.,3.,53.,53.);
vec4 packDrift(vec4 flowKm){
  return (clamp(round(flowKm*driftScale),-127.,127.)+128.)/255.;
}
vec3 shiftParcel(vec3 q,vec4 drift,vec2 response,float age){
  vec2 offset=drift.xy*(.001*age*response.x)+drift.zw*response.y;
  vec3 eastward=vec3(q.z,0.,-q.x)*inversesqrt(max(1.e-10,dot(q.xz,q.xz)));
  return q-eastward*offset.x-cross(normalize(q),eastward)*offset.y;
}
float zonalAt(float latitudeRadians){
  float k=clamp(abs(latitudeRadians)*(90./PI),0.,45.);
  int i=min(44,int(k));
  return mix(windBands[i],windBands[i+1],k-float(i));
}
float inIce(float z){return sign(z)*max(0.,abs(z)*c_jetScale-c_jetLoss);}
float fieldLod(float pixels){return max(0.,log2(max(1.,pixels)));}
vec3 atlasCloud(vec2 uv,float speed,float km){
  float pixel=km*float(textureSize(weather,0).x)/(2.*PI*R);
  float level=fieldLod(pixel);
  vec2 p=uv-vec2(flow.y+speed*(flow.z*flow.x),0.);
  vec2 q=uv-vec2(flow.y+.321789+speed*(flow.z*(flow.x-1.)),0.);
  return mix(textureLod(weather,p,level).rgb,textureLod(weather,q,level).rgb,smoothstep(.04,.96,flow.x));
}
uniform sampler2D iceTracers;
uniform int iceFrame;
// Each measured ice example begins at an east longitude on its own
// parallel. It moves with the same two overlapping ages as the fine ice.
float brightIce(vec2 uv,float speed,float km){
  float lod=fieldLod(km*360./(2.*PI*R));
  float shift=flow.y+speed*(flow.z*flow.x);
  float other=flow.y+.321789+speed*(flow.z*(flow.x-1.));
  float a=textureLod(iceTracers,uv-vec2(shift,0.),lod)[iceFrame];
  float b=textureLod(iceTracers,uv-vec2(other,0.),lod)[(iceFrame+1)%4];
  return mix(a,b,smoothstep(.04,.96,flow.x));
}
vec3 stormMotion(vec2 uv,vec3 c,float km,inout vec4 drift,inout float dark){
  for(int j=0;j<stormCount;j++){
    vec2 d=vec2(fract(uv.x-tiles[j].x+.5)-.5,tiles[j].y-uv.y)/tiles[j].zw;
    float r2=dot(d,d);
    if(r2<9.&&km<24.)drift+=stormFlowAt(d,r2,eddies[j].xyz);
    if(r2<3.86){
      float phase=eddies[j].w;
      float theta=phase+clamp(phase,-4.,4.)*(exp(.5*(1.-r2))-1.);
      float a=cos(theta),b=sin(theta);
      vec2 eddy=mat2(a,b,-b,a)*d;
      vec2 t=atlas[j].xy+vec2(1.,-1.)*atlas[j].zw*eddy;
      vec2 top=atlas[j].xy+vec2(1.,-1.)*atlas[j].zw*d;
      // Explicit footprint. No derivatives taken through a longitude wrap,
      // inside a divergent branch, or across the edge of a vortex tile.
      float level=fieldLod(km*float(textureSize(weather,0).x)/(2.*PI*R));
      vec3 deep=textureLod(vortices,t,level).rgb;
      vec3 high=textureLod(vortices,top,level).rgb;
      vec3 cap=vec3(deep.r,max(high.g*(.76+.49*c.b),c.g*.42),deep.b);
      if(hasOptics){
        // A patch of high ice can accompany a much deeper dark spot.
        // Its leading and trailing filaments do not form a white annulus.
        vec3 companion=c_companions[j];
        float ragged=.111*(high.b-.47)+.062*(c.b-.45);
        float condensate=high.g;
        if(companion.z!=0.){
          vec2 offset=vec2(d.x,d.y*companion.z);
          float broad=exp(-sq((offset.y-.985+.305*sq(offset.x)+ragged)/.178)
                          -sq((offset.x-.09)/.792));
          float wisp=exp(-sq((offset.y-.805+.27*sq(offset.x)+1.4*ragged)/.086)
                         -sq((offset.x-.36)/.646));
          float curl=exp(-sq((offset.y+.90+.61*offset.x+ragged)/.156)
                         -sq((offset.x+.69)/.39));
          float gate=.13+.87*smoothstep(.285,.672,high.b+.18*(c.b-.47));
          condensate=(broad+.58*wisp+.57*curl)*(.21+.90*gate+.66*high.g);
        }
        float shaped=sqrt(r2)+.18*(deep.b-.47)+.12*(deep.r-.36)+.098*d.y*d.x;
        float spot=1.-smoothstep(.40,1.10,shaped);
        dark=max(dark,companion.x*spot);
        float body=.55+.19*(deep.r-.55)+.13*(deep.b-.47)-.396*spot;
        cap.r=mix(c.r,body,companion.x);
        cap.g=max(c.g*(1.-.88*spot),sat(companion.y*condensate));
      }
      c=mix(c,cap,1.-smoothstep(1.2,1.96,sqrt(r2)));
    }
  }
  return c;
}
// Intermediate scales are Cartesian, including at the two polar caps.
// The latitude axis stretches formations along the flow at low latitude.
// At either pole the two horizontal distances are measured equally.
// Blend three oblique planes in proportion to their projected area. No
// preferred meridian. A large, non-repeating flow bends smaller filaments.
vec3 planeBlend(vec3 p,vec3 w,float frequency,float km){
  vec3 q=p*frequency+c_textureOffset;
  float lod=fieldLod(km*(1420.*frequency));
  vec3 v=textureLod(grain,q.xy,lod).rgb*w.z;
  v+=textureLod(grain,q.yz+vec2(.45,.83),lod).rgb*w.x;
  v+=textureLod(grain,q.zx+vec2(.67,.03),lod).rgb*w.y;
  return vec3(.5)+(v-.5)*inversesqrt(dot(w,w));
}
vec3 structure(vec3 p,float km){
  const mat3 turn=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
  vec3 axis=turn*normalize(p);
  vec3 w=axis*axis;w*=w;
  w/=dot(w,vec3(1.));
  vec3 q=turn*(p*vec3(1.,2.8,1.));
  vec3 jet=planeBlend(q,w,.000031,km)-.5;
  vec3 warp=vec3(jet.y-.39*jet.x,jet.x+.36*jet.z,jet.y+jet.x)*vec3(516.,485.,327.);
  vec3 eddy=planeBlend(q+warp,w,.000189,km)-.5;
  vec3 fold=warp+vec3(eddy.y-.4*eddy.x,eddy.x+.21*eddy.z,eddy.y+eddy.x)*vec3(84.,132.,64.);
  vec3 strand=planeBlend(q+fold,w,.000776,km)-.5;
  return .5+vec3(.39*jet.g+.21*jet.b+.66*eddy.x,
                 .34*eddy.x+.50*eddy.y+.38*strand.r+.13*jet.b,
                 .26*eddy.z+.53*strand.y+.24*strand.z+.24*strand.r);
}
vec3 skyTracers(vec3 n,float speed,float km,float r){
  float arc=flow.z*(2.*PI)*speed;
  vec3 a=shiftWest(n,rotation+flow.y*(2.*PI)+arc*flow.x)*r;
  vec3 b=shiftWest(n,rotation+(flow.y+.321789)*(2.*PI)+arc*(flow.x-1.))*r;
  float weight=smoothstep(.04,.96,flow.x);
  vec3 clouds;
  if(weight<=0.)clouds=structure(a,km);
  else if(weight>=1.)clouds=structure(b,km);
  else clouds=.5+(mix(structure(a,km),structure(b,km),weight)-.5)*inversesqrt(sq(weight)+sq(1.-weight));
  return clouds;
}
// A vertical slice through the same noise used for the tops in the ray
// integral. The projected bank therefore acquires small lobes already on
// approach. There is no independent, newly seeded texture underneath.
// Tilt the small 3D lattice and bend it with long, incommensurate waves.
// A flat cut through the polar atmosphere must not reveal a repeated grid.
const mat3 fieldAxes=mat3(0.27568297,-0.73992124,-0.61360855,-0.65284779,0.32441158,-0.68450485,0.70554140,0.58929932,-0.39362120);
vec3 foldGust(vec3 point){
  vec3 q=fieldAxes*point;
  return q+sin(q.yzx*vec3(.00783,.01211,.01543)+q.zxy*.0031)*vec3(52.,37.,31.);
}
vec3 gustPoint(vec3 n,float kmRadius,float speed,float epoch,float y,vec4 drift){
  float omega=speed*c_gustLife/(1000.*kmRadius*max(.000001,length(n.xz)));
  vec3 q=shiftWest(n,rotation+(gust.x-epoch)*omega)*(kmRadius+1.6*y);
  return foldGust(shiftParcel(q,drift,c_iceEddy,(gust.x-epoch)*c_gustLife));
}
vec2 formation(vec3 point,float seed,float km){
  vec3 q=c_textureOffset+seed;
  vec4 lobes=textureLod(vapor,point*.0117+q+vec3(.36,.176,-.165),fieldLod(km*1.16));
  vec2 swell=lobes.rg,crown=lobes.ba;
  return vec2(dot(swell-vec2(.5,.62),vec2(.63,.37)),dot(crown-vec2(.5,.62),vec2(.54,.46)));
}
float billows(vec3 n,float km,float speed,float r,vec4 drift){
  float weight=smoothstep(.03,.97,gust.x);
  vec2 a=formation(gustPoint(n,r,speed,0.,c_iceHeight,drift),gust.y,km);
  if(weight>0.){
    vec2 b=formation(gustPoint(n,r,speed,1.,c_iceHeight,drift),gust.z,km);
    a=mix(a,b,weight)*inversesqrt(sq(weight)+sq(1.-weight));
  }
  return dot(a,vec2(.224,.154));
}
// At high latitude the printed map loses meaning. Continue the bands
// with an azimuthal chart in physical km. There is no longitude at its pole.
vec3 capDeck(vec3 n,float speed,float km,float r){
  float arc=flow.z*(2.*PI)*speed;
  vec2 a=shiftWest(n,rotation+flow.y*(2.*PI)+arc*flow.x).xz*r;
  vec2 b=shiftWest(n,rotation+(flow.y+.321789)*(2.*PI)+arc*(flow.x-1.)).xz*r;
  float lod=fieldLod(km*.089);
  vec2 seed=c_textureOffset.xy+vec2(.13,.41)*sign(n.y);
  vec3 c=mix(textureLod(grain,a*.000081+seed,lod).xyz,
             textureLod(grain,b*.000081+seed,lod).xyz,smoothstep(.04,.96,flow.x))-.5;
  float band=cos(.0028*sqrt(dot(a,a)+900.)+c.x*1.3);
  return vec3(c_polarTone+.22*c.x+.093*c.y+.028*band,0.,.47+.4*c.y+.17*c.z);
}
uniform highp sampler2D bandReflectance;
uniform float waveLongitude;
vec3 reflectanceAt(vec3 unit){
  float lat=graphicLatitude(unit)*(180./PI);
  float distanceToBand=abs(lat-c_wave.x);
  if(c_wave.y>0.&&distanceToBand<17.){
    float east=atan(unit.x,unit.z)-rotation;
    float shift=c_wave.y*cos(east-c_wave.z*(PI/180.)-waveLongitude);
    // Deflect the measured trough without deepening it a second time.
    lat-=shift*(1.-smoothstep(4.,17.,distanceToBand));
  }
  return textureLod(bandReflectance,vec2(.5+lat*(2./361.),.5),0.).rgb;
}
vec4 weatherColumn(vec3 unit,float km,bool upper,out vec4 drift,out vec4 optical){
  optical=vec4(0.);
  drift=vec4(0.);
  float lat=latitude(unit),z=zonalAt(lat),r=radialRadius(unit);
  float parallel=max(.000001,length(unit.xz))*r/R;
  float high=inIce(z)/parallel,low=z/parallel;
  float polar=smoothstep(.857,.967,abs(unit.y));
  vec3 c=vec3(0.);
  if(polar<1.){
    vec2 uv=coord(unit);
    // Mip levels follow the physical footprint along that parallel.
    float footprint=km*inversesqrt(max(.18,parallel));
    c=atlasCloud(uv,low,footprint);
    if(upper)c.g=atlasCloud(uv,high,footprint).g;
    if(archiveMode<.5){
      if(hasOptics&&upper){
        vec2 tracer=vec2(uv.x+.5/360.,.5+graphicLatitude(unit)*(180./(PI*181.)));
        float measured=brightIce(tracer,high,footprint);
        measured*=.76+.74*(c.b-.47);
        c.g=sat(c_tracerGain*(.22*c.g+measured*(.87+.67*(c.b-.5))));
      }
      c=stormMotion(uv,c,footprint,drift,optical.w);
    }
  }
  if(polar>0.)c=mix(c,capDeck(unit,low,km,r),polar);
  optical.w*=1.-polar;
  if(hasOptics&&archiveMode<.5){
    // Populate after the polar blend. Gas and haze alter the reflected
    // spectrum as well as clouds. Only a modest part of the change in
    // reflectance is used as a proxy for the deep layer and optical depth.
    optical.rgb=reflectanceAt(unit);
    float delta=dot(optical.rgb-c_equator,vec3(.56,1.12,.39));
    c.b=sat(c.b+.57*delta);
    c.r=sat(c.r+.33*delta);
  }
  if(!upper)return vec4(c,0.);
  vec3 f=skyTracers(unit,high,km,r);
  // A sparse bright-ice map enhances the shared banks. It does not erase
  // unresolved formations in regions with few bright high-altitude tracers.
  float bank=.477+.327*(f.r-.5)+.282*(f.g-.5)+.222*(f.b-.5);
  if(km<17.)bank+=billows(unit,km,inIce(z),r,drift)*(1.-smoothstep(6.,17.,km));
  bank+=.126*(c.b-.45)+.087*(c.r-.53)+.140*sqrt(max(0.,c.g));
  return vec4(c,sat(bank));
}
vec4 weatherColumn(vec3 unit,float km,bool upper,out vec4 drift){
  vec4 optical;
  return weatherColumn(unit,km,upper,drift,optical);
}
vec4 weatherColumn(vec3 unit,float km,bool upper){
  vec4 drift;
  return weatherColumn(unit,km,upper,drift);
}
float iceCover(vec4 column){
  return smoothstep(.267,.765,column.a+.014*column.g);
}
