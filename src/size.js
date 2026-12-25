// A parallel projection lets a diameter ratio be compared directly on the
// screen. A second mode drapes an azimuthal equidistant map on the 1-bar shell.
import geojson from '../assets/earth.json' with {type:'json'};
import {R,RAD,clamp} from './physics.js';
import berlin from '../assets/berlin.json' with {type:'json'};
import {drift,EARTH,EARTH_POLAR,SurfaceMap} from './geodesy.js';
import {comparisonScale,referenceAt,ruler} from './pose.js';
import {measure,num} from './format.js';
import {language,localize} from './i18n.js';
export {EARTH};
const {sin,cos,hypot,PI,abs}=Math;
export const references={
  earth:{title:'Erde',center:[20,15],radius:EARTH,note:'Neptuns Äquatordurchmesser entspricht 3,88 Erddurchmessern.'},
  eu:{title:'Europa',center:[17,53],note:'Vereinfachter Umriss bis zum 60. Längengrad Ost, ohne Überseegebiete.'},
  af:{title:'Afrika',center:[17,2],note:'Der Umriss schließt Madagaskar ein.'},
  de:{title:'Deutschland',center:[10.4,51.1],note:'Vereinfachte Landesgrenze nach Natural Earth.'},
  berlin:{title:'Berlin',center:[13.41,52.51],note:'Vereinfachte Stadtgrenze nach Natural Earth.'},
  square:{title:'Raster',radius:1,note:'Das Raster steht senkrecht zur Blickrichtung.'},
  moon:{title:'Triton',radius:1352.6,note:'Neptuns Durchmesser entspricht rund 18,3 Tritondurchmessern.'}
};
export function planeXY(lon,lat,center,earth=false){
  const u=(lon-center[0])*RAD,v=lat*RAD,t=center[1]*RAD;
  const x=cos(v)*sin(u),y=cos(t)*sin(v)-sin(t)*cos(v)*cos(u);
  const z=sin(t)*sin(v)+cos(t)*cos(v)*cos(u);
  const r=hypot(x,y);
  if(earth){
    const k=EARTH*(z<0?1/Math.max(.00001,r):1);
    return [x*k,y*k,z];
  }
  // The regional outlines use geodetic latitudes from Natural Earth.
  // WGS84 azimuthal equidistant projection preserves metre-scale differences.
  const p=drift(center[1],center[0],lat,lon,EARTH,EARTH_POLAR,false);
  return [p.x,p.y,z];
}
export function diameterScale(radius){return radius/R}
function cut(ring,test,intersect){
  const out=[];
  let a=ring.at(-1),inside=test(a);
  for(const p of ring){
    const yes=test(p);
    if(yes!==inside)out.push(intersect(a,p));
    if(yes)out.push(p);
    a=p;inside=yes;
  }
  return out;
}
function polygons(id){
  const res=[];
  if(id==='moon'||id==='square')return res;
  if(id==='berlin')return berlin.map(p=>p.map(([x,y])=>planeXY(x,y,references.berlin.center)));
  for(let [key,p] of geojson){
    if(id!=='earth'&&key!==id&&!(id==='eu'&&key==='de'))continue;
    if(id==='eu'){
      if(!p.some(q=>q[0]>-30&&q[0]<60&&q[1]>34&&q[1]<73))continue;
      p=cut(p,([x])=>x<=60,([x,y],[a,b])=>[60,y+(b-y)*(60-x)/(a-x)]);
      if(p.length)p=cut(p,([,y])=>y<=73,([x,y],[a,b])=>[x+(a-x)*(73-y)/(b-y),73]);
    }
    const cells=p.map(([x,y])=>planeXY(x,y,references[id].center,id==='earth'));
    if(cells.length<3||cells.every(c=>c[2]<0))continue;
    res.push(cells);
  }
  return res;
}
const circle=radius=>Array.from({length:241},(_,j)=>[radius*sin(j*PI/120),radius*cos(j*PI/120)]);
export class Comparator{
  constructor(canvas,update,pose,time,wholeBodies=false){
    this.update=update;
    this.canvas=canvas;this.c=canvas.getContext('2d');this.opacity=82;
    this.pose=pose;this.target=referenceAt(pose,time);
    this.reference=Object.freeze(wholeBodies?comparisonScale(pose,this.target):
      {range:this.target.range,label:this.target.label,disc:false});
    this.above=pose.r.clone().normalize();
    if(!this.above.lengthSq())this.above.set(0,0,1).applyQuaternion(pose.q);
    // Project the polar flattening along the actual line from Neptune
    // to the observer. From a pole the silhouette becomes a circle.
    this.surface=new SurfaceMap(this.above);
    this.axis=this.surface.axis;
    this.sight=this.surface.pin(this.target.shell?this.target.contact:null);
    this.pin=pose.center.clone();this.pin.y=1-this.pin.y;
    this.mode='here';this.factor=1;this.origin=[0,0];this.base=[0,0];this.chain=false;this.bearing=0;
    const h=Math.min(this.width,this.length);
    this.select(h<35?'square':h<870?'berlin':h<5060?'de':h<12800?'eu':'earth');
    this.abort=new AbortController();
    const settings={signal:this.abort.signal};
    canvas.addEventListener('pointerdown',e=>{
      if(this.drag)return;
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,pin:this.pin.clone()};
      canvas.setPointerCapture(e.pointerId);
      if(this.mode!=='here')this.move(e);
    },settings);
    canvas.addEventListener('pointermove',e=>{if(this.drag?.id===e.pointerId)this.move(e)},settings);
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{
      if(this.drag?.id!==e.pointerId)return;
      if(ev==='pointerup'&&this.mode==='here'){
        this.move(e);
        if(!this.drag.moved)this.pin.set(e.clientX/innerWidth,e.clientY/innerHeight);
      }
      this.drag=null;
    },settings);
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      if(this.mode!=='here'&&e.deltaY)this.zoom(e.deltaY<0?1:-1);
    },{...settings,passive:false});
  }
  get distance(){return this.reference.range}
  get length(){return this.pose.lens.y*this.distance}
  get width(){return this.length*innerWidth/innerHeight}
  get scale(){return ruler(this.length/innerHeight,Math.min(innerWidth*.29,innerHeight*.284,193))}
  get cropped(){return this.id!=='square'&&(this.limits[0]>this.width||this.limits[1]>this.length)}
  get subpixel(){return this.id!=='square'&&Math.max(...this.limits)*innerHeight<this.length}
  get dimensions(){
    return this.ref.radius?measure(this.limits[0]):this.limits.map(x=>num(x,x<100?1:0)).join(' × ')+' km';
  }
  get hint(){
    if(this.subpixel)return 'Der Umriss ist kleiner als ein Pixel. Geh näher heran und öffne den Vergleich erneut.';
    if(this.cropped)return 'Der Umriss reicht über den Bildrand. Zieh ihn, um andere Ausschnitte zu sehen.';
    if(this.id==='square')return 'Zieh das Raster an die gewünschte Stelle.';
    return 'Zieh den Umriss über das Bild. Der Maßstab bleibt gleich.';
  }
  resizeSection(next){
    // The cutaway fits its own viewport. Keep pin offsets in kilometres
    // when the user turns a phone or resizes the window.
    const old=this.pose;
    const dx=(this.pin.x-old.center.x)*old.lens.x;
    const dy=(this.pin.y+old.center.y-1)*old.lens.y;
    this.pose=next;
    this.pin.set(next.center.x+dx/next.lens.x,1-next.center.y+dy/next.lens.y);
    this.painted=null;
  }
  resetHere(){
    this.pin.copy(this.pose.center);this.pin.y=1-this.pin.y;
  }
  select(id){
    this.id=id;this.ref=references[id];this.rings=polygons(id);this.chain=false;
    const points=this.rings.flat();
    this.bounds=[0,1].map(k=>this.ref.radius?[-this.ref.radius,this.ref.radius]:
      [Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))]);
    this.limits=this.bounds.map(([lo,hi])=>hi-lo);
    if(this.pin.x<0||this.pin.x>1||this.pin.y<0||this.pin.y>1)this.resetHere();
    this.factor=id==='berlin'?260:id==='de'?5:id==='moon'?2:1;
    this.resetMap();
  }
  resetMap(){
    this.origin=this.mode==='surface'?[...this.sight]:[0,0];
    this.base=this.origin.map(x=>x*clamp((this.factor-1)*1.5,0,1));
  }
  move(e){
    if(this.mode==='here'){
      // Grab anywhere on a large outline and pan to a different part. Keep
      // the map in reach even when its centre lies beyond the viewport.
      const {x,y,pin}=this.drag,dx=e.clientX-x,dy=e.clientY-y;
      if(!this.drag.moved&&Math.hypot(dx,dy)<3)return;
      this.drag.moved=true;
      const [[west,east],[south,north]]=this.bounds;
      const wide=this.cropped;
      this.pin.set(clamp(pin.x+dx/innerWidth,wide?-east/this.width+.04:0,wide?1-west/this.width-.04:1),
                   clamp(pin.y+dy/innerHeight,wide?south/this.length+.04:0,wide?1+north/this.length-.04:1));
      return;
    }
    if(this.chain){this.chain=false;this.update()}
    const x=(e.clientX-this.x)/this.radius+this.base[0],y=(this.y-e.clientY)/this.radius+this.base[1];
    if(this.mode==='surface')this.origin=this.surface.bound(x,y);
    else{
      const d=Math.max(1,hypot(x,y)/.988);
      this.origin=[x/d,y/d];
    }
    this.chain=false;
  }
  zoom(dir){
    // Only global maps zoom, always as a whole.
    if(this.mode==='here')return;
    if(this.chain){this.chain=false;this.update()}
    this.factor=clamp(this.factor*1.42**dir,.85,this.id==='berlin'?690:35);
    this.base=this.origin.map(x=>x*clamp((this.factor-1)*1.5,0,1));
  }
  layout(w,h,compact){
    this.x=w*(compact?.5:.621);
    const height=compact?(h*.55-149):h;
    this.y=compact?109+height*.5:h*.476;
    this.radius=this.factor*Math.min(compact?Math.max(34,height*.482):h*.337,w*(compact?.383:.309));
    if(this.canvas.width!==Math.round(w*devicePixelRatio)||this.canvas.height!==Math.round(h*devicePixelRatio)){
      this.canvas.width=Math.round(w*devicePixelRatio);this.canvas.height=Math.round(h*devicePixelRatio);
    }
    return {cx:(this.x-this.base[0]*this.radius)/w,cy:1-(this.y+this.base[1]*this.radius)/h,ratio:this.radius/h};
  }
  destroy(){this.abort.abort();this.canvas.hidden=true}
  drawHere(c,w,h){
    const x=this.pin.x*w,y=this.pin.y*h,k=h/this.length;
    const alpha=this.opacity/100,span=this.scale,step=k*span;
    const zoom=Math.max(this.limits[0]/this.width,this.limits[1]/this.length);
    const huge=zoom>35;
    c.save();
    // Clip near the viewport before converting to pixels. A continent
    // seen at metre scale can otherwise exceed canvas coordinate limits.
    if(!huge)c.translate(x,y);
    const path=ring=>{
      if(huge){
        const left=(-x-6)/k,right=(w-x+6)/k,bottom=(y-h-6)/k,top=(y+6)/k;
        const atX=u=>([a,b],[d,e])=>[u,b+(e-b)*(u-a)/(d-a)];
        const atY=v=>([a,b],[d,e])=>[a+(d-a)*(v-b)/(e-b),v];
        ring=cut(ring,([u])=>u>=left,atX(left));
        if(ring.length)ring=cut(ring,([u])=>u<=right,atX(right));
        if(ring.length)ring=cut(ring,([,v])=>v>=bottom,atY(bottom));
        if(ring.length)ring=cut(ring,([,v])=>v<=top,atY(top));
        c.beginPath();
        if(!ring.length)return;
        for(const [u,v] of ring)c.lineTo(x+u*k,y-v*k);
        c.closePath();return;
      }
      c.beginPath();c.moveTo(ring[0][0]*k,-ring[0][1]*k);
      for(const [u,v] of ring)c.lineTo(u*k,-v*k);
      c.closePath();
    };
    c.lineJoin='round';
    c.save();
    if(this.id!=='square'&&!this.subpixel){
      c.globalAlpha=alpha*(zoom>1.8?.32:1);
      const globe=this.id==='earth';
      if(huge&&this.ref.radius){
        path(circle(this.ref.radius));c.fillStyle=globe?'#235b97':'#838496';c.fill();
        c.lineWidth=2;c.strokeStyle='#e7fcff';c.stroke();c.clip();
      }else if(this.ref.radius){
        const r=this.ref.radius*k;
        const tint=c.createRadialGradient(-r*.34,-r*.47,.07*r,0,0,r);
        tint.addColorStop(0,globe?'#4badd4':'#dce4eb');
        tint.addColorStop(1,globe?'#0c294d':'#3e3a51');
        c.beginPath();c.arc(0,0,r,0,2*PI);
        c.fillStyle=tint;c.fill();
        c.lineWidth=2;c.strokeStyle='#e7fcff';c.stroke();c.clip();
        if(!globe){
          for(let j=0;j<68;j++){
            c.fillStyle=j%3?'#aab5cb37':'#43314846';
            c.beginPath();c.arc(.952*r*sin(173*j),.858*r*cos(64*j),r*(.022+.102*abs(cos(441*j))),0,2*PI);c.fill();
          }
        }
      }
      for(const ring of this.rings){
        path(ring);
        c.fillStyle=globe?'#bad9b8':'#ffc47785';c.fill();
        c.strokeStyle=globe?'#c3d7b8':'#fff0c8';c.lineWidth=globe?.62:this.id==='berlin'?2:1;c.stroke();
      }
      if(globe&&!huge){
        const r=this.ref.radius*k;
        c.strokeStyle='#ecf7ff6b';c.lineWidth=.85;
        for(let i=1;i<=5;i++){
          c.beginPath();c.ellipse(0,0,r*i/6,r,0,0,PI*2);c.stroke();
          c.beginPath();c.moveTo(-r,(i-3)*r/3);c.lineTo(r,(i-3)*r/3);c.stroke();
        }
      }
    }
    c.restore();
    if(huge)c.translate(x,y);
    if(this.id==='square'||zoom>1.8){
      c.globalAlpha=alpha;
      c.save();c.translate(-x,-y);
      c.beginPath();
      for(let u=x%step;u<=w;u+=step){c.moveTo(u,0);c.lineTo(u,h)}
      for(let v=y%step;v<=h;v+=step){c.moveTo(0,v);c.lineTo(w,v)}
      c.strokeStyle='#14263f6b';c.lineWidth=2.1;c.stroke();c.strokeStyle='#ddfbffb8';c.lineWidth=.93;c.stroke();
      c.restore();
      c.fillStyle='#85ecf32b';c.fillRect(0,-step,step,step);
    }
    if(this.id!=='square'&&zoom<1.6&&!this.subpixel){
      c.beginPath();c.moveTo(this.bounds[0][0]*k,0);c.lineTo(this.bounds[0][1]*k,0);
      c.setLineDash([6,5]);c.strokeStyle='#10294796';c.lineWidth=2.6;c.stroke();
      c.strokeStyle='#f8fdffde';c.lineWidth=1.1;c.stroke();c.setLineDash([]);
    }
    if(this.id==='square'||this.limits[0]*k>20){
      c.beginPath();c.arc(0,0,3.8,0,2*PI);c.fillStyle='#fbffff';c.strokeStyle='#183346';c.fill();c.stroke();
    }
    c.restore();
    const compact=matchMedia('(max-width:700px),(max-aspect-ratio:4/5)').matches;
    const text=this.guide?span.toLocaleString(this.lang)+' km':localize(measure(span));
    c.save();
    c.font='500 13px mono,monospace';
    const half=Math.max(step/2+16,c.measureText(text).width/2+12);
    // Keep the ruler off the optical axis, especially in portrait mode.
    const atlas=this.canvas.closest('.exploring');
    const top=atlas?(compact?173:h-119):compact?(h<690?117:132):h-76;
    if(this.guide)c.translate(this.guide.left+half+4,this.guide.top+22);
    else c.translate(atlas&&compact?half+18:w-half-(compact?14:32),top);
    c.fillStyle='#04142adb';c.beginPath();c.roundRect(-half,-20,half*2,54,10);c.fill();
    c.beginPath();c.moveTo(-step/2,-10);c.lineTo(-step/2,-2);c.lineTo(step/2,-2);c.lineTo(step/2,-10);
    for(let i=-1;i<=1;i++){c.moveTo(step*i/4,-7);c.lineTo(step*i/4,-2)}
    c.strokeStyle='#94eaff';c.lineWidth=1.5;c.stroke();
    c.fillStyle='#ecfbff';c.textAlign='center';c.fillText(text,0,20);
    c.restore();
  }
  draw(){
    const c=this.c,mode=this.mode,W=innerWidth,H=innerHeight;
    // The overlay is frozen between interactions. Project outline vertices
    // once per edit, independent of the WebGL rendering frame rate.
    const key=[mode,W,H,devicePixelRatio,this.id,this.lang||language(),this.factor,this.opacity,this.fold,
      this.chain,this.distance,this.pin.x,this.pin.y,...this.origin,...this.base].join('/');
    if(key===this.painted)return;
    this.painted=key;
    if(mode==='here'){
      if(this.canvas.width!==Math.round(W*devicePixelRatio)||this.canvas.height!==Math.round(H*devicePixelRatio)){
        this.canvas.width=Math.round(W*devicePixelRatio);this.canvas.height=Math.round(H*devicePixelRatio);
      }
    }
    c.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);c.clearRect(0,0,W,H);
    if(mode==='here')return this.drawHere(c,W,H);
    const x0=this.x-this.base[0]*this.radius,y0=this.y+this.base[1]*this.radius;
    const center=this.origin;
    const k=this.radius/R,s=this.axis;
    const dx=this.chain?-EARTH:R*center[0],dy=R*center[1];
    const p0=[x0+dx*k,y0-dy*k],project=mode==='surface'?this.surface.projector(center):null;
    function P(x,y){
      if(!project)return [x0+(dx+x)*k,y0-(dy+y)*k,1];
      const [u,v,z]=project(x,y);
      return [x0+u*k*R,y0-v*k*R,z];
    }
    function path(nodes){
      let points=nodes.map(([x,y])=>P(x,y));
      if(project)points=cut(points,([,,z])=>z>=0,([x,y,z],[a,b,d])=>[x+(a-x)*z/(z-d),y+(b-y)*z/(z-d)]);
      c.beginPath();if(!points.length)return;
      c.moveTo(points[0][0],points[0][1]);
      for(let j=1;j<points.length;j++)c.lineTo(points[j][0],points[j][1]);
      c.closePath();
    }
    c.save();
    c.shadowColor='#00263a88';c.shadowBlur=3;
    if(this.factor===1&&mode==='disc'){
      c.strokeStyle='#d2f5ff8c';c.lineWidth=1;c.setLineDash([6,6]);
      c.beginPath();c.moveTo(x0-this.radius,y0);c.lineTo(x0+this.radius,y0);c.stroke();c.setLineDash([]);
      for(const f of [-1,1]){
        const x=x0+this.radius*f;c.beginPath();c.moveTo(x,y0-7);c.lineTo(x,y0+7);c.stroke();
      }
      if(this.chain&&this.id==='earth'){
        for(let j=-1.5;j<2;j++){
          c.beginPath();c.strokeStyle='#d9f9ffcc';c.lineWidth=1.5;
          c.arc(x0+j*2*k*EARTH,y0,k*EARTH,0,PI*2);c.stroke();
          c.fillStyle='#52e6f336';c.fill();
          c.fillStyle='#fff';c.font='500 12px mono,monospace';c.textAlign='center';
          c.fillText(localize(num(j+2.5)),x0+j*2*k*EARTH,y0+k*EARTH+18);
        }
      }
    }
    if(mode==='surface'){
      c.beginPath();c.ellipse(x0,y0,this.radius,this.radius*s,0,0,PI*2);c.clip();
    }
    c.shadowBlur=0;c.globalAlpha=this.opacity/100;
    const r=k*(this.ref.radius||this.limits[0]*.5);
    if(this.ref.radius){
      const rock=this.id==='moon';
      const gradient=c.createRadialGradient(p0[0]+r*.35,p0[1]-r*.445,r*.01,p0[0],p0[1],r);
      gradient.addColorStop(0,rock?'#fceacd':'#41bad8');gradient.addColorStop(.58,rock?'#b3b0a7':'#235b97');
      gradient.addColorStop(1,rock?'#585668':'#041e48');
      path(circle(this.ref.radius));
      c.fillStyle=gradient;c.fill();c.strokeStyle='#d7fbff';c.lineWidth=1.8;c.stroke();
      c.clip();
      if(rock){
        c.fillStyle='#3541564f';
        for(let j=0;j<44;j++){
          const [u,v,z]=P(1340*sin(j*198),1313*cos(j*321));
          if(z>0){c.beginPath();c.arc(u,v,r*(.024+.09*abs(cos(j))),0,2*PI);c.fill()}
        }
      }
    }
    const globe=this.id==='earth';
    for(const ring of this.rings){
      path(ring);
      c.fillStyle=globe?'#c3d9a8':'#ffce87d4';c.fill();
      c.strokeStyle=globe?'#c4daab':'#fff4d5e0';c.lineJoin='round';c.lineWidth=globe?.73:1;c.stroke();
    }
    if(globe){
      c.strokeStyle='#e7ffff52';c.lineWidth=.68;
      for(let i=0;i<12;i++){
        c.beginPath();let drawing=false;
        for(let j=0;j<160;j++){
          const [x,y,z]=i<6?planeXY(j/159*360-180,(i-3)*25,this.ref.center,true):
              planeXY((i-9)*30+20,j/159*180-90,this.ref.center,true);
          const [u,v,visible]=z>=0?P(x,y):[0,0,-1];
          if(visible>=0){
            if(!drawing)c.moveTo(u,v);else c.lineTo(u,v);
            drawing=true;
          }else drawing=false;
        }
        c.stroke();
      }
    }
    c.restore();
    // A reference ruler retains its length in physical kilometres through zoom.
    const km=ruler(1/k,Math.min(W*.25,H*.215));
    const y=this.y+this.radius/this.factor+21,x=this.x;
    c.beginPath();c.strokeStyle='#d4edffcc';c.lineWidth=1.3;
    c.moveTo(x-km*k/2,y-4);c.lineTo(x-km*k/2,y);c.lineTo(x+km*k/2,y);c.lineTo(x+km*k/2,y-4);c.stroke();
    c.fillStyle='#fff';c.font='500 12px mono,monospace';c.textAlign='center';
    c.shadowColor='#07111e';c.shadowBlur=5;c.fillText(localize(num(km)+' km'),x,y+17);c.shadowBlur=0;
    c.beginPath();c.arc(...p0,3,0,2*PI);c.fillStyle='#fffbec';c.strokeStyle='#122d44';c.fill();c.stroke();
  }
}
