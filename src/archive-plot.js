import {localize} from './i18n.js';
import {maps,H,W,N,gridValue} from './solar.js';
import {clamp} from './constants.js';
const cyan='#85e7ff',gold='#ffd394',rose='#ffaad0',gray='#9aafc4';
const font=(s=11)=>'500 '+s+'px mono,monospace';
function begin(canvas){
  const px=Math.min(2,window.devicePixelRatio||1);
  const {width:w,height:h}=canvas.getBoundingClientRect();
  const g=canvas.getContext('2d');
  if(canvas.width!==Math.round(w*px)||canvas.height!==Math.round(h*px)){
    canvas.width=Math.round(w*px);canvas.height=Math.round(h*px);
  }
  g.setTransform(px,0,0,px,0,0);g.clearRect(0,0,w,h);
  g.lineJoin='round';g.lineCap='round';g.textBaseline='middle';
  g.font=font(w<515?10:12);
  return {g,w,h};
}
function label(g,x,y,text,c,align='left'){
  g.fillStyle=c;g.textAlign=align;g.fillText(localize(text),x,y);
}
function line(g,points,c,thickness=1,dash=[]){
  let drawing=false;
  g.beginPath();
  for(const p of points){
    if(!p){drawing=false;continue}
    if(drawing)g.lineTo(...p);else g.moveTo(...p);drawing=true;
  }
  g.lineWidth=thickness;g.strokeStyle=c;g.setLineDash(dash);g.stroke();g.setLineDash([]);
}
function dot(g,x,y,c,r){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
}
export function solarPlot(canvas,fit,index){
  const {g,w,h}=begin(canvas),small=w<540,slim=h<100;
  const x0=small?25:44,x1=w-(small?7:19);
  const top=slim?5:10,base=h-20,pad=slim?6:14,extent=(base-top-pad)/2;
  const x=i=>x0+i*(x1-x0)/(fit.data.length-1);
  const uv=u=>top+extent*(10-u)/4;
  const cloud=c=>base-extent*c/11;
  g.fillStyle='rgba(121,188,234,.055)';
  g.fillRect(x(28.5),0,x1-x(28.5),base);
  for(const [text,py,clr] of [[10,uv(10),gold],[6,uv(6),gold],[10,cloud(10),cyan],[0,cloud(0),cyan]]){
    line(g,[[x0,py],[x1,py]],'#283747',.9);
    label(g,x0-6,py,text,clr,'right');
  }
  const obs=[],solar=[],model=[];
  for(const [i,y] of fit.data.entries()){
    if(i%(small?8:4)===0){
      line(g,[[x(i),top],[x(i),base]],'#41566977');
      label(g,Math.min(w-14,x(i)),h-7,y.year,gray,'center');
    }
    solar.push([x(i),uv(y.input.uv)]);
    model.push([x(i),cloud(y.model)]);
    obs.push(y.cloud===null?null:[x(i),cloud(y.cloud)]);
  }
  line(g,solar,gold,1.8);
  line(g,model,rose,1.35,[4,4]);
  line(g,obs,cyan,2.1);
  for(const p of obs)if(p)dot(g,...p,cyan,2.5);
  line(g,[[x(index),1],[x(index),base+1]],'#e5f3ffb3',1.25);
  for(const [p,col] of [[solar[index],gold],[model[index],rose],[obs[index],cyan]]){
    if(p){dot(g,...p,'#09111d',5.9);dot(g,...p,col,3.8)}
  }
  if(!small&&!slim)label(g,(x(28.5)+x1)/2,cloud(2),'ohne IR',gray,'center');
  return clientX=>clamp(Math.round((clientX-canvas.getBoundingClientRect().left-x0)/(x1-x0)*(fit.data.length-1)),0,fit.data.length-1);
}
function lerp(x,y,r){return x+(y-x)*r}
function smooth(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function color(q){
  if(q===0)return [10,23,37];
  const d=(q-128)/1200;
  let c=[4,11,32].map((j,i)=>lerp(j,[14,61,117][i],smooth(-.1,-.04,d)));
  c=c.map((j,i)=>lerp(j,[116,184,212][i],smooth(-.045,0,d)));
  return c.map((j,i)=>lerp(j,[255,241,185][i],smooth(0,.04,d)));
}
const lut=Array.from({length:256},(_,i)=>color(i));
export function cutouts(data){
  return maps.map(m=>{
    const cut=document.createElement('canvas'),g=cut.getContext('2d');
    // Keep an identical latitude window to expose equatorward motion.
    cut.width=100;cut.height=72;
    const image=g.createImageData(100,72);
    for(let i=0;i<100*72;i++){
      const x=Math.floor(m.aim*2)-50+i%100,y=180+62-1-Math.floor(i/100);
      const q=data[m.i*N+y*W+(x+W)%W];
      image.data.set(lut[q],4*i);image.data[4*i+3]=255;
    }
    g.putImageData(image,0,0);
    return cut;
  });
}
export function vortexPlot(canvas,images,index){
  const {g,w,h}=begin(canvas);
  const gap=w<660?2:6,dx=(w+gap)/maps.length;
  const width=dx-gap,height=Math.max(2,Math.min(width*.72,h-28));
  const top=(h-height-20)*.5;
  for(const [i,m] of maps.entries()){
    const x=i*dx,sel=i===index;
    g.globalAlpha=sel?1:.75;
    g.drawImage(images[i],x,top,width,height);
    g.globalAlpha=1;
    const equator=top+62*height/72;
    line(g,[[x,equator],[x+width,equator]],'#f5fcff99',.8,[3,3]);
    if(sel){
      g.strokeStyle=cyan;g.lineWidth=2;g.strokeRect(x+1,top+1,width-2,height-2);
      line(g,[[x+2,top+height+3],[x+width-2,top+height+3]],cyan,1.5);
    }
    const stamp=m.start.slice(5,7)+'/'+m.start.slice(2,4);
    if(w>575)label(g,x+width/2,top+height+14,stamp,sel?cyan:gray,'center');
    else if(i===0||m.start.slice(0,4)!==maps[i-1].start.slice(0,4)){
      label(g,x,top+height+15,m.start.slice(0,4),gray);
    }
  }
  return clientX=>clamp(Math.floor((clientX-canvas.getBoundingClientRect().left)/dx),0,maps.length-1);
}
