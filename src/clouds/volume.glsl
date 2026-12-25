// Ray integration in inertial XYZ (km), with radial altitude above 1 bar.
// Nested weather grids carry the same ice banks and deck as the orbit.
// Small-scale erosion and optical coefficients are an illustration.
uniform sampler2D weatherCache,stormFlow;
uniform float fidelity,rayPitch;
float rangeCode=1.;

vec4 gridSample(sampler2D layer,vec2 km,float halfWidth,float tile,float row){
  vec2 uv=km*(.5/halfWidth)+.5;
  return textureLod(layer,vec2((tile+uv.x)/3.,(row+uv.y)*.5),0.);
}
vec4 columnRow(sampler2D layer,vec2 xy,float row){
  float d=length(xy);
  // Leave guards beyond the overlap so bilinear filtering cannot hit
  // the neighbouring tile. Never clamp a ray to a repeated edge.
  vec4 value;
  if(d<.955*c_chartHalf.x){
    value=gridSample(layer,xy,c_chartHalf.x,0.,row);
    if(d>=.72*c_chartHalf.x)
      value=mix(value,gridSample(layer,xy,c_chartHalf.y,1.,row),smoothstep(.72,.955,d/c_chartHalf.x));
  }else if(d<.955*c_chartHalf.y){
    value=gridSample(layer,xy,c_chartHalf.y,1.,row);
    if(d>=.72*c_chartHalf.y)
      value=mix(value,gridSample(layer,xy,c_chartHalf.z,2.,row),smoothstep(.72,.955,d/c_chartHalf.y));
  }else value=gridSample(layer,xy,c_chartHalf.z,2.,row);
  return value;
}
vec4 localField(sampler2D layer,vec3 n){
  vec2 a=R*vec2(dot(n,chartX),dot(n,chartZ));
  vec2 b=R*vec2(dot(n,chartX2),dot(n,chartZ2));
  vec4 value;
  if(chartBlend<=0.)value=columnRow(layer,a,0.);
  else if(chartBlend>=1.)value=columnRow(layer,b,1.);
  else value=mix(columnRow(layer,a,0.),columnRow(layer,b,1.),chartBlend);
  return value;
}
vec4 localColumn(vec3 n){return localField(weatherCache,n);}
struct Parcel {
  vec3 a;
  vec3 b;
  float blend;
  float y;
  vec4 column;
};
// Two overlapping populations of fine tracers. Absolute clock phases
// avoid path integration errors and a visible reset at a lifetime boundary.
// The explicit rotation of a 3D point is regular at the poles and 180°.
// Cull whole rays which cannot meet the support of any vortex. The
// extra margin covers the full integration path plus filter footprints.
bool stormOnRay(vec3 entry){
  vec2 uv=coord(entry);
  float limit=680./max(1000.,c_polar-160.);
  vec2 pad=vec2(.5*limit/max(.001,length(entry.xz)-limit),limit)/PI;
  for(int j=0;j<stormCount;j++){
    vec2 gap=abs(vec2(fract(uv.x-tiles[j].x+.5)-.5,tiles[j].y-uv.y));
    if(all(lessThan(gap,tiles[j].zw*3.+pad)))return true;
  }
  return false;
}
Parcel parcelAt(vec3 n,float y,bool moving){
  float z=zonalAt(latitude(n));
  float speed=y>=c_ceiling?inIce(z):z;
  float radius=radialRadius(n);
  float sweep=speed*c_gustLife/(1000.*radius*max(.000001,length(n.xz)));
  float theta=rotation+gust.x*sweep;
  float h=radius+1.6*y;
  vec3 a=shiftWest(n,theta)*h;
  vec3 b=shiftWest(n,theta-sweep)*h;
  if(moving){
    vec4 drift=(localField(stormFlow,n)*255.-128.)/driftScale;
    vec2 response=y>=c_ceiling?c_iceEddy:c_deckEddy;
    a=shiftParcel(a,drift,response,gust.x*c_gustLife);
    b=shiftParcel(b,drift,response,(gust.x-1.)*c_gustLife);
  }
  return Parcel(foldGust(a),foldGust(b),smoothstep(.03,.97,gust.x),y,localColumn(n));
}
vec4 cell(Parcel p,float frequency,vec3 warp,float footprint){
  float lod=min(5.,fieldLod(footprint));
  vec3 offset=c_textureOffset+warp;
  vec4 a=textureLod(vapor,p.a*frequency+offset+gust.y,lod);
  if(p.blend<=0.)return a;
  vec4 b=textureLod(vapor,p.b*frequency+offset+gust.z,lod);
  return mix(a,b,p.blend);
}
float highIce(Parcel p,float ds,bool fine,out float relief){
  relief=0.;
  float y=(p.y-c_iceHeight)/c_iceScale;
  if(abs(y)>12.85)return 0.;
  float bank=iceCover(p.column);
  if(bank<.009)return 0.;
  // The shared field sets both cloud-top height and condensate. Vertical
  // turbulence cuts holes and builds lobes inside the same parent bank.
  vec4 lobes=cell(p,.0117,vec3(.36,.176,-.165),1.04*ds);
  vec2 swell=lobes.rg,crown=lobes.ba;
  vec3 warp=vec3(.11,.139,-.159)*(swell.x-.5)+.084*(swell.y-.6);
  float lift=5.1*(bank-.5)+7.7*(swell.r-.5)+4.38*(swell.g-.62);
  float h=y-lift-4.45*(crown.g-.62)-2.34*(crown.r-.5);
  float weight=.503+.467*(bank-.5)+.231*(swell.x-.5)+.158*(swell.y-.62)
                   +.158*(crown.g-.62)+.160*(crown.r-.5);
  float top=weight-.0051*h*h;
  float support=max(smoothstep(.235,.361,top),1.-smoothstep(3.,4.8,abs(y-6.9)));
  if(support<=0.)return 0.;
  float lace=0.;
  if(fine&&ds<5.4){
    vec4 curls=cell(p,.097,warp+.059*crown.r,2.16*ds);
    vec2 l=curls.rg;
    lace=((l.x-.5)*.205+(l.y-.62)*.154)*(1.-smoothstep(1.6,5.4,ds));
    if(ds<2.1){
      vec2 f=curls.ba;
      // Scattering by the same unresolved wisps which erode this layer.
      // Integrate it per step, so the detail cannot slide over a silhouette.
      relief=dot(curls-vec4(.551,.670,.551,.670),vec4(.57,.53,.318,.341));
      if(ds<.99&&y> -5.){
        vec4 fineIce=cell(p,.311,warp+.118*curls.zwy,3.98*ds);
        relief+=dot(fineIce-vec4(.551,.670,.551,.670),vec4(.24,.23,.124,.144))*(1.-smoothstep(.42,.99,ds));
      }
      relief*=1.-smoothstep(.62,2.1,ds);
      lace+=((f.x-.5)*.113+(f.y-.62)*.119)*(1.-smoothstep(.62,2.1,ds));
    }
  }
  // The footprint widens along oblique rays. Integrate a soft density
  // threshold across it instead of leaving contours of individual steps.
  float spread=.115*smoothstep(.69,3.55,ds);
  float mass=smoothstep(.515-.67*spread,.648+1.33*spread,top+lace);
  float cap=smoothstep(.398,.67,weight+lace)*exp(-sq((h-2.8)*.16));
  float crest=6.8+lift*.41+1.51*(swell.g-.6)+1.85*(crown.r-.5);
  float veil=(.42*bank+.13*swell.x+.20*swell.g+.16*crown.g+.09*crown.r+lace)-.076*sq((y-crest)*.87);
  float strands=smoothstep(.585-.32*spread,.743+1.44*spread,veil);
  return support*(1.13*mass+.012*cap+.15*strands)*smoothstep(.009,.34,bank)*(1.-smoothstep(10.,12.85,abs(y)));
}
float lowCloud(Parcel p,float ds,bool fine){
  float y=p.y;
  vec4 rolls=cell(p,.0079,vec3(-.185),.70*ds);
  vec2 a=rolls.rg,b=rolls.ba;
  float crest=.49+.47*(p.column.r-.51)+.21*(p.column.b-.46)+.285*(a.x-.5)+.109*(a.y-.61)
    +.167*(b.x-.5)+.189*(b.y-.61);
  float h=y-c_deckHeight-(crest-.5)*24.;
  if(fine&&ds<5.){
    vec2 l=cell(p,.076,vec3(.092*b.g),3.25*ds).rg;
    crest+=((l.x-.5)*.118+(l.y-.61)*.155)*(1.-smoothstep(1.8,5.,ds));
  }
  float sheet=smoothstep(.344,.654,crest-.11*sq(h*.098));
  float deep=exp(-sq((y+54.)*.07))+.75*(1.-smoothstep(-96.,-53.,y));
  return (.202*sheet+.041*exp(-sq(h*.077)))*(1.-smoothstep(c_ceiling-7.,c_ceiling,y))+deep*(.067+.77*smoothstep(.39,.75,crest));
}
float cloudAt(Parcel p,float ds,bool fine){
  float relief;
  return p.y>=c_ceiling?highIce(p,ds,fine,relief):lowCloud(p,ds,fine);
}
// The short shadow cone stays in the sampled air parcel. Update the
// displacement in the rotating frame without repeating the weather lookup.
float cone(Parcel p,vec3 key,float rise,float distanceKm,float radius){
  p.y+=rise*distanceKm;
  p.a+=key*distanceKm;p.b+=key*distanceKm;
  return cloudAt(p,radius,radius<1.45&&fidelity>.8);
}
// At several kilometres from the lit point a cone sees many small
// filaments. Integrate their smooth parent envelope instead of marching
// high-frequency erosion through every distant shadow sample.
float diffuseDensity(vec4 column,float y){
  if(y>=c_ceiling){
    float bank=iceCover(column);
    float h=(y-c_iceHeight)/c_iceScale-5.1*(bank-.5);
    float sheet=smoothstep(.15,.83,bank)*exp(-.057*h*h);
    return .66*sheet+.086*bank*exp(-.45*sq(h-6.));
  }
  float crest=.49+.47*(column.r-.51)+.21*(column.b-.46);
  float h=y-c_deckHeight-(crest-.5)*24.;
  return (.16*smoothstep(.28,.65,crest)+.041)*exp(-.008*sq(h))+.2*(1.-smoothstep(-52.,-30.,y));
}
vec3 skyTone(vec3 ray,vec3 source,float h){
  float d=length(ray-source);
  float mu=sat(dot(ray,source));
  float horizon=exp(-abs(dot(ray,here)+.041)*8.);
  float a=smoothstep(-.21,.056,dot(source,here));
  vec3 sky=mix(c_skyHorizon,c_skyTop,smoothstep(-.09,.635,dot(ray,here)));
  sky+=mix(c_darkRim,c_solarRim,a)*horizon;
  sky+=vec3(.18,.207,.258)*pow(mu,7.)+vec3(.132,.137,.111)*pow(mu,64.);
  float disc=1.-smoothstep(c_sunDisc.x,c_sunDisc.y,d);
  float aureole=.0028/(.00068+d)*exp(-10.*d)+.197*exp(-45.*d)+.22*exp(-19.*d);
  sky+=vec3(1.,.959,.86)*(disc+aureole);
  return min(vec3(1.04),sky);
}
float nearbyMist(Parcel p,float ds){
  vec4 fog=cell(p,.096,vec3(0.),4.3*ds);
  vec2 fold=fog.rg,roll=fog.ba;
  vec2 edge=cell(p,.704,vec3(.069*roll.g+.15*roll.r),14.8*ds).rg;
  float puff=dot(fold,vec2(.21,.17))+dot(roll,vec2(.16,.18))+dot(edge,vec2(.16,.12));
  return smoothstep(.49,.652,puff);
}
// Distances stay in the same inertial coordinate system as the orbital
// ray. The light cone uses its local radial slope only over the first km.
vec3 volumeColor(vec3 ray,vec3 source,float angle){
  float h0=height;
  float up=dot(ray,here),solar=dot(source,here);
  vec3 startPos=eye*R;
  float mu=dot(ray,source),u=max(0.,mu);
  float forward=pow(u,7.),glow=pow(u,42.);
  float daylight=.094+.906*smoothstep(-.215,.164,solar);
  // Match the orbital illumination for the same solar altitude. Within
  // the atmosphere nearby diffuse light partly fills the shadows.
  float incident=.49*sqrt(max(.00001,solar))+.51*smoothstep(-.17,.71,solar);
  float adaptation=mix(.28,.88,smoothstep(42.,105.,h0));
  daylight*=mix(1.,incident,adaptation*smoothstep(-.215,.12,solar));
  float energy=.046+.954*smoothstep(-106.,34.,h0);
  vec3 light=vec3(.81+.19*energy,.9+.1*energy,1.)*sqrt(energy)*daylight;
  vec3 sky=skyTone(ray,source,height);
  vec3 back=sky*light;
  // Above the highest ice a ray with positive local slope cannot enter
  // a deeper convex shell. Use the same height convention at high latitude.
  float outward=dot(ray,here*shape*shape)/sq(radialScale(here));
  if(h0>c_iceHeight+c_iceHalf&&outward>.00025)return back;
  float start=enterClouds(startPos,ray,h0);
  if(start<0.||start>c_chartHalf.z*.89)return back;
  vec3 entry=normalize(startPos+ray*start);
  bool moving=stormOnRay(entry);
  float dh=h0<=c_hazeTop?outward:dot(ray,entry*shape*shape)/sq(radialScale(entry));
  // A tangent ray can stay inside the shell for hundreds of kilometres.
  // Change the distribution continuously when it tilts through the horizon.
  // Stop as soon as the real ellipsoid is left, also on the upward branch.
  float room=max(51.,min(c_hazeTop,h0)+106.);
  float span=min(416.,room/max(.072,abs(dh)));
  // Inside the ice, marching to the ceiling in a fixed number of steps
  // would sweep the sample points through the field as the ray tilts.
  // Place them at fixed distances instead and stop on leaving the haze.
  float inLayer=smoothstep(c_ceiling-4.,c_iceHeight-.47*c_iceHalf,h0)*
    (1.-smoothstep(c_hazeTop-5.,c_hazeTop+9.,h0));
  float top=min(c_hazeTop,h0);
  float adaptive=smoothstep(12.,34.,top);
  // Fixed integration points within each preset. No random temporal jitter.
  // Pair neighbouring rays in the distance. Their fixed quarter-step
  // offsets cancel in reconstruction. The pair does not change with time.
  float pair=mod(gl_FragCoord.x+gl_FragCoord.y,2.)-.5;
  float count=floor(24.+fidelity*(26.+30.*fidelity)+.5);
  vec3 key=normalize(mix(here,source,smoothstep(-.28,.074,solar)));
  vec3 keyBody=shiftWest(key,rotation);
  vec3 sunTint=mix(vec3(1.11,1.015,.925),c_sunTint,smoothstep(.02,.622,solar));
  vec3 airTint=c_scatter+c_scatterSun*u+c_scatterGlow*forward;
  float prev=0.,tr=1.,rangeSum=0.;
  float lower=1.-smoothstep(-2.,22.,h0);
  float beam=lampPower*(1.-smoothstep(.064,.874,angle))*(1.-smoothstep(41.,145.,h0));
  float reach=mix(38.,6.5,lower);
  vec3 illuminated=vec3(0.);
  float hazePath=start*(.000097+.00058/(1.+max(0.,h0-c_hazeTop)*.026));
  vec3 color=vec3(0.);
  for(int i=0;i<int(count);i++){
    float f=min((float(i)+1.)/count,1.);
    float scaled=f*(.063+.432*f+.505*sq(f*f*f));
    float end=span*mix((.157+.843*f)*f,scaled,adaptive);
    end=mix(end,min(13.,span)*(.24+.76*f)*f+max(0.,span-13.)*sq(sq(f*f)),lower);
    float anchored=f*(4.6+f*(31.4+f*f*(106.+274.*f*f*f)));
    end=mix(end,anchored,inLayer);
    float ds=end-prev;
    float stepPhase=pair*smoothstep(.72,2.1,ds)*smoothstep(60.,147.,start+prev);
    float d=start+prev+ds*(.5+.50*stepPhase+.067*(fract(float(i)*.618034)-.5));
    prev=end;
    vec3 loc=startPos+ray*d,n=normalize(loc);
    float y=altitudeAlong(startPos,ray,d,h0,n);
    if(y>c_hazeTop)break;
    float radius=max(ds*mix(.317,.74,smoothstep(29.,142.,d)),d*rayPitch);
    bool cloud=y<c_ceiling||abs(y-c_iceHeight)<c_iceHalf;
    if(!cloud&&y>c_iceHeight)continue;
    Parcel parcel=parcelAt(n,y,moving);
    float smallScale=0.;
    float dense=y>=c_ceiling?highIce(parcel,radius,true,smallScale):lowCloud(parcel,radius,true);
    float low=1.-smoothstep(-44.,26.,y);
    float suspended=0.;
    if(lower>0.&&d<13.){
      float detail=lower*(1.-smoothstep(6.5,13.,d));
      suspended=nearbyMist(parcel,radius);
      dense=dense*mix(1.,.092+1.6*suspended,detail)+detail*(.017+.312*suspended*suspended);
    }
    float baseHaze=(.00091+.022*low)*(1.-smoothstep(c_iceHeight-.6*c_iceScale,c_hazeTop,y));
    float opacity=1.-exp(-ds*(dense+baseHaze));
    float ambientLight=.171+.829*smoothstep(-61.,33.,y);
    float facing=.5+.5*up;
    vec3 medium=airTint*(.13+.45*ambientLight)+vec3(.26,.196,.137)*glow;
    // Thin cloud edges, lofted haze and clear air meet continuously.
    // Turning the light term on at a hard density leaves stripes in gaps.
    if(dense>.00062){
      float rise=dot(key,n);
      vec3 shadowDir=fieldAxes*(keyBody+.6*rise*shiftWest(n,rotation));
      float s1=cone(parcel,shadowDir,rise,.91,max(.5,radius));
      vec4 penumbra=localColumn(normalize(loc+key*8.6));
      float s2=diffuseDensity(penumbra,y+5.1*rise);
      float s3=diffuseDensity(penumbra,y+12.8*rise);
      float optical=.45*dense+2.52*s1+4.41*s2+7.82*s3;
      float sunHeight=dot(n*shape*shape,source)/sq(radialScale(n));
      if(y<c_ceiling&&y> -41.&&sunHeight>.052){
        // Cross-layer shadow from the actual bank above the illuminated
        // point. Project in 3D even at grazing illumination near a pole.
        vec3 above=loc+source*((c_iceHeight-y)/sunHeight);
        float correct=c_iceHeight-(length(above)-radialRadius(normalize(above)));
        above+=source*(correct/max(.05,dot(source,normalize(above)*shape*shape)));
        vec4 cap=localColumn(normalize(above));
        float across=smoothstep(-41.,-26.,y)*(1.-smoothstep(c_ceiling-11.,c_ceiling,y));
        optical+=3.1*across*smoothstep(.18,.79,iceCover(cap))*smoothstep(.052,.15,sunHeight);
      }
      float direct=.696*exp(-1.05*optical)+.304*exp(-.158*optical);
      float relief=sat(.55+1.57*(dense-s1)+.54*(s1-s2));
      float powder=1.-exp(-dense*9.);
      float silver=.401+.776*relief+.37*forward+.28*glow;
      float horizonScatter=1.-exp(-.0046*(d-start)-hazePath);
      vec3 ambient=mix(c_ambientDark,c_ambientBright,.19*ambientLight+.22*direct+.37*relief+.22*facing);
      float level=(y-c_iceHeight)/c_iceScale;
      float litCrest=powder*(.4+.6*smoothstep(-7.6,8.4,level));
      vec3 col=(ambient*(.778+.314*litCrest)+sunTint*direct*silver)*(.083+.917*ambientLight);
      col+=sunTint*.083*smoothstep(-.6,12.4,level)*powder;
      // Preserve the local deep colour, including the centre of dark vortices.
      float deck=parcel.column.r+.15*(parcel.column.b-.46);
      col*=mix(.72+.48*deck,1.,smoothstep(5.,16.,y));
      col*=1.+smallScale*(.82+.42*direct)*smoothstep(.004,.19,dense);
      col=min(col,vec3(.809))+.21*(1.-exp(-4.42*max(vec3(0.),col-.809)));
      col=mix(col,airTint+c_skyFill*facing,horizonScatter);
      medium=mix(medium,col,smoothstep(.00062,.0034,dense)*dense/(baseHaze+dense));
    }
    if(beam>.0&&d<3.*reach){
      float scatter=.27+.39*smoothstep(.04,.44,dense)+.94*suspended;
      float lamp=tr*tr*opacity*scatter/(1.+sq(d/reach));
      illuminated+=lamp*mix(c_lamp,vec3(1.,.949,.812),suspended);
    }
    color+=tr*opacity*medium;
    rangeSum+=tr*opacity*min(7500.,d);
    tr*=1.-opacity;
    if(tr<.0035)break;
  }
  float range=rangeSum/max(.01,1.-tr);
  rangeCode=mix(log2(1.+range)/13.,1.,smoothstep(.9,1.,tr));
  float grazing=(1.-smoothstep(.052,.185,abs(up)))*(1.-smoothstep(96.,217.,h0));
  float veil=.89*grazing*smoothstep(235.,820.,range);
  vec3 scene=mix(color*light+tr*back,back,veil);
  return scene+beam*(1.-exp(-illuminated*mix(1.67,1.98,lower)))*max(vec3(0.),1.073-.72*scene);
}
uniform vec2 rayScale;
void main(){
  vec2 screen=(uv0*rayScale-center)*lens;
  vec3 ray=normalize(front+east*screen.x+zenith*screen.y);
  vec3 rgb=volumeColor(ray,sun,length(screen));
  rgb*=.035+.965*smoothstep(-154.,-65.,height);
  gl_FragColor=vec4(clamp(rgb,0.,1.),rangeCode);
}
