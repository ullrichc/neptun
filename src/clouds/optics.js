import * as T from 'three';

// These maps contain reflectance and tracer strength, not screen colours.
// R, G, B here are *in increasing wavelength order* (467, 547, 657 nm).
// Half floats retain the weak gradients that 8-bit storage would quantise.
export function opticalMaps(visible){
  const bands=visible?.bands??[[0,0,0]];
  if(visible && bands.length!==361)throw Error('Missing latitude samples');
  const data=new Uint16Array(4*bands.length);
  for(const [i,row] of bands.entries()){
    if(row.length!==3||!row.every(x=>Number.isInteger(x)&&x>=0&&x<=20000))
      throw Error('Invalid band reflectance');
    for(let j=0;j<3;j++)data[4*i+j]=T.DataUtils.toHalfFloat(.0001*row[j]);
  }
  const zonal=new T.DataTexture(data,bands.length,1,T.RGBAFormat,T.HalfFloatType);
  zonal.magFilter=zonal.minFilter=T.LinearFilter;
  zonal.needsUpdate=true;
  const [w,h]=visible?[360,181]:[1,1];
  const grid=new Uint8Array(w*h*4);
  // One observation per channel. Successive ages sample distinct patches.
  const frames=visible?.runs??[[]];
  if(frames.length!==1&&frames.length!==4)throw Error('Expected one or four tracer maps');
  for(let channel=0;channel<4;channel++){
    let end=0;
    for(const [offset,...values] of frames[channel%frames.length]){
      if(!Number.isInteger(offset)||offset<end||offset+values.length>w*h||
        !values.every(x=>Number.isInteger(x)&&x>0&&x<=255))throw Error('Invalid ice tracer run');
      for(const [j,v] of values.entries())grid[4*(offset+j)+channel]=v;
      end=offset+values.length;
    }
  }
  const ice=new T.DataTexture(grid,w,h,T.RGBAFormat,T.UnsignedByteType);
  ice.wrapS=T.RepeatWrapping;
  ice.magFilter=T.LinearFilter;
  ice.minFilter=T.LinearMipMapLinearFilter;
  ice.generateMipmaps=true;
  ice.needsUpdate=true;
  return {zonal,ice};
}
