// Deterministic zonal flow texture. R = deep aerosol, G = upper condensate,
// B = thin streaks and vortices. These are synthetic data, not a photograph.
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { MAP_WIDTH, MAP_HEIGHT, ATLAS_SIZE, STORM_TILES } from '../src/cloud-motion.js';

const W = MAP_WIDTH, H = MAP_HEIGHT;
const {floor, min, max, abs, sin, cos, exp, sqrt, PI} = Math;
let seed=154707;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const g = Float32Array.from({ length: 1024*1024 }, () => random()*2-1);
const sat=x=>min(1,max(0,x));
const cubic=x=>x*x*(3-2*x);
const ramp=(a,b,x)=>cubic(sat((x-a)/(b-a)));
function n(x,y,wrap=1024){
  const u=floor(x), v=floor(y);
  const a=cubic(x-u), b=cubic(y-v);
  const l=u&(wrap-1), r=(u+1)&(wrap-1), t=(v&1023)<<10, j=((v+1)&1023)<<10;
  return (g[t+l]*(1-a)+g[t+r]*a)*(1-b)+(g[j+l]*(1-a)+g[j+r]*a)*b;
}
function fb(x,y,wrap,octaves=6){
  let s=0,w=.63;
  for(let i=0;i<octaves;i++){
    s+=w*n(x,y,min(1024,wrap));
    x=x*2+71; y=y*2+13; wrap*=2; w*=.564;
  }
  return s;
}
function wrap(d){return d-floor(d+.5)}
const storms=[
  // longitude, latitude, angular radii, darkening, handedness
  [-12/360,-19.35/360,.0521,.0209,.535,1], [.054,-.082,.010,.005,.38,1],
  [24/360,15.53/360,.02346,.0121,.41,-1],[-.086,.072,.013,.006, .22,-1],
  [.328,-.050,.032,.013,.47,1],[-.375,.034,.024,.012,.39,-1],
  [-.25,-.097,.014,.006,.42,1],[.462,.003,.018,.009,.29,-1],
  [.188,.103,.015,.008,.27,-1],[-.43,-.067,.014,.007,.28,1]
];
for(let i=0;i<148;i++){
  const x = random()-.5,y=(random()-.5)*.406,r=.002+random()**3*.006;
  if(Math.hypot((x+.033)*.48,y+.054)<.044||Math.hypot(x-.281,y)<.046)continue;
  storms.push([x,y,r*1.72,r,random()*.12,y>0?-1:1]);
}
// Preselect the few local vortices that intersect each texture tile.
function paint(start, end, out,background){
  if(background){storms.splice(2,1);storms.splice(0,1)}
  for(let py=start;py<end;py++){
    let v=.25-(py+.5)/W;
    const radial=cos(v*PI*2);
    const list=storms.filter(s=>abs(v-s[1])<3*s[3]);
    for(let px=0;px<W;px++){
      const u=(px+.5)/W-.5;
      const i=(py*W+px)*3;
      let j=u,k=v;
      let rim=0, anticyclone=0, methane=0;
      const micro = fb(u*512,v*760,512,4);
      const eddy=fb(u*128,v*220,128,5);
      const rough=eddy*.08+micro*.032;
      for(let m=0;m<list.length;m++){
        const s=list[m];
        const dx=wrap(u-s[0])/s[2], dy=(v-s[1])/s[3];
        let d2=dx*dx+dy*dy;
        if(d2>=9)continue;
        let d=sqrt(d2)+rough;
        const a=(2.8+.65*eddy)*exp(-d2*.9)*s[5];
        let sn=sin(a),cs=cos(a);
        j+=(cs*dx-sn*dy-dx)*s[2];
        k+=(cs*dy+sn*dx-dy)*s[3];
        // Split the flow around the vortex.
        k-=dy*exp(-d2*.48)*s[3]*.87;
        const envelope=ramp(1.13,.53,d);
        anticyclone+=envelope*s[4];
        rim+=exp(-((d-1.11)**2)*23)*s[4]*(.44+.45*micro);
        methane+=ramp(1.44,.95,d)*ramp(.82,1.15,d)*s[4]*(.72+1.35*dy+.52*dx+eddy*1.85+1.8*micro);
      }
      const hug=fb(j*16+15,k*44,16);
      const whorl=fb(j*64-hug*1.2,k*138+hug*1.7,64);
      const fine=fb(j*256+whorl*1.4,k*475-hug*1.1,256,5);
      const stream=k+.0019*hug+.0008*whorl+.0003*fine+.00009*micro;
      const wide=fb(0,stream*61,1,6), belts=fb(0,stream*297,1,5);
      const bands=fb(j*8+32,stream*134+29,8);
      const streak=fb(j*32+whorl*.12,stream*610+7,32,5);
      const cirrus=fb(j*64+32,stream*1240,64,4);
      const grain=n(u*1024,v*4080)*.023;
      let t=.555+.173*bands+.115*wide+.083*belts+.058*hug+.082*streak+.048*cirrus
        +.047*fine+.035*micro+.016*whorl+grain +.069*sin(stream*129)+.04*cos(stream*365)
        -.08*exp(-stream*stream*2400)+.10*ramp(.125,.24,abs(v));
      t+=rim*.49-anticyclone;
      const bright=.4*fb(j*16+112,stream*332,16)+.56*streak+.32*cirrus+.26*whorl+.20*micro+.12*fine;
      // Condensate is concentrated in isolated high cirrus streaks.
      const shelf=exp(-(((stream-.027)*210)**2))*.29+exp(-(((stream+.069)*270)**2))*.37
        +exp(-(((stream-.083)*268)**2))*.35+exp(-(((stream+.106)*189)**2))*.28
        +exp(-(((stream-.007)*520)**2))*.25;
      const updraft=background?0:exp(-(((u-101.15/360)**2+v*v)*1950));
      const cloudSource=bright+shelf+methane*.83-anticyclone*.9+updraft*(.82+.66*hug+.44*eddy);
      let cloud=.32*ramp(.33,.87,cloudSource)+.68*ramp(.63,1.06,cloudSource+grain);
      const haze=.45+.21*hug+.19*bands+.25*whorl+.13*streak+.16*micro+.16*cirrus+.05*belts;
      const cap=ramp(0,.12,radial);
      out[i]=Math.round(255*sat(t*cap+(1-cap)*.69));
      out[i+1]=Math.round(255*sat(cloud*cap));
      out[i+2]=Math.round(255*sat(haze*cap+(1-cap)*.45));
    }
  }
}

async function makeDetail(){
  const size=1024, data=Buffer.alloc(size*size*3);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let i=(x+y*size)*3;
    // Generate tileable bicubic-like value noise using a toroidal blend.
    function layer(scale,k){
      const U=x/size,V=y/size;
      return sat(.5+.58*(fb(U*scale+k,V*scale,scale,8)*(1-cubic(V))
                          +fb(U*scale+k,(V-1)*scale,scale,8)*cubic(V)));
    }
    data[i]=layer(8,0)*255;data[i+1]=layer(32,3)*255;data[i+2]=layer(128,91)*255;
  }
  await sharp(data,{raw:{width:size,height:size,channels:3}}).webp({quality:93,smartSubsample:true}).toFile("assets/noise.webp");
}

if(!isMainThread){
  paint(workerData.a,workerData.b,new Uint8Array(workerData.buf),workerData.background);
  parentPort.postMessage(true);
} else {
  await mkdir("assets",{recursive:true});
  const buf=new SharedArrayBuffer(W*H*3);
  const cpus=min(7,max(2,availableParallelism()-2));
  console.time("Wolkentextur");
  const paintMap=background=>Promise.all(Array.from({length:cpus},(_,i)=>new Promise((res,rej)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{a:floor(H*i/cpus),b:floor(H*(i+1)/cpus),buf,background}});
    worker.on("message",res);worker.on("error",rej);
  })));
  await Promise.all([makeDetail(),paintMap(false)]);
  const atlas=Buffer.alloc(ATLAS_SIZE*ATLAS_SIZE*3),data=Buffer.from(buf);
  for(const {left,top,x,y,w,h} of STORM_TILES){
    for(let i=0;i<h;i++){
      const start=((top+i)*W+left)*3;
      data.copy(atlas,((y+i)*ATLAS_SIZE+x)*3,start,start+w*3);
    }
  }
  await sharp(atlas,{raw:{width:ATLAS_SIZE,height:ATLAS_SIZE,channels:3}})
    .webp({quality:95,smartSubsample:true,effort:5}).toFile("assets/storms.webp");
  await paintMap(true);
  await sharp(Buffer.from(buf),{raw:{width:W,height:H,channels:3}})
    .webp({quality:92,smartSubsample:true,effort:5}).toFile("assets/weather.webp");
  console.timeEnd("Wolkentextur");
}
