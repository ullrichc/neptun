// Public model contract. There is deliberately no named planet, view,
// camera path or random seed from the current session in this module.
export const WEATHER_LIFE=36000, GUST_LIFE=900;
export const CLOUD_LIMIT=470, VOLUME_LIMIT=265, HAZE_TOP=44;
export const CHART_HALF_KM=Object.freeze([258,1160,5800]);
// Allow for the slant to the sky at the top of the volume, the 416 km
// integration interval and a shallow projection of the sunlight.
export function chartSizes(p){
  const reach=Math.sqrt(VOLUME_LIMIT*(2*p.radius+VOLUME_LIMIT));
  return [...CHART_HALF_KM.slice(0,2),Math.max(CHART_HALF_KM[2],Math.ceil((reach+1600)*1.12))];
}
export function eddyResponse(p,reference){
  const core=Math.exp(-.5*Math.log(p/reference)**2);
  return [core,Math.exp(-.5*(Math.log(p/.48)/1.04)**2)+.22*core];
}
// Width is the vertical distance from the optical centre to the top.
// A future profile can move and thin this layer without moving 1 bar.
export function cloudLevels(p){
  const iceHalf=p.iceHalf??Math.min(12.85,.45*p.iceHeight);
  const ceiling=Math.min(13.,.45*p.iceHeight,p.iceHeight-iceHalf);
  const hazeTop=p.hazeTop??Math.max(HAZE_TOP,p.iceHeight+iceHalf+1.4);
  if(!(iceHalf>0&&ceiling>0&&hazeTop>p.iceHeight+iceHalf&&hazeTop<VOLUME_LIMIT-80))
    throw new Error('Invalid layer separation or haze altitude');
  return {iceHalf,ceiling,hazeTop,iceScale:iceHalf/12.85};
}
const TWO_PI=2*Math.PI;
const frac=x=>x-Math.floor(x);
const format=n=>{
  if(!Number.isFinite(n))throw new Error('Invalid atmosphere parameter');
  return Number.isInteger(n)?n+'.0':n.toPrecision(12);
};
export function cloudConstants(p){
  if(!(p.radius>0&&p.polar>0&&p.iceHeight>0&&
    p.deckHeight<=0&&p.icePressure>0&&p.deckPressure>0&&p.corePressure>0))
    throw new Error('Invalid cloud profile');
  if(!(Number.isInteger(p.stormCount)&&p.stormCount>=0))throw new Error('Invalid storm count');
  const slots=Math.max(1,p.stormCount);
  const sizes=`const int stormCount=${p.stormCount};\nconst int stormSlots=${slots};\n`;
  const {stormCount,windFloor,flightLatitude,flightHeight,visible,companions,...physical}=p;
  const vector=v=>{
    if(!Array.isArray(v)||v.length!==3)throw new Error('Invalid optical vector');
    return 'vec3('+v.map(format).join(',')+')';
  };
  const matrix=visible?.matrix??[[1,0,0],[0,1,0],[0,0,1]];
  if(matrix.length!==3)throw new Error('Invalid colour matrix');
  const opacity=Array.from({length:slots},(_,i)=>vector(companions?.[i]??[.6,0,0]));
  const optics='const bool hasOptics='+(visible?'true':'false')+';\n'+
    'const vec3 c_minnaert='+vector(visible?.minnaert??[1,1,1])+';\n'+
    'const mat3 c_toRGB=mat3('+matrix.map(vector).join(',')+');\n'+
    'const vec3 c_companions[stormSlots]=vec3[stormSlots]('+opacity.join(',')+');\n';
  const equator=(visible?.bands?.[180]??[0,0,0]).map(x=>x*.0001);
  const constants={equator,wave:visible?.wave??[0,0,0],bandContrast:1,tracerGain:1,exposure:1.24,...physical,chartHalf:chartSizes(p),
    iceEddy:eddyResponse(p.icePressure,p.corePressure),deckEddy:eddyResponse(p.deckPressure,p.corePressure),
    weatherLife:WEATHER_LIFE,gustLife:GUST_LIFE,
    farLimit:VOLUME_LIMIT,...cloudLevels(p)};
  return sizes+optics+Object.entries(constants).map(([id,v])=>{
    const type=Array.isArray(v)?'vec'+v.length:'float';
    const value=Array.isArray(v)?type+'('+v.map(format).join(',')+')':format(v);
    return 'const '+type+' c_'+id+'='+value+';';
  }).join('\n')+'\n';
}
export function waveDrift(time,rate=0){
  // East-positive degrees per Earth day, independent of jet advection.
  return ((time/86400*rate)%360)*(Math.PI/180);
}
export function setCloudPhase(u,time,radius,rate=0){
  if(u.waveLongitude)u.waveLongitude.value=waveDrift(time,rate);
  // Successive tracer populations follow the same wind. Their endpoints
  // match even across t=0, on a reversed clock and after very long jumps.
  const a=time/WEATHER_LIFE,b=time/GUST_LIFE;
  if(u.iceFrame)u.iceFrame.value=((Math.floor(a)%4)+4)%4;
  u.flow.value.set(frac(a),frac(Math.floor(a)*.321789),WEATHER_LIFE/(TWO_PI*radius*1000));
  if(u.waveTime)u.waveTime.value.set(time*.0061%TWO_PI,time*-.035%TWO_PI,time*-.0087%TWO_PI,time*.021%TWO_PI);
  if(u.gust)u.gust.value.set(frac(b),frac(Math.floor(b)*.217383),frac((Math.floor(b)+1)*.217383));
}
