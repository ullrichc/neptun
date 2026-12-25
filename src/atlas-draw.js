import {CLOUDS} from './cloud-profile.js';
import {Vector3 as V} from 'three';
import {R,POLAR,RAD,clamp,GM,place,STORMS,stormLon,wind} from './physics.js';
import {AU,position,DAY,first,last,planetTints,eclipticPole,orbitProjection,PLUTO,skyBodies} from './ephemeris.js';
import {moons,obscured} from './moons.js';
import {arcs,ringPoint,ADAMS} from './rings.js';
import {say,number,planetName,ringNames} from './atlas-ui.js';
import {localize} from './i18n.js';
import {AirTracks} from './air-tracks.js';
import {orbitLabels,labelBounds} from './orbit-labels.js';
import {planet,word,number as formatNumber} from './tour/labels.js';

const planetLabel=(a,i)=>a.stop===null?planetName(i):planet(a.tourLang,i);
const {cos,sin,PI}=Math, ice='#99e7ff',white='#eaf3ff',gold='#ffd79c';
const tau=2*PI;
function dot(c,x,y,r,tint,ring=0){
  c.beginPath();c.arc(x,y,r,0,tau);
  c.fillStyle=tint;c.fill();
  if(ring){c.beginPath();c.arc(x,y,ring,0,tau);c.lineWidth=1;c.strokeStyle=tint;c.stroke()}
}
function line(c,a,b,col,w=1){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
function radial(c,x,y,r,list){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [offset,col] of list)g.addColorStop(offset,col);
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function trace(c,pts,ink,width=1){
  c.lineWidth=width;c.strokeStyle=ink;c.beginPath();let on=false;
  for(const p of pts){
    if(!p||p.front===false){on=false;continue}
    if(on)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);
    on=true;
  }
  c.stroke();
}
const ringPaths=[41900,53200,55200,57200,ADAMS].map(r=>Array.from({length:241},(_,j)=>new V(r*sin(tau*j/240),0,r*cos(tau*j/240))));

// Ellipses provide context only. Each marker is a separate, interpolated
// Horizons state. Derive osculating conics from positions near this date.
export function orbitPath(p,v,mu,count=240){
  const momentum=p.clone().cross(v),axis=momentum.clone().normalize();
  const eccentric=v.clone().cross(momentum).divideScalar(mu).sub(p.clone().normalize());
  const e=eccentric.length(),length=momentum.lengthSq()/mu;
  const x=p.clone().normalize(),y=axis.cross(x);
  const a=eccentric.dot(x),b=eccentric.dot(y);
  const pts=[];
  if(!Number.isFinite(e)||e>=1)return pts;
  for(let i=0;i<=count;i++){
    const u=tau*i/count,c=cos(u),s=sin(u);
    pts.push(x.clone().multiplyScalar(c).addScaledVector(y,s).multiplyScalar(length/(1+a*c+b*s)));
  }
  return pts;
}
export function solarOrbits(a){
  const {sky,time}=a;
  const t=clamp(time,first+120,last-120);
  return sky.heliocentric.map((p,i)=>{
    if(!i)return [];
    const row=sky.orbitRows[i-1];
    const v=position(row,t+120).sub(position(row,t-120)).divideScalar(240);
    return orbitPath(position(row,t),v,132712440041.27942,i===PLUTO?768:256);
  });
}
// Use a single scale for every viewing angle. Centre on Pluto's ellipse in
// the overview and ease back to the Sun when zooming towards the inner planets.
export function solarProjection(layout,paths,angle,tilt,zoom,clean=false){
  const {w,h,cx,cy,radius}=layout;
  const pl=paths[PLUTO];
  const near=pl.reduce((a,b)=>a.lengthSq()<b.lengthSq()?a:b);
  const far=pl.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b);
  const centre=near.clone().add(far).multiplyScalar(.5);
  const bounds=clean?{left:0,right:w,top:0,base:h}:labelBounds(layout,true);
  const half=Math.min(bounds.right-bounds.left,bounds.base-bounds.top)*.475;
  const u=clamp(zoom-1,0,1),blend=u*u*(3-2*u);
  const k=(half/41.5*(1-blend)+radius/31.5*blend)*zoom/AU;
  const offset=orbitProjection(angle,tilt,k,0,0)(centre);
  const x=((bounds.left+bounds.right)/2-offset.x)*(1-blend)+w*cx*blend;
  const y=((bounds.top+bounds.base)/2-offset.y)*(1-blend)+h*cy*blend;
  return {project:orbitProjection(angle,tilt,k,x,y),k,x,y};
}
function lunarOrbits(a){
  const {sky,time}=a;
  return moons.map((m,i)=>{
    if(i<=7){
      const orbit=m.days*DAY,base=clamp(time-orbit*.5,first,last-orbit);
      return Array.from({length:145},(_,j)=>sky.moonAt(i,base+orbit*j/144));
    }
    const t=clamp(time,first+600,last-600);
    const v=sky.moonAt(i,t+600).sub(sky.moonAt(i,t-600)).divideScalar(1200);
    return orbitPath(sky.moonAt(i,t),v,GM,256);
  });
}

export class Labels{
  constructor(canvas,el){
    this.canvas=canvas;this.el=el;this.c=canvas.getContext('2d');this.nodes=new Map();
  }
  resize(w,h){
    const ratio=Math.min(2,window.devicePixelRatio||1);
    this.canvas.width=w*ratio;this.canvas.height=h*ratio;
    this.c.setTransform(ratio,0,0,ratio,0,0);
    this.w=w;this.h=h;this.tagSet=null;this.metrics=new Map();this.empty=false;
  }
  visible(p,pad=0){
    return p.front!==false&&p.x>pad&&p.x<this.w-pad&&p.y>pad&&p.y<this.h-pad;
  }
  add(id,title,point,x,y,tint=white,selected=false,r=2.6,ring=0,style=''){
    const {c}=this;
    if(!this.visible(point,2)||!this.visible({x,y},12))return;
    if(!this.nodes.has(id)){
      const el=document.createElement('button');this.el.append(el);el.dataset.a=id;this.nodes.set(id,el);
    }
    const el=this.nodes.get(id);
    if(el.textContent!==title)el.textContent=title;
    el.hidden=false;this.used.add(id);
    const cls=(selected?'active ':'')+style;
    if(el.className!==cls)el.className=cls;
    el.style.setProperty('--pin',tint);
    el.style.transform=`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) translate(-50%,-50%)`;
    const dx=x-point.x,dy=y-point.y,length=Math.hypot(dx,dy)||1;
    const p={x:point.x+dx/length*(ring||r),y:point.y+dy/length*(ring||r)};
    if(length>13){
      c.lineJoin='round';
      const pts=[p,{x:p.x+dx*.61,y:y},{x,y}];
      if(style.includes('sky-label'))pts[1]={x:x,y:y-dy*.27};
      if(style==='map-label'||style==='moon-label'){
        pts[0]={x:p.x+dx/length*5,y:p.y+dy/length*5};
        pts[1]={x:x-Math.sign(dx)*Math.min(19,Math.abs(dx)*.45),y};
      }
      trace(c,pts,'#06102460',2);trace(c,pts,tint+(selected?'cb':'83'),selected?1.27:.85);
    }
    if(r>0)dot(c,point.x,point.y,r,tint,ring);
  }
  draw(a){
    const {c,w,h}=this;
    // Do not upload a transparent full-screen canvas on every cloud frame.
    // Clear once on entry, including any labels left from the previous view.
    const air=a.page==='air'||a.page==='free'&&a.cam.air;
    const target=a.page==='free'&&a.cam.aimAt>=0&&!air&&!a.cam.inside&&a.labels&&
      a.cam.range>moons[a.cam.aimAt].radius*8;
    const empty=(air&&!a.winds||a.page==='free'&&!air&&!target)&&!a.map&&!a.hubble;
    if(empty){
      this.tracks=null;
      if(this.empty)return;
    }
    this.empty=empty;
    this.used=new Set();this.view=a.view;
    c.clearRect(0,0,w,h);
    if(a.map)this.map(a);
    else if(!a.compare&&!a.clean){
      if(a.hubble)this.observation(a);
      else if(a.page==='system')this.sky(a);
      else if(a.page==='moons'&&a.cam.moonGroup!==-1)this.orbits(a,a.cam.moonGroup);
      else if(a.page==='rings')this.rings(a);
      else if(air){
        if(a.winds){
          this.tracks??=new AirTracks(a.cam.r,a.time);
          this.tracks.move(a.cam.r,a.time,a.cam.frame);this.tracks.draw(c,a.view);
        }else this.tracks=null;
      }else if(target){
        const i=a.cam.aimAt,at=a.sky.moons[i],p=a.view.project(at);
        if(this.visible(p,8)&&!obscured(a.cam.r,at)){
          const size=moons[i].radius*this.h/a.view.lens.y/a.cam.r.distanceTo(at);
          if(size<16)this.add('aim',moons[i].name,p,clamp(p.x+90,61,w-70),p.y-26,ice,true,2.4,Math.max(7,size+4),'moon-label');
        }
      }else if(a.page==='planet')this.features(a);
    }
    for(const [id,el] of this.nodes)if(!this.used.has(id))el.hidden=true;
  }

  observation(a){
    // Use the surface normal for the latitudes supplied with these maps.
    // The four corners indicate where to look, not a measured boundary.
    const {view,hubble,cam,layout}=a,c=this.c;
    // Keep an equatorial reference as the feature approaches it. Do not
    // connect points across the hidden hemisphere when the visitor turns.
    const equator=Array.from({length:181},(_,i)=>{
      const r=place(i*2,0,.1);
      return obscured(view.pos,r)?null:view.project(r);
    });
    c.save();c.setLineDash([5,5]);
    trace(c,equator,'#25405e96',2);trace(c,equator,'#ffffffdd',.88);
    c.restore();
    if(hubble.index===10)return;
    const lat=Math.atan(Math.tan(hubble.frame.target*RAD)*(POLAR/R)**2)/RAD;
    const centre=place(0,lat,1);
    const p=view.project(centre);
    if(!this.visible(p,8)||obscured(view.pos,centre))return;
    const r=Math.max(14,.226*layout.radius*cam.zoom);
    c.save();c.lineCap='round';
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const x=p.x+dx*r,y=p.y+dy*r*.62;
      const pts=[{x:x-dx*r*.24,y},{x,y},{x,y:y-dy*r*.24}];
      trace(c,pts,'#0b172a94',3);
      trace(c,pts,'#ffecb4',1.45);
    }
    c.restore();
  }
  features(a){
    const {cam,view,layout,time}=a;
    if(cam.h>=145000&&!cam.fitted){
      this.orbits(a,cam.h>=25000000?2:cam.h>=418000?1:0);
      return;
    }
    const {w,h,cx,cy,radius,portrait}=layout;
    if(a.winds)this.wind(a);
    if(a.pin){
      const r=place(a.pin.lon,a.pin.lat,CLOUDS.iceHeight,time);
      const p=view.project(r);
      if(!obscured(view.pos,r)&&this.visible(p)){
        dot(this.c,p.x,p.y,11,'#08183388');dot(this.c,p.x,p.y,4,white,11);
      }
    }
    if(!a.labels||a.topic!=='home'||cam.h<14500||cam.h>250000||a.stop!==null||a.pin)return;
    const spots=STORMS.map((s,i)=>{
      const r=place(stormLon(s,time),s.lat,1,time);
      return {s,i,r,p:view.project(r),angle:view.pos.clone().sub(r).normalize().dot(r.clone().normalize())};
    }).filter(o=>o.angle>.42&&o.p.front&&o.p.x>w*(portrait?.14:.385)&&o.p.x<w*.87);
    if(spots.length){
      const {p,s,i}=spots[0],right=p.x<w*cx+radius*.16;
      const x=clamp(p.x+(right?1:-1)*Math.min(149,radius*.61),portrait?83:w*.38,w-84);
      const y=clamp(p.y+(p.y<cy*h?-1:1)*Math.min(48,radius*.24),portrait?132:79,h-120);
      this.add('storm-'+i,localize(s.title),p,x,y,white,true,3.2,8.5,'hotspot');
    }
    // Never invent a companion in the field of view.
    for(const i of [7,6,4,3,2,1,0,5]){
      const at=a.sky.moons[i],p=view.project(at);
      if(!this.visible(p,45)||obscured(view.pos,at)||p.y<(portrait?166:124)||p.y>h*(portrait?.51:.814))continue;
      if(p.x<(portrait?.07:.36)*w||p.x>w*.925||Math.hypot(p.x-cx*w,p.y-cy*h)<radius*1.14)continue;
      const x=p.x+(p.x>w*.82?-1:1)*52;
      if(portrait&&p.x>this.w-77)continue;
      this.add('moon-'+i,moons[i].name,p,x,p.y-24,'#c7dfef',false,2.1,5.3,'plain');break;
    }
  }
  wind(a){
    const c=this.c,{time,view,layout}=a;
    const px=layout.radius,small=px<185;
    c.save();c.lineCap='round';c.lineJoin='round';
    // Constant angular velocity along a latitude circle. The arrow head
    // follows the model clock. Its tail traces the last two model hours.
    for(let i=-80;i<=80;i+=small?16:10){
      const speed=wind(i);
      if(Math.abs(speed)<10)continue;
      const tint=speed<0?gold:'#79fff1';
      const omega=speed/(R*1000*RAD*cos(i*RAD));
      const rows=Math.max(2,Math.round((small?16:25)*cos(i*RAD)));
      for(let j=0;j<rows;j++){
        const lon=(j+(i*.173)%1)*360/rows+omega*time;
        const r=place(lon,i,0,time);
        const mu=view.pos.clone().sub(r).normalize().dot(r.clone().normalize());
        if(mu<.07)continue;
        const p=view.project(r);
        if(!this.visible(p))continue;
        const mid=view.project(place(lon-omega*3600,i,0,time));
        const end=view.project(place(lon-omega*7200,i,0,time));
        if(!mid.front||!end.front)continue;
        const rot=Math.atan2(p.y-mid.y,p.x-mid.x);
        const size=clamp(Math.hypot(p.x-end.x,p.y-end.y)*.45,2,small?3.7:5.4);
        const path=[end,mid,p],head=[-.57,.57].map(z=>({x:p.x-size*cos(rot+z),y:p.y-size*sin(rot+z)}));
        c.globalAlpha=clamp((mu-.07)*3.9,0,.94);
        head.splice(1,0,p);
        for(const [color,width] of [['#061b3273',small?2.45:3.3],[tint,small?1.12:1.55]]){
          trace(c,path,color,width);trace(c,head,color,width);
        }
      }
    }
    c.restore();
  }
  rings(a){
    const {view,ring,cam}=a,c=this.c;
    if(cam.scene==='arcs'){
      for(const [i,t] of arcs.entries()){
        const p=view.project(ringPoint(a.time,t.offset));
        this.add('arc-'+i,t.name,p,p.x,p.y+(i%2===0?-47:51),gold,true,2.3,6);
      }
      return;
    }
    const pts=ringPaths[ring].map(p=>obscured(view.pos,p)?null:view.project(p));
    if(!a.labels)return;
    trace(c,pts,'#9bdeff91',1.45);
    const p=pts.find(q=>q&&q.front&&q.x>view.w*view.center.x+56&&q.y>view.h*(1-view.center.y)+24&&this.visible(q,32));
    if(p)this.add('ring-'+ring,ringNames[ring],p,clamp(p.x+79,90,this.w-83),clamp(p.y+44,140,this.h-130),ice,true,2.7,6);
  }
  annotate(a,key,list,obstacles){
    const c=this.c,layout=a.layout,solar=key==='map';
    const {w,h,portrait}=layout;
    const small=w<740&&h<=690;
    const px=small?10:portrait?11:w<=1090?12:w>=1660&&h>=876?16:13;
    const inset=small?7:portrait?8:w<=1090?10:13;
    const rows=list.map(o=>{
      const title=solar?planetLabel(a,o.i):o.i===16?planetLabel(a,8)+' + 8':
        o.i===7&&a.stop!==null?word(a.tourLang,'triton'):moons[o.i].name;
      if(!this.metrics.has(title)){
        c.save();c.font=`630 ${px}px text,Arial,sans-serif`;
        this.metrics.set(title,Math.ceil(c.measureText(title).width*.51)+inset);
        c.restore();
      }
      return {...o,title,half:this.metrics.get(title)};
    });
    const tags=orbitLabels(layout,solar,rows,obstacles,this.tagSet===key?this.previousTags:null);
    this.previousTags=new Map(tags.map(row=>[row.i,row]));this.tagSet=key;
    for(const {i,p,title,x,y} of tags){
      if(solar)this.add('planet-'+i,title,p,x,y,planetTints[i],i===a.planet,0,0,'map-label');
      else if(i===16)this.add('group-1',title,p,x,y,ice,a.moon<8,0,0,'moon-label');
      else this.add('moon-'+i,title,p,x,y,i===a.moon?ice:white,i===a.moon,0,0,'moon-label');
    }
  }
  orbits(a,group=a.group){
    const {view,sky,layout:{w,h,cx,cy,portrait}}=a,c=this.c;
    const key=Math.floor(a.time/(DAY*.5));
    if(this.lastOrbit!==key){this.paths=lunarOrbits(a);this.lastOrbit=key}
    const list=group===-2?[a.moon]:group===2?[8,9,10,11,12,13,14,15]:group===1?[0,1,2,3,4,5,6,7]:[0,1,2,3,4,5,6];
    const marks=[];
    for(const i of list){
      if(group===-2)continue;
      const points=this.paths[i].map(p=>obscured(view.pos,p)?null:view.project(p));
      const reference=group===1&&i===6;
      const tint=i===a.moon?ice:reference?gold:null;
      trace(c,points,tint?tint+'85':i===7?'#d7c8ac75':'#b7d3fa42',i===a.moon?1.5:.92);
      if(!tint||!a.labels||points.length<6)continue;
      // The tables are ordered by increasing time, also for retrograde
      // moons. Use the projected tangent, so a pole-on view can be flipped.
      for(const f of [.18,.68]){
        const j=Math.round(points.length*f),p=points[j],b=points[j-1],d=points[j+1];
        if(!p||!b||!d||!this.visible(p,10)||Math.hypot(d.x-b.x,d.y-b.y)<1.17)continue;
        const angle=Math.atan2(d.y-b.y,d.x-b.x);
        const size=clamp(Math.hypot(d.x-b.x,d.y-b.y)*1.12,4,portrait?7:9);
        const arrow=[-.56,.56].map(a=>({x:p.x-size*cos(angle+a),y:p.y-size*sin(angle+a)}));
        arrow.splice(1,0,p);marks.push({arrow,tint});
      }
    }
    for(const {arrow,tint} of marks){
      trace(c,arrow,'#02080fb0',3);trace(c,arrow,tint,1.52);
    }
    const bodies=list.map(i=>({i,p:view.project(sky.moons[i])})).filter(({i,p})=>this.visible(p,11)&&(group===2||!obscured(view.pos,sky.moons[i])));
    if(group===2){
      if(a.page==='moons'&&!a.fold)this.innerChart(a);
      const origin=view.project(new V());
      if(this.visible(origin,4)){
        dot(c,origin.x,origin.y,4,ice,7);
        if(a.labels&&a.page==='moons'&&!a.fold)bodies.push({i:16,p:origin});
      }
    }
    this.moonHits=bodies.filter(o=>o.i!==16);
    for(const {i,p} of this.moonHits)dot(c,p.x,p.y,i===a.moon?4:2.5,i===a.moon?ice:white,i===a.moon?8:0);
    if(!a.labels)return;
    const priority=bodies.filter(({i})=>group!==1||[a.moon,7,6,4].includes(i))
      .sort((x,y)=>Math.abs(x.i-a.moon)-Math.abs(y.i-a.moon));
    const obstacles=bodies.map(({p})=>({...p,r:8}));
    const centre=view.project(new V()),edge=view.project(view.u.east.value.clone().multiplyScalar(R));
    if(centre.front)obstacles.push({...centre,r:Math.max(9,Math.hypot(edge.x-centre.x,edge.y-centre.y)*.87)});
    this.annotate(a,'group-'+group,priority,obstacles);
  }

  innerChart(a){
    const panel=document.querySelector('#ax-inner');
    if(!panel||panel===this.chart&&Math.abs(this.chartTime-a.time)<24)return;
    this.chart=panel;this.chartTime=a.time;
    // Orthographic view from Neptune's north pole. Paths and points use
    // the same projection in this inset. Dots are enlarged for legibility.
    const c=panel.querySelector('canvas').getContext('2d');
    const k=70/360000,flat=v=>({x:180+v.x*k,y:80+v.z*k});
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,360,160);
    for(let i=0;i<8;i++)trace(c,this.paths[i].map(flat),i===7?'#92dbff61':'#afd8fe48',.83);
    radial(c,180,80,14,[[0,'#83deff80'],[1,'#a1f2ff00']]);
    dot(c,180,80,R*k,'#7dc4e7');
    const entries=a.sky.moons.slice(0,8).map((v,i)=>({i,p:flat(v)})).sort((a,b)=>a.p.x-b.p.x);
    const buttons=panel.querySelectorAll('button');
    for(let j=0;j<2;j++){
      const group=entries.slice(j*4,j*4+4).sort((a,b)=>a.p.y-b.p.y);
      for(const [row,{p,i}] of group.entries()){
        const x=j?258:102,y=20+row*40;
        const el=buttons[i];
        el.style.left=j?'72%':'1%';el.style.top=(row*25+1)+'%';
        trace(c,[p,{x:x+(j?-12:12),y},{x,y}],i===a.moon?ice:'#a6dcff72',.85);
      }
    }
    for(const {i,p} of entries)dot(c,p.x,p.y,i===a.moon?3:2,i===a.moon?ice:white,i===a.moon?5:0);
  }
  sky(a){
    const {view,sky,layout:{w,h,portrait}}=a,c=this.c;
    if(a.ecliptic&&a.stop===null){
      // A great circle projects to a straight line. Solve N·ray = 0 in
      // the actual camera basis, including zoom, roll and off-axis lens.
      const {east,zenith,front}=view.u;
      const A=eclipticPole.dot(east.value)*view.lens.x/w;
      const B=-eclipticPole.dot(zenith.value)*view.lens.y/h;
      const C=eclipticPole.dot(front.value)-A*w*view.center.x-B*h*(1-view.center.y);
      if(Math.hypot(A,B)>1e-10){
        const p=Math.abs(A)>Math.abs(B)?v=>({x:-(C+B*v)/A,y:v}):v=>({x:v,y:-(C+A*v)/B});
        c.save();c.setLineDash([6,5]);
        line(c,p(0),p(Math.max(w,h)),ice+'a6');c.restore();
      }
    }
    const points=skyBodies.map(i=>({i,p:view.project(sky.planets[i])}))
      .filter(o=>this.visible(o.p,5)).sort((a,b)=>a.p.x-b.p.x);
    this.planetHits=points;
    const tiny=!portrait&&w<740;
    const g=a.layout.guide;
    const l=g?g.left+(portrait?28:40):portrait?40:tiny?w*.49:Math.max(w*.35,w<910?337:359),r=g?g.left+g.width-(portrait?28:42):w-(portrait?42:tiny?36:81);
    const top=g?g.top+g.height*.16:portrait?Math.max(139,h*.19):Math.max(95,h*.293);
    const bot=g?g.top+g.height*.73:portrait?h*.432:h*.665;
    if(!a.labels&&a.stop===null){
      for(const {p,i} of points)dot(c,p.x,p.y,i===0?4:2.1,planetTints[i]);
      return;
    }
    // Alternating rows keep even sub-degree separations selectable.
    for(let j=0;j<points.length;j++){
      const {p,i}=points[j],active=i===a.planet;
      const n=points.length;
      const x=n===1?clamp(p.x,l,r):l+(r-l)*j/(n-1);
      const y=j%2===0?top:bot;
      const tint=planetTints[i];
      if(active)radial(c,p.x,p.y,25,[[0,tint+'69'],[1,tint+'00']]);
      this.add('planet-'+i,planetLabel(a,i),p,x,y,tint,active,i===0?4.7:active?3.6:2.4,active?8:0,'sky-label');
    }
  }
  map(a){
    const {sky,layout:{w,h,cx,cy,radius,portrait}}=a,c=this.c;
    const key=Math.floor(a.time/DAY);
    if(this.lastSolar!==key){this.solar=solarOrbits(a);this.lastSolar=key}
    const {project,k,x:sx,y:sy}=solarProjection(a.layout,this.solar,a.mapAngle,a.mapTilt,a.mapZoom,a.clean);
    c.fillStyle='#030812';c.fillRect(0,0,w,h);
    radial(c,sx,sy,radius*1.7,[[0,'#1c2a4199'],[1,'#0b172600']]);
    // Rotate the complete heliocentric xyz vectors, including their heights.
    c.save();
    const g=a.layout.guide;
    const clipL=g?g.left:portrait||a.clean?0:w*.296,clipB=g?g.top+g.height:portrait&&!a.clean?h*.575:h;
    c.beginPath();c.rect(clipL,0,w-clipL,clipB);c.clip();
    if(a.mapTilt>0){
      c.setLineDash([5,6]);
      line(c,{x:clipL,y:sy},{x:w,y:sy},ice+'83');c.setLineDash([]);
    }
    trace(c,this.solar[PLUTO].map(project),planetTints[PLUTO]+'ed',g?1.9:1.5);
    for(let i=8;i>0;i--)trace(c,this.solar[i].map(project),i===8?'#96ccffdb':i===a.planet?'#b4edffb0':'#90bce742',i===8||i===a.planet?(g?1.88:1.26):.96);
    const nodes=sky.heliocentric.map((p,i)=>({p:project(p),i}));
    const target=a.planet===8?0:a.planet;
    if(a.mapZoom<2){
      c.setLineDash([4,5]);line(c,nodes[8].p,nodes[target].p,'#9bdefb77');c.setLineDash([]);
    }
    const sun=nodes[0].p;
    const z=clamp(a.mapZoom,1,7);
    radial(c,sun.x,sun.y,44+z*4,[[0,'#fffacd'],[.057,'#ffecabdb'],[.17,'#ffb34e46'],[.43,'#ff8b2821'],[1,'#ff862500']]);
    const chosen=new Set([a.planet,8,PLUTO,0,3,7,5,6,4,2,1]);
    this.planetHits=[];
    for(const i of chosen){
      const p=nodes[i].p,selected=i===a.planet;
      if(p.x<clipL||p.y>clipB||!this.visible(p,2))continue;
      this.planetHits.push(nodes[i]);
      const size=i===0?4:i===8||i===5?5.4:i===6||i===7||i===PLUTO?4.4:i===3?3.3:2.4;
      const tint=planetTints[i];
      radial(c,p.x,p.y,size*3,[[0,tint+'a0'],[1,tint+'00']]);
      dot(c,p.x,p.y,size,tint,selected||i===PLUTO?size+5:0);
    }
    if(!a.clean&&(a.labels||a.stop!==null)){
      const obstacles=this.planetHits.map(({p})=>({...p,r:10}));
      this.annotate(a,'map',this.planetHits,obstacles);
    }
    c.restore();
    if(a.clean)return;
    const scale=a.mapZoom<2?10:a.mapZoom<5?5:a.mapZoom<25?1:.25;
    const short=portrait&&h<=690&&w<740;
    const width=scale*k*AU;
    const x=g?g.left+6:short?w-10-Math.max(34,width):portrait?16:w<740?w*.439:w*.36;
    const y=g?g.top+g.height-5:short?110:portrait?h*.517:w<740?71:h-95;
    c.save();c.fillStyle='#a5c4db';c.strokeStyle='#a5c4db';c.font='500 11px mono,monospace';
    c.fillText(g?formatNumber(a.tourLang,scale,scale<1?2:0)+' '+word(a.tourLang,'au'):number(scale,scale<1?2:0)+say(' AE',' au'),x,y-8);
    trace(c,[{x,y:y-3},{x,y},{x:x+width,y},{x:x+width,y:y-3}],'#99bddb');
    c.restore();
  }
}
