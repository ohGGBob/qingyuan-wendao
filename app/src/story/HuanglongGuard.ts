import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {makeSupportingRole} from './NascentWitnesses'

type Role=ReturnType<typeof makeSupportingRole>
type V=T.Vector3
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {smootherstep:s,clamp}=T.MathUtils
const {sin,cos,PI}=Math
const UP=v(0,1,0),DOWN=v(0,-1,0),AXIS=v(1,0,0)
// A point on the skin, not the centre of the forearm. Its radial offset
// is included in both segments of the solve, even for a braced shoulder.
const SURFACE=v(0,-.267,.036),FOREARM=SURFACE.length()
const offset=new T.Quaternion().setFromAxisAngle(AXIS,Math.atan2(SURFACE.z,-SURFACE.y))
const luRest=v(-.285,1.21,.426),maRest=v(.263,1.174,.337)

class Detail {
 private pieces:T.BufferGeometry[]=[]
 add(primitive:T.BufferGeometry,tint:number){
  const g=primitive.index?primitive.toNonIndexed():primitive
  if(g!==primitive)primitive.dispose()
  g.deleteAttribute('uv')
  const n=g.getAttribute('position').count,col=new T.Color(tint)
  const rgb=new T.Float32BufferAttribute(new Float32Array(n*3),3)
  for(let j=0;j<n;j++)rgb.setXYZ(j,col.r,col.g,col.b)
  g.setAttribute('color',rgb)
  this.pieces.push(g)
 }
 finish(){
  const geo=mergeGeometries(this.pieces)
  for(const g of this.pieces)g.dispose()
  this.pieces.length=0
  return geo
 }
}

// Extend the guest's existing hand. This is a temporary performance layer:
// the merged robe and the character materials are never edited or hidden.
function openHand(side:number,small:boolean){
 const model=new Detail()
 const skin=side<0?0xb98967:0xc39678
 const palm=side<0?0xc48d70:0xcc987d
 const n=small?6:9
 const oval=(a:V,x:number,y:number,z:number,c:number)=>{
  model.add(new T.SphereGeometry(1,n,small?4:6).scale(x,y,z).translate(a.x,a.y,a.z),c)
 }
 const segment=(a:V,b:V,r:number,r1:number,c:number)=>{
  const t=b.clone().sub(a),mid=a.clone().lerp(b,.5)
  const orient=new T.Quaternion().setFromUnitVectors(UP,t.clone().normalize())
  model.add(new T.CylinderGeometry(r1,r,t.length(),n,1,true).applyQuaternion(orient).translate(mid.x,mid.y,mid.z),c)
 }
 oval(v(0,-.283,.0075),.040,.041,.022,skin)
 oval(v(.017*side,-.271,.017),.021,.034,.017,palm)
 for(let j=0;j<4;j++){
  const a=(1.5-j)*side*.0188
  const len=[.068,.074,.069,.056][j],w=[.0097,.010,.0093,.0082][j]
  const base=v(a,-.297+.002*j,.01)
  const mid=v(a*1.121,-.296-.52*len,.016+.002*j)
  const last=v(a*1.215,-.296-.82*len,.024+.001*j)
  const end=v(a*1.238,-.296-len,.034+.001*j)
  segment(base,mid,w,w*.94,skin);segment(mid,last,w*.94,w*.86,skin)
  segment(last,end,w*.86,w*.79,palm)
  for(const [p,r] of [[base,w],[mid,w*.94],[last,w*.86],[end,w*.79]] as const)oval(p,r,r,r,p===end?palm:skin)
 }
 const a=v(.026*side,-.257,.012),b=v(.047*side,-.274,.024),c=v(.055*side,-.294,.042)
 segment(a,b,.016,.0118,skin);segment(b,c,.0118,.0098,palm)
 oval(b,.012,.012,.012,skin);oval(c,.0098,.0098,.0098,palm)
 return model.finish()
}

// A warm-jade token of office. The soft marks are inset dots, not text.
function jadeSeal(small:boolean){
 const model=new Detail()
 const oldGold=0xb9985e,pale=0xe3dbb0,edge=0x8d956f
 const shape=new T.Shape()
 shape.moveTo(-.018,0);shape.lineTo(.018,0);shape.lineTo(.026,.011);shape.lineTo(.026,.238)
 shape.quadraticCurveTo(.026,.249,.013,.249);shape.lineTo(-.013,.249)
 shape.quadraticCurveTo(-.026,.249,-.026,.238);shape.lineTo(-.026,.011);shape.closePath()
 const eye=new T.Path()
 eye.absarc(0,.219,.009,0,2*PI,true);shape.holes.push(eye)
 model.add(new T.ExtrudeGeometry(shape,{depth:.011,curveSegments:small?6:10,
  bevelSize:.002,bevelThickness:.002,bevelSegments:small?1:2}).translate(0,0,-.0055),pale)
 const n=small?14:22
 for(const side of [-1,1]){
  model.add(new T.TorusGeometry(.011,.002,5,n).translate(0,.219,.008*side),oldGold)
  for(const x of [-1,1])model.add(new T.BoxGeometry(.002,.182,.001).translate(.021*x,.113,.008*side),oldGold)
  for(let j=0;j<7;j++){
   const k=j%3===0
   model.add(new T.BoxGeometry(k?.012:.006,.0024,.001).translate((k?.015:.018)*side,.036+.022*j,.008*side),edge)
  }
  model.add(new T.TorusGeometry(.011,.0019,5,n).translate(0,.183,.008*side),edge)
  model.add(new T.BoxGeometry(.009,.009,.001).rotateZ(PI*.25).translate(0,.183,.008*side),oldGold)
 }
 model.add(new T.BoxGeometry(.057,.006,.017).translate(0,.015,0),oldGold)
 return model.finish()
}

function parted(small:boolean){
 const model=new Detail()
 const n=small?9:14
 model.add(new T.SphereGeometry(1,n,6).scale(.020,.010,.0034).translate(0,-.002,.0002),0x4d2927)
 model.add(new T.SphereGeometry(1,n,5).scale(.015,.003,.0028).translate(0,-.011,.0004),0xaf6b5b)
 return model.finish()
}

export class HuanglongGuard{
 readonly root=new T.Group()
 private readonly mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
 private readonly glow=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.12,emissive:0x49391c})
 private readonly jade:T.Mesh
 private readonly catchHand:T.Mesh
 private readonly sealHand:T.Mesh
 private readonly surprise:T.Mesh
 private readonly words:T.Mesh
 private readonly contact=v()
 private readonly charm=v()
 private readonly local=new T.Matrix4()
 private readonly frame=new T.Matrix4()
 private readonly a=v()
 private readonly b=v()
 private readonly c=v()
 private readonly target=v()
 private readonly ta=new T.Quaternion()
 private readonly tb=new T.Quaternion()
 private readonly tm=new T.Quaternion()
 private readonly axisY=v()
 private readonly axisZ=v()
 private readonly axisX=v()
 private done=false
 private dead=false
 constructor(parent:T.Object3D,private readonly reduced:boolean,compact:boolean){
  this.root.name='殿内 · 承物与敛尺'
  this.jade=new T.Mesh(jadeSeal(compact),this.glow)
  this.jade.name='马长老 · 温玉戒尺'
  this.catchHand=new T.Mesh(openHand(-1,compact),this.mat)
  this.sealHand=new T.Mesh(openHand(1,compact),this.mat)
  this.catchHand.name='陆姓修士 · 承物'
  this.sealHand.name='马长老 · 合掌'
  this.surprise=new T.Mesh(parted(compact),this.mat)
  this.words=new T.Mesh(this.surprise.geometry,this.mat)
  this.root.add(this.catchHand,this.sealHand,this.surprise,this.words,this.jade)
  this.root.visible=this.jade.visible=false
  this.contact.set(NaN,NaN,NaN)
  parent.add(this.root)
 }
 get sheathed(){return this.done}
 palm(out:V){return out.copy(this.contact)}
 private follow(mesh:T.Mesh,node:T.Object3D){
  node.updateWorldMatrix(true,false)
  this.frame.multiplyMatrices(this.local,node.matrixWorld)
  this.frame.decompose(mesh.position,mesh.quaternion,mesh.scale)
 }
 private offer(who:Role,index:number,spot:V,weight:number,hand:T.Mesh,out:V){
  const {side,shoulder,elbow}=who.arms[index]
  // These guests enter from a hanging sleeve pose. Clear the flank as the
  // elbow rises/falls instead of pulling a wide cuff through the tunic.
  if(side*shoulder.rotation.z<.139)shoulder.rotation.z=side*.139
  if(weight>0){
   this.target.copy(spot)
   who.root.localToWorld(this.target)
   who.upper.worldToLocal(this.target)
   const {a,b,c}=this
   a.subVectors(this.target,shoulder.position)
   const A=elbow.position.length(),B=FOREARM
   const l=clamp(a.length(),Math.abs(A-B)+.004,A+B-.004)
   a.normalize()
   const d=(l*l+A*A-B*B)/(2*l)
   b.set(.47*side,-1,-.37)
   b.addScaledVector(a,-a.dot(b)).normalize()
   b.multiplyScalar(Math.sqrt(Math.max(0,A*A-d*d))).addScaledVector(a,d)
   c.copy(a).multiplyScalar(l).sub(b)
   this.ta.setFromUnitVectors(DOWN,b.normalize())
   // The elbow twist is a real frame, not an arbitrary shortest arc.
   // The back of this hand faces down throughout its receiving pose.
   this.axisY.copy(c).normalize().negate()
   this.axisX.crossVectors(this.axisY,UP).normalize()
   this.axisZ.crossVectors(this.axisX,this.axisY)
   this.frame.makeBasis(this.axisX,this.axisY,this.axisZ)
   this.tb.setFromRotationMatrix(this.frame).multiply(offset)
   this.tb.premultiply(this.tm.copy(this.ta).invert())
   shoulder.quaternion.slerp(this.ta,weight)
   elbow.quaternion.slerp(this.tb,weight)
  }
  this.follow(hand,elbow)
  out.copy(SURFACE).applyMatrix4(elbow.matrixWorld)
 }
 private lips(mesh:T.Mesh,role:Role,gap:number){
  mesh.visible=gap>.025
  if(!mesh.visible)return
  this.follow(mesh,role.head)
  mesh.position.add(this.a.set(0,-.058,.094).multiply(mesh.scale).applyQuaternion(mesh.quaternion))
  mesh.scale.y*=gap
 }
 update(lu:Role,ma:Role,receive:number,fold:number,clock:number){
  if(this.dead)return
  const ok=Number.isFinite(receive)&&Number.isFinite(fold)&&Number.isFinite(clock)
  this.root.visible=ok
  this.done=false
  if(!ok){this.contact.set(NaN,NaN,NaN);this.jade.visible=false;return}
  this.root.updateWorldMatrix(true,false)
  this.local.copy(this.root.matrixWorld).invert()
  const hold=s(receive,0,.68),tuck=s(fold,.46,1),fade=s(fold,.16,.78)
  const subtle=this.reduced?.17:1
  this.offer(lu,0,luRest,hold,this.catchHand,this.contact)
  this.offer(ma,1,maRest,1-tuck,this.sealHand,this.charm)
  // Do not stack the older fingertip extension on the new closed
  // wrist. Keep its transform for the jade's orientation and fallback.
  const gesture=ma.arms[1].hand
  this.sealHand.visible=!gesture
  gesture?.offer()
  this.lips(this.surprise,lu,(1-s(receive,.235,.79))*(.85+.044*subtle*sin(4*clock)))
  this.lips(this.words,ma,.37*sin(PI*s(fold,.015,.47))*(1+.62*subtle*sin(fold*42)))
  this.jade.visible=fade<1
  this.done=fold>=1&&!this.jade.visible
  if(this.jade.visible){
   const pulse=sin(3.8*clock)
   this.jade.position.copy(this.charm).applyMatrix4(this.local)
   this.jade.position.y+=(1-fade)*(.032+.003*subtle*pulse)
   this.jade.quaternion.copy(this.sealHand.quaternion).multiply(this.tm.setFromAxisAngle(AXIS,1.31))
   this.jade.rotateZ(-.235-.36*fade).rotateY(.52+.13*subtle*cos(clock*.89))
   this.jade.scale.setScalar(1-fade)
   this.glow.emissiveIntensity=.7+.12*subtle*pulse+1.62*fade
  }
 }
 dispose(){
  if(this.dead)return
  this.dead=true;this.done=this.root.visible=this.jade.visible=false
  this.contact.set(NaN,NaN,NaN)
  this.root.removeFromParent()
  for(const m of [this.catchHand,this.sealHand,this.surprise,this.jade])m.geometry.dispose()
  this.mat.dispose();this.glow.dispose()
 }
}
