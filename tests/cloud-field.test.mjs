import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V,Vector4} from 'three';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {R,POLAR,RAD,altitude,atmosphere,jet,place,wind,surfaceRadius,weather,STORMS,stormLon} from '../src/physics.js';
import {CLOUDS as profile} from '../src/cloud-profile.js';
import {AtlasCamera,composition} from '../src/atlas-camera.js';
import {cloudSpeed,setStormUniforms} from '../src/cloud-motion.js';
import {shellRange} from '../src/pose.js';
import {cloudConstants,cloudLevels,chartSizes,eddyResponse,CLOUD_LIMIT,CHART_HALF_KM,GUST_LIFE,HAZE_TOP,VOLUME_LIMIT,WEATHER_LIFE,setCloudPhase} from '../src/clouds/model.js';
import {bandVelocity,cloudIntersection,tracerPosition} from './cloud-reference.js';

const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,`${a} / ${b} (±${tolerance})`);
const hooks=registerHooks({load(url,ctx,next){
  if(!url.endsWith('.glsl'))return next(url,ctx);
  return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8'))};
}});
const {skyProgram,volumeProgram,WeatherCache}=await import('../src/clouds/program.js');
const {default:sky}=await import('../src/cosmos.glsl');
const {makeTurbulence}=await import('../src/turbulence.js');
hooks.deregister();
const shaders=[skyProgram(sky,profile),volumeProgram(profile)];

test('Die Wolken folgen dem Druckprofil und den zwei Windgesetzen',()=>{
  close(profile.radius,R);close(profile.polar,POLAR);
  close(atmosphere(profile.iceHeight).p,profile.icePressure,.001);
  const layers=cloudLevels(profile);
  assert.ok(profile.iceHeight+layers.iceHalf<=layers.hazeTop);
  assert.ok(profile.flightHeight>=profile.iceHeight+layers.iceHalf);
  for(let i=-720;i<=720;i++){
    const lat=i/8;
    close(bandVelocity(profile,wind(lat)),jet(lat,profile.icePressure));
    close(wind(lat),jet(lat,profile.deckPressure));
  }
});

test('Beim Schrägblick treffen Strahlen das richtige Druckniveau in beiden Hemisphären',()=>{
  for(const lat of [-89.8,-60,-45,0,45,65,89.8]){
    const up=place(0,lat,0).normalize(),north=new V(0,Math.cos(lat*RAD),-Math.sin(lat*RAD));
    for(const level of [0,profile.iceHeight,HAZE_TOP]){
      for(const h of [level+.005,73,191.3,340,340.3,6545,20000]){
        const eye=place(0,lat,h);
        for(const slope of [-90,-57,-20,-10,0,10,20,57,90]){
          const dir=up.clone().multiplyScalar(-Math.sin(Math.abs(slope)*RAD))
            .addScaledVector(north,(slope<0?-1:1)*Math.cos(slope*RAD));
          const d=cloudIntersection(profile,eye,dir,level),real=shellRange(eye,dir,level);
          if(real===null){assert.equal(d,null);continue}
          assert.ok(d>0);
          close(d,real,.0005);
          close(altitude(eye.clone().addScaledVector(dir,d)),level,.00006);
          if(lat===45&&h===340&&level===profile.iceHeight&&Math.abs(slope)===20){
            const reference=R===25559?[891.73,1027.10]:[907.61,1008.33];
            close(d,reference[slope<0?0:1],.01);
          }
        }
      }
    }
  }
});

test('Jede Schicht bleibt am Nord- und Südpol sowie über 180° stetig',()=>{
  for(const t of [-75000,0,1234.5,35999,40320000]){
    for(const p of [profile.deckPressure,profile.icePressure]){
      const at=(lon,lat,h)=>tracerPosition(profile,place(lon,lat,h).normalize(),jet(lat,p),t);
      for(const sign of [-1,1]){
        const atPole=at(0,90*sign,6545);
        for(const lon of [-180,-122,-1,37,93,179]){
          close(atPole.distanceTo(at(lon,90*sign,191.3)),0);
          assert.ok(at(lon,89.99999*sign,42).distanceTo(atPole)<.005);
        }
      }
      for(const lat of [-79,-12,0,49,89.8]){
        close(at(-180,lat,340.3).distanceTo(at(180,lat,191.3)),0);
      }
    }
  }
});

test('Die Modellzeit verknüpft aufeinanderfolgende Wolkenfelder auch rückwärts',()=>{
  const uniforms=()=>({flow:{value:new V()},gust:{value:new V()}});
  const first=uniforms(),second=uniforms();
  for(const step of [WEATHER_LIFE,GUST_LIFE]){
    for(const tick of [-911,-2,0,1,7,1813]){
      const t=step*tick;
      setCloudPhase(first,t-.001,R);setCloudPhase(second,t,R);
      if(step===GUST_LIFE){
        close(first.gust.value.z,second.gust.value.y);
        close(second.gust.value.x,0);
      }else{
        const lat=-39,unit=place(-83,lat,30).normalize();
        const a=tracerPosition(profile,unit,jet(lat,profile.icePressure),t-.001,1);
        const b=tracerPosition(profile,unit,jet(lat,profile.icePressure),t,0);
        assert.ok(a.distanceTo(b)<.0006);
        close(second.flow.value.x,0);
      }
    }
  }
});

test('Eine mit dem Grundwind versetzte Kamera folgt dem gleichen Wolkenband',()=>{
  for(const lat of [0,16,45,66,74,79,89.8,89.99]){
    const r=surfaceRadius(Math.sin(lat*RAD))*Math.cos(lat*RAD);
    for(const p of [profile.deckPressure,profile.icePressure]){
      const z=jet(lat,p),dt=130,dl=z*dt/(1000*r*RAD);
      close(cloudSpeed(lat,p)*360*dt,dl);
      const a=tracerPosition(profile,place(179.96,lat,191).normalize(),z,10800);
      const b=tracerPosition(profile,place(179.96+dl,lat,53).normalize(),z,10800+dt);
      close(a.distanceTo(b),0);
    }
  }
});

test('Alle drei Programme nutzen dieselbe Feldfunktion. Das Gitter bleibt am Pol stabil',()=>{
  const uniform=value=>({value});
  const u={chartX2:uniform(new V()),chartZ2:uniform(new V()),chartBlend:uniform(0),here:uniform(new V()),chartX:uniform(new V()),chartZ:uniform(new V()),
    height:uniform(191.3),sun:uniform(new V(0,1,0)),archiveMode:uniform(0),stormFlow:uniform(null),weatherCache:uniform(null)};
  let renders=0;
  const renderer={setRenderTarget(){},render(){renders++}};
  const view={u,modelTime:0,quality:'auto',renderer};
  const cache=new WeatherCache(profile,u,undefined,'void main(){}');
  assert.equal(cache.output.textures.length,2);
  assert.notEqual(u.weatherCache.value,u.stormFlow.value);
  const field=readFileSync(new URL('../src/clouds/field.glsl',import.meta.url),'utf8').trim();
  for(const source of [...shaders,cache.scene.children[0].material.fragmentShader]){
    assert.ok(source.includes(field));
    assert.ok(!source.includes('/*CLOUD_'));
  }
  for(const lat of [-90,-89.9999,-45,0,45,89.9999,90]){
    u.here.value.copy(place(23,lat,73)).normalize();
    const previous=renders;cache.draw(view);cache.draw(view);
    assert.equal(renders,previous+1);
    const x=u.chartX.value,y=u.here.value,z=u.chartZ.value;
    for(const axis of [x,y,z])close(axis.length(),1);
    close(x.dot(y),0);close(y.dot(z),0);close(x.dot(z),0);
    close(x.clone().cross(y).dot(z),1);
    view.modelTime+=1;cache.draw(view);assert.equal(renders,previous+2);
  }
  assert.equal(cache.output.width,cache.output.height*.5*CHART_HALF_KM.length);
  assert.ok(CHART_HALF_KM.at(-1)>Math.sqrt((R+VOLUME_LIMIT)**2-R**2)+500);
  u.height.value=42.7;
  cache.draw(view);assert.ok(cache.output.scissor.z<cache.output.width);
  u.sun.value.set(1,0,0);
  cache.draw(view);assert.equal(cache.output.scissor.z,cache.output.width);
  cache.output.dispose();
});

test('Ein anderes Profil verändert Radien, Schichten und Optik beider Perspektiven',()=>{
  const alternative={...profile,radius:43000,polar:39000,iceHeight:28.17,jetScale:.53,textureOffset:[.03,.15,.79]};
  const header=cloudConstants(alternative);
  for(const text of [skyProgram(sky,alternative),volumeProgram(alternative)]){
    assert.ok(text.includes(header));
    assert.ok(!text.includes(cloudConstants(profile)));
    assert.ok(!/Uranus|Neptun|49528\./.test(text.split('float zonalAt')[1].split('vec3 gridOverlay')[0]));
  }
  for(const stormCount of [0,1,5]){
    const p={...alternative,stormCount,radius:72200,polar:68000};
    const half=chartSizes(p);
    assert.ok(half.at(-1)>Math.sqrt((p.radius+VOLUME_LIMIT)**2-p.radius**2)+1500);
    for(const text of [skyProgram(sky,p),volumeProgram(p)]){
      assert.ok(text.includes(`const int stormCount=${stormCount};`));
      assert.ok(text.includes(`const int stormSlots=${Math.max(1,stormCount)};`));
    }
  }
  for(const iceHeight of [12,22,47,83,120]){
    const p={...alternative,iceHeight};
    const {iceHalf,ceiling,hazeTop}=cloudLevels(p);
    assert.ok(iceHeight-iceHalf>=ceiling);
    assert.ok(hazeTop>iceHeight+iceHalf&&hazeTop<VOLUME_LIMIT);
    assert.ok(volumeProgram(p).includes(cloudConstants(p)));
  }
  assert.throws(()=>cloudConstants({...profile,iceHeight:55,hazeTop:44}));
  assert.throws(()=>cloudConstants({...profile,stormCount:-1}));
  assert.throws(()=>cloudConstants({...profile,polar:0}));
  assert.throws(()=>cloudConstants({...profile,textureOffset:[0,1,NaN]}));
});

test('Die zwei räumlichen Texturskalen sind reproduzierbar und periodisch',()=>{
  const a=makeTurbulence(),b=makeTurbulence(),{data,width:n}=a.image;
  assert.equal(data.length,4*n**3);
  assert.deepEqual(data,b.image.data);
  for(let i=0;i<n;i+=11){
    const j0=i*4,j1=4*((29*n+(3*i+43)%n)*n+17);
    assert.equal(data[j0+2],data[j1]);assert.equal(data[j0+3],data[j1+1]);
  }
  a.dispose();b.dispose();
});

test('Wirbel und Böen auf beiden Druckflächen folgen dem lokalen Windmodell',()=>{
  const uniform=value=>({value});
  const u={waveTime:uniform(new Vector4()),flow:uniform(new V()),gust:uniform(new V()),
    eddies:uniform(STORMS.map(()=>new Vector4())),tiles:uniform(STORMS.map(()=>new Vector4()))};
  assert.equal(profile.stormCount,STORMS.length);
  for(const t of [-6742,0,18450,14256000]){
    setStormUniforms(u,t);
    const [a,b,c,d]=u.waveTime.value.toArray();
    for(const s of STORMS)for(const pressure of [profile.deckPressure,profile.icePressure]){
      const [core,high]=eddyResponse(pressure,profile.corePressure);
      const lat=s.lat+.42*s.b/(R*RAD);
      const lon=stormLon(s,t)+.81*s.a/(R*RAD*Math.cos(s.lat*RAD));
      let east=0,north=0;
      for(const [i,tile] of u.tiles.value.entries()){
        const dx=.5+lon/360-tile.x;
        const x=(dx-Math.round(dx))/tile.z,y=(tile.y-.5+lat/180)/tile.w;
        const squared=x*x+y*y;
        if(squared>=9)continue;
        const {x:rx,y:ry,z:peak}=u.eddies.value[i];
        const e=x*rx,n=y*ry;
        const den=Math.exp(-.5*squared);
        const f=(peak===0?den:Math.exp(-((Math.sqrt(squared)-.97)**2)/.26))*high;
        const pulse=Math.sin(.011*e-.017*n+a)+.52*Math.cos(.034*e+.021*n+b);
        const cross=Math.sin(.021*e+.038*n+c)+.39*Math.cos(.054*e-.08*n+d);
        east+=peak*y*core*den+f*(7*pulse+3*cross);
        north-=peak*x*core*den*ry/rx-f*(6*cross-3*pulse);
      }
      const speed=weather(lat,lon,pressure,t);
      close(speed.extra,east,1e-6);close(speed.north,north,1e-6);
    }
  }
});

test('Beim Herauszoomen bleibt die Blickrichtung an der Grenze zum Wolkenflug stetig',()=>{
  const camera=new AtlasCamera(composition(1400,800));
  camera.at(42,59,CLOUD_LIMIT-.005,0);
  camera.pitch=-.8;camera.turn=.27;camera.roll=.15;camera.compose();
  const q=camera.q.clone();
  camera.setHeight(CLOUD_LIMIT+.005);camera.step(0,0,2);camera.compose();
  assert.ok(q.angleTo(camera.q)<.0001);
  camera.setHeight(1500);camera.step(0,0,2);camera.compose();
  close(camera.roll,0);close(camera.pitch,0);close(camera.turn,0);
});

test('Ein schräg gewählter Wolkenpunkt bleibt beim Heranzoomen unter dem Mauszeiger',()=>{
  const cam=new AtlasCamera(composition(1440,810));
  cam.at(4,23,20000,0);cam.compose();
  const cloud=place(12,18,profile.iceHeight);
  const p=cam.screen(cloud);
  const ray=cloud.clone().sub(cam.r).normalize();
  const distance=shellRange(cam.r,ray,profile.iceHeight);
  const target=cam.r.clone().addScaledVector(ray,distance);
  close(target.distanceTo(cloud),0,1e-6);
  for(const z of [12500,6545,3000,1190]){
    cam.setHeight(z,true);
    assert.ok(cam.hold(target,p.x,p.y));cam.compose();
    assert.ok(p.distanceTo(cam.screen(cloud))<.05);
    const ray=cloud.clone().sub(cam.r).normalize();
    const near=shellRange(cam.r,ray,profile.iceHeight);
    close(near,cam.r.distanceTo(cloud),1e-5);
  }
});
