import * as T from 'three';
import {FirstClash} from './HuanglongFirstClash';
import {inBlack,inBlue} from './HuanglongComet';
import {poseSupportingRole, type makeSupportingRole} from './NascentWitnesses';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const back=inBlue.clone().sub(inBlack).setY(0).normalize(),side=v(-back.z,0,back.x);
const s=T.MathUtils.smoothstep;
const at=(x:number,z:number,out:T.Vector3)=>out.copy(inBlue).addScaledVector(back,z).addScaledVector(side,x);
const mat=(c:number,a=1)=>new T.MeshBasicMaterial({color:c,transparent:a<1,opacity:a,depthWrite:a===1,toneMapped:false,side:T.DoubleSide});
const bead=(parent:T.Group,geo:T.BufferGeometry,m:T.Material)=>{const o=new T.Mesh(geo,m);parent.add(o);return o};
export class FirstClashView{
 readonly control=new FirstClash();readonly root=new T.Group();readonly hero=v();
 private readonly shade=new T.Group();private readonly claw=new T.Group();private readonly warn=new T.Group();
 private readonly loom=new T.Group();private readonly trail=new T.Group();
 private readonly smoke:T.InstancedMesh;private readonly dummy=new T.Object3D();private readonly clawEnd=v();private readonly start=v();private readonly last=v();
 private readonly weave:T.InstancedMesh;private readonly materials:T.Material[]=[];private readonly geos:T.BufferGeometry[]=[];
 private readonly color=new T.Color();
 private readonly threadMarks:Array<[T.Vector3,T.Vector3,T.Vector3,T.Vector3]>=[];
 private readonly na=v();private readonly nb=v();private readonly nt=v();private readonly ny=v(0,1,0);private geometryStep=-1;

 private readonly originalScale:T.Vector3;
 private readonly horns=new T.Group();
 constructor(parent:T.Group,private actor:ReturnType<typeof makeSupportingRole>,readonly reduced=false){
  const {root,claw,warn,loom,trail}=this;parent.add(root);root.name='青元 · 黑衣法士初交锋';root.add(this.shade,claw,warn,loom,trail);
  this.originalScale=actor.root.scale.clone();
  const geo=(g:T.BufferGeometry)=>{this.geos.push(g);return g};
  const m=(c:number,a=1)=>{const b=mat(c,a);this.materials.push(b);return b};
  const smokeMat=m(0xffffff,.36);
  const smoke=new T.InstancedMesh(geo(new T.IcosahedronGeometry(1,0)),smokeMat,reduced?8:16);
  this.shade.add(smoke);smoke.frustumCulled=false;this.smoke=smoke;
  for(let i=0;i<smoke.count;i++)smoke.setColorAt(i,this.color.setHex(i%3===0?0x373944:0x161822));
  const coal=m(0x262530),tip=m(0x91fdaa,.89),edge=m(0x39c68d,.78);
  const taper=geo(new T.ConeGeometry(.1,.4,7)),joint=geo(new T.SphereGeometry(1,10,7));
  // Both horns belong to the transformed silhouette, not the old hood.
  actor.head.add(this.horns);
  for(const k of [-1,1]){const o=bead(this.horns,taper,coal);o.position.set(k*.075,.18,.018);o.scale.set(.58,.59,.55);o.rotation.z=-k*.26}
  const fist=bead(claw,joint,edge);fist.scale.set(.42,.20,.34);
  for(let i=0;i<5;i++){const o=bead(claw,taper,tip);o.position.set((i-2)*.145,.05+(1-Math.abs(i-2)*.13)*.14,.16);o.rotation.x=1.95;o.scale.set(.84,.96-Math.abs(i-2)*.085,.86)}
  const ring=bead(warn,geo(new T.TorusGeometry(.66,.026,5,54)),m(0x9ce5a9,.78));ring.rotation.x=Math.PI/2;
  for(let i=0;i<4;i++){const o=bead(warn,taper,edge);const a=i*Math.PI/2;o.scale.set(.43,.48,.43);o.position.set(.66*Math.cos(a),.05,.66*Math.sin(a))}
  const silver=m(0xffda6c,.93),stitch=geo(new T.CylinderGeometry(.0135,.0135,1,5,1));
  // Two diagonal thread families on a bent canopy; no unearned catch at rest.
  this.weave=new T.InstancedMesh(stitch,silver,144);this.weave.name='一张网 · 交织的144段金丝';loom.add(this.weave);this.weave.frustumCulled=false;
  for(let j=0;j<2;j++)for(let i=-4;i<=4;i++)for(let k=-4;k<4;k++){
    // Each drawn strand ends up on one of the nine opposing helical seams.
    // Shared endpoints keep the mesh continuous at every intermediate pose.
    const point=(n:number)=>{const x=i/4,z=n/4;return v(j?z:x,1-.42*(x*x+z*z)+j*.025,j?x:z)};
    const caught=(h:number,seam=i)=>{const a=2*Math.PI*(seam+4)/9+(j?1:-1)*(h-.5)*8*Math.PI/9;
     const r=.41+.30*Math.sin(Math.PI*h)+.055*(1-h)-.21*h*h*h;
     return v(r*Math.cos(a),.17+2.30*h,r*.94*Math.sin(a))};
    // Seven links per strand; the eighth joins its neighbour to close the
    // collar/ankle loops. Four ninth-turns align the two braid families.
    const h=(k+4)/7,hn=Math.min(1,h+1/7),end=k===3?i+1:i;
    this.threadMarks.push([point(k),point(k+1),caught(j?1-h:h),caught(j?1-hn:hn,end)]);
  }
  this.shapeNet(0);this.dummy.quaternion.identity();
  for(let i=0;i<4;i++){const g=m(0x46574e,.23-i*.035);const o=bead(trail,joint,g);o.scale.set(.42,.91,.31)}
  this.render(); 
 }
 private shapeNet(t:number){
  const n=Math.round(t*64);if(n===this.geometryStep)return;this.geometryStep=n;
  const h=n/64,o=this.dummy;
  this.threadMarks.forEach(([a,b,c,d],i)=>{
   this.na.lerpVectors(a,c,h);this.nb.lerpVectors(b,d,h);this.nt.subVectors(this.nb,this.na);
   o.position.copy(this.na).lerp(this.nb,.5);o.scale.set(1,this.nt.length(),1);
   o.quaternion.setFromUnitVectors(this.ny,this.nt.normalize());o.updateMatrix();this.weave.setMatrixAt(i,o.matrix);
  });
  this.weave.instanceMatrix.needsUpdate=true;o.quaternion.identity();
 }
 render(){
  const c=this.control,{age,phase}=c,q=Math.sin,quiet=this.reduced?0:1;
  at(c.x,c.z,this.hero);if(c.netFraction>0)this.hero.lerp(inBlue,s(c.netFraction,.40,1));const morph=s(c.castClock,0,1.32);
  this.actor.root.scale.copy(this.originalScale).multiplyScalar(1+.28*morph);
  this.horns.visible=morph>.55;this.actor.root.position.copy(inBlack);
  this.shade.position.copy(inBlack);this.shade.position.y+=1.0;
  const charge=phase==='charge'?s(age,.28,2.30):0;
  if(phase==='charge'){this.actor.root.position.lerp(this.hero,.76*charge)}
  const net=c.netFraction;
  if(net>0){this.actor.root.position.lerp(this.hero,.76*s(c.intercept,.28,2.30)*(1-s(net,.05,.94)))}
  if(phase==='retry'&&c.recover==='charge')this.actor.root.position.lerp(this.hero,.76*(1-s(age,0,.66)));
  this.shade.position.x=this.actor.root.position.x;this.shade.position.z=this.actor.root.position.z;
  const yaw=Math.atan2(this.hero.x-this.actor.root.position.x,this.hero.z-this.actor.root.position.z);
  poseSupportingRole(this.actor,yaw,-.12,.22+.55*charge,0,-.24*charge,c.castClock);
  for(let i=0;i<this.smoke.count;i++){const a=i*2.40+c.castClock*quiet*.82,r=.43+.12*q(i*.69);
   this.dummy.position.set(r*Math.cos(a),-.72+(i%6)*.27+.09*quiet*q(a*1.5),r*q(a));
   this.dummy.scale.set(.31,.42,.29).multiplyScalar(.62+.32*q(i+1.8+c.castClock*quiet)**2);
   this.dummy.updateMatrix();this.smoke.setMatrixAt(i,this.dummy.matrix)}
  this.smoke.instanceMatrix.needsUpdate=true;
  this.claw.visible=this.warn.visible=phase==='straight'||phase==='below';
  if(this.claw.visible){
   at(c.markX,c.markZ,this.clawEnd).y+=.85;this.warn.position.copy(this.clawEnd);this.warn.position.y-=phase==='below'?.70:.10;
   const front=phase==='straight',k=s(age,front?.42:.58,front?1.24:1.45);
   const hand=this.actor.root.position;this.start.copy(front?hand:this.clawEnd);this.start.y+=front?.98:-2.6;
   this.claw.position.lerpVectors(this.start,this.clawEnd,k);
   if(front)this.claw.lookAt(this.clawEnd.clone().addScaledVector(back,.21));else this.claw.rotation.set(-1.48,0,0);
   this.claw.scale.setScalar(.38+.75*k);this.warn.scale.setScalar(1.05-k*.48);
  }
  this.trail.visible=phase==='charge'||phase==='bind'&&net<.55;
  if(this.trail.visible)this.trail.children.forEach((o,i)=>{o.position.copy(inBlack).lerp(this.actor.root.position,1-(i+1)*.17);o.position.y+=.91;o.rotation.y=yaw});
  this.loom.visible=phase==='bind'||phase==='caught';
  if(this.loom.visible){
   const close=s(net,.48,1);this.shapeNet(close);
   this.loom.position.copy(this.hero).lerp(inBlack,s(net,.18,.96));
   this.loom.position.y+=(1.11+.82*(1-s(net,.25,.94)))*(1-close);
   const k=s(net,0,.34);this.loom.scale.set((1.8-.8*close)*k,.48+.52*net,(1.65-.65*close)*k);this.loom.rotation.y=yaw+.62;
  }
 }
 view(aspect:number){
  const focus=this.last.copy(inBlack).lerp(this.hero,.52);focus.y+=.98;
  const fov=aspect<.72?52:39;
  const dist=Math.max(7,(inBlack.distanceTo(this.hero)*.55+1.25)/(Math.max(.25,aspect)*Math.tan(fov*Math.PI/360)));
  return {eye:focus.clone().addScaledVector(side,-dist).addScaledVector(back,.35).add(v(0,1.2,0)),focus:focus.clone(),fov,blend:1,allowReduced:true,shot:'huanglong-shadow-opening'};
 }
 dispose(){
  this.actor.root.scale.copy(this.originalScale);this.actor.root.position.copy(inBlack);this.horns.removeFromParent();this.root.removeFromParent();
  this.smoke.dispose();this.weave.dispose();this.geos.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());
 }
}
