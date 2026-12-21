import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {cupHand} from './HanHand'

const v=()=>new Vector3(),q=()=>new Quaternion()
const down=new Vector3(0,-1,0)
const right=new Vector3(1,0,0),front=new Vector3(0,0,1)
const {clamp,lerp,smoothstep:s}=MathUtils
const {abs,max,sqrt,sin,PI}=Math
const unit=(x:number)=>Number.isFinite(x)?clamp(x,0,1):0

/** Outside the hall only. Retrieve with one upturned palm, follow
 * through as the objects leave, then cover a loose fist in greeting.
 * The director owns the props, world turn, progression and locomotion. */
export class HuanglongRetrieve{
 private readonly saved
 private active=false
 private both=false
 private readonly basis=new Matrix4()
 private readonly axis=v()
 private readonly pole=v()
 private readonly up=v()
 private readonly low=v()
 private readonly target=v()
 private readonly x=v()
 private readonly y=v()
 private readonly z=v()
 private readonly goal=q()
 private readonly handQ=q()
 private readonly turn=q()
 private readonly inv=q()
 constructor(private readonly hero:CharacterSculptor){
  this.saved=[...hero.parts.arms.flatMap(({arm,elbow,hand,fingers})=>[arm,elbow,hand,fingers]),hero.parts.neck,hero.parts.head]
   .map(node=>({node,before:q(),after:q()}))
 }
 private restore(){
  if(!this.active)return
  for(let k=this.both?0:4;k<this.saved.length;k++){
   const {node,before,after}=this.saved[k]
   if(!node.quaternion.equals(after))continue
   if(k%4===2)cupHand(node)
   node.quaternion.copy(before)
  }
  this.active=false
 }
 reset(){
  if(!this.active)return
  this.restore()
  this.sync()
 }
 private sync(){
  this.hero.root.updateMatrixWorld(true)
  this.hero.skin.uniforms.nape.value.setFromMatrix4(this.hero.parts.head.matrix).invert()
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
 pose(weight:number,pass:number,bow:number,clock:number){
  const join=unit(bow),w=join||unit(weight),p=unit(pass)
  if(w<=0){this.reset();return}
  this.restore()
  this.both=join>0
  for(const a of this.saved)a.before.copy(a.node.quaternion)
  const {chest,base,arms,head,neck}=this.hero.parts
  // Let the head lead the throwing arm away from the raised relic.
  // Split the nod across the two joints, leaving the support and feet fixed.
  const inspect=this.both?0:s(w,.04,.94)*(1-s(p,.01,.39))
  neck.rotateY(-.046*inspect)
  neck.rotateX(-.096*inspect-.023*join)
  head.rotateY(-.118*inspect)
  head.rotateX(-.207*inspect-.055*join)
  const breath=.003*sin((Number.isFinite(clock)?clock:0)*2.06)
  const dip=s(p,0,.115)*(1-s(p,.115,.224))
  const cast=s(p,.085,.36)*(1-s(p,.415,.872))
  const relax=s(p,.52,1)
  const arc=sin(PI*w)
  for(const {s:side,arm,elbow,hand,fingers} of arms){
   const fist=side>0
   if(!this.both&&!fist)continue
   if(this.both){
    // The covering palm passes ahead of the already folded knuckles,
    // approaching the loose fist only at the end of the travel.
    const span=.061+.020*arc
    this.target.set(side*span-arm.position.x,-.05-side*.012,-.315+side*(.0223+.020*sin(PI*w**4)))
    this.goal.setFromAxisAngle(right,PI*.5+.31)
     .multiply(this.turn.setFromAxisAngle(front,-side*(fist?1.03:1.2)))
    this.pole.set(side*.87,-.62,.36)
   }else{
    // Keep the object just above the palm during the look, not at
    // a hard-coded world height as the actor breathes and turns.
    this.target.set(.188-.046*cast+.033*relax,.268+breath-.021*dip+.081*cast-.045*relax,-.399+.019*dip-.091*cast+.021*relax)
     .sub(arm.position)
    this.x.set(.12*cast,-1,-.22*cast+.045*dip).normalize()
    this.y.set(.074+.218*cast,.225*cast,1).normalize()
    this.z.crossVectors(this.x,this.y).normalize()
    this.x.crossVectors(this.y,this.z).normalize()
    this.goal.setFromRotationMatrix(this.basis.makeBasis(this.x,this.y,this.z))
    chest.getWorldQuaternion(this.inv).invert().multiply(base.getWorldQuaternion(this.turn))
    this.goal.premultiply(this.inv)
    this.pole.set(.25,-.94,.16)
   }
   this.axis.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion)
   this.target.lerp(this.axis,1-w)
   this.target.x+=side*.102*arc
   this.target.z-=.073*arc
   this.axis.copy(elbow.position).applyQuaternion(arm.quaternion).normalize()
   this.pole.lerp(this.axis,1-w)
   this.pole.x+=side*.21*arc
   this.solve(-elbow.position.y,-hand.position.y)
   this.handQ.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion).slerp(this.goal,w)
   this.axis.copy(down).applyQuaternion(this.handQ)
   this.turn.setFromUnitVectors(this.axis,this.low)
   this.handQ.premultiply(this.inv.identity().slerp(this.turn,.79*arc))
   arm.quaternion.setFromUnitVectors(down,this.up)
   this.axis.copy(down).applyQuaternion(this.handQ)
   elbow.quaternion.setFromUnitVectors(this.axis,this.low).multiply(this.handQ)
   hand.quaternion.copy(elbow.quaternion).invert().multiply(this.handQ)
   elbow.quaternion.premultiply(this.inv.copy(arm.quaternion).invert())
   const fold=this.both?(fist?-.95:.084):.096+.143*cast-.044*dip
   fingers.rotation.z=lerp(fingers.rotation.z,fold,w)
   if(w<.10){
    const i=fist?4:0,r=1-s(w,0,.10)
    arm.quaternion.slerp(this.saved[i].before,r)
    elbow.quaternion.slerp(this.saved[i+1].before,r)
    hand.quaternion.slerp(this.saved[i+2].before,r)
   }
   if(this.both)cupHand(hand,fist?w:-.08*w,fist?w:.08*w)
   else cupHand(hand,w*(.19-.28*cast),w*(.127-.18*cast))
  }
  this.active=true
  for(const a of this.saved)a.after.copy(a.node.quaternion)
  this.sync()
 }
 palm(out:Vector3){
  return this.hero.parts.arms[1].hand.localToWorld(out.set(-.023,-.059,0))
 }
}
