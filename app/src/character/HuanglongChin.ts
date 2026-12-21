import {MathUtils,Matrix4,Mesh,Quaternion,Vector3} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {cupHand} from './HanHand'

const v=()=>new Vector3(),q=()=>new Quaternion()
const down=new Vector3(0,-1,0)
const {clamp,lerp,smoothstep:s}=MathUtils
const {abs,max,sqrt,sin,PI}=Math

/** A silent thought, confined to the local right arm. The fingertips
 * follow the lower jaw, not the camera or a world-space prop. */
export class HuanglongChin{
 private readonly saved
 private active=false
 private blink=0
 private glance=0
 private glanceY=0
 private readonly headToChest=new Matrix4()
 private readonly basis=new Matrix4()
 private readonly axis=v()
 private readonly pole=v()
 private readonly up=v()
 private readonly low=v()
 private readonly mark=v()
 private readonly start=v()
 private readonly target=v()
 private readonly x=v()
 private readonly y=v()
 private readonly z=v()
 private readonly hold=q()
 private readonly palm=q()
 private readonly turn=q()
 private readonly inv=q()
 private readonly tip
 constructor(private readonly hero:CharacterSculptor){
  const {arm,elbow,hand,fingers}=hero.parts.arms[1]
  this.saved=[arm,elbow,hand,fingers].map(node=>({node,before:q(),after:q()}))
  this.tip=fingers.children.find((o):o is Mesh=>o instanceof Mesh&&[1564,1496].includes(o.geometry.attributes.position.count))
 }
 private restore(){
  if(!this.active)return
  const {hand}=this.hero.parts.arms[1]
  if(hand.quaternion.equals(this.saved[2].after))cupHand(hand)
  for(const a of this.saved)if(a.node.quaternion.equals(a.after))a.node.quaternion.copy(a.before)
  this.active=false
 }
 reset(){
  this.restore()
  this.blink=this.glance=this.glanceY=0
  this.hero.setEyeLead(0,0)
  this.hero.setLidClosure()
  this.hero.syncPortrait()
  this.hero.root.updateMatrixWorld(true)
 }
 private solve(a:number,b:number){
  const d=clamp(this.target.length(),abs(a-b)+.0001,a+b-.0005)
  this.axis.copy(this.target).normalize()
  const along=(d*d+a*a-b*b)/(2*d)
  this.pole.addScaledVector(this.axis,-this.pole.dot(this.axis)).normalize()
  this.up.copy(this.axis).multiplyScalar(along).addScaledVector(this.pole,sqrt(max(0,a*a-along*along)))
  this.low.copy(this.axis).multiplyScalar(d).sub(this.up).normalize()
  this.up.normalize()
 }
 pose(weight:number,clock:number,elapsed=-1){
  this.restore()
  const w=clamp(Number.isFinite(weight)?weight:0,0,1)
  const t=Number.isFinite(elapsed)?elapsed:-1
  const settle=sin((Number.isFinite(clock)?clock:0)*1.76)
  this.blink=.92*s(t,.081,.172)*(1-s(t,.185,.304))+.105*w
  this.glance=w*(-.091+.018*settle+.118*s(t,1.52,1.76))
  this.glanceY=w*(-.109+.115*s(t,1.39,1.78))
  if(w<=0)return
  const {head,chest,arms}=this.hero.parts
  const {arm,elbow,hand,fingers}=arms[1]
  for(const a of this.saved)a.before.copy(a.node.quaternion)
  head.updateWorldMatrix(true,false)
  this.headToChest.copy(chest.matrixWorld).invert().multiply(head.matrixWorld)
  this.hold.setFromRotationMatrix(this.basis.extractRotation(this.headToChest))
  this.x.set(.6,-.09,-1).normalize()
  this.y.set(.55,-1,-.45).normalize()
  this.z.crossVectors(this.x,this.y).normalize()
  this.x.crossVectors(this.y,this.z).normalize()
  this.hold.multiply(this.turn.setFromRotationMatrix(this.basis.makeBasis(this.x,this.y,this.z)))
  const fitted=this.hero.portrait?.model.visible
  // The two head surfaces differ by about 14 mm under the lower lip.
  this.target.set(.0098,fitted?-.1131:-.1001,-.0829).applyMatrix4(this.headToChest)
  this.mark.set(-.0426,-.0967,-.0269).applyQuaternion(this.hold)
  this.target.sub(this.mark).sub(arm.position)
  this.start.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion)
  this.target.lerp(this.start,1-w)
  const arc=sin(PI*w)
  this.target.x+=.048*arc
  this.target.z-=.212*arc
  this.pole.copy(elbow.position).applyQuaternion(arm.quaternion).normalize()
  this.pole.lerp(this.axis.set(.44,-.98,-.51),w)
  this.pole.x+=.16*arc
  this.solve(-elbow.position.y,-hand.position.y)
  this.palm.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion)
  // Turn the palm inward on the way up; the last half-turn has two
  // equivalent quaternion signs and must not flip as the hero breathes.
  this.turn.set(.52,.19,-.42,.72).normalize()
  this.palm.slerp(this.turn,w).slerp(this.turn.slerp(this.hold,w),w)
  this.axis.copy(down).applyQuaternion(this.palm)
  this.turn.setFromUnitVectors(this.axis,this.low)
  this.palm.premultiply(this.inv.identity().slerp(this.turn,.86*arc))
  arm.quaternion.setFromUnitVectors(down,this.up)
  this.axis.copy(down).applyQuaternion(this.palm)
  elbow.quaternion.setFromUnitVectors(this.axis,this.low).multiply(this.palm)
  hand.quaternion.copy(elbow.quaternion).invert().multiply(this.palm)
  elbow.quaternion.premultiply(this.inv.copy(arm.quaternion).invert())
  fingers.rotation.z=lerp(fingers.rotation.z,-.82,w)
  if(w<.1)for(const a of this.saved)a.node.quaternion.slerp(a.before,1-s(w,0,.1))
  cupHand(hand,.61*w,.61*w,.08*w)
  this.active=true
  for(const a of this.saved)a.after.copy(a.node.quaternion)
  this.hero.root.updateMatrixWorld(true)
 }
 afterCloth(){
  this.hero.setEyeLead(this.glance,this.glanceY)
  this.hero.followLid(this.blink)
  this.hero.syncPortrait()
 }
 finger(out:Vector3){
  if(this.tip)return this.tip.localToWorld(this.tip.getVertexPosition(this.tip.geometry.attributes.position.count===1564?323:324,out))
  return this.hero.parts.arms[1].hand.localToWorld(out.set(-.0426,-.0967,-.0269))
 }
}
