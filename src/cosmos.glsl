precision highp float;
varying vec2 uv0;
uniform vec3 eye, front, east, zenith, sun, here, colorTune;
uniform vec3 flow;
uniform sampler2D resolvedClouds;
uniform float useVolume;
uniform float arcCenter,stellarAtlas;
uniform vec3 ringArcs[3];
uniform float parallelView,showGrid,prime;
uniform vec2 lens, center;
uniform float windBands[46];
uniform float lampPower,height, rotation, dust, clock, heat, mode;
uniform sampler2D weather, grain, vortices, archiveMap;
uniform float archiveMode, mapShift, cloudLevel;

const float PI=3.14159265359;
/*CLOUD_CONSTANTS*/
float sat(float v){return clamp(v,0.,1.);}
float sq(float a){return a*a;}
float hash12(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec3 noise3(vec2 p){return texture2D(grain,p).xyz;}
/*CLOUD_GEOMETRY*/
vec3 stars(vec2 p,float cut,float scale){
  vec2 cell=floor(p);
  vec2 f=fract(p);
  float z=hash12(cell);
  vec2 q=f-vec2(.15+.7*hash12(cell+11.7),.15+.7*hash12(cell-9.3));
  float b=sat((z-cut)/(1.-cut));
  float r=length(q)/(scale*(.48+b*b*.64));
  float v=exp(-r*r*1.6)+exp(-r*.76)*.18;
  v+=.22*(exp(-abs(q.x)/(.124*scale))+exp(-abs(q.y)/(.124*scale)))*exp(-r*.59);
  vec3 color=mix(vec3(.55,.74,1.),vec3(1.,.945,.84),hash12(cell+5.32));
  return color*v*b;
}
vec3 deepSpace(vec3 ray){
  vec3 dir=ray;
  float span=max(.00001,length(fwidth(dir)));
  vec2 s=vec2(atan(dir.x,-dir.z),asin(clamp(dir.y,-1.,1.)));
  vec2 uv=s*vec2(.158999,.25);
  vec3 tint=noise3(uv*1.3+vec2(.03,.94));
  vec3 filaments=noise3(uv*3.1+tint.rg*.073);
  float field=dot(dir,vec3(-.44,.819,.36))+(tint.r-.48)*.24;
  float wash=exp(-field*field*6.8)*(.45*tint.r+.48*filaments.r+.34*tint.b);
  vec3 sky=vec3(.008,.015,.032)+vec3(.045,.078,.147)*wash*(.18+tint.g);
  sky+=vec3(.032,.024,.044)*exp(-field*field*62.)*filaments.g;
  if(stellarAtlas>.5)return sky;
  // Three populations, fixed on the sky as the camera moves.
  float px=clamp(span*.5,.00032,.003);
  vec2 coord=s*vec2(1.,1.);
  sky+=stars(coord*vec2(178.25,172.),.937,max(.077,px*92.))*(.56+.25*wash);
  sky+=stars(coord*vec2(70.03,71.)+2.49,.916,max(.046,px*51.))*.96;
  sky+=stars(coord*vec2(24.03,25.)-5.31,.939,max(.032,px*27.))*1.6;
  return sky;
}
vec3 sunLight(vec3 ray){
  vec3 d=ray-sun;
  float l=length(d),a=dot(d,zenith),b=dot(d,east);
  return vec3(1.,.94,.83)*((1.-smoothstep(.000135,.000155,l))+.004/(.00054+l)*exp(-l*5.)
    +.17*exp(-abs(a)*230.-abs(b)*10.)+.136*exp(-abs(b)*490.-abs(a)*21.));
}
float ring(float r,float d,float width,float pixel){
  float w=max(width,.63*pixel);
  return (1.-smoothstep(w*.27,w,abs(r-d)))*min(1.,sqrt(width/w));
}
vec3 rings(vec3 ray,float limit,vec3 color){
  float t=-eye.y/(abs(ray.y)<1.e-7?1.e-7:ray.y);
  vec3 p=(eye+t*ray)*R;
  float d=length(p.xz),dd=max(fwidth(d),1.);
  if(t>0. && t<limit && d>38700. && d<66500.){
    float dusting=.073*ring(d,41900.,1280.,dd)+.29*ring(d,53200.,76.,dd)
      +.066*ring(d,55200.,2300.,dd)+.175*ring(d,57200.,79.,dd)
      +.071*ring(d,61953.,40.,dd)+.31*ring(d,62933.,36.,dd);
    // Filter the narrow arcs over the pixel footprint. Only the location
    // and motion use fitted data. Faint rings get a visibility boost.
    float arc=0.;
    if(abs(d-62933.)<max(dd*2.,120.)){
      float a=mod(atan(p.x,p.z)-arcCenter+PI,2.*PI)-PI;
      float deg=a*57.29578;
      for(int i=0;i<3;i++){
        vec3 k=ringArcs[i];
        arc+=k.z*exp(-.82*sq((deg-k.x)/k.y));
      }
      arc*=.88+.12*sin(deg*3.35);
      arc*=1.32*ring(d,62933.,12.,dd)+.21*ring(d,62933.,57.,dd)+.066*ring(d,62933.,142.,dd);
    }
    float illum=dot(p,sun)<0.?smoothstep(R-28.,R+28.,length(cross(p,sun))):1.;
    float lit=max(.055+.945*illum,.62*lampPower);
    float grainScale=mix(.14,.015,smoothstep(8.,64.,dd));
    float clump=1.+grainScale*(hash12(vec2(floor(d/34.),57.))-.5);
    color+=lit*clump*(dusting*vec3(.76,.80,.88)+arc*vec3(1.,.876,.685));
  }
  return color;
}
/*CLOUD_FIELD*/
vec3 gridOverlay(vec3 color,vec2 uv,float mu){
  vec2 coord=vec2(uv.x-.5-prime,.25-.5*uv.y);
  vec2 stepGrad=fwidth(coord);
  vec2 grid=abs(fract(coord*12.+.5)-.5)/max(stepGrad*12.,vec2(.0001));
  float fade=smoothstep(.04,.28,mu);
  float line=(1.-smoothstep(.0,1.13,min(grid.x,grid.y)))*fade;
  float base=1.-smoothstep(.01,1.38,abs(fract(coord.x+.5)-.5)/max(stepGrad.x,.000001));
  color=mix(color,vec3(.11,.24,.31),line*.47);
  return mix(color,vec3(.98,.87,.58),base*fade*.91);
}
vec3 archived(vec2 uv,vec3 n){
  // F467M mosaics are sampled in planetographic latitude, south at row 0.
  float north=asin(clamp(n.y,-1.,1.))/PI+.5;
  float x=fract(uv.x-.5+mapShift);
  float q=texture2D(archiveMap,vec2(x,north)).r*255.;
  if(q<5. || archiveMode==3.){
    float k=mod(floor((gl_FragCoord.x-gl_FragCoord.y)/2.),5.)<1.?.22:0.;
    return vec3(.064,.112,.166)+vec3(.14,.20,.27)*k;
  }
  float d=(q-128.)/1200.;
  // Piecewise linear colour scale for an absolute I/F difference.
  vec3 c=mix(vec3(.016,.043,.125),vec3(.055,.239,.458),smoothstep(-.1,-.04,d));
  c=mix(c,vec3(.456,.72,.831),smoothstep(-.045,0.,d));
  return mix(c,vec3(1.,.945,.726),smoothstep(.0,.04,d));
}
vec3 deckColour(float deck,float lat,vec3 c,float variation){
  // Contrast-enhanced palette. The natural channel is deliberately paler.
  vec3 light=mix(vec3(.078,.219,.55),vec3(.255,.588,.975),smoothstep(.015,.66,deck));
  light=mix(light,vec3(.53,.804,1.),smoothstep(.52,1.08,deck));
  light+=vec3(.02,.036,.027)*(c.b-.5);
  light+=vec3(.041,.085,.081)*deck;
  if(mode==1.)light=mix(vec3(.395,.627,.757),vec3(.699,.90,.988),sat(.03+.86*deck));
  return light;
}
void colourIce(inout vec3 light,inout float high,vec3 c,vec4 ice,float deck,float sampleKm){
  if(archiveMode==1.){
    // Global measured (or fitted) near-IR signal drives a schematic cloud mask.
    // No claim about spatial distribution or dark-vortex intensity.
    float bodies=c.g*.93+c.b*.16+.216*ice.a;
    high=sat(smoothstep(.71-.45*cloudLevel,1.08-.53*cloudLevel,bodies)*(.27+.89*cloudLevel));
    light=mix(vec3(.042,.098,.195),vec3(.186,.365,.516),sat(.04+deck*.95));
  }
}
/*CLOUD_ORBIT*/
