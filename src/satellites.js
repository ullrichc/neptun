import * as T from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { moons, moonPosition, obscured, eclipse, tritonFrame } from './moons.js';
import { SUN } from './physics.js';
import tritonFile from '../assets/triton.webp';

const V=T.Vector3;
const {sin,cos,sqrt,exp,PI}=Math;

// The shape and relief of the unresolved small satellites are illustrative.
// Generate relief in local coordinates so it stays fixed as the camera moves.
function makeShape(m){
  if(m.i===7)return new T.SphereGeometry(1,180,90);
  const sphere=new T.IcosahedronGeometry(1,53);
  sphere.deleteAttribute('normal');sphere.deleteAttribute('uv');
  const g=mergeVertices(sphere);
  sphere.dispose();
  const pos=g.getAttribute('position');
  let seed=(m.i+23)*9339;
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  const dents=[];
  for(let i=0;i<115;i++){
    const a=rand()*2*PI,b=2*rand()-1,c=sqrt(1-b*b);
    dents.push([sin(a)*c,b,cos(a)*c,.028+rand()**3*.202]);
  }
  if(m.i===6)dents.push([.607,.084,.79,.51]);
  const s=m.i+11,t=m.radius<50?.088:m.i===6?.059:.076;
  const v=new V();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i).normalize();
    const {x,y,z}=v;
    let r=1+t*(.63*sin(x*3.1+s)*cos(y*3.-s)+.58*sin(z*3.7+.1*s)*cos(y*4.8+s)
      +.22*sin(y*13.72+z*11+s)*sin(x*14.+s)+.085*sin(y*31.7+x*23.)*cos(z*24.-s)
      +.052*(rand()-.5));
    for(let j=0;j<dents.length;j++){
      const c=dents[j],q=2-2*(x*c[0]+y*c[1]+z*c[2]);
      if(q>c[3]*c[3]*1.89)continue;
      const d=sqrt(Math.abs(q))/c[3];
      r+=c[3]*(.064*exp(-((d-.93)**2)*57.)-.202*exp(-(d**4)*3.1));
    }
    const a=m.i===6?1.06:m.i===8?1.048:1.13+.095*cos(s);
    pos.setXYZ(i,v.x*r*a,v.y*r*(1.04/a),v.z*r);
  }
  g.computeVertexNormals();return g;
}
const vertex=`
  varying vec3 normal3,dir,toward;
  void main(){
    toward=-mat3(modelMatrix)*position-modelMatrix[3].xyz;
    normal3=normalize(mat3(modelMatrix)*normal);
    dir=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;
const fragment=`
  varying vec3 dir,normal3,toward;
  uniform vec3 sunlight,base;
  uniform float assist;
  uniform float idx,lit;
  uniform sampler2D triton,grain;
  vec3 field(vec3 p){
    vec3 n=normalize(abs(p));n=n*n;
    return texture2D(grain,p.xy).xyz*n.z+texture2D(grain,p.zy).xyz*n.x+texture2D(grain,p.xz).xyz*n.y;
  }
  void main(){
    vec3 u=normalize(dir);
    vec3 l=field(u*.64+vec3(idx*.542,2.,4.));
    vec3 h=field(u*4.82+l.g*.06);
    vec3 f=field(u*18.+h.r*.046);
    vec3 rock=base*(.503+.42*l.g+.311*h.r+.15*f.r+.18*l.r);
    vec3 n=normalize(normal3+(h-.5)*.24+(f-.5)*.19);
    if(idx==7.){
      vec2 uv=vec2(atan(u.x,u.z)/6.2831853+.5,.5-asin(u.y)/3.14159265);
      // Longitude wraps by one on the far side. Use the short derivative so
      // mip selection does not paint a dotted line along that meridian.
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 albedo=textureGrad(triton,uv,dx,dy).rgb;
      // Feather the irregular northern edge of the Voyager coverage.
      float edge=.472-.202*exp(-pow(abs(uv.x-.477)/.177,3.8));
      float data=smoothstep(.075,.328,albedo.g)*smoothstep(edge-.01,edge+.088,uv.y);
      // The montage spans multiple filters, illumination geometries and
      // image scales. Subdue colour differences between adjacent strips.
      float tone=dot(albedo,vec3(.277,.616,.107));
      vec3 surface=mix(vec3(tone),albedo,.44)*vec3(1.053,.967,.96);
      vec3 ice=mix(vec3(.39,.331,.31),vec3(.795,.756,.738),
         smoothstep(.16,.88,.57*l.r+.27*h.r+.16*f.r));
      rock=mix(ice,surface,data);
      rock*=.914+.171*f.r;
      n=normalize(normal3+(h-.5)*.055);
    }
    float incidence=max(dot(n,sunlight),0.);
    float direct=lit*sqrt(incidence);
    vec3 col=rock*(vec3(.082,.109,.163)+direct*.942);
    col=mix(col,rock*vec3(.764,.808,.89),assist*(1.-smoothstep(.0,.68,direct)));
    if(idx==7.){
      // A thin haze at grazing angles. Its intensity is illustrative.
      float mu=clamp(dot(normalize(normal3),normalize(toward)),0.,1.);
      float rim=pow(1.-mu,4.)*smoothstep(-.18,.75,dot(n,sunlight))*lit;
      col+=vec3(.117,.182,.23)*rim;
    }
    gl_FragColor=vec4(col,1.);
  }
`;
export class Satellites{
  constructor(grain){
    this.scene=new T.Scene();
    const tex=new T.TextureLoader().load(tritonFile);
    tex.flipY=false;tex.anisotropy=4;tex.wrapS=T.RepeatWrapping;
    const small=new T.SphereGeometry(1,18,12);
    this.bodies=moons.map(m=>{
      const base=new V(.584+.056*cos(m.i),.552+.038*sin(m.i),.535+.036*cos(m.i*3));
      const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
        uniforms:{idx:{value:m.i},lit:{value:1},assist:{value:0},base:{value:base},triton:{value:tex},grain:{value:grain},sunlight:{value:SUN}}});
      const mesh=new T.Mesh(small,mat);
      this.scene.add(mesh);return {m,mesh,at:new V(),detailed:false};
    });
  }
  place(view,t){
    for(const obj of this.bodies){
      const {m,mesh,at}=obj;
      if(view.ephemeris)at.copy(view.ephemeris.moons[m.i]);else moonPosition(m,t,at);
      const d=at.distanceTo(view.pos),size=m.radius/Math.max(.00001,d);
      obj.distance=d;obj.hidden=obscured(view.pos,at);
      mesh.visible=!obj.hidden&&size>view.lens.y*.12/view.h;
      if(!mesh.visible)continue;
      if(size>.024&&!obj.detailed){
        mesh.geometry=makeShape(m);obj.detailed=true;
      }
      // Use a separate pass and angularly equivalent, camera-relative units.
      const relative=62+Math.log(Math.max(1,d))*37;
      mesh.position.copy(at).sub(view.pos).multiplyScalar(relative/Math.max(.0001,d));
      mesh.scale.setScalar(relative*size);
      if(m.i===7){
        // Use the tangent to the actual retrograde orbit when available.
        // Clamping at the date limits gives a one-sided difference there.
        const sky=view.ephemeris;
        const motion=sky?sky.moonAt(7,sky.time+30).sub(sky.moonAt(7,sky.time-30)):null;
        const {x,y,z}=tritonFrame(at,motion);
        mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
      }else mesh.rotation.set(0,Math.atan2(at.x,at.z),.34*sin(m.i));
      mesh.material.uniforms.lit.value=eclipse(at)?.18:1;
      mesh.material.uniforms.assist.value=view.u.lampPower.value;
    }
  }
}
