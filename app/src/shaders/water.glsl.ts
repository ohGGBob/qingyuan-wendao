import * as T from "three";

const vertex = /* glsl */`
 uniform mat4 lakeProjector;
 varying vec4 vReflection;
 varying vec3 vLake;
 void main(){
   vec4 world=modelMatrix*vec4(position,1.);
   vLake=world.xyz;
   vReflection=lakeProjector*world;
   gl_Position=projectionMatrix*viewMatrix*world;
 }
`;

const fragment = /* glsl */`
 uniform sampler2D pool;
 uniform float time;
 uniform vec4 footprint[12];
 varying vec4 vReflection;
 varying vec3 vLake;
 void main(){
   vec2 p=vLake.xz;
   vec3 eye=normalize(cameraPosition-vLake);
   float farView=1.-smoothstep(90.,610.,length(vLake-cameraPosition));
   vec2 a=vec2(.83,.61);
   vec2 b=vec2(-.34,.96);
   vec2 tilt=.016*a*cos(dot(a,p)*1.4+time*1.42)+
             .011*b*cos(dot(b,p)*1.93-time*1.66)+
             .007*vec2(.68,.37)*sin(.47*p.y+time*.85);
   tilt+=farView*vec2(.009*cos(p.x*4.5+p.y*3.12+time*3.),.006*cos(p.y*6.2-time*2.88));
   float foam=0.;
   for(int j=0;j<12;j++){
     vec4 stamp=footprint[j];
     float age=time-stamp.z;
     if(age<0.||age>2.3)continue;
     vec2 v=p-stamp.xy;
     float r=length(v),d=r-(.12+age*3.04);
     float profile=exp(-3.8*d*d)*(1.-smoothstep(.13,2.25,age))*stamp.w;
     tilt+=.188*profile*cos(11.*d)*v/max(.03,r);
     foam+=profile*(.51+.49*sin(11.*d));
   }
   vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
   float grazing=1.-max(0.,dot(n,eye));
   vec2 uv=vReflection.xy/max(.001,vReflection.w)*.5+.5;
   uv+=tilt*(.067+.18*farView);
   vec3 echo=texture2D(pool,clamp(uv,.002,.998)).rgb;
   vec3 ray=reflect(-eye,n);
   float face=max(0.,dot(ray,normalize(vec3(-.63,.66,.42))));
   float glitter=pow(face,327.)+4.1*pow(face,1500.);
   float glint=pow(max(0.,dot(ray,normalize(vec3(.23,.178,-1.)))),198.);
   float swell=sin(.046*p.x+.034*p.y+time*.19);
   vec3 teal=mix(vec3(.011,.125,.133),vec3(.058,.307,.273),.42+.26*swell);
   vec3 color=mix(teal,echo,.46+.45*pow(grazing,1.8));
   color+=vec3(1.,.58,.213)*(glitter+glint*.75)+vec3(.32,.71,.63)*foam;
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;

/** Planar reflection with an oblique clip plane at the waterline. */
export class SpiritLake {
  private target=new T.WebGLRenderTarget(576,324,{type:T.HalfFloatType,depthBuffer:true});
  private camera=new T.PerspectiveCamera();
  private projection=new T.Matrix4();
  private view=new T.Vector3();
  private plane=new T.Plane();
  private clip=new T.Vector4();
  private point=new T.Vector4();
  private waves=Array.from({length:12},()=>new T.Vector4(0,0,-100,0));
  private age={value:0};
  private index=0;
  private last=-10;
  private renderedFrom=new T.Vector3(0,2e4,0);
  private lastDir=new T.Vector3();
  private scene:T.Scene;
  readonly mesh:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>;
  constructor(scene:T.Scene) {
    this.scene=scene;
    const mat=new T.ShaderMaterial({
      uniforms:{pool:{value:this.target.texture},time:this.age,
        footprint:{value:this.waves},lakeProjector:{value:this.projection}},
      vertexShader:vertex,fragmentShader:fragment
    });
    this.mesh=new T.Mesh(new T.PlaneGeometry(856,832),mat);
    this.mesh.rotation.x=-Math.PI*.5;
    this.mesh.name="镜面灵湖";scene.add(this.mesh);
  }
  ripple(x:number,z:number,strength=1){
    this.waves[this.index++%this.waves.length].set(x,z,this.age.value,T.MathUtils.clamp(strength,.1,2.4));
  }
  update(t:number,eye?:T.Camera,renderer?:T.WebGLRenderer){
    this.age.value=t;
    if(!eye||!renderer||eye.position.y<.045)return;
    eye.updateMatrixWorld();
    eye.getWorldDirection(this.view);
    const d=eye.position.distanceToSquared(this.renderedFrom);
    // Preserve the reflection between small camera movements. Do not spend
    // the budget of a full second render when looking away from the lake.
    const stale=t-this.last;
    if(stale>=0&&stale<.059&&d<15&&this.lastDir.dot(this.view)>.992)return;
    if(stale>=0&&stale<.17&&d<.01&&this.lastDir.dot(this.view)>.99998)return;
    if(this.last>=0&&this.view.y>.84&&eye.position.y>4)return;
    this.renderedFrom.copy(eye.position);this.last=t;this.lastDir.copy(this.view);
    const cam=this.camera;
    cam.position.copy(eye.position);cam.position.y*=-1;this.view.y*=-1;
    cam.up.set(0,1,0).applyQuaternion(eye.quaternion);cam.up.y*=-1;
    cam.lookAt(this.view.add(cam.position));cam.updateMatrixWorld();
    cam.projectionMatrix.copy(eye.projectionMatrix);
    this.projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const plane=this.plane;
    plane.normal.set(0,1,0);plane.constant=.012;plane.applyMatrix4(cam.matrixWorldInverse);
    const clip=this.clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const e=cam.projectionMatrix.elements;
    this.point.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const den=clip.dot(this.point);
    if(den<=1e-5)return;
    clip.multiplyScalar(2/den);
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const target=renderer.getRenderTarget(),shadow=renderer.shadowMap;
    const auto=shadow.autoUpdate,dirty=shadow.needsUpdate,visible=this.mesh.visible;
    try {
      shadow.autoUpdate=false;shadow.needsUpdate=false;
      this.mesh.visible=false;
      renderer.setRenderTarget(this.target);renderer.clear();
      renderer.render(this.scene,cam);
    } finally {
      this.mesh.visible=visible;renderer.setRenderTarget(target);
      shadow.autoUpdate=auto;shadow.needsUpdate=dirty;
    }
  }
  dispose(){
    this.target.dispose();this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();
  }
}

