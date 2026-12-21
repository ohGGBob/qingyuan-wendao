import * as T from 'three';
import {bambooBlade} from '../combat/BambooVolley';
import type {PursuitControl,PursuitTime} from './HuanglongPursuitRules';
import {isPairedFire,isSwordReturn} from './HuanglongLampClashRules';
import {gatheredSpine,returnMotion} from './HuanglongSwordReturnFlow';

const {smootherstep:s,clamp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=V(0,1,0),TAU=2*Math.PI;
const {sin,cos,PI}=Math;
type GreenFlameProof=Readonly<{left:number;right:number;visibleLeft:number;visibleRight:number;wrapped:number;leftHigh:boolean;rightHigh:boolean;raised:number;guided:number;recalled:number;whole:boolean;wholeVisible:boolean;fold:number}>;

// Crossed, inward-tapered ribbons spiral along the actual blade. The same
// instance transform aligns both meshes, including on low-motion settings.
function lanternSheets(){
 const positions:number[]=[],uv:number[]=[],indices:number[]=[];
 const samples=12;
 for(let strip=0;strip<3;strip++){
  const start=positions.length/3;
  for(let j=0;j<=samples;j++){
   const u=j/samples,a=strip*PI/3+1.55*u,width=.24*Math.pow(sin(PI*u),.62);
   for(const edge of [-1,1]){
    positions.push(edge*width*cos(a),-.382+1.925*u,edge*width*sin(a));
    uv.push(edge,u);
   }
   const n=start+2*j;
   if(j)indices.push(n-2,n-1,n,n,n-1,n+1);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(indices);
 return g;
}
const vertex=`
 varying vec2 sheet;
 varying float strand;
 void main(){
   sheet=uv;
   // Constant per sword; no per-frame random flashes.
   strand=dot(instanceMatrix[3].xyz,vec3(.43,.53,.61));
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }
`;
const polish=()=>new T.ShaderMaterial({
 side:T.DoubleSide,vertexShader:vertex,fragmentShader:`
  varying vec2 sheet;
  void main(){
    float x=abs(sheet.x),y=sheet.y;
    vec3 c=mix(vec3(.009,.101,.073),vec3(.084,.49,.287),smoothstep(.02,.98,x));
    c+=vec3(.155,.32,.19)*(1.-smoothstep(.02,.37,x));
    if(y<.045||x>1.01)c=mix(c,vec3(.21,.112,.043),.87);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
 `,
});
const glow=()=>new T.ShaderMaterial({
 side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
 uniforms:{waver:{value:0}},vertexShader:vertex,fragmentShader:`
  uniform float waver;
  varying vec2 sheet;
  varying float strand;
  void main(){
    float y=sheet.y,x=abs(sheet.x+.070*sin(y*17.4+waver+strand));
    float fade=smoothstep(0.,.17,y)*(1.-smoothstep(.78,1.,y));
    float edge=1.-smoothstep(.47,1.,x);
    float slip=.78+.22*sin(y*12.+waver+strand);
    vec3 jade=mix(vec3(.08,.43,.123),vec3(.41,.92,.269),1.-smoothstep(.1,.74,x));
    gl_FragColor=vec4(jade,fade*edge*slip*.59);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
 `,
});

/** Sequel visual only: the pressure makes the sword divide, never purges
 * the flame. Inactive instances are excluded rather than flashing gold or
 * applying any damage. Two batches suffice for all 72 visible sword models. */
export class HuanglongEngulfedBlades {
 readonly blades=new T.InstancedMesh(bambooBlade(),polish(),72);
 readonly fire=new T.InstancedMesh(lanternSheets(),glow(),72);
 private spine?:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>;
 private sheath?:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>;
 private readonly pose=new T.Object3D();
 private readonly forward=V();private readonly side=V();
 private readonly source=V();private readonly p=V();private readonly from=V();private readonly rail=V();private readonly tip=V();private readonly axis=V();
 constructor(private parent:T.Group,private reduced:boolean){
  this.blades.name='七十二口青竹蜂云剑 · 未毁';
  this.fire.name='铜灯青焰 · 逐剑裹附';
  for(const m of [this.blades,this.fire]){
   m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(m);
  }
  this.fire.renderOrder=14;this.hide();
 }
 hide(){
  this.blades.count=this.fire.count=0;this.blades.visible=this.fire.visible=false;this.hideSpine();
 }
 private hideSpine(){
  if(this.spine&&this.sheath)this.spine.visible=this.sheath.visible=false;
 }
 private getSpine(){
  if(!this.spine||!this.sheath){
   this.spine=new T.InstancedMesh(this.blades.geometry,this.blades.material,1);
   this.sheath=new T.InstancedMesh(this.fire.geometry,this.fire.material,1);
   this.spine.name='召回 · 悬在韩立身前的青竹巨剑';this.sheath.name='巨剑 · 铜灯青焰依附';
   this.spine.frustumCulled=this.sheath.frustumCulled=false;this.sheath.renderOrder=14;
   this.parent.add(this.spine,this.sheath);
  }
  return [this.spine,this.sheath] as const;
 }
 holdRescue(grip:T.Vector3,direction:T.Vector3,clock:number,length:number){
  this.blades.count=this.fire.count=0;
  this.blades.visible=this.fire.visible=false;
  this.fire.material.uniforms.waver.value=this.reduced?0:clock*2.3;
  const pose=this.pose;
  pose.position.copy(grip).addScaledVector(direction,.214*length);
  pose.quaternion.setFromUnitVectors(Y,direction);
  pose.scale.set(1.72,length,1.72);pose.updateMatrix();
  for(const piece of this.getSpine()){piece.visible=true;piece.setMatrixAt(0,pose.matrix);piece.instanceMatrix.needsUpdate=true;}
  return {root:pose.position.clone(),tip:pose.position.clone().addScaledVector(direction,1.416*length)};
 }
 draw(q:PursuitTime,h:T.Vector3,w:T.Vector3,input:PursuitControl,vis:(p:T.Vector3)=>boolean):GreenFlameProof{
  const stage=q.stage,t=q.elapsed,split=stage==='lotusScatter',thread=stage==='lotusThread',returning=isSwordReturn(stage)||isPairedFire(stage);
  const motion=returnMotion(q,input),body=returning?gatheredSpine(h,w):null;
  this.forward.copy(w).sub(h).setY(0).normalize();
  if(this.forward.lengthSq()<.96)this.forward.set(1,0,0);
  this.side.crossVectors(this.forward,Y);
  this.source.copy(w).add(V(-.04,2.58,.05));
  const a=thread?clamp(input.travel/.33,0,1):stage==='lotusEndure'||stage==='lotusReseal'||returning?1:0;
  const b=thread?clamp((input.travel-.33)/.67,0,1):stage==='lotusEndure'||stage==='lotusReseal'||returning?1:0;
  let i=0,left=0,right=0,visibleLeft=0,visibleRight=0,raised=0,guided=0,recalled=0;
  for(const hand of [-1,1])for(let row=0;row<4;row++)for(let leaf=0;leaf<9;leaf++){
   // Stagger by row but keep all 36 emitted by each branch. At rest their
   // length, depth and elevation differ; this is not a wall of identical icons.
   const n=row*9+leaf,phase=n*.389+hand*.26,lt=hand<0?a:b;
   const wave=this.reduced?0:sin(q.clock*1.23+phase);
   const start=(hand<0?.52:.98)+(3-row)*.047+leaf*.024;
   const u=split?s(t,start,start+.91):1;
   if(u<.015)continue;
   const swing=sin(PI*u),drive=(this.reduced?.58:1)*lt;
   const pitch=.32+.26*sin(phase)+.44*drive;
   const radius=.70+leaf*.50+row*.15+.28*drive*sin(phase+.8);
   const high=2.69+.76*row+.20*cos(leaf*.91)+.73*drive+.082*wave;
   const extent=-2.48+.32*sin(phase)+.35*(leaf-4)-.35*row-.59*drive+.08*wave;
   this.p.copy(w).addScaledVector(this.forward,extent).addScaledVector(this.side,hand*radius).addScaledVector(Y,high)
    .lerp(this.source,1-u).addScaledVector(Y,swing*(.84+.14*row))
    .addScaledVector(this.forward,-.32*swing);
   this.axis.copy(this.side).multiplyScalar(hand).addScaledVector(this.forward,.44+.23*sin(phase)).addScaledVector(Y,pitch).normalize();
   let length=(.47+.018*row+.024*cos(phase))*(.15+.85*u);
   if(body){
    this.from.copy(this.p);
    this.p.y+=motion.lift*(.59+.05*row);
    if(this.p.y-this.from.y>.48)raised++;
    if(hand>0){
     this.p.addScaledVector(this.forward,-motion.guide*(2.04+.12*row));
     this.p.addScaledVector(this.side,-.27*motion.guide);
     if(this.rail.subVectors(this.from,this.p).dot(this.forward)>1.68)guided++;
    }
    this.rail.copy(body.anchor).addScaledVector(this.forward,-.18-.10*row)
     .addScaledVector(this.side,hand*(.46+.24*leaf)).addScaledVector(Y,.19+.34*row);
    this.p.lerp(this.rail,motion.pull);
    if(this.p.distanceTo(this.rail)<.36&&motion.pull>.8)recalled++;
    if(motion.fold>0){
     const join=s(motion.fold,.02+.19*(row/3),.73+.19*leaf/8);
     this.rail.copy(body.anchor).addScaledVector(body.axis,(leaf-4)*.41+hand*.22);
     this.p.lerp(this.rail,join);
     this.axis.lerp(body.axis,join).normalize();
     length*=1-.92*s(join,.57,1);
     if(join>.995)continue;
    }
   }
   const pose=this.pose;pose.position.copy(this.p);pose.quaternion.setFromUnitVectors(Y,this.axis);
   pose.scale.set(length*1.08,length,length);pose.updateMatrix();
   this.blades.setMatrixAt(i,pose.matrix);this.fire.setMatrixAt(i,pose.matrix);i++;
   this.tip.copy(this.p).addScaledVector(this.axis,length*1.416);
   const seen=vis(this.p)&&vis(this.tip);
   if(hand<0){left++;if(seen)visibleLeft++}else{right++;if(seen)visibleRight++}
  }
  this.blades.visible=this.fire.visible=i>0;this.blades.count=this.fire.count=i;
  this.blades.instanceMatrix.needsUpdate=this.fire.instanceMatrix.needsUpdate=true;
  this.fire.material.uniforms.waver.value=this.reduced?0:q.clock*2.3;
  let whole=false,wholeVisible=false;
  if(body&&motion.fold>.34){
   const size=s(motion.fold,.34,.94),pose=this.pose;
   pose.position.copy(body.anchor);pose.quaternion.setFromUnitVectors(Y,body.axis);
   pose.scale.set(1.72*size,3.01*size,1.72*size);pose.updateMatrix();
   const parts=this.getSpine();
   for(const piece of parts){piece.visible=true;piece.setMatrixAt(0,pose.matrix);piece.instanceMatrix.needsUpdate=true;}
   whole=motion.fold>.993&&this.blades.count===0;
   wholeVisible=vis(pose.position)&&vis(this.tip.copy(pose.position).addScaledVector(body.axis,3.01*1.416*size));
  }else this.hideSpine();
  return {left,right,visibleLeft,visibleRight,wrapped:this.fire.visible?this.fire.count:0,
   leftHigh:a>.976,rightHigh:b>.976,raised,guided,recalled,whole,wholeVisible,fold:motion.fold};
 }
}

