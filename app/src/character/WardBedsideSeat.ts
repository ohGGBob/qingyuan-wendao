import * as T from 'three';
import type {Player} from '../types';
import type {CharacterSculptor} from './CharacterSculptor';
import type {WardInnRoom} from '../world/harbor/WardInnRoom';

const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
interface Undo {node:T.Object3D;p:T.Vector3;r:T.Quaternion;postP:T.Vector3;postR:T.Quaternion}
const down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
/** Render-only bed contact. Feet and hip align with the actual bed geometry;
 * this never moves the player capsule or adds anything to the formal save. */
export class WardBedsideSeat{
 private undo:Undo[]=[];
 private readonly hipFrom=v();private readonly seat=v();private readonly outward=v();
 private readonly facing=q();private readonly turn=q();private readonly inv=q();
 private readonly end=v();private readonly upper=v();private readonly lower=v();private readonly pole=v();
 private readonly ankleRot=q();private readonly thigh=q();private readonly shin=q();private readonly bRot=q();
 private readonly ankles=[v(),v()];private readonly measured=v();
 private sword:boolean|undefined;private sky:boolean|undefined;
 seated=false;
 constructor(readonly hero:CharacterSculptor,readonly inn:WardInnRoom){
  const b=hero.parts;
  this.undo=[b.body,b.waist,b.chest,b.neck,b.head,...b.legs.flatMap(z=>[z.leg,z.knee,z.foot,z.fan]),
   ...b.arms.flatMap(z=>[z.arm,z.elbow,z.hand])].map(node=>({node,p:v(),r:q(),postP:v(),postR:q()}));
  this.inn.group.localToWorld(this.seat.set(-1.47,.765,-5.16));
  this.outward.copy(this.inn.bedside).sub(this.seat).setY(0).normalize();
  this.facing.setFromAxisAngle(up,-Math.atan2(this.outward.x,-this.outward.z));
  this.ankles.forEach((a,i)=>this.inn.group.localToWorld(a.set(-1.015,.062,-5.16+(i===0?-.143:.143))));
 }
 get anchor(){return this.seat.clone();}
 get footAnchors(){return this.ankles.map(a=>a.clone());}
 private restore(){
  if(this.sword===undefined)return;
  for(const a of this.undo){if(a.node.position.equals(a.postP))a.node.position.copy(a.p);if(a.node.quaternion.equals(a.postR))a.node.quaternion.copy(a.r);}
 }
 apply(p:Player,weight:number,stretch:number){
  if(p.mode!=='ground'||p.position.distanceToSquared(this.inn.bedside)>.65**2||!(weight>0)){
   this.release();return false;
  }
  const w=T.MathUtils.smoothstep(T.MathUtils.clamp(weight,0,1),0,1),b=this.hero.parts;
  this.restore();
  if(this.sword===undefined){this.sword=b.sword.visible;this.sky=b.sky.visible;}
  for(const a of this.undo){a.p.copy(a.node.position);a.r.copy(a.node.quaternion);}
  b.sword.visible=b.sky.visible=false;this.hero.root.updateMatrixWorld(true);
  b.body.getWorldPosition(this.hipFrom);
  this.measured.copy(this.hipFrom).lerp(this.seat,w);
  b.body.quaternion.slerp(b.base.getWorldQuaternion(this.inv).invert().multiply(this.facing),w);
  b.body.position.copy(b.base.worldToLocal(this.measured));
  b.waist.quaternion.slerp(this.turn.identity(),w*.84);
  b.waist.updateWorldMatrix(true,false);b.waist.getWorldQuaternion(this.bRot);
  for(const [i,l] of b.legs.entries()){
   l.foot.getWorldPosition(this.end);this.end.lerp(this.ankles[i],w);
   b.waist.worldToLocal(this.end).sub(l.leg.position);
   const a=-l.knee.position.y,c=-l.foot.position.y,L=T.MathUtils.clamp(this.end.length(),Math.abs(a-c)+.002,a+c-.0001);
   const m=(a*a-c*c+L*L)/(2*L);
   const dir=this.end.normalize();this.pole.set(.045*l.s,0,-1);
   this.pole.addScaledVector(dir,-this.pole.dot(dir)).normalize();
   this.upper.copy(dir).multiplyScalar(m).addScaledVector(this.pole,Math.sqrt(Math.max(0,a*a-m*m)));
   this.lower.copy(dir).multiplyScalar(L).sub(this.upper);
   this.thigh.setFromUnitVectors(down,this.upper.normalize());this.shin.setFromUnitVectors(down,this.lower.normalize());
   l.leg.quaternion.copy(this.thigh);l.knee.quaternion.copy(this.inv.copy(this.thigh).invert().multiply(this.shin));
   this.ankleRot.copy(this.bRot).multiply(l.leg.quaternion).multiply(l.knee.quaternion).invert().multiply(this.facing);
   l.foot.quaternion.slerp(this.ankleRot,w);
   l.fan.quaternion.slerp(this.turn.setFromAxisAngle(new T.Vector3(1,0,0),1.16),w);
  }
  const yawn=Math.sin(Math.PI*T.MathUtils.clamp(stretch,0,1))*w;
  b.chest.rotateX(-.15*yawn);b.neck.rotateX(-.10*yawn);
  for(const a of b.arms){a.arm.rotateZ(a.s*(-.09*w-.63*yawn));a.elbow.rotateX(-.21*w-.42*yawn);}
  this.hero.setLidClosure(.26*yawn);this.hero.root.updateMatrixWorld(true);
  this.seated=weight>=.98&&b.body.getWorldPosition(this.measured).distanceTo(this.seat)<.025&&
   b.legs.every((l,i)=>l.foot.getWorldPosition(this.measured).distanceTo(this.ankles[i])<.078);
  for(const a of this.undo){a.postP.copy(a.node.position);a.postR.copy(a.node.quaternion);}
  return this.seated;
 }
 release(){
  this.restore();this.seated=false;
  if(this.sword!==undefined){this.hero.parts.sword.visible=this.sword;this.hero.parts.sky.visible=!!this.sky;this.sword=this.sky=undefined;}
  this.hero.setLidClosure(0);this.hero.setVocalPose(0);this.hero.root.updateMatrixWorld(true);
 }
}
