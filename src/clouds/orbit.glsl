vec3 encodeDisplay(vec3 linearRGB){
  vec3 v=max(linearRGB,vec3(0.));
  return mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(vec3(.0031308),v));
}
vec3 localBandColour(vec3 reflectance,float deck){
  // The same band profile sets the colour of the underlying deck. Extra
  // contrast at short distances is an illustration of local relief.
  vec3 tone=encodeDisplay(c_exposure*(reflectance*c_toRGB));
  float detail=deck-.55;
  if(mode==0.){
    vec3 rich=vec3(.30,.86,1.)*pow(max(vec3(.01),tone),vec3(1.47,1.43,1.31));
    return rich*.92+.48*(reflectance-c_equator)*c_toRGB+vec3(.51,.65,.53)*detail;
  }
  return tone*vec3(.801,.907,.919)+vec3(.305,.218,.193)*detail;
}
vec3 observableDisc(vec4 optical,float mu,float incidence,vec3 cloud,float variation,
                    vec3 night,float span){
  // OPAL maps are corrected to normal incidence.
  vec3 reflectance=optical.rgb;
  float dark=optical.w;
  float day=smoothstep(-.05,.10,incidence);
  float illumination=max(.009,incidence);
  // Minnaert is empirical for small phase angles. Bound the reciprocal
  // near a grazing ray and roll off the chromatic effect in twilight.
  float emission=max(max(mu,.19),.87*illumination);
  vec3 k=mix(vec3(.77),c_minnaert,smoothstep(.06,.68,incidence)*(.63+.37*smoothstep(.10,.51,mu)));
  vec3 photometry=pow(vec3(illumination*emission),k)/emission;
  vec3 filtered=reflectance*photometry;
  // mat3 was loaded by rows. This row-vector product maps filter
  // radiance, not three arbitrary primaries, to linear display RGB.
  vec3 linear=(filtered*c_toRGB)*c_exposure;
  vec3 color=encodeDisplay(linear);
  float brightness=clamp(dot(color,vec3(.2126,.7152,.0722)),.0,1.);
  float grazing=1.-smoothstep(.035,.48,mu);
  vec3 cool=vec3(.92,.983,1.03)*brightness;
  color=mix(color,cool,.33*grazing);
  float trans=smoothstep(.04,.40,mu);
  float opacity=1.-smoothstep(2350.,33000.,span);
  float contrast=mode==0.?1.:0.;
  float cloudDetail=.42+.58*trans;
  // Only a weak residue of the simulated deep field survives spatial
  // averaging. Keep the optical signature of the larger named vortices.
  float grainy=.47*(cloud.r-.55)+.42*(cloud.b-.46)+.41*variation;
  float wisps=pow(sat(cloud.g),.88)*clamp(.94+1.50*variation+.49*(cloud.b-.47),.46,1.32);
  if(mode==0.){
    vec3 rich=vec3(.30,.86,1.)*pow(max(vec3(.01),color),vec3(1.47,1.43,1.31));
    vec3 neutral=c_equator;
    vec3 difference=(reflectance-neutral)*c_toRGB;
    color=rich+brightness*(difference*vec3(.93,.74,.50)+.53*(reflectance.g-neutral.g));
  }
  color+=brightness*cloudDetail*c_bandContrast*grainy*(.092+.14*opacity+.45*contrast);
  color*=1.-cloudDetail*dark*(.091+.129*contrast+.070*opacity);
  vec3 white=vec3(1.,.992,1.)*min(1.045,brightness*1.235);
  color=mix(color,white,sat((.89+.45*contrast+.22*opacity)*cloudDetail*wisps));
  color*=1.-.11*pow(1.-mu,5.);
  // This is an appearance model. Near the terminator scattered light
  // continues smoothly onto the same dark side as the cloud-flight view.
  return mix(night*vec3(.23,.41,.62),color,day);
}
vec3 planet(vec3 p,vec3 ray,float angle,float sampleKm){
  vec3 n=normalize(p*shape*shape);
  float mu=max(0.,dot(-ray,n)),cosSun=dot(n,sun);
  vec2 uv=coord(p);
  float lat=(.5-uv.y)*180.,z=zonalAt(latitude(p));
  // The planet shader and the volume use the same material coordinates.
  // Ice is visible in front of the aerosol deck, especially at the limb.
  vec3 icePoint=atIce(p*R,-ray);
  vec4 flowUnused;
  vec4 optics;
  vec4 ice=weatherColumn(normalize(icePoint),sampleKm,true,flowUnused,optics);
  bool visual=hasOptics&&archiveMode<.5&&mode<1.5;
  float span=lens.y*(parallelView>.5?R:length(eye*R-icePoint));
  float local=(1.-smoothstep(23000.,41000.,span))*smoothstep(.07,.39,mu)/(1.+sq(span/7100.));
  float nearWeight=1.-smoothstep(8.,87.,visual?span/815.:sampleKm);
  vec4 base=ice;
  if(nearWeight>.001){
    base=mix(ice,weatherColumn(normalize(p),sampleKm,false),nearWeight);
  }
  vec3 c=vec3(base.r,ice.g,base.b);
  float bank=iceCover(ice);
  float storm=sat(c.g*1.35);
  float variation=ice.a-.5;
  float deck=c.r+.12*(c.b-.5)+.058*variation;
  float day=smoothstep(-.17,.71,cosSun);
  float twilight=smoothstep(-.23,.12,cosSun);
  float direct=pow(max(.00001,cosSun),.5)*.49+.51*day;
  float optical=clamp(1.-mu,0.,1.);
  float litLimb=pow(optical,2.4);
  vec3 light=visual?localBandColour(optics.rgb,deck):deckColour(deck,lat,c,variation);
  if(mode==2.)light=mix(vec3(.07,.058,.245),vec3(.644,.25,.378),sat(deck*.67+c.b*.17));
  if(mode==3.)light=mix(vec3(.97,.492,.18),vec3(.047,.69,.79),smoothstep(-44.,44.,z))*(.49+.00072*abs(z)+.42*deck);
  float high=pow(storm,1.16)*(1.+.21*ice.a);
  if(archiveMode<.5&&mode<2.5){
    // Features retain their locations as the footprint changes. Very small
    // ice banks have low visible contrast when averaged over a large area.
    // Screen coverage controls the detail. A change in the render buffer
    // resolution alone must never change the contrast of the whole globe.
    if(!visual)local=(1.-smoothstep(5.,46.,sampleKm))*smoothstep(.07,.39,mu);
    float bright=smoothstep(.36,.86,bank);
    float coverage=.21*bank+.79*bright;
    float relief=local*clamp(.17+1.6*ice.a,.0,1.1);
    float shadow=0.;
    if(local>.002&&cosSun>.03){
      vec3 shade=atIce(p*R,sun);
      vec4 overhead=weatherColumn(normalize(shade),sampleKm,true);
      shadow=iceCover(overhead)*smoothstep(.03,.31,cosSun);
    }
    float thickness=smoothstep(.17,.93,bank);
    float hole=(1.-thickness);
    light*=1.-local*hole*(.18+.27*shadow);
    light+=local*(vec3(.28,.29,.30)*(ice.a-.52)+vec3(.063,.078,.083)*(c.b-.45));
    high=mix(high,high*(.21+.23*thickness),local);
    high=max(high,coverage*(.063+.76*relief));
  }
  colourIce(light,high,c,ice,deck,visual?span/815.:sampleKm);
  light=mix(light,mode==2.?vec3(1.,.94,.66):vec3(.934,.985,1.07),sat(high*.96));
  if(mode==3.)light+=exp(-abs(fract(uv.y*18.-.5)-.5)*190.)*vec3(.2,.26,.24);
  vec3 ambient=c_night+.29*c_nightScatter*(1.-smoothstep(-.33,.55,angle));
  if(mode>=2.)ambient+=vec3(.31,.345,.406);
  vec3 color=light*(ambient+(1.-ambient)*vec3(.96,.977,1.)*direct);
  // Multiple-scattered blue light near the terminator.
  color+=c_twilight*twilight*(1.-day);
  color+=c_litRim*day*litLimb;
  vec3 haze=mode==1.?c_haze:vec3(.451,.788,1.099);
  color=mix(color,haze,litLimb*(.055+.56*twilight));
  float farLimb=mix(.43,1.,smoothstep(500.,12500.,height));
  color+=vec3(.41,.44,.52)*pow(optical,7.)*(twilight*.91+.095)*farLimb;
  color+=vec3(.115,.131,.163)*pow(optical,8.)*(.92*day+.04)*farLimb;
  if(visual&&local<1.){
    vec3 farColour=observableDisc(optics,mu,cosSun,c,variation,ambient,span);
    color=mix(farColour,color,local);
  }
  if(lampPower>.5&&height>70.){
    float gain=(1.-smoothstep(-.12,.52,cosSun))*smoothstep(70.,200.,height);
    color=mix(color,light*vec3(.76,.863,.97)*(.75+.25*mu),gain*.93);
  }
  if(showGrid>.5)color=gridOverlay(color,uv,mu);
  return color;
}
// Reconstruct only the participating medium at reduced resolution. Mix
// here, after reconstruction, so the actual planet retains every pixel.
float volumeWeight(vec3 ray){
  float limb=smoothstep(.02,.24,-dot(ray,here));
  float mist=1.-smoothstep(c_hazeTop,max(176.,c_hazeTop+62.),height);
  return useVolume*mix(mist,1.-smoothstep(c_hazeTop+10.,c_farLimit,height),limb);
}
void main(){
  vec2 screen=(uv0-center)*lens;
  vec3 skyRay=normalize(front+east*screen.x+zenith*screen.y);
  vec3 ray=parallelView>0.?front:skyRay;
  vec3 cameraEye=eye+parallelView*(east*screen.x+zenith*screen.y);
  vec3 origin=cameraEye*shape,dir=ray*shape;
  float dd=dot(dir,dir),t=-dot(dir,origin)/dd;
  float near2=dot(origin+t*dir,origin+t*dir);
  float diff=1.-near2;
  float surface=t-sqrt(max(0.,diff)/dd);
  float border=length(fwidth(skyRay))*.5;
  float width=min(.012,max(.000014,border*max(t,.035)));
  float gap=sqrt(near2)-1.;
  vec3 col=vec3(0.);
  vec3 p=cameraEye+surface*ray;
  float pixel=R*max(length(dFdx(p)),length(dFdy(p)));
  float volume=volumeWeight(ray);
  if(volume<1.){
    vec3 sky=vec3(0.);
    if(gap>-width || t<0. || height<0.) sky=deepSpace(skyRay)+sunLight(skyRay);
    float farthest=1.e7;
    float angle=dot(here,sun);
    col=sky;
    if(t>0. && surface<farthest && gap<width && height>0.){
      vec3 paint=vec3(0.);
      if(archiveMode>=2.)paint=archived(coord(p),normalize(p*shape*shape));
      else paint=planet(p,ray,angle,pixel);
      float fill=1.-smoothstep(-width,width,gap);
      col=mix(sky,paint,fill);
      farthest=surface;
    }
    // Grazing rays can cross the ice but miss the reference ellipsoid.
    float frost=0.;
    float outside=smoothstep(-width,width,gap);
    if(archiveMode<.5&&height>c_hazeTop&&height<8500.&&t>0.&&outside>0.&&gap<(c_iceHeight+c_iceHalf)/c_polar+width){
      float level=c_iceHeight/R*radialScale(normalize(cameraEye+t*ray));
      float edge=max(width,1.08*c_iceHalf/R);
      float hit=outside*(1.-smoothstep(level-edge,level+edge,gap));
      if(hit>.001){
        vec3 n=iceLimb(cameraEye,ray,t,near2,dd);
        float km=R*border*t*6.;
        float ice=iceCover(weatherColumn(n,km,true));
        float day=smoothstep(-.19,.46,dot(n,sun));
        // Optical depth increases towards the deck. There must be no
        // second dark outline between the two geometric intersections.
        float thick=1.-smoothstep(.0,level+edge,gap);
        frost=hit*mix(.72+.28*ice,1.,thick)*(1.-smoothstep(2150.,8500.,height));
        vec3 top=mix(c_ambientBright,vec3(.87,.971,1.),.54+.35*ice);
        top=mix(top,vec3(.82,.963,1.),thick);
        col+=frost*(top*(.069+.931*day)-sky);
      }
    }
    if(archiveMode<2.&&t>0.&&outside>0.&&surface<farthest+width && height>1.){
      vec3 rim=normalize(cameraEye+t*ray);
      float illum=smoothstep(-.25,.67,dot(rim,sun));
      float glow=exp(-max(0.,gap)*152.)*.77+exp(-max(0.,gap)*31.)*.24+exp(-max(0.,gap)*8.)*.057;
      float rimGain=mix(.62,1.,smoothstep(1000.,13000.,height))*outside*(1.-.91*frost);
      if(hasOptics&&archiveMode<.5&&mode<1.5){
        float closeView=1.-smoothstep(540.,5500.,height);
        rimGain*=mix(.046,.89,closeView);
      }
      col+=vec3(.125,.52,1.)*smoothstep(.0,.11,t)*glow*(.104+1.23*illum)*smoothstep(3.,590.,height)*rimGain;
      col+=vec3(.72,.79,1.)*exp(-max(0.,gap)*398.)*illum*.7*smoothstep(.0,.11,t)*smoothstep(12.,530.,height)*rimGain;
    }
    if(archiveMode<.5&&abs(eye.y)>.00001 && parallelView<.5)col=rings(ray,farthest,col);
  }
  if(volume>0.)col=mix(col,texture2D(resolvedClouds,uv0).rgb,volume);
  // A gradual colour grade also on an upward-facing sky.
  float grade=max(1.-smoothstep(175.,245.,height),t>0.?1.-smoothstep(.0,.06,gap):0.);
  if(grade>0.) {
    vec3 axis=vec3(.577350269);
    float c=cos(colorTune.x);
    vec3 toned=col*c+cross(axis,col)*sin(colorTune.x)+axis*dot(axis,col)*(1.-c);
    toned=mix(vec3(dot(toned,vec3(.2126,.7152,.0722))),toned,colorTune.y);
    col=mix(col,toned*colorTune.z,grade);
  }
  if(heat>.02) {
    vec2 p=uv0-.5;
    float flick=noise3(vec2(atan(p.y,p.x)*.42+clock*.01,length(p)*.58-clock*.45)).g;
    col+=vec3(1.,.352,.08)*heat*smoothstep(.22,.75,length(p))*(.38+flick*1.2);
  }
  col+=mix(.0057,.0021,volume)*(hash12(gl_FragCoord.xy)-.5);
  gl_FragColor=vec4(clamp(col,0.,1.),1.);
}
