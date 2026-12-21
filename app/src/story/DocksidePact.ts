import * as T from 'three';
import type {Player} from '../types';
import type {JiayuanDock} from '../world/JiaYuanDock';
import type {CharacterSculptor} from '../character/CharacterSculptor';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {DocksidePactRules,dockPactLines,dockPactEnd,dockPactClaps} from './DocksidePactRules';
import './DocksidePact.css';

type Lead={
 actor:CharacterSculptor,stepper:SkeletonAnimator,origin:T.Vector3,from:T.Vector3,to:T.Vector3,
 yaw:number,state?:Player,velocity:T.Vector3
};
const {smoothstep,clamp}=T.MathUtils;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const DOWN=V(0,-1,0),UP=V(0,1,0);
const palmOffset=V(-.036,-.064,0);
const distance=(a:T.Vector3,b:T.Vector3)=>Math.hypot(b.x-a.x,b.z-a.z);
const travel=(t:number,from:number,to:number)=>smoothstep(t,from,to);
const element=<K extends keyof HTMLElementTagNameMap>(kind:K,copy='')=>{
 const node=document.createElement(kind);node.textContent=copy;return node;
};

/** One short, removable omniscient shot. The two foremen are the same cast
 * already on the quay; no clone, loot, skill, capsule or state is introduced. */
export class DocksidePact{
 readonly rules=new DocksidePactRules();
 private readonly pair:Lead[];
 private readonly reference:T.Vector3;
 private readonly goal=V();
 private readonly before=V();
 private readonly axis=V();
 private readonly pole=V();
 private readonly joint=V();
 private readonly grip=V();
 private readonly handOrigin=V();
 private readonly xAxis=V();
 private readonly yAxis=V();
 private readonly zAxis=V();
 private readonly rot=new T.Quaternion();
 private readonly palmRot=new T.Quaternion();
 private readonly previousRotation=new T.Quaternion();
 private readonly basis=new T.Matrix4();
 private readonly lens={eye:V(),focus:V(),blend:1,fov:51,shot:'',allowReduced:true};
 private readonly box=element('aside');
 private readonly speaker=element('span');
 private readonly words=element('p');
 private readonly exit=element('button','略过，继续行路');
 private readonly reduce=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 private readonly hiddenCast=new Map<T.Object3D,boolean>();
 private line=-1;
 private clap=0;
 private lastContact:number|null=null;
 constructor(dock:JiayuanDock,sun:CharacterSculptor,bear:CharacterSculptor,private readonly sound:(name:string,volume:number)=>void){
  const shore=dock.markers.shore;
  this.reference=shore.clone().add(V(-2.31,0,-2.03));
  this.pair=[sun,bear].map((actor,i)=>{
    const toward=V(i?.443:-.443,0,i?-.101:.093);
    const to=this.reference.clone().add(toward);
    to.y=dock.ground(to.x,to.z,to.y+.27);
    return {actor,stepper:new SkeletonAnimator(actor,(x,z,y)=>dock.ground(x,z,y)),origin:actor.root.position.clone(),from:V(),to,yaw:0,velocity:V()};
  });
  this.box.className='qy-dock-pact';this.box.hidden=true;
  const label=element('small','幕外 · 码头上的交易');
  const speech=element('div');speech.className='qy-dock-pact-copy';
  speech.setAttribute?.('aria-live','polite');speech.setAttribute?.('aria-atomic','true');
  speech.append(this.speaker,this.words);
  this.exit.type='button';this.exit.onclick=()=>this.cancel();
  this.box.append(label,speech,this.exit);document.body.append(this.box);
 }
 get active(){return this.rules.active}
 get snapshot(){return {state:this.rules.state,elapsed:this.rules.elapsed,line:this.line,claps:this.clap,lastContact:this.lastContact}}
 arm(beat:number){this.rules.arm(beat)}
 owns(actor:CharacterSculptor){return this.active&&this.pair.some(item=>item.actor===actor)}
 private start(p:Player,departureCast:readonly (T.Object3D|undefined)[]){
  p.velocity.set(0,0,0);
  // The cutaway happens after the travellers left. Park only their
  // rendering for this camera; world positions and leg/carry phases stay.
  for(const actor of departureCast)if(actor&&!this.hiddenCast.has(actor)){
   this.hiddenCast.set(actor,actor.visible);actor.visible=false;
  }
  this.line=-1;
  for(const item of this.pair){
   const a=item.actor;
   item.from.copy(a.root.position);item.yaw=a.root.rotation.y;
   item.velocity.set(0,0,0);item.stepper.resetContacts();
   item.state={...p,position:a.root.position,velocity:item.velocity,yaw:0};
   a.root.visible=true;
  }
  this.box.hidden=false;
  // Don't take focus from a gamepad/keyboard button just as movement ends.
  if(document.pointerLockElement)document.exitPointerLock?.();
 }
 cancel(){this.rules.cancel();this.finish()}
 private finish(){
  this.box.hidden=true;this.line=-1;
  for(const [actor,visible] of this.hiddenCast)actor.visible=visible;
  this.hiddenCast.clear();
  for(const item of this.pair){
   if(!item.state)continue;
   item.actor.root.visible=false;
   item.actor.root.position.copy(item.origin);item.actor.root.rotation.y=item.yaw;
   item.actor.setExpression('rest');
   item.stepper.resetContacts();item.state=undefined;
  }
 }
 update(dt:number,p:Player,beat:number,visible:boolean,playerBeyond:number,loadBeyond:number,departureCast:readonly (T.Object3D|undefined)[]){
  if(this.rules.enter(beat,p.mode==='ground',visible,playerBeyond,loadBeyond))this.start(p,departureCast);
  if(!this.active)return;
  if(document.hidden)return;
  const taps=this.rules.tick(dt,beat);
  if(!this.active){this.finish();return;}
  const t=this.rules.elapsed,line=this.rules.line!;
  if(line!==this.line){
   this.line=line;this.box.dataset.line=String(line);
   this.speaker.textContent=dockPactLines[line].speaker;
   this.words.textContent=dockPactLines[line].copy;
  }
  for(let i=0;i<this.pair.length;++i){
   const item=this.pair[i],peer=this.pair[1-i],{actor,from,to,velocity,stepper}=item,q=actor.root.position;
   const delay=i?.13:.07,end=i?2.26:1.79,a=travel(t,delay,end);
   this.before.copy(q);
   q.copy(from).lerp(to,a);
   velocity.copy(q).sub(this.before).divideScalar(Math.max(.001,dt)).clampLength(0,3.70);
   const heading=Math.atan2(to.x-from.x,to.z-from.z);
   const faceAt=Math.atan2(peer.to.x-to.x,peer.to.z-to.z)+(i?-.31:-.18);
   const turn=travel(t,end-.35,end+.46),look=(travel(t,7.38,8.12)-travel(t,9.31,10.53))*(i?-.55:.44);
   actor.root.rotation.y=heading+turn*wrap(faceAt-heading)+look;
   const state=item.state!;
   state.yaw=Math.PI-actor.root.rotation.y;
   actor.setExpression(line===0?'tense':(line===1?i===0:i===1)?'speak':'listen',line);
   actor.animateDetail(t,.075,2.6);stepper.update(dt,state,null,t,false);
   if(line===3&&i===0)actor.parts.head.rotation.y-=look*.59;
  }
  this.poseHands(t);
  for(const at of taps){
   this.clap++;
   this.lastContact=this.pair[0].actor.parts.arms[1].hand.localToWorld(this.before.copy(palmOffset))
    .distanceTo(this.pair[1].actor.parts.arms[1].hand.localToWorld(this.goal.copy(palmOffset)));
   this.sound('land',.17+.014*this.clap);
   this.box.dataset.claps=String(this.clap);
  }
 }
 private poseHands(t:number){
  const lift=travel(t,5.42,5.70)*(1-travel(t,6.86,7.29));
  if(lift<=0)return;
  let pulse=0;
  for(const hit of dockPactClaps){
   pulse=Math.max(pulse,1-travel(Math.abs(t-hit),0,.18));
  }
  // Two wrists reach one physical meeting plane; palms close three times.
  const a=this.pair[0].to,b=this.pair[1].to,dist=distance(a,b);
  const dx=(b.x-a.x)/dist,dz=(b.z-a.z)/dist;
  for(let i=0;i<this.pair.length;i++){
   const item=this.pair[i],side=i?1:-1;
   const {root,parts}=item.actor,{chest,arms}=parts,{arm,elbow,hand,fingers}=arms[1];
   const gap=.114-.111*pulse;
   this.grip.copy(this.reference);
   this.grip.x+=side*dx*gap+dz*.006;
   this.grip.z+=side*dz*gap-dx*.006;
   this.grip.y+=1.255+.047*pulse;
   root.updateMatrixWorld(true);
   // The local -X palm normals face each other. The fingers point up,
   // and the world-space grip carries through rooted cloth and wrist bones.
   this.xAxis.set(side*dx,0,side*dz);
   this.yAxis.set(dx*side*.082,-1,dz*side*.08);
   this.yAxis.addScaledVector(this.xAxis,-this.yAxis.dot(this.xAxis)).normalize();
   this.zAxis.crossVectors(this.xAxis,this.yAxis).normalize();
   this.palmRot.setFromRotationMatrix(this.basis.makeBasis(this.xAxis,this.yAxis,this.zAxis));
   this.handOrigin.copy(palmOffset).applyQuaternion(this.palmRot).multiplyScalar(root.scale.y);
   this.goal.copy(this.grip).sub(this.handOrigin);
   chest.worldToLocal(this.goal);this.goal.sub(arm.position);
   this.aim(arm,elbow,-elbow.position.y,-hand.position.y,lift);
   elbow.getWorldQuaternion(this.previousRotation).invert();
   const rot=this.previousRotation.multiply(this.palmRot);
   hand.quaternion.slerp(rot,lift);fingers.rotation.z*=1-lift;
  }
 }
 private aim(arm:T.Bone,elbow:T.Bone,a:number,b:number,lift:number){
  const dist=clamp(this.goal.length(),Math.abs(a-b)+.001,a+b-.001);
  this.axis.copy(this.goal).normalize();
  this.pole.set(.61,-.83,.19);this.pole.addScaledVector(this.axis,-this.axis.dot(this.pole));
  if(this.pole.lengthSq()<.00001)this.pole.crossVectors(this.axis,UP);
  const along=(a*a-b*b+dist*dist)/(2*dist);
  this.joint.copy(this.axis).multiplyScalar(along)
   .addScaledVector(this.pole.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
  this.pole.copy(this.axis).multiplyScalar(dist).sub(this.joint).normalize();
  this.rot.setFromUnitVectors(DOWN,this.joint.normalize());
  this.previousRotation.copy(this.rot).invert();
  arm.quaternion.slerp(this.rot,lift);
  this.rot.setFromUnitVectors(DOWN,this.pole).premultiply(this.previousRotation);
  elbow.quaternion.slerp(this.rot,lift);
 }
 camera(){
  if(!this.active)return null;
  const t=this.rules.elapsed,w=Math.max(.4,innerWidth/Math.max(1,innerHeight)),portrait=w<.85;
  const f=this.reference,eye=this.lens.eye,focus=this.lens.focus;
  let name='pair';
  // Keep the close eye on the water side of the warehouse return. The
  // ordinary gameplay camera only tests its central ray; a wide two-shot
  // from the alley would let the peripheral corner obscure the speaker.
  if(this.reduce?.matches){
   eye.set(f.x+.42,f.y+1.82,f.z-1.68);focus.set(f.x,f.y+1.20,f.z);
   this.lens.fov=portrait?69:54;
  }else if(t<2.17){
   const ease=travel(t,.18,2.16);
   eye.set(f.x+1.54-.31*ease,f.y+2.11-.15*ease,f.z-2.46+.40*ease);
   focus.set(f.x+.59-.68*ease,f.y+1.22,f.z+.35);
   this.lens.fov=portrait?66:59;name='arrival';
  }else if(t<7.38){
   const ease=travel(t,2.17,7.38);
   eye.set(f.x+.49-.15*ease,f.y+1.74,f.z-1.68+.09*ease);
   focus.set(f.x+.02,f.y+1.20-.08*ease,f.z);
   this.lens.fov=portrait?70:50;name='pact';
  }else{
   eye.set(f.x+.18,f.y+1.68,f.z-1.58);focus.set(f.x+.35,f.y+1.29,f.z-.06);
   this.lens.fov=portrait?67:49;name='alley';
  }
  this.lens.blend=1-travel(t,dockPactEnd-.24,dockPactEnd);
  this.lens.shot='dock-pact-'+name;
  return this.lens;
 }
}
