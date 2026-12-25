// Fit leaders around the projected positions without displacing any bodies.
// Input and output use CSS pixels. Small displays need to reserve the drawer,
// date, controls and navigation before looking for open label positions.
import {clamp} from './constants.js';

export function labelBounds(layout,solar){
  const {w,h,portrait}=layout;
  if(layout.guide){
    const {left,top,width,height}=layout.guide;
    return {left:left+4,right:left+width-4,top:top+5,base:top+height-5,
      height:portrait||w<950?24:32,pad:portrait?3:6};
  }
  const compact=portrait&&h<=690&&w<740;
  const tiny=!portrait&&w<740;
  const elevated=!portrait&&w<910;
  return {
    left:portrait?4:tiny?Math.min(246,w*.432):Math.max(w*.323,elevated?317:338),
    right:w-(tiny?5:portrait?(!solar&&w>510?48:4):Math.min(96,Math.max(58,w*.06))),
    top:portrait?(compact?118:w<=510?133:155):Math.min(127,h*.27),
    base:portrait?(compact?h*.5-12:h*.53-12):h-(tiny?49:Math.min(95,h*.19)),
    height:tiny?24:portrait?(compact?25:27):w>=1660&&h>=876?35:32,
    pad:portrait||tiny?3:6
  };
}

function crosses(p,end,q,b){
  const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  return side(p,end,q)*side(p,end,b)<0&&side(q,b,p)*side(q,b,end)<0;
}

export function orbitLabels(layout,solar,items,obstacles,old){
  const {w,h,cx,cy,portrait}=layout;
  const {left,right,top,base,height,pad}=labelBounds(layout,solar);
  const midX=cx*w,midY=h*cy;
  const minY=top+height/2,maxY=base-height/2;
  const result=[],vertical=height+pad;
  for(const item of items){
    const {i,p,half}=item;
    let best=null,score=Infinity;
    const minX=left+half,maxX=right-half;
    if(minX>maxX||minY>maxY)continue;
    const angle=Math.atan2(p.y-midY,p.x-midX);
    const prev=old?.get(i);
    const tryAt=(x,y)=>{
      x=clamp(x,minX,maxX);y=clamp(y,minY,maxY);
      const dx=x-p.x,dy=y-p.y;
      const len=Math.hypot(dx,dy);
      if(len<half+8||len>score+25)return;
      for(const q of result)if(Math.abs(x-q.x)<half+q.half+pad&&Math.abs(y-q.y)<vertical)return;
      for(const q of obstacles)if(Math.abs(x-q.x)<half+q.r&&Math.abs(y-q.y)<height/2+q.r)return;
      // Prefer short, outward, nearly horizontal leaders. Crossing another
      // leader or a disc costs more than choosing the next ring of space.
      const end={x,y};
      let cost=len+Math.abs(dy)*.28;
      if(dx*Math.cos(angle)+dy*Math.sin(angle)<0)cost+=12;
      for(const q of result)if(crosses(p,end,q.p,q))cost+=34;
      if(prev&&Math.hypot(x-prev.x,y-prev.y)<5)cost-=18;
      if(cost<score){score=cost;best={...item,x,y}}
    };
    const d=half+(portrait?24:37);
    for(const len of [d,d+vertical,d+vertical*2,d+vertical*3,d+vertical*5]){
      if(len>score+29)break;
      for(let j=0;j<16;j++){
        const a=angle+j*Math.PI/8;
        tryAt(p.x+len*Math.cos(a),p.y+len*Math.sin(a)*.85);
      }
    }
    // A dense cluster near the Sun can leave an entire sector unlabelled
    // on a short phone. Search both margins and the intervening gaps too.
    if(!best){
      for(let j=0;j<=16;j++){
        const x=minX+(maxX-minX)*j/16;
        for(let y=minY;y<maxY+6;y+=6)tryAt(x,y);
      }
    }
    if(best)result.push(best);
  }
  return result;
}
