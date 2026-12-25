// Renders the real View / AirResolve pipeline. Run node tools/cloud-check.mjs
// and open the printed WebGL link in a WebGL2-capable browser.
import {Vector3,Quaternion} from 'three';
import {Sky} from '../src/ephemeris.js';
import horizons from '../assets/horizons.bin';
import {CLOUDS} from '../src/cloud-profile.js';
import {CLOUD_LIMIT} from '../src/clouds/model.js';
import {View,localFrame} from '../src/view.js';
import {R,RAD,geo,place,SUN,STORMS,stormLon,jet,surfaceRadius} from '../src/physics.js';
import {AtlasCamera,composition,cloudHeight} from '../src/atlas-camera.js';

const opt=new URLSearchParams(location.search);
const number=(id,initial)=>opt.has(id)&&Number.isFinite(+opt.get(id))?+opt.get(id):initial;
const W=Math.min(1920,Math.max(120,number('w',332))),H=Math.min(1080,Math.max(90,number('h',Math.round(W*.58))));
const ice=number('ice',CLOUDS.iceHeight),P=CLOUDS.icePressure,lat0=CLOUDS.flightLatitude;
const when=number('t',0),lon0=geo(SUN,when).lon+77;
const quality=opt.get('q')||'auto',mode=number('mode',1),group=opt.get('set')||'approach';
const groups=['approach','matched','poles','flight','edges','history','motion','horizon','timing','views','disk','detail','colours','pause'];
const style=document.createElement('style');style.textContent=`
  *{box-sizing:border-box}body{margin:0;padding:12px;background:#060c18;color:#d4edea;font:13px system-ui}
  a{color:#7edce9}nav{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
  main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,${W}px),1fr));gap:8px}
  article{overflow:hidden;background:#101b2c;border-radius:4px}canvas{display:block;width:100%;height:auto}
  p{margin:4px 8px}pre{white-space:pre-wrap;overflow-wrap:anywhere}strong{color:#8ff0dc}
`;document.head.append(style);
const node=(tag,parent=document.body,msg='')=>{const el=document.createElement(tag);el.textContent=msg;parent.appendChild(el);return el};
const nav=node('nav');
node('strong',nav,(opt.has('before')?'Reference':'Working tree')+' · R '+R+' · '+quality);
for(const label of [...groups,'A/B']){
  const u=new URL(location.href);
  if(label==='A/B'){if(opt.has('before'))u.searchParams.delete('before');else u.searchParams.set('before','1')}
  else u.searchParams.set('set',label);
  node('a',nav,label).href=u.href;
}
const status=node('pre',document.body,'Loading textures…'),gallery=node('main'),report=node('pre');
const write=line=>report.textContent+=line+'\n';
const tick=()=>new Promise(r=>requestAnimationFrame(r));
const dec=(x,n=3)=>Number.isFinite(x)?x.toFixed(n):'–';
const axis=new Vector3(1,0,0),spin=new Vector3(0,0,1);
const defaultSun=SUN.clone(),sky=new Sky(horizons);
let view,gl,errors=false;
function render({lat=89.8,lon=-82.2,h=340.3,t=when,pitch=0,roll=0,span=0,sun=null,interval=0,
                 lamp=false,zoom=1,flight=false,display=mode}={}){
  const r=place(lon,lat,h,t),q=localFrame(r).multiply(new Quaternion().setFromAxisAngle(axis,pitch*RAD))
    .multiply(new Quaternion().setFromAxisAngle(spin,roll*RAD));
  if(sun==='sky'){sky.set(t);sun=sky.planets[0].clone().normalize()}
  SUN.copy(sun==='night'?r.clone().normalize().negate():sun==='noon'?r.clone().normalize():sun||defaultSun);
  let free={r,q};
  if(flight){
    free=new AtlasCamera(composition(W,H,true));
    free.at(lon,lat,h,t);
    free.heading=-3.94;free.compose();
  }
  view.zoom=span?1.65*(h-ice)*W/(H*span):zoom;
  view.update({free,display,tune:{quality,hue:0,saturation:100,light:100,lamp},dt:interval*.001,
    cloudInterval:interval,elapsed:t,time:t,compact:false,hidden:true});
  view.drawSky(view.space,view.u.height.value<CLOUD_LIMIT);
}
function read(){
  const data=new Uint8Array(W*H*4);
  gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);
  const err=gl.getError();if(err)throw Error('WebGL '+err);
  const lum=new Float32Array(W*H);
  for(let i=0;i<lum.length;i++)lum[i]=.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2];
  return lum;
}
function stats(a,b){
  let x=0,y=0,xx=0,yy=0,xy=0,ad=0,n=0,along=0,across=0;
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
    const k=j*W+i,v=a[k],w=b?.[k]??0;
    x+=v;y+=w;xx+=v*v;yy+=w*w;xy+=v*w;ad+=Math.abs(v-w);n++;
    const dx=a[k+1]-a[k-1],dy=a[k+W]-a[k-W],u=i+.5-W*.5,r=j+.5-H*.5;
    const d=u*u+r*r;
    if(d>9&&d<.22*H*H){along+=Math.abs(dx*u+dy*r)/Math.sqrt(d);across+=Math.abs(dx*r-dy*u)/Math.sqrt(d)}
  }
  return {mean:x/n,sigma:Math.sqrt(Math.max(0,xx/n-(x/n)**2)),corr:(n*xy-x*y)/Math.sqrt((n*xx-x*x)*(n*yy-y*y)),
    mae:ad/n,spokes:across/along};
}
function picture(label,a,b=null){
  const f=node('article',gallery),cv=node('canvas',f);
  cv.width=W;cv.height=H;
  cv.getContext('2d').drawImage(view.canvas,0,0);
  const s=stats(a,b);
  node('p',f,label);
  node('p',f,'µ '+dec(s.mean,1)+' · σ '+dec(s.sigma,1)+(b?' · r '+dec(s.corr)+' · Δ '+dec(s.mae,2):' · radial '+dec(s.spokes,2)));
}
async function shot(title,state,b=null){
  status.textContent='Rendering '+title;
  render(state);const a=read();picture(title,a,b);
  await tick();return a;
}
async function performanceRun(){
  // Synchronise on a single readback. The elapsed time includes the driver
  // and readback and is not an estimate of the display refresh rate.
  const pixel=new Uint8Array(4);
  const stages=new Map();
  if(opt.has('stages')){
    const r=view.renderer,draw=r.render.bind(r);
    const names=new Map([[view.atmosphere,'air'],[view.space,'surface'],[view.airResolve.resolve,'resolve'],[view.cloudCache?.scene,'weather']]);
    r.render=(scene,camera)=>{
      const start=performance.now();
      draw(scene,camera);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const key=names.get(scene)??'show';
      if(!stages.has(key))stages.set(key,[]);
      stages.get(key).push(performance.now()-start);
    };
  }
  for(const [h,pitch] of [[6545,0],[340.3,0],[191.3,0],[42.7,74],[29,84]]){
    const sample=[];
    for(let i=-5;i<number('count',12);i++){
      const before=performance.now();
      render({h,pitch,lat:lat0,lon:lon0,t:when+i/12,interval:16.667});
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(i>=0)sample.push(performance.now()-before);
      if(i%4===0)await tick();
    }
    sample.sort((a,b)=>a-b);
    for(const [key,values] of stages){
      const samples=values.slice(5).sort((a,b)=>a-b);write(key+' '+dec(samples[Math.floor(samples.length/2)],2));
    }
    stages.clear();
    const rays=view.airResolve.color.viewport;
    write(`${h} km · ${pitch}° · ${view.inVolume?rays.z+'×'+rays.w:W+'×'+H} · p50 ${dec(sample[Math.floor(sample.length/2)],2)} ms · p90 ${dec(sample[Math.floor(sample.length*.9)],2)} ms`);
  }
}
async function run(){
  view=new View(document.createElement('canvas'));
  view.size(W,H,1);gl=view.renderer.getContext();
  view.renderer.debug.onShaderError=(gl,p,vs,fs)=>{
    errors=true;
    write([gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'));
  };
  while(!view.ready){if(view.assetError)throw Error(view.assetError);await tick()}
  const lat=number('lat',89.8),lon=number('lon',-82.2);
  const common={lat,lon,t:when,pitch:number('pitch',0),roll:number('roll',0),zoom:number('zoom',1),sun:opt.get('sun')};
  const air={lat:lat0,lon:lon0,h:cloudHeight,pitch:72};
  const heights=opt.get('hs')?.split(',').map(Number);
  switch(group){
    case 'approach':case 'matched':{
      let first,prev;
      for(const h of heights??(group==='matched'?[6545,471,469,340.3,270,191.3,125,91,70]:[20000,6545,1400,471,469,340.3,191.3,91,53])){
        prev=await shot(h+' km',{...common,h,span:number('span',group==='matched'?155:0)},group==='matched'?first:prev);
        first??=prev;
      }
      break;
    }
    case 'poles':{
      for(const lat of [90,-90])for(const h of heights??[6545,340.3,191.3]){
        await shot(lat+'° · '+h+' km',{...common,lat,h,sun:'noon'});
      }
      break;
    }
    case 'flight':{
      if(opt.has('pilot')){await shot('Default cloud flight',{...air,flight:true,t:when});break}
      for(const lat of [lat0,89.8,0])for(const h of heights??[58,42.7,33])
        await shot(lat+'° · '+h+' km',{...common,lon:lon0,lat,h,pitch:number('pitch',h<35?85:75)});
      break;
    }
    case 'edges':{
      for(const h of heights??[470,265,248,215,176,171,138,103,91,54,44,42.56]){
        for(const state of [{...common},{...common,pitch:126,sun:'night'}]){
          const a=await shot('Above '+h+' · '+state.pitch+'°',{...state,h:h+.01});
          const b=await shot('Below '+h+' · '+state.pitch+'°',{...state,h:h-.01},a);
          const s=stats(a,b);
          write(h+' km '+state.pitch+'° · MAE '+dec(s.mae)+' · r '+dec(s.corr));
        }
      }
      break;
    }
    case 'horizon':{
      // Shallow tilts see the same volume at almost equal ranges. Look on
      // both sides of the horizon for stripes when the ray changes slope.
      for(const h of heights??[CLOUDS.iceHeight+3.4,cloudHeight,CLOUDS.iceHeight-5]){
        for(const pitch of [85,90,95]){
          const a=await shot(h+' km · '+pitch+'°',{...air,h,pitch});
          const b=await shot(h+' km · '+(pitch+.01)+'°',{...air,h,pitch:pitch+.01},a);
          const s=stats(a,b);
          write(dec(h,2)+' km · '+pitch+'° · tilt 0.01° · MAE '+dec(s.mae)+' · r '+dec(s.corr));
        }
      }
      break;
    }
    case 'history':{
      for(const state of [air,{...common,h:191.3},{...common,h:340.3}]){
        view.airResolve.reset();
        const a=await shot('Direct · '+state.h,state);
        render({...state,lon:state.lon+12,lat:7.8,h:160,t:when+150});
        render({...state,lon:-97,lat:-22,h:231,t:when+301});
        const b=await shot('Return · '+state.h,state,a);
        write('Same point '+state.h+' km · MAE '+dec(stats(a,b).mae));
      }
      break;
    }
    case 'motion':{
      const h=number('alt',191.3),delta=.00001;
      for(const [label,a,b] of [
        ['Dateline',{...common,h,lon:180},{...common,h,lon:-180}],
        ['North',{...common,h,lat:90-delta,lon:0},{...common,h,lat:90-delta,lon:180,roll:0}],
        ['Equator',{...common,h:40,lat:-delta,lon:22.5,pitch:73,sun:'noon'},
          {...common,h:40,lat:delta,lon:22.5,pitch:73,sun:'noon'}],
        ['Horizon',{...common,h:37,pitch:89.999},{...common,h:37,pitch:90.001}],
        ['Gust',{...common,h:42.7,t:900-.002},{...common,h:42.7,t:900+.002}],
        ['Lifetime',{...common,h,t:36000-.002},{...common,h,t:36000+.002}],
        ...(STORMS.length?[['Storm',{h,lat:STORMS[0].lat,lon:stormLon(STORMS[0],when),t:when,sun:'noon'},
          {h,lat:STORMS[0].lat,lon:stormLon(STORMS[0],when+.02),t:when+.02,sun:'noon'}]]:[])
      ]){
        const x=await shot(label,a),y=await shot(label+' +',b,x);
        write(label+' · MAE '+dec(stats(x,y).mae));
      }
      const l=number('band',12),s=number('dt',30),angle=l*RAD;
      const shift=jet(l,P)*s/(1000*surfaceRadius(Math.sin(angle))*Math.cos(angle)*RAD);
      const entry={lat:l,h,lon:42,t:when,sun:'noon'};
      const a=await shot('Wind · start',entry);
      const b=await shot('Fixed',{...entry,t:when+s},a);
      const c=await shot('Following ice',{...entry,t:when+s,lon:42+shift},a);
      write('Fixed '+dec(stats(a,b).corr)+' · with wind '+dec(stats(a,c).corr));
      break;
    }
    case 'timing':await performanceRun();break;
    case 'colours':{
      const data=CLOUDS.visible,readings=[];
      if(!data)throw Error('No spectral profile');
      // Sample small central patches, avoiding the limb in each frame.
      // Compare to an independent CPU calculation at incidence zero.
      const centre=new Uint8Array(5*5*4);
      const rgb=x=>255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);
      for(const deg of [-80,-62,-40,0,20,44,65,84]){
        const v=deg*RAD,b=Math.atan(Math.tan(v)*(CLOUDS.polar/R)**2)/RAD;
        const expected=data.matrix.map(c=>rgb(CLOUDS.exposure*c.reduce((s,x,i)=>s+x*data.bands[2*(90+deg)][i]/10000,0)));
        const medians=[[],[],[]];
        for(const east of [-161,-114,-48,66,139]){
          render({lat:b,lon:east,h:90000,zoom:3.2,sun:'noon'});
          gl.readPixels(Math.floor(W/2)-2,Math.floor(H/2)-2,5,5,gl.RGBA,gl.UNSIGNED_BYTE,centre);
          if(gl.getError()!==gl.NO_ERROR)throw Error('Could not read pixel colours');
          for(let j=0;j<25;j++)for(let k=0;k<3;k++)medians[k].push(centre[j*4+k]);
        }
        const values=medians.map(a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]);
        const err=Math.max(...values.map((v,k)=>Math.abs(v-expected[k])));
        readings.push(err);
        write(deg+'° · '+values.join('/')+' · expected '+expected.map(Math.round).join('/')+' · max Δ '+dec(err,1));
        await tick();
      }
      if(Math.max(...readings)>7)throw Error('Check filter order, normals and default exposure');
      break;
    }
    case 'pause':{
      const h=number('alt',42.7),v=view.airResolve;
      const eye=new AtlasCamera(composition(W,H,true));
      const t=when+.812;
      sky.set(t);SUN.copy(sky.planets[0]).normalize();
      eye.at(geo(SUN,t).lon+77,lat0,h,t);
      eye.heading=-3.94;eye.frame='wind';
      const params={display:mode,tune:{quality,hue:0,saturation:100,light:100,lamp:false},
        dt:1/60,time:t,compact:false,hidden:false,paused:true,cloudInterval:0};
      v.pacing.select(quality);
      v.pacing.level=0;
      let first,ref,referencePixels,strips=0;
      const rgba=()=>{
        const bytes=new Uint8Array(W*H*4);
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Pixel read failed');
        return bytes;
      };
      for(const [elapsed,level] of [[0,quality],[.01,quality],[.21,quality],...Array.from({length:48},(_,i)=>[.31+i/60,quality]),[1.2,'high']]){
        sky.set(t);SUN.copy(sky.planets[0]).normalize();
        eye.step(t,0,.016);eye.compose(sky);
        view.update({...params,free:eye,elapsed,tune:{...params.tune,quality:level}});
        const drew=view.drawSky(view.space,view.u.height.value<CLOUD_LIMIT)!==false;
        const rays=v.color.viewport;
        if(v.row>0)strips++;
        if(elapsed<.32||drew)write(`${dec(elapsed,2)} s · ${level} · ${rays.z}×${rays.w} · ${view.u.fidelity.value} · ${drew?'render':'reuse'} · refined ${v.refined} · stable since ${v.restingAt}`);
        if(drew&&(elapsed===0||v.refined||level==='high')){
          const a=read();picture(dec(elapsed,2)+' s · '+level,a,first);
          first??=a;
          if(v.refined){ref=a;referencePixels=rgba()}
          if(level==='high'&&ref){
            const check=stats(ref,a);
            write((1+strips)+' passes · Settled vs High r '+dec(check.corr,5)+' · MAE '+dec(check.mae));
            const full=rgba();
            let delta=0;
            for(let i=0;i<full.length;i++)delta=Math.max(delta,Math.abs(full[i]-referencePixels[i]));
            write('All '+W*H+' pixels · max RGBA difference '+delta);
            if(delta>2||check.mae>.075)throw Error('Strips do not match one full frame');
          }
        }
        if(v.row===0&&elapsed>=.31&&(ref||quality!=='auto'))continue;
        await tick();
      }
      if(quality==='auto'&&(!ref||v.refined))throw Error('Pause or quality switch did not settle');
      break;
    }
    case 'disk':{
      const primary=STORMS[0],lat=number('lat',primary.lat>0?47:-22);
      const full=(lat,lon)=>({lat,lon,sun:'noon',h:number('dist',84000),zoom:number('zoom',3)});
      for(const [a,b] of [[lat,number('lon',-12)],[0,40],[78,-127],[-62,165]]){
        await shot('Full phase · '+a+'° '+b+'°',full(a,b));
      }
      await shot('Actual season', {...full(lat,8),sun:'sky'});
      await shot('Contrast', {...full(lat,-12),display:0});
      break;
    }
    case 'detail':{
      for(const s of STORMS){
        const shotTime=number('t',3360);
        const focus={lon:stormLon(s,shotTime),lat:s.lat,t:shotTime,sun:opt.get('sun')||'noon',h:number('dist',s.a*2.35)};
        await shot(s.id+' · natural',focus);
        await shot(s.id+' · contrast',{...focus,display:0});
      }
      break;
    }
    case 'views':{
      for(const s of STORMS)await shot(s.id,{lon:stormLon(s,when),lat:s.lat,h:9600,sun:'noon'});
      for(const h of [84000,22000,2700])await shot('Orbit · '+h,{lat:17,lon:31,h,zoom:h>50000?2.3:1});
      for(const h of [42.7,10,-16])await shot('Lamp · '+h,{...air,h,lamp:true,sun:'night'});
      break;
    }
  }
  status.textContent=(errors?'SHADER ERROR':'Done')+' · '+W+' × '+H+' · '+group;
}
run().catch(e=>{status.textContent='Error';write(e.stack||String(e))});
