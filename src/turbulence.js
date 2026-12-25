// Continuous periodic density noise, generated once and shared between both
// cameras. Each voxel includes five octaves so volume sampling stays cheap.
import {Data3DTexture,RGBAFormat,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter} from 'three';

export function makeTurbulence(){
  const n=96;
  const data=new Uint8Array(2*n**3),work=new Float32Array(n**3);
  let seed=13947;
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)-.5;
  for(let f=3,amp=.957;f<=48;f*=2,amp*=.574){
    const block=Float32Array.from({length:f**3},rand);
    const indices=Array.from({length:n},(_,i)=>{
      const p=i*f/n,a=Math.floor(p),t=p-a;
      return [a,(a+1)%f,t*t*(3-2*t)];
    });
    let cursor=0;
    for(const [z,z1,k] of indices){
      const zz=z*f*f,zz1=z1*f*f;
      for(const [y,y1,j] of indices){
        const aa=zz+y*f,ab=zz+y1*f,ba=zz1+y*f,bb=zz1+y1*f;
        const l=(1-j)*(1-k),m=j*(1-k),r=(1-j)*k,s=j*k;
        for(let x=0;x<n;x++){
          const a=indices[x][0],b=indices[x][1],q=indices[x][2];
          const near=block[aa+a]*l+block[ab+a]*m+block[ba+a]*r+block[bb+a]*s;
          const far=block[aa+b]*l+block[ab+b]*m+block[ba+b]*r+block[bb+b]*s;
          work[cursor++]+=amp*(near+(far-near)*q);
        }
      }
    }
  }
  for(let i=0;i<work.length;i++)data[i*2]=Math.round(255*Math.max(0,Math.min(1,.5+work[i])));
  // Inverted, periodic Worley cells give the cloud tops curved edges. Splat
  // each point locally instead of evaluating 27 neighbours per voxel.
  for(const [cells,weight] of [[8,.69],[16,.31]]){
    const width=n/cells,radius=width*.955,span=Math.ceil(radius),r2=radius*radius;
    work.fill(0);
    for(let k=0;k<cells;k++)for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
      const a=width*(i+rand()+.5),b=width*(j+rand()+.5),c=width*(k+rand()+.5);
      for(let z=Math.floor(c)-span;z<=c+span;z++){
        const dz=r2-(z-c)**2;
        if(dz<0)continue;
        const off=(z+n)%n*n*n;
        for(let y=Math.floor(b)-span;y<=b+span;y++){
          const dy=dz-(y-b)**2;
          if(dy<0)continue;
          const row=off+(y+n)%n*n;
          for(let x=Math.floor(a)-span;x<=a+span;x++){
            const index=row+(x+n)%n;
            work[index]=Math.max(work[index],dy-(x-a)**2);
          }
        }
      }
    }
    for(let i=0;i<work.length;i++)data[i*2+1]+=Math.round(255*weight*work[i]/r2);
  }
  // Fetch two spatial scales in one filtered lookup. Red/green preserve the
  // original field for other materials. Blue/alpha carry three times the
  // frequency, offset and on different axes. Integer periods close the tile.
  const packed=new Uint8Array(4*n**3);
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
    const dx=((3*z+17)%n),dy=((3*x+43)%n),dz=((3*y+29)%n);
    const j=(dz*n+dy)*n+dx;
    packed[4*i]=data[2*i];packed[4*i+1]=data[2*i+1];
    packed[4*i+2]=data[2*j];packed[4*i+3]=data[2*j+1];
  }
  const t=new Data3DTexture(packed,n,n,n);
  t.format=RGBAFormat;t.generateMipmaps=true;t.minFilter=LinearMipmapLinearFilter;t.magFilter=LinearFilter;t.wrapS=t.wrapT=t.wrapR=RepeatWrapping;
  t.needsUpdate=true;
  return t;
}
