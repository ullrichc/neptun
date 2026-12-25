import * as T from 'three';
// Unscaled detail view for the pressure experiment only. Faceted octahedra
// illustrate a possible solid phase. Their speed, count and size are artistic.
export class Crystals{
  constructor(){
    this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(73,1,.05,30);
    this.shape=new T.OctahedronGeometry(1,0);
    this.material=new T.ShaderMaterial({
      vertexShader:`
        varying vec3 vFace,vEye;
        void main(){
          mat4 transform=modelViewMatrix*instanceMatrix;
          vec4 p=transform*vec4(position,1.);
          vFace=normalize(mat3(transform)*normal);
          vEye=-p.xyz;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec3 vFace,vEye;
        void main(){
          vec3 n=normalize(vFace),v=normalize(vEye);
          vec3 a=reflect(-v,n);
          vec3 light=normalize(vec3(.44,.55,.72));
          float f=pow(1.-clamp(dot(n,v),.0,1.),3.);
          float spec=pow(max(.0,dot(a,light)),12.);
          float b=.36+.47*dot(a,light)+.12*sin(7.*a.y);
          vec3 paint=mix(vec3(.031,.087,.184),vec3(.69,.955,1.),clamp(b,.0,1.));
          paint+=vec3(.75,.73,.676)*(spec*1.03+f*.79);
          paint+=vec3(.27,.094,.13)*pow(abs(a.z),6.);
          float d=length(vEye);
          float alpha=smoothstep(.43,1.15,d)*(1.-smoothstep(2.2,6.,d));
          gl_FragColor=vec4(paint,alpha*.95);
        }`,
      transparent:true,depthWrite:false
    });
    this.mesh=new T.InstancedMesh(this.shape,this.material,164);this.mesh.frustumCulled=false;
    this.scene.add(this.mesh);this.obj=new T.Object3D();
    let seed=341245;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    this.params=Array.from({length:this.mesh.count},()=>{
      const a=random()*Math.PI*2,r=1.05+4.62*random();
      return [r*Math.cos(a),r*Math.sin(a),random()*9,.013+.097*random()**3,.28+.26*random(),random()*3.14];
    });
  }
  draw(renderer,orientation,lens,time){
    this.camera.aspect=lens.x/lens.y;
    this.camera.fov=360/Math.PI*Math.atan(lens.y*.5);
    this.camera.quaternion.copy(orientation);this.camera.updateProjectionMatrix();
    const obj=this.obj;
    for(const [j,[x,z,y,r,v,p]] of this.params.entries()){
      obj.position.set(x+.063*Math.sin(p+time*.46),(y-(time*v)%9+9)%9-4.5,z);
      obj.rotation.set(p+time*v*.93,p*9+v*time*1.32,p*19-v*time*.5);
      obj.scale.setScalar(r);obj.updateMatrix();
      this.mesh.setMatrixAt(j,obj.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
    renderer.clearDepth();renderer.render(this.scene,this.camera);
  }
}
