import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import type {WardGuestWing} from '../world/harbor/WardGuestWing'
import type {MorningStep} from '../story/WardMorningVisitRules'
const {PI,abs,cos,sin,min,max,sqrt}=Math
const {clamp,smoothstep:ease,lerp}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),down=V(0,-1),Y=V(0,1)
const Q=()=>new T.Quaternion(),M=()=>new T.Matrix4()
const band=(u:number,a:number,b:number,c:number,d:number)=>ease(u,a,b)*(1-ease(u,c,d))
type Panel={mesh:T.InstancedMesh,original:T.BufferGeometry,active:T.BufferGeometry,world:T.Matrix4,local:T.Matrix4,lo:number,hi:number}
type Joint={node:T.Object3D,input:T.Quaternion,last:T.Quaternion}
type Wing=Pick<WardGuestWing,'root'|'bed'|'basin'>

/**
 * One towel, not a hand-held duplicate: the very same three draws
 * keep their parent, texture, instance matrix, tint and stitched border.
 * Only the position buffer is posed; source geometries are never mutated.
 * The player capsule, clock, heading, exits and save data stay external.
 */
export class GuestRitualMotion{
 private readonly panels:Panel[]=[]
 private readonly joints:Joint[]=[]
 private readonly from=V()
 private readonly last=V()
 private active=false
 private lids=0
 private gaze=0
 readonly grip=V()
 readonly rail=V()
 private readonly point=V()
 private readonly pin=V()
 private readonly limb=V()
 private readonly pole=V()
 private readonly hinge=V()
 private readonly forward=V()
 private readonly aim=Q()
 private readonly relative=Q()
 private readonly upper=Q()
 private readonly lower=Q()
 private readonly desired=Q()
 private readonly hingeSpace=M()
 private readonly turn=Q()
 private readonly corner=V()
 private readonly bend=V()
 private readonly roll=Q()
 private readonly wrist=Q()
 private readonly scale=new T.Matrix3()
 private readonly palm=Q().setFromRotationMatrix(M().makeBasis(V(0,0,1),V(-1),V(0,-1)))
 private readonly boot=[V(),V()]
 
 private readonly footTurns=[Q(),Q()]
 constructor(private readonly hero:CharacterSculptor,private readonly room:Wing){
  const p=hero.parts
  for(const node of [p.body,p.chest,p.head,p.neck,p.waist,...p.legs.flatMap(a=>[a.leg,a.knee,a.foot,a.fan]),...p.arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])])
   this.joints.push({node,input:Q(),last:Q()})
 }
 private unfold(){
  if(this.panels.length)return
  const root=this.room.root,patches=[...root.getObjectsByProperty('name','素巾 · 垂褶'),...root.getObjectsByProperty('name','青线 · 织边')]
  if(patches.length!==3)throw new Error('Incomplete washstand cloth')
  for(const obj of patches){
   const mesh=obj as T.InstancedMesh
   if(!mesh.isInstancedMesh||mesh.count!==1)throw new Error('Washstand textile needs three separate panels')
   const original=mesh.geometry,active=original.clone()
   mesh.updateWorldMatrix(true,false)
   const world=M()
   mesh.getMatrixAt(0,world);world.premultiply(mesh.matrixWorld)
   const index=this.panels.length,lo=[0,.878,.907][index],hi=[1,.898,.945][index]
   if(index===0)this.rail.fromBufferAttribute(original.attributes.position,636).applyMatrix4(world)
   ;(active.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
   this.panels.push({mesh,original,active,world,local:world.clone().invert(),lo,hi})
  }
 }
 private putBack(){
  for(const {mesh,original,active} of this.panels){
   mesh.geometry=original;mesh.computeBoundingSphere();active.dispose()
  }
  this.panels.length=0;this.grip.copy(this.rail)
 }
 private restore(){
  if(!this.active)return
  for(const s of this.joints)if(s.node.quaternion.equals(s.last))s.node.quaternion.copy(s.input)
  const b=this.hero.parts.body.position
  if(b.equals(this.last))b.copy(this.from)
 }
 private finish(){
  const h=this.hero
  h.parts.head.updateMatrix()
  h.skin.uniforms.nape.value.setFromMatrix4(h.parts.head.matrix).invert()
  h.root.updateMatrixWorld(true)
 }
 cancel(){
  if(!this.active)return
  this.restore();this.putBack()
  this.hero.setLidClosure()
  this.hero.setEyeLead(0,0)
  this.finish();this.active=false
 }
 private link(first:T.Object3D,second:T.Object3D,end:T.Object3D,goal:T.Vector3,orientation:T.Quaternion,s:number,leg:boolean,weight:number){
  const parent=first.parent!
  const u=this.limb.copy(goal).applyMatrix4(this.hingeSpace.copy(parent.matrixWorld).invert()).sub(first.position)
  const a=-second.position.y,b=-end.position.y,d=clamp(u.length(),abs(a-b)+.002,a+b-.0003)
  const k=(a*a-b*b+d*d)/(2*d)
  u.normalize()
  const n=leg?this.pole.set(.14*s,-.02,-1):this.pole.set(.59*s,-.9,.12)
  n.addScaledVector(u,-n.dot(u)).normalize()
  this.hinge.copy(u).multiplyScalar(k).addScaledVector(n,sqrt(max(0,a*a-k*k)))
  this.forward.copy(u).multiplyScalar(d).sub(this.hinge).normalize()
  this.upper.setFromUnitVectors(down,this.hinge.normalize())
  this.lower.setFromUnitVectors(down,this.forward)
  this.relative.setFromRotationMatrix(this.hingeSpace.extractRotation(parent.matrixWorld)).normalize().invert().multiply(orientation)
  first.quaternion.slerp(this.upper,weight)
  second.quaternion.slerp(this.upper.invert().multiply(this.lower),weight)
  end.quaternion.slerp(this.lower.invert().multiply(this.relative),weight)
 }
 private turnTo(yaw:number,k:number){
  const p=this.hero.parts
  const target=this.turn.setFromAxisAngle(Y,yaw)
  p.body.quaternion.slerp(p.base.getWorldQuaternion(this.aim).invert().multiply(target),k)
  p.waist.quaternion.slerp(this.aim.identity(),k)
 }
 private feet(weight:number){
  const p=this.hero.parts
  this.hero.root.updateMatrixWorld(true)
  for(const [i,{s,leg,knee,foot}] of p.legs.entries())this.link(leg,knee,foot,this.boot[i],this.footTurns[i],s,true,weight)
 }
 private shape(pt:T.Vector3,u:number,v:number,border:boolean,swipe:number){
  const arch=ease(v,.727,.98)
  const x=lerp(-.053,-.018,swipe)+(.155+.016*arch)*(u-.5)+.007*arch*sin(7*v+5*swipe)
  const fold=max(0,.443-v)
  const y=lerp(-.071,-.078,swipe)+(33/52-v)*.411-.786*fold-.017*(u-.5)**2*4-.0045*arch*sin(8*u+swipe*3)
  const edge=max(0,-y-.122),r=max(0,1-abs(x)/.103)
  let z=-.114-.003*(1-(1-r)**3)+min(.018,3*max(0,-x-.055)**2)
  z-=edge*.86+(fold>0?.003:0)+(border?.002:0)+(.0011+.008*arch)*cos(19*u+v*4+arch*swipe)
  return pt.set(x,y,z)
 }
 private towel(q:number){
  const p=this.hero.parts
  this.unfold()
  const face=band(q,.17,.43,.61,.855),wipe=ease(q,.403,.666)
  const reach=band(q,0,.163,.858,1),contact=band(q,.032,.164,.859,1)
  const bend=reach*(1-face)
  this.turnTo(PI,reach)
  p.body.position.y-=.156*bend+.023*face
  const base=this.hero.root.position,scale=this.hero.root.scale.y
  const dx=this.room.basin.x-base.x,dz=this.room.basin.z-base.z
  const sinkX=dx-clamp(dx,-.146,.032),sinkZ=dz-clamp(dz,-.137,.011)
  const dxBody=.059*bend+sinkX*reach,dzBody=.061*bend+sinkZ*reach
  const offset=this.point.set(dxBody,0,dzBody).applyQuaternion(p.base.getWorldQuaternion(this.aim).invert()).divideScalar(scale)
  p.body.position.add(offset)
  const step=ease(max(abs(sinkX),abs(sinkZ)),.099,.33)
  for(const [i,foot] of this.boot.entries()){
   const phase=i===0?band(q,0,.104,.916,1):band(q,.059,.161,.871,.945)
   foot.x+=sinkX*phase*step
   foot.z+=sinkZ*phase*step
   foot.y+=.036*4*phase*(1-phase)*step
  }
  p.chest.rotateX(-.598*bend-.158*face);p.chest.rotateY(.226*bend)
  p.neck.rotateX(-.062*reach);p.head.rotateX(-.21*face-.055*bend)
  p.head.rotateZ(-.077*face+.024*wipe*face)
  this.lids=band(q,.312,.397,.529,.685)
  this.gaze=.175*reach
  this.feet(q>0&&q<1?1:0)
  const arc=4*face*(1-face)
  const anchor=this.shape(this.bend,.5,33/52,false,wipe)
  const grip=this.grip.copy(this.rail).lerp(this.point.copy(anchor).applyMatrix4(p.head.matrixWorld),face)
  grip.y+=.099*arc
  grip.z+=.012*arc
  const spin=ease(face,.16,.91)
  this.wrist.setFromAxisAngle(Y,-PI*spin)
  const correction=p.head.getWorldQuaternion(this.aim).multiply(this.roll.setFromAxisAngle(Y,-PI))
  this.roll.identity().slerp(correction,face).multiply(this.wrist).normalize()
  // Fold the far end first, then turn the wrist. The stripe stays stitched
  // to the same sheet coordinates throughout both halves of the motion.
  const fold=ease(face,0,.61)
  this.scale.setFromMatrix4(p.head.matrixWorld)
  for(const {mesh,original,active,world,local,lo,hi} of this.panels){
   if(face===0){if(mesh.geometry!==original){mesh.geometry=original;mesh.computeBoundingSphere()}continue}
   mesh.geometry=active
   const data=active.attributes.position
   for(let i=0;i<data.count;i++){
    const u=i%19/18,v=lerp(lo,hi,Math.floor(i/19)/(lo?6:52))
    const pt=this.point.fromBufferAttribute(original.attributes.position,i).applyMatrix4(world)
    const final=this.shape(this.pin,u,v,lo>0,wipe).sub(anchor)
    this.corner.copy(final).applyMatrix3(this.scale)
    final.applyQuaternion(this.roll).multiplyScalar(this.hero.root.scale.x).lerp(this.corner,ease(face,.83,1))
    pt.sub(this.rail).lerp(final,fold).add(grip)
    pt.y+=arc*(.043*max(0,.52-v)-.037*Math.abs(v-.635))
    pt.z-=arc*(.134*max(0,.52-v))
    pt.applyMatrix4(local)
    data.setXYZ(i,pt.x,pt.y,pt.z)
   }
   data.needsUpdate=true;active.computeVertexNormals();active.computeBoundingSphere();mesh.computeBoundingSphere()
  }
  const {arm,elbow,hand,fingers}=p.arms[0]
  this.desired.copy(this.roll).multiply(this.palm)
  this.relative.setFromRotationMatrix(this.hingeSpace.extractRotation(p.chest.matrixWorld)).normalize().invert().multiply(this.desired)
  this.pin.set(.024+.012*face,-.059,0).applyQuaternion(this.relative).applyMatrix3(this.scale.setFromMatrix4(p.chest.matrixWorld))
  this.point.copy(grip).sub(this.pin)
  this.link(arm,elbow,hand,this.point,this.desired,-1,false,contact)
  fingers.rotation.z+=contact*(.032-fingers.rotation.z)
  p.arms[1].arm.rotateX(.38*reach);p.arms[1].elbow.rotateX(.54*reach)
 }
 pose(step:MorningStep,q:number,dt:number,time:number){
  if(!Number.isFinite(q)||!Number.isFinite(dt)||!Number.isFinite(time)||dt<0)return
  if(step!=='towel'){this.cancel();return}
  this.restore()
  const p=this.hero.parts
  for(const s of this.joints)s.input.copy(s.node.quaternion)
  this.from.copy(p.body.position)
  this.hero.root.updateMatrixWorld(true)
  for(const [i,{foot}] of p.legs.entries()){
   foot.getWorldPosition(this.boot[i]);foot.getWorldQuaternion(this.footTurns[i])
  }
  this.active=true
  this.towel(clamp(q,0,1))
  this.finish()
  for(const s of this.joints)s.last.copy(s.node.quaternion)
  this.last.copy(p.body.position)
 }
 afterCloth(){
  if(!this.active)return
  // ClothSim runs animateDetail; apply this expression after its natural blink.
  this.hero.setLidClosure(this.lids)
  this.hero.setEyeLead(0,-this.gaze)
 }
}
