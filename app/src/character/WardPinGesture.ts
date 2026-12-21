import * as T from 'three'
import type {VisitorRig} from './WardVisitorMotion'

const down=new T.Vector3(0,-1,0)
const {clamp,smoothstep:fade}=T.MathUtils

/** Overlay only the visitor's free arm. Retain the original rest solve and
 * move the real distal finger, not the wrist, to the existing pin cap. */
export class WardPinGesture{
 private readonly from=new T.Vector3()
 private readonly to=new T.Vector3()
 private readonly offset=new T.Vector3()
 private readonly tip=new T.Vector3()
 private readonly aim=new T.Vector3()
 private readonly pole=new T.Vector3()
 private readonly upper=new T.Vector3()
 private readonly lower=new T.Vector3()
 private readonly wrist=new T.Quaternion()
 private readonly lowerQ=new T.Quaternion()
 private readonly rolled=new T.Quaternion()
 apply(r:VisitorRig,a:number){
  if(a<=0)return
  const {parts:b}=r.actor
  const arm=b.arms[0]
  const pad=arm.fingers.getObjectByName('食指远端 · 扶钗')
  const cap=b.hair.getObjectByName('横钗帽 · 扶正')
  if(!pad||!cap)return
  b.chest.updateWorldMatrix(true,true)
  this.from.copy(b.chest.worldToLocal(pad.getWorldPosition(this.from)))
  this.to.copy(b.chest.worldToLocal(cap.getWorldPosition(this.to)))
  const want=fade(a,0,1)
  this.tip.copy(this.from).lerp(this.to,want)
  const arc=4*want*(1-want)
  this.tip.x-=.133*arc
  this.tip.z-=.076*arc
  this.rolled.copy(arm.arm.quaternion).multiply(arm.elbow.quaternion).multiply(arm.hand.quaternion)
  this.wrist.setFromUnitVectors(down,this.aim.set(.39,.85,.354).normalize())
  this.wrist.multiply(this.lowerQ.setFromAxisAngle(down,-.33))
  this.rolled.slerp(this.wrist,fade(a,0,.77))
  // The small finger joint remains in its authored preset. Convert marker
  // coordinates through that joint before using them as wrist offsets.
  this.offset.copy(pad.position).applyMatrix4(arm.fingers.matrix).applyQuaternion(this.rolled)
  this.aim.copy(this.tip).sub(this.offset).sub(arm.arm.position)
  const l=-arm.elbow.position.y,m=-arm.hand.position.y
  const d=clamp(this.aim.length(),Math.abs(l-m)+.0001,l+m-.0001)
  this.aim.normalize()
  this.pole.set(-.91,-.36,-.21);this.pole.addScaledVector(this.aim,-this.pole.dot(this.aim)).normalize()
  const x=(l*l+d*d-m*m)/(2*d)
  this.upper.copy(this.aim).multiplyScalar(x).addScaledVector(this.pole,Math.sqrt(Math.max(0,l*l-x*x)))
  this.lower.copy(this.aim).multiplyScalar(d).sub(this.upper).normalize()
  arm.arm.quaternion.setFromUnitVectors(down,this.upper.normalize())
  this.lowerQ.setFromUnitVectors(down,this.lower)
  arm.elbow.quaternion.copy(arm.arm.quaternion).invert().multiply(this.lowerQ)
  arm.hand.quaternion.copy(this.lowerQ).invert().multiply(this.rolled)
 }
}
