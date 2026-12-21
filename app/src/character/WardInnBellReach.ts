import {MathUtils,Matrix3,Matrix4,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1,0),down=V(0,-1),X=V(1)
type Arm=CharacterSculptor['parts']['arms'][number]
type Bone={o:Object3D;before:Quaternion;after:Quaternion}
type Contact='knuckle'|'palm'
const touches={knuckle:V(0,-.083,-.023),palm:V(.017,-.052,.016)}
const sat=MathUtils.clamp
const sm=MathUtils.smootherstep
export const wardInnKnockCycle=.39;
/** A render-only reaching solve for a particular actor. Directions are in
 * the physical partition's world frame, rather than assuming a north wall. */
export class WardInnBellReach{
 private readonly a:Arm
 private readonly undo:Bone[]
 private active=false
 private readonly inverse=new Matrix4
 private readonly basis=new Matrix4
 private readonly trans=new Matrix3
 private readonly grip=new Quaternion
 private readonly qa=new Quaternion
 private readonly qb=new Quaternion
 private readonly q0=new Quaternion
 private readonly pole=V()
 private readonly wish=V()
 private readonly point=V()
 private readonly r=V()
 private readonly u=V()
 private readonly z=V()
 private readonly reach=V()
 private readonly aDir=V()
 private readonly bDir=V()
 constructor(private readonly actor:CharacterSculptor,side:1|-1){
  this.a=actor.parts.arms.find(a=>a.s===side)!
  this.undo=[this.a.arm,this.a.elbow,this.a.hand,this.a.fingers].map(o=>({o,before:new Quaternion,after:new Quaternion}))
 }
 release(){
  if(!this.active)return
  for(const v of this.undo)if(v.o.quaternion.equals(v.after))v.o.quaternion.copy(v.before)
  this.actor.root.updateMatrixWorld(true);this.active=false
 }
 sample(kind:Contact){return this.a.hand.localToWorld(this.point.copy(touches[kind])).clone()}
 aim(target:Vector3,normal:Vector3,kind:Contact,weight=1){
  this.release()
  if(!Number.isFinite(target.x+target.y+target.z+normal.x+normal.y+normal.z+weight)||normal.lengthSq()<.25||weight<=0)return null
  const a=this.a,b=this.actor.parts.chest,blend=sat(weight,0,1),pad=touches[kind]
  b.updateWorldMatrix(true,false);this.inverse.copy(b.matrixWorld).invert();this.trans.setFromMatrix4(b.matrixWorld).transpose()
  this.z.copy(normal).applyMatrix3(this.trans).normalize()
  this.u.copy(up).transformDirection(this.inverse)
  this.r.crossVectors(this.u,this.z)
  if(this.r.lengthSq()<1e-7)this.r.copy(X).transformDirection(this.inverse).cross(this.z)
  if(this.r.lengthSq()<1e-7)return null
  this.r.normalize();this.u.crossVectors(this.z,this.r).normalize()
  this.grip.setFromRotationMatrix(this.basis.makeBasis(this.r,this.u,this.z))
    .multiply(this.q0.setFromAxisAngle(X,kind==='knuckle'?Math.PI*.5:Math.PI*.37))
  const goal=this.wish.copy(target).applyMatrix4(this.inverse).sub(a.arm.position).sub(this.point.copy(pad).applyQuaternion(this.grip))
  const upper=-a.elbow.position.y,lower=-a.hand.position.y
  const length=goal.length()
  if(length<.035||length>upper+lower-.003||length<Math.abs(upper-lower)+.001)return null
  const unit=this.reach.copy(goal).normalize()
  const pole=this.pole.set(a.s*.89,-.75,.43)
  pole.addScaledVector(unit,-pole.dot(unit))
  if(pole.lengthSq()<1e-6)pole.copy(up).cross(unit)
  const proj=(upper*upper-lower*lower+length*length)/(2*length)
  this.aDir.copy(unit).multiplyScalar(proj).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,upper*upper-proj*proj)))
  this.bDir.copy(goal).sub(this.aDir).normalize();this.aDir.normalize()
  for(const o of this.undo)o.before.copy(o.o.quaternion)
  this.qa.setFromUnitVectors(down,this.aDir);this.qb.setFromUnitVectors(down,this.bDir)
  a.arm.quaternion.slerp(this.qa,blend)
  a.elbow.quaternion.slerp(this.q0.copy(this.qa).invert().multiply(this.qb),blend)
  a.hand.quaternion.slerp(this.q0.copy(this.qb).invert().multiply(this.grip),blend)
  a.fingers.rotation.z=MathUtils.lerp(a.fingers.rotation.z,kind==='knuckle'?-1.15:-.43,blend)
  this.active=true;for(const o of this.undo)o.after.copy(o.o.quaternion)
  this.actor.root.updateMatrixWorld(true)
  return this.sample(kind)
 }
 stroke(target:Vector3,normal:Vector3,seconds:number){
  const current=sat(seconds,0,wardInnKnockCycle)
  const touch=sm(current,.074,.151)*(1-sm(current,.173,.297))
  const distance=.151*(1-touch)+.003
  return this.aim(target.clone().addScaledVector(normal.clone().normalize(),distance),normal,'knuckle')
 }
}
