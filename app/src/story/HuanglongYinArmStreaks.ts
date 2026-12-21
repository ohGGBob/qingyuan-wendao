import * as T from 'three';

const V=()=>new T.Vector3();
const {lerp,smootherstep:s}=T.MathUtils;
const pathPieces=14;
// Segments live in the right shoulder/elbow/wrist frames; only faint
// longitudinal seams are camera-faced so the red stays readable on the sleeve.
const strokes=[
 {bone:0,a:.24,b:.79,side:-.27,radius:.096,width:.0065,glow:.64},
 {bone:1,a:.14,b:.73,side:.25,radius:.091,width:.0072,glow:.73},
 {bone:1,a:.27,b:.63,side:-.49,radius:.086,width:.0050,glow:.46},
] as const;

export class HuanglongYinArmStreaks {
 private readonly joints=[V(),V(),V()];
 private readonly eye=V();
 private readonly side=V();
 private readonly axis=V();
 private readonly radial=V();
 private readonly point=V();
 private readonly out=V();
 private readonly inverse=new T.Matrix4();
 private readonly chestInverse=new T.Matrix4();
 private readonly pos=new T.Float32BufferAttribute(new Float32Array(strokes.length*(pathPieces+1)*2*3),3).setUsage(T.DynamicDrawUsage);
 private readonly opacity=new T.Float32BufferAttribute(new Float32Array(strokes.length*(pathPieces+1)*2),1).setUsage(T.DynamicDrawUsage);
 readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
 constructor(){
  const g=new T.BufferGeometry(),idx:number[]=[];
  g.setAttribute('position',this.pos);g.setAttribute('strandAlpha',this.opacity);
  for(let j=0;j<strokes.length;j++)for(let i=0;i<pathPieces;i++){
   const n=2*(j*(pathPieces+1)+i);idx.push(n,n+2,n+1,n+1,n+2,n+3);
  }
  g.setIndex(idx);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,forceSinglePass:true,side:T.DoubleSide,
   vertexShader:`
   attribute float strandAlpha;
   varying float ink;
   void main(){ink=strandAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,fragmentShader:`
   varying float ink;
   void main(){
    if(ink<.009)discard;
    gl_FragColor=vec4(.46,.064,.035,ink);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
  this.mesh=new T.Mesh(g,m);
  this.mesh.name='阴魔斩 · 顺臂暗红细丝';
  this.mesh.visible=false;this.mesh.renderOrder=3;this.mesh.raycast=()=>{};this.mesh.frustumCulled=false;
 }
 draw(arm:T.Object3D,camera:T.Camera|undefined,potency:number,time:number){
  this.mesh.visible=false;
  const armFrame=arm.parent,elbow=arm.children.find(o=>o.name==='右肘'),wrist=elbow?.children.find(o=>o.name==='右腕');
  if(!camera||!armFrame||!elbow||!wrist||!(potency>.10))return;
  if(this.mesh.parent!==arm)arm.add(this.mesh);
  arm.updateWorldMatrix(true,false);
  camera.getWorldPosition(this.eye);
  this.chestInverse.copy(armFrame.matrixWorld).invert();
  for(const [i,node] of [arm,elbow,wrist].entries())node.getWorldPosition(this.joints[i]);
  this.inverse.copy(arm.matrixWorld).invert();
  for(const [j,item] of strokes.entries()){
   const base=this.joints[item.bone],dest=this.joints[item.bone+1];
   this.axis.subVectors(dest,base).normalize();
   this.point.lerpVectors(base,dest,.5);
   this.radial.subVectors(this.eye,this.point);
   this.radial.addScaledVector(this.axis,-this.radial.dot(this.axis)).normalize();
   this.side.crossVectors(this.axis,this.radial).normalize();
   const front=this.radial.lengthSq()>.7&&this.side.lengthSq()>.7;
   for(let k=0;k<=pathPieces;k++){
    const u=k/pathPieces,t=lerp(item.a,item.b,u),spread=item.side+.11*Math.sin(Math.PI*u)+.045*Math.sin(u*7.3+time),
     ripple=.012*Math.sin(Math.PI*u),radius=item.radius+ripple+.006*potency;
    this.point.lerpVectors(base,dest,t).addScaledVector(this.radial,radius*Math.sqrt(Math.max(.42,1-spread*spread)))
      .addScaledVector(this.side,spread*radius);
    const fade=Math.sin(Math.PI*u)**1.6,charge=s(potency,.09,.92);
    // Do not bring a strand across the chest when an unusual pose (or a
    // missing camera) makes the visible part of the limb ambiguous.
    const guard=front?s(this.out.copy(this.point).applyMatrix4(this.chestInverse).x,.163,.283):0;
    for(let m=0;m<2;m++){
     const i=(j*(pathPieces+1)+k)*2+m;
     this.out.copy(this.point).addScaledVector(this.side,(m===0?-1:1)*item.width*(.3+.7*fade))
       .applyMatrix4(this.inverse).toArray(this.pos.array,i*3);
     this.opacity.setX(i,charge*fade*guard*item.glow*(.79+.21*Math.sin(time*2.6+7.6*u+j)**2));
    }
   }
  }
  this.mesh.visible=true;this.pos.needsUpdate=true;this.opacity.needsUpdate=true;
 }
 hide(){this.mesh.visible=false}
 dispose(){this.hide();this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
