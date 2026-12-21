import * as T from 'three'
import {Sculpt} from './HuanglongWitnessArt'

const {sin,cos,PI}=Math
const {smootherstep:s}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
type Shape='rest'|'sign'|'grasp'
type Point=[number,number,number]
const palm=V(0,-.249,.008)

/** Palm-local +Z is the pad, +X * side is the thumb. The wrist and
 * the metacarpals overlap INSIDE the sleeve. Units below are mm.
 * All three poses have the same topology, including fingertip caps. */
function fingers(side:number,skin:T.Color,shape:Shape,small:boolean){
 const m=new Sculpt(),close=shape==='grasp',sign=shape==='sign'
 const warm=skin.clone().lerp(new T.Color(0xcb7259),.19)
 const shadow=skin.clone().multiplyScalar(.73)
 const row:Point[]=[[ -35,0,0],[-29,30,9],[-18,38,14],[-3,39,16],[13,36,17],[29,29,16],[46,26,17],[58,24,16],[61,0,0]]
 m.surface(small?10:16,row.length-1,(u,t)=>{
  const [y,w,d]=row[Math.round(t*(row.length-1))],a=u*2*PI,q=cos(a)
  const x=w*sin(a),fat=side*x>0?.94:1
  const z=d*q*fat+(close?-36+16*t*t:1)-(w?1.7*sin(a)**2:0)
  return [V(x,y,z).multiplyScalar(.001),skin.clone().lerp(warm,.15+.50*Math.max(0,q)).lerp(shadow,.38*t)]
 })
 // Arcs pass through both knuckles. Ring and little fingers close
 // farther than the index; no detached spheres over the back of a fist.
 for(let j=0;j<4;j++){
  const x=(1.5-j)*18.45*side,L=[65,71,66,54][j],r=[9.25,9.43,8.95,8.06][j]
  const bent=close||(sign&&j>1)
  const base=-20+(j-1)**2*1.4,flex=(sign?.06:.27)+j*.064
  const points:Point[]=bent?[
   [x,base,-31],[x*1.018,-29,-21],[x*1.03,-31,-5],[x*1.03,-26,14],
   [x*1.028,-16,26],[x,-5+j*1.4,28],[x*.978,2+j*.8,26],
  ]:[
   [x,base,0],[x*1.025,base-.14*L,.25],[x*1.064,base-.40*L,1+4*flex],
   [x*1.104,base-.63*L,2+13*flex],[x*1.129,base-.81*L,3+28*flex],
   [x*1.145,base-.94*L,3+42*flex],[x*1.148,base-L,3+50*flex],
  ]
  // In a two-finger seal the last pair folds to the palm, not under it.
  if(sign&&j>1)for(const p of points){p[2]=p[2]*.76+21;p[1]-=4}
  m.cord(points.map(([x,y,z])=>[x*.001,y*.001,z*.001]),
   [0,.86,1,.97,.92,.95,.89,.84,.85,.79,.76,.59,0].map(q=>q*r*.001),skin,warm,.97,small?6:8,small?9:12)
 }
 const thumb:Point[]=close?[[24,22,-30],[40,29,-19],[46,33,0],[41,25,19],[28,14,26],[17,11,26]]
  :sign?[[22,17,2],[37,10,10],[42,-4,24],[29,-14,34],[10,-19,37],[-3,-19,36]]
  :[[19,18,0],[33,9,6],[43,-4,14],[48,-15,21],[46,-25,26],[43,-31,28]]
 m.cord(thumb.map(([x,y,z])=>[side*x*.001,y*.001,z*.001]),
  [0,.011,.014,.013,.012,.0122,.011,.0107,.0101,.009,.0088,.007,0],skin,warm,.96,small?6:9,12)
 return m.finish()
}

/** The sleeve/IK chain remains the authority for props, not vice versa.
 * One mesh per hand; no finger submeshes, per-frame rebuilding or skin
 * texture uploads. Wrist rotation stays separate from finger flexion. */
export class DuelHand {
 readonly mesh:T.Mesh
 private readonly center=V()
 private readonly rot=new T.Quaternion()
 private readonly inv=new T.Quaternion()
 private readonly gripAxis:T.Quaternion
 private readonly signAxis:T.Quaternion
 private readonly freeAxis:T.Quaternion
 private readonly crossedShoulder:T.Quaternion
 private readonly crossedElbow:T.Quaternion
 private readonly crossedPalm:T.Quaternion
 private readonly raisedShoulder:T.Quaternion
 private readonly raisedElbow:T.Quaternion
 private readonly arc=new T.Quaternion()
 constructor(private readonly elbow:T.Group,private readonly side:number,skin:T.Color,
             material:T.Material,elder:boolean,small:boolean){
  const base=fingers(side,skin,'rest',small)
  const targets=[fingers(side,skin,'sign',small),fingers(side,skin,'grasp',small)]
  for(const kind of ['position','normal'] as const)
   base.morphAttributes[kind]=targets.map(g=>g.getAttribute(kind) as T.BufferAttribute)
  for(const g of targets)g.dispose()
  this.mesh=new T.Mesh(base,material)
  this.mesh.name=(elder?'浩然阁':'拜火部')+(side<0?' · 右手':' · 左手')
  elbow.add(this.mesh)
  // The thumb is on top and the fingertips return round the outside of
  // each scroll stave. The paper points along local Z; the pole along Y.
  this.gripAxis=new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(V(0,side,0),V(0,0,-1),V(-side,0,0)))
  this.signAxis=new T.Quaternion().setFromEuler(new T.Euler(-.31,-side*.84,-side*.09,'YXZ'))
  this.freeAxis=new T.Quaternion().setFromEuler(new T.Euler(.06,-side*1.17,side*.04,'YXZ'))
  // Two separated elbow planes: the right sleeve passes below
  // the left, with the forearms clearing the chest and throat.
  const a=side<0?V(.072,-.218,.161):V(-.058,-.132,.234)
  const b=side<0?V(.230,.028,.068):V(-.238,.068,-.016)
  const down=V(0,-1,0)
  this.raisedShoulder=new T.Quaternion().setFromUnitVectors(down,V(side*.68,-.6,.46).normalize())
  this.raisedElbow=this.raisedShoulder.clone().invert().multiply(
    new T.Quaternion().setFromUnitVectors(down,V(-side*.12,-.35,.92).normalize()))
  this.crossedShoulder=new T.Quaternion().setFromUnitVectors(down,a.normalize())
  this.crossedElbow=new T.Quaternion().setFromUnitVectors(down,b.normalize())
  this.crossedPalm=this.crossedElbow.clone().invert().multiply(
    new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,side,0),V(side,0,0),V(0,0,-1))))
  this.crossedElbow.premultiply(this.crossedShoulder.clone().invert())
  this.relax()
 }
 relax(){
  this.mesh.visible=true
  this.mesh.position.copy(palm)
  this.mesh.quaternion.copy(this.freeAxis)
  const morph=this.mesh.morphTargetInfluences!
  morph[0]=morph[1]=0
 }
 offer(){
  // The jade scene uses (0,-267,+36) mm on the palm surface.
  this.mesh.position.set(0,-.267,.019)
  this.mesh.quaternion.identity()
 }
 fold(shoulder:T.Group,weight:number){
  // A spherical quadratic through an outward lift clears the coil.
  // A single slerp would drag the fingers straight through the waist.
  this.arc.slerpQuaternions(this.raisedShoulder,this.crossedShoulder,weight)
  shoulder.quaternion.slerp(this.raisedShoulder,weight).slerp(this.arc,weight)
  this.arc.slerpQuaternions(this.raisedElbow,this.crossedElbow,weight)
  this.elbow.quaternion.slerp(this.raisedElbow,weight).slerp(this.arc,weight)
  this.mesh.quaternion.slerp(this.crossedPalm,weight)
 }
 seal(weight:number){
  if(!(weight>0))return
  this.mesh.morphTargetInfluences![0]=weight
  this.mesh.quaternion.slerp(this.signAxis,weight)
 }
 scroll(paper:T.Object3D,grab:number,flight:number){
  const sign=(1-s(grab,.11,.62))*(1-flight)
  this.seal(sign)
  if(!paper.visible||paper.scale.x<.21||grab<.55||flight>.23)return
  // The staves can slip lengthwise through the hands as the scroll
  // rises. Do not stretch the wrists to follow the launch.
  const {elbow,center,mesh}=this
  paper.worldToLocal(elbow.localToWorld(center.copy(palm)))
  center.x=this.side*.54;center.z=0
  center.y=T.MathUtils.clamp(center.y,-.22,.22)
  elbow.worldToLocal(paper.localToWorld(center))
  const reach=center.distanceTo(palm)
  const hold=(1-s(reach,.017,.147))*s(grab,.55,.98)*(1-s(flight,0,.23))*s(paper.scale.x,.21,.58)
  if(hold<=0)return
  elbow.getWorldQuaternion(this.inv).invert()
  paper.getWorldQuaternion(this.rot).premultiply(this.inv).multiply(this.gripAxis)
  // Fingers start to curve before contact. The wrist only makes the
  // final millimetres of correction; a flying pole cannot pull it out.
  const contact=Math.min(1,.012/Math.max(.001,reach))
  mesh.position.lerp(center,hold*contact)
  mesh.quaternion.slerp(this.rot,hold)
  mesh.morphTargetInfluences![1]=hold*(1-sign)
 }
}
