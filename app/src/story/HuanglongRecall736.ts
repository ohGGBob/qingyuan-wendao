import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';

type Phase='off'|'wait'|'flight'|'caught';
const beat=(q:Counter)=>q.stage==='siegeHear'&&q.page===0;
const v=()=>new T.Vector3();
const up=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1);
const {smootherstep:s,clamp}=T.MathUtils;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
export const recallTime=1.12;

// One scripted recall after the encounter, not a new inventory sword or
// combat attack. A fresh rendered view before the cut is the only gate.
export class Recall736Control{
 private stamp=-1;private readyAt=-1;private start=-1;private landing=-1;
 private flightSeen=false;
 sample(q:Counter,visible:boolean){
  if(!beat(q)||!visible||!Number.isFinite(q.clock+q.elapsed))return;
  if(q.elapsed+1e-7<this.readyAt)this.clear();
  // A narrow rotation can conceal the whole bend. No invisible contact
  // can consume the only recall. Reoffer the same hand cue once.
  if(this.landing<0&&this.start>=0&&q.elapsed-this.start>recallTime+.65){
   this.start=-1;this.flightSeen=false;
  }
  this.stamp=q.clock;this.readyAt=q.elapsed;
 }
 clear(){this.stamp=this.readyAt=this.start=this.landing=-1;this.flightSeen=false}
 ready(q:Counter){
  return beat(q)&&this.start<0&&this.readyAt>=.49&&Number.isFinite(q.clock+q.elapsed)&&
   q.clock>=this.stamp&&q.clock-this.stamp<.081&&q.elapsed>=this.readyAt&&q.elapsed-this.readyAt<.081;
 }
 press(q:Counter){
  if(!this.ready(q))return false;
  this.start=q.elapsed;return true;
 }
 age(q:Counter){return !beat(q)||this.start<0?-1:Math.max(0,q.elapsed-this.start)}
 observe(q:Counter,past:T.Vector3,grip:T.Vector3,visible:boolean,u:number){
  if(!beat(q)||this.start<0||this.landing>=0||!finite(past)||!finite(grip)||!visible||!Number.isFinite(q.elapsed+q.clock+u))return;
  if(u>.26&&u<.88&&past.distanceTo(grip)>.32)this.flightSeen=true;
  if(this.flightSeen&&u>=1&&this.age(q)>=recallTime-1e-8&&past.distanceToSquared(grip)<.033**2)this.landing=q.elapsed;
 }
 settled(q:Counter){return beat(q)&&this.landing>=0?Math.max(0,q.elapsed-this.landing):-1}
 phase(q:Counter):Phase{
  if(!beat(q))return 'off';
  return this.landing>=0?'caught':this.start>=0?'flight':'wait';
 }
}

const positions=[0,0,-.17,.037,-.009,0,.027,-.012,.45,0,0,.66,-.028,.011,.45,-.037,.009,0,0,.016,.055,0,-.009,.05];
function blade(){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setIndex([6,2,3,6,3,4,6,4,5,6,5,1,6,1,2,7,3,2,7,4,3,7,5,4,7,1,5,7,2,1]);g.computeVertexNormals();
 return g;
}
const mat=(c:number,a=1)=>new T.MeshBasicMaterial({color:c,opacity:a,transparent:a<1,depthWrite:a>=1,
 toneMapped:false,side:T.DoubleSide});
export class HuanglongRecall736 {
 readonly state=new Recall736Control();
 readonly root=new T.Group();
 private readonly sword=new T.Group();private readonly spark:T.InstancedMesh;
 private readonly grip=v();private readonly tip=v();private readonly t0=v();private readonly t1=v();
 private readonly screen=v();private readonly dir=v();private readonly look=v();private readonly dummy=new T.Object3D();
 constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
  this.root.name='第736回 · 雾里青虹';parent.add(this.root);
  this.sword.name='青虹 · 可见的旧剑';
  const steel=new T.Mesh(blade(),mat(0x84bea5));
  const fuller=new T.Mesh(new T.BoxGeometry(.009,.008,.49),mat(0xd0f5d7));fuller.position.set(0,.017,.29);
  const grip=new T.Mesh(new T.CylinderGeometry(.019,.023,.15,7),mat(0x294636));grip.rotation.x=Math.PI/2;grip.position.z=-.086;
  const guard=new T.Mesh(new T.BoxGeometry(.167,.024,.046),mat(0x9ca067));guard.position.z=-.003;
  this.sword.add(steel,fuller,grip,guard);this.root.add(this.sword);
  this.spark=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5,1),mat(0x56e7a1,.39),compact?14:22);
  this.spark.frustumCulled=false;this.spark.renderOrder=17;
  this.spark.name='青虹 · 盘旋尾迹';this.root.add(this.spark);this.hide();
 }
 private path(u:number,out:T.Vector3){
  // One elbow-turn, then a tight arc inward to the actual hand. All
  // points use the same world palm; no world collision or target system.
  const w=1-u;
  return out.set(
   -.64*w**3-2.90*3*w*w*u-.46*3*w*u*u,
   1.30*w**3+1.50*3*w*w*u+.45*3*w*u*u,
   -1.61*w**3-.28*3*w*w*u+.93*3*w*u*u,
  ).add(this.grip);
 }
 draw(q:Counter,palm:T.Vector3,camera:T.Camera,allowed:boolean){
  const t=this.state.age(q),after=this.state.settled(q);
  if(!allowed||!finite(palm)||t<0||after>=.19){this.hide();return}
  this.root.visible=true;this.sword.visible=true;this.spark.visible=after<0;
  this.grip.copy(palm);this.grip.y+=.032;
  const u=clamp(t/recallTime,0,1),k=s(u,0,1);
  this.path(k,this.sword.position);this.path(clamp(k+.012,0,1),this.look);
  this.dir.copy(this.look).sub(this.sword.position);
  if(this.dir.lengthSq()>.000001)this.sword.quaternion.setFromUnitVectors(forward,this.dir.normalize());
  if(u>.85){
   const down=this.dummy.quaternion.setFromUnitVectors(forward,this.look.set(.68,.21,.72).normalize());
   this.sword.quaternion.slerp(down,s(u,.85,1)*.82);
  }
  const fade=1-s(after,.04,.19);this.sword.scale.setScalar(fade);
  this.root.updateMatrixWorld(true);
  this.sword.getWorldPosition(this.tip);
  camera.updateMatrixWorld();this.screen.copy(this.tip).project(camera);
  const onScreen=Math.abs(this.screen.x)<.94&&Math.abs(this.screen.y)<.96&&Math.abs(this.screen.z)<1;
  this.state.observe(q,this.tip,this.grip,onScreen,u);
  if(this.spark.visible){
   const n=this.spark.count,trail=this.reduced?.145:.24;
   for(let i=0;i<n;i++){
    const a=clamp(k-trail*i/n,0,1),b=clamp(k-trail*(i+1)/n,0,1);
    this.path(a,this.t0);this.path(b,this.t1);this.dir.subVectors(this.t0,this.t1);const l=this.dir.length();
    const w=(this.reduced?.017:.025)*(1-i/n)*s(u,.04,.22)*(1-s(u,.86,1));
    this.dummy.position.copy(this.t0).lerp(this.t1,.50);
    this.dummy.scale.set(w,l+.009,w);this.dummy.quaternion.setFromUnitVectors(up,this.dir.normalize());
    this.dummy.updateMatrix();this.spark.setMatrixAt(i,this.dummy.matrix);
   }
   this.spark.instanceMatrix.needsUpdate=true;
  }
 }
 hide(){this.root.visible=this.sword.visible=this.spark.visible=false}
 // The owning scene releases geometry and materials with the other meshes.
 dispose(){this.hide();this.spark.dispose()}
}
