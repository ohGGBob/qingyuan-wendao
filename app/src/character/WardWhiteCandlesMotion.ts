import * as T from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'
import {whiteCandleCues,type CandleStep,type WardWhiteCandlesRules} from '../story/WardWhiteCandlesRules'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const quat=()=>new T.Quaternion()
const {clamp,lerp:mix,smoothstep:fade}=T.MathUtils
const {sin,cos,abs,min,max,sqrt}=Math
const up=v(0,1),down=v(0,-1)
const yaw=.72,forward=v(sin(yaw),0,-cos(yaw)),across=v(cos(yaw),0,sin(yaw))
const facing=quat().setFromAxisAngle(up,-yaw)
const palms=[-1,1].map(s=>facing.clone().multiply(quat().setFromRotationMatrix(
 new T.Matrix4().makeBasis(v(0,s),v(0,0,1),v(s)))))
const seatedSteps=new Set<CandleStep>(whiteCandleCues.slice(1,whiteCandleCues.findIndex(c=>c.step==='search')).map(c=>c.step))
const speech=new Set<CandleStep>(whiteCandleCues.filter(c=>c.speaker==='self').map(c=>c.step))
const bell=(t:number,a:number,b:number,c:number,d:number)=>fade(t,a,b)*(1-fade(t,c,d))
type Joint={node:T.Object3D;before:T.Quaternion;written:T.Quaternion;at:T.Vector3;last:T.Vector3}
type Sheet={attribute:T.BufferAttribute;rest:Float32Array;version:number}

/** The four digits share one bone. Pose the three trailing strips on a
 * private vertex buffer; the first stays exactly on the sculpted index.
 * Socket and light are different points. Neither is the hand origin. */
class IndexGesture{
 private patch?:{mesh:T.Mesh;source:T.BufferGeometry;copy:T.BufferGeometry;span:number}
 private end=v()
 private ray=v()
 private amount=-1
 bind(fingers:T.Object3D){
  const mesh=fingers.children.find((node):node is T.Mesh=>node instanceof T.Mesh&&!!node.geometry.attributes.uv)
  if(mesh&&mesh===this.patch?.mesh&&mesh.geometry===this.patch.copy)return
  this.release()
  if(!mesh)return
  const source=mesh.geometry,{position:pos,uv}=source.attributes,span=pos.count/4
  if(!Number.isInteger(span)||span<20)return
  // PortraitCut batches four equal sweeps with a shared longitudinal UV
  // convention. Refuse an unknown hand instead of guessing at a wrist.
  let n=0
  const point=v()
  this.end.setScalar(0)
  for(let j=0;j<4;j++){
   const a=j*span,b=a+span-1
   if(abs(uv.getY(a)-5.25)>.001||abs(uv.getY(b)-6.25)>.001)return
   if(j>0&&pos.getZ(b)<=pos.getZ(a-1))return
  }
  for(let i=0;i<span;i++)if(uv.getY(i)>6.249){
   this.end.add(point.fromBufferAttribute(pos,i));n++
  }
  if(!n)return
  this.end.divideScalar(n)
  const copy=source.clone()
  ;(copy.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage)
  mesh.geometry=copy
  this.patch={mesh,source,copy,span}
 }
 curl(q:number){
  const patch=this.patch
  if(!patch||q===this.amount)return
  const {source,copy,span}=patch
  const {position:p,uv}=source.attributes,out=copy.attributes.position
  for(let i=span;i<p.count;i++){
   const phase=uv.getY(i)-5.25,digit=Math.floor(i/span),w=q*(.85+digit*.052)
   let x=p.getX(i),y=p.getY(i)
   // Fold distal and middle pads before the knuckle; each proximal
   // transform therefore carries the already articulated distal link.
   for(let j=2;j>=0;j--){
    const u=j===2?.68:j===1?.39:.075
    const a=-w*(j===2?.48:j===1?.78:.84)*fade(phase,u-.075,u+.079)
    const c=cos(a),s=sin(a),ox=-.021*u,oy=-u*(digit===3?.048:.06)
    const tx=x-ox,ty=y-oy
    x=ox+c*tx-s*ty;y=oy+s*tx+c*ty
   }
   out.setXY(i,x,y)
  }
  out.needsUpdate=true;copy.computeVertexNormals();copy.computeBoundingSphere()
  this.amount=q
 }
 point(out:T.Vector3,extra:number){
  const mesh=this.patch?.mesh
  if(!mesh||mesh.geometry!==this.patch?.copy||!mesh.parent)return out.setScalar(NaN)
  for(let obj:T.Object3D|null=mesh;obj;obj=obj.parent)if(!obj.visible)return out.setScalar(NaN)
  mesh.updateWorldMatrix(true,false)
  return out.copy(this.end).applyMatrix4(mesh.matrixWorld)
   .addScaledVector(this.ray.copy(down).transformDirection(mesh.matrixWorld),extra)
 }
 release(){
  if(!this.patch)return
  const {mesh,source,copy}=this.patch
  if(mesh.geometry===copy)mesh.geometry=source
  copy.dispose();this.patch=undefined;this.amount=-1
 }
}

/** Render overlay between SkeletonAnimator and ClothSim, never a dialogue
 * controller. A stationary capsule stays at rules.seat. The visual feet
 * take two short steps back, plant and carry the body onto a real seat.
 * Furniture is owned by the room: centre seat + (-.81,0,.72), local
 * front -Z, yaw -.72, .55 x .45 m and the top at floor + .424 m. */
export class WardWhiteCandlesMotion{
 private joints:Joint[]=[]
 private sheets=new Map<T.Mesh,Sheet>()
 private readonly digit=new IndexGesture()
 private readonly chair:T.Vector3
 private readonly hip=v()
 private readonly bodyFrom=v()
 private readonly ankle=[v(),v()]
 private readonly shoe=[quat(),quat()]
 private readonly goal=v()
 private readonly pole=v()
 private readonly top=v()
 private readonly low=v()
 private readonly tmp=v()
 private readonly rot=quat()
 private readonly desired=quat()
 private readonly turn=quat()
 private readonly euler=new T.Euler()
 private readonly matrix=new T.Matrix4()
 private readonly back=new T.Matrix4()
 private playing=false
 private seconds=0
 private look=0
 private yawn=0
 private voice=0
 private power=0
 private blades=[false,false]
 constructor(private readonly hero:CharacterSculptor,private readonly rules:Pick<WardWhiteCandlesRules,'seat'>){
  this.chair=rules.seat.clone().add(v(-.81,0,.72))
  const b=hero.parts
  for(const node of [b.body,b.waist,b.chest,b.neck,b.head,b.pony,
   ...b.legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan]),
   ...b.arms.flatMap(l=>[l.arm,l.elbow,l.hand,l.fingers])]){
    this.joints.push({node,before:quat(),written:quat(),at:v(),last:v()})
  }
 }
 get active(){return this.playing}
 /** Actual distal pad and the centre of its light, both world-space.
  * A missing hand returns a non-finite point so the rules cannot fire. */
 fingertip(out=v()){return this.digit.point(out,0)}
 tip(out=v()){return this.digit.point(out,.042)}
 private restore(){
  if(!this.playing)return
  for(const j of this.joints){
   if(j.node.quaternion.equals(j.written))j.node.quaternion.copy(j.before)
   if(j.node.position.equals(j.last))j.node.position.copy(j.at)
  }
 }
 private finish(){
  const {head}=this.hero.parts
  head.updateMatrix()
  this.hero.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  this.hero.root.updateMatrixWorld(true)
 }
 private rotate(node:T.Object3D,x:number,y:number,z:number,k:number){
  node.quaternion.slerp(this.rot.setFromEuler(this.euler.set(x,y,z,'XYZ')),k)
 }
 private settle(u:number,k:number){
  const b=this.hero.parts,scale=this.hero.root.scale.y
  const floor=this.chair.y
  const bend=fade(u,.38,.98),turn=fade(u,.018,.67)
  // Capture the current animator frame, not the previous overlay. Blend
  // world-space ankle contacts first. On rising their order is reversed.
  b.body.getWorldPosition(this.bodyFrom)
  this.hip.copy(this.chair).addScaledVector(forward,.147)
  this.hip.y+=.559+clamp((1.10-scale)*.027,0,.0043)+clamp((.945-b.waist.scale.z)*.059,0,.005)
  for(const [i,l] of b.legs.entries()){
   const foot=this.ankle[i],f=i===0?fade(u,.032,.366):fade(u,.366,.70)
   l.foot.getWorldPosition(foot);l.foot.getWorldQuaternion(this.shoe[i])
   const end=this.goal.copy(this.hip).addScaledVector(forward,.454*scale).addScaledVector(across,.111*l.s*scale)
   end.y=floor+.067*scale
   foot.lerp(end,f)
   foot.y=max(foot.y,end.y)+.047*4*f*(1-f)
   this.shoe[i].slerp(facing,f)
  }
  b.body.quaternion.slerp(b.base.getWorldQuaternion(this.rot).invert().multiply(facing),turn)
  b.waist.quaternion.slerp(this.rot.identity(),turn)
  const q=fade(u,0,.051)
  const mid=this.tmp.lerpVectors(this.ankle[0],this.ankle[1],.5).addScaledVector(forward,-.454*scale*bend)
  mid.y=mix(this.bodyFrom.y,this.hip.y,bend)
  mid.lerp(this.bodyFrom,1-q)
  // During the turn even the shortest avatar must reach both heels.
  const local=b.base.getWorldQuaternion(this.turn).multiply(b.body.quaternion).multiply(b.waist.quaternion)
  // The waist has its own non-uniform build scale. The leg reach is
  // spherical in hip coordinates, not in world metres.
  const inverse=this.rot.copy(local).invert(),waist=b.waist.scale
  for(const [i,l] of b.legs.entries()){
   const a=this.ankle[i]
   const d=this.goal.subVectors(a,mid).applyQuaternion(inverse).divideScalar(scale).divide(waist).sub(l.leg.position)
   const roof=a.y+scale*waist.y*(sqrt(max(0,.88094**2-d.x*d.x-d.z*d.z))-l.leg.position.y)
   mid.y=min(mid.y,roof)
  }
  b.body.position.copy(b.base.worldToLocal(mid))
  b.waist.updateWorldMatrix(true,false)
  this.back.copy(b.waist.matrixWorld).invert()
  for(const [i,l] of b.legs.entries()){
   const delta=this.goal.copy(this.ankle[i]).applyMatrix4(this.back).sub(l.leg.position)
   const a=-l.knee.position.y,d=-l.foot.position.y
   const len=clamp(delta.length(),abs(a-d)+.002,a+d-.00001)
   const joint=(a*a-d*d+len*len)/(2*len)
   delta.normalize()
   const axis=this.pole.set(.041*l.s,0,-1)
   axis.addScaledVector(delta,-axis.dot(delta)).normalize()
   this.top.copy(delta).multiplyScalar(joint).addScaledVector(axis,sqrt(max(0,a*a-joint*joint)))
   this.low.copy(delta).multiplyScalar(len).sub(this.top)
   this.rot.setFromUnitVectors(down,this.top.normalize())
   this.desired.setFromUnitVectors(down,this.low.normalize())
   l.leg.quaternion.slerp(this.rot,q)
   l.knee.quaternion.slerp(this.rot.invert().multiply(this.desired),q)
   this.rot.copy(local).multiply(l.leg.quaternion).multiply(l.knee.quaternion)
   l.foot.quaternion.slerp(this.rot.invert().multiply(this.shoe[i]),q)
   const gather=fade(u,.18,.83)
   this.rotate(l.fan,1.44,.02*l.s,.26*l.s,gather)
   l.fan.position.y+=gather*(.021+max(0,scale-.94)*.105)
  }
  this.power=k
 }
 private lap(i:number,amount:number){
  if(amount<=0)return
  const b=this.hero.parts,{arm,elbow,hand,fingers,s}=b.arms[i]
  b.chest.updateWorldMatrix(true,false)
  const knee=b.legs[i].knee.getWorldPosition(this.goal)
  knee.addScaledVector(forward,-.109*this.hero.root.scale.y)
  knee.y+=.187
  const axis=b.chest.worldToLocal(knee).sub(arm.position)
  const a=-elbow.position.y,d=-hand.position.y
  const length=clamp(axis.length(),abs(a-d)+.001,a+d-.0004)
  const span=(length*length+a*a-d*d)/(2*length)
  axis.normalize()
  const pole=this.pole.set(.68*s,-.91,.49)
  pole.addScaledVector(axis,-axis.dot(pole)).normalize()
  this.top.copy(axis).multiplyScalar(span).addScaledVector(pole,sqrt(max(0,a*a-span*span)))
  this.low.copy(axis).multiplyScalar(length).sub(this.top)
  this.rot.setFromUnitVectors(down,this.top.normalize())
  this.desired.setFromUnitVectors(down,this.low.normalize())
  arm.quaternion.slerp(this.rot,amount)
  elbow.quaternion.slerp(this.rot.invert().multiply(this.desired),amount)
  const relative=b.chest.getWorldQuaternion(this.turn).invert().multiply(palms[i])
  hand.quaternion.slerp(this.desired.invert().multiply(relative),amount)
  fingers.quaternion.slerp(this.rot.identity(),amount)
 }
 private gesture(step:CandleStep,t:number,u:number,k:number){
  const b=this.hero.parts
  const shift=sin(Math.PI*fade(u,.26,.94))
  const show=step==='kindle'?fade(t,0,.91):step==='recognised'||step==='doubt'||step==='aim'?1:
   step==='flight'?1-.62*fade(t,.17,1):step==='ash'?.38*(1-fade(t,0,.92)):0
  const flick=step==='flight'?bell(t,0,.22,.25,.92):0
  const nod=sin(Math.PI*t)**2
  const speak=speech.has(step)?nod:0
  this.yawn=step==='warning'?bell(t,.006,.115,.16,.31):0
  this.voice=min(1,this.yawn*.95+speak*(.11+.29*sin(20.3*t)**2))
  const listen=step==='recognised'||step==='accuse'||step==='pressed'?.22:
   step==='doubt'||step==='laugh'?-.04:step==='request'?-.33:step==='uneasy'?.165:0
  this.look=listen*nod
  const lift=.05*speak+.009*sin(2.1*this.seconds)*(1-show)
  this.rotate(b.chest,-.025-.254*shift-lift+.025*show-.086*flick,.22*this.look,-.014*show,k)
  this.rotate(b.neck,.111*shift+.038*speak+.14*this.yawn,this.look*.28,.006,k)
  this.rotate(b.head,.119*shift-.058*speak+.16*this.yawn-.053*flick,
   this.look*.50+.055*show,-.023*speak,k)
  this.rotate(b.pony,-.074-.092*shift,-.11*this.look,.054*flick,k)
  for(const l of b.arms){
   const s=l.s,h=s>0?show:0,z=s>0?flick:0
   this.rotate(l.arm,mix(.19+.28*shift,.75,h)+.24*z,-.076*s*(1-h),s*mix(.116+.015*speak,.10,h),k)
   this.rotate(l.elbow,mix(1.41-.30*shift,1.74,h)-.22*z,-.14*s*(1-h),.045*s*(1-h),k)
   this.rotate(l.hand,mix(-.33,.36,h)-.66*z,-.056*s*(1-h),-.35*s*(1-h),k)
   this.rotate(l.fingers,0,0,-.32*s*(1-h),k)
  }
  const rested=fade(u,.52,.96)
  this.lap(0,rested)
  this.lap(1,rested*(1-fade(show,0,.88)))
  this.digit.curl(show)
 }
 pose(p:Player,step:CandleStep,q:number,seated:number,dt:number,lookUp=0){
  const {position:a}=p,b=this.hero.parts,at=this.rules.seat
  if(!seatedSteps.has(step)||p.mode!=='ground'||!Number.isFinite(q+seated+dt+a.x+a.y+a.z)||
     abs(a.y-at.y)>.07||Math.hypot(a.x-at.x,a.z-at.z)>.381||dt<0||seated<=0){
   this.cancel();return false
  }
  this.restore()
  for(const j of this.joints){j.before.copy(j.node.quaternion);j.at.copy(j.node.position)}
  if(!this.playing){this.blades[0]=b.sword.visible;this.blades[1]=b.sky.visible}
  this.playing=true
  this.seconds+=min(.1,dt)
  b.sword.visible=b.sky.visible=false
  this.digit.bind(b.arms[1].fingers)
  const t=clamp(q,0,1),s=clamp(seated,0,1)
  const u=step==='sit'||step==='rise'?mix(step==='sit'?t:1-t,s,.20):s
  const k=fade(u,0,.52)
  this.hero.root.updateMatrixWorld(true)
  this.settle(u,k)
  this.gesture(step,t,u,k)
  if(step==='rise'&&Number.isFinite(lookUp)&&lookUp>0){
   const lift=fade(clamp(lookUp,0,1),.27,.94);
   this.rotate(b.neck,.14*lift,0,0,.88*lift);
   this.rotate(b.head,.34*lift,-.058*lift,0,.96*lift);
  }
  this.finish()
  for(const j of this.joints){j.written.copy(j.node.quaternion);j.last.copy(j.node.position)}
  return true
 }
 /** Project only the rendered belt and robe around the wooden seat. The
  * Verlet state, rest strips and subsequent walking frames stay intact. */
 afterCloth(){
  if(!this.playing)return
  this.hero.setEyeLead(-this.look*.59,-.035*this.power)
  this.hero.setVocalPose(this.voice)
  if(this.yawn>0)this.hero.setLidClosure(this.yawn*.62)
  for(const mesh of this.hero.parts.base.children){
   if(!(mesh instanceof T.Mesh)||!/^织物 · (belt|robe)$/.test(mesh.name))continue
   const p=mesh.geometry.attributes.position as T.BufferAttribute
   if(!(p instanceof T.BufferAttribute))continue
   let saved=this.sheets.get(mesh)
   if(!saved||saved.attribute!==p){
    saved={attribute:p,rest:new Float32Array(p.array.length),version:-1}
    this.sheets.set(mesh,saved)
   }
   if(saved.version===p.version)continue
   saved.rest.set(p.array)
   mesh.updateWorldMatrix(true,false)
   this.matrix.makeRotationY(yaw)
   this.matrix.setPosition(this.tmp.copy(this.chair).negate().applyMatrix4(this.matrix))
   this.matrix.multiply(mesh.matrixWorld)
   this.back.copy(this.matrix).invert()
   let changed=false
   for(let i=0;i<p.count;i++){
    const z=this.tmp.fromBufferAttribute(p,i).applyMatrix4(this.matrix)
    if(z.y>.54||abs(z.x)>.34||z.z<-.33||z.z>.37)continue
    const belt=mesh.name.endsWith('belt')
    const w=this.power*(1-fade(z.y,.426,.54))
    if(belt)z.x+=(z.x<0?-1:1)*max(0,.292-abs(z.x))*w
    else z.z+=max(0,.265-z.z)*w
    z.applyMatrix4(this.back);p.setXYZ(i,z.x,z.y,z.z);changed=true
   }
   if(changed){p.needsUpdate=true;mesh.geometry.computeVertexNormals()}
   saved.version=p.version
  }
 }
 cancel(){
  if(!this.playing)return
  this.restore()
  const b=this.hero.parts
  this.digit.release()
  for(const [mesh,{attribute,rest,version}] of this.sheets){
   if(attribute!==mesh.geometry.attributes.position||attribute.version!==version)continue
   attribute.array.set(rest);attribute.needsUpdate=true;mesh.geometry.computeVertexNormals()
  }
  this.sheets.clear()
  if(!b.sword.visible)b.sword.visible=this.blades[0]
  if(!b.sky.visible)b.sky.visible=this.blades[1]
  this.hero.setEyeLead(0,0);this.hero.setVocalPose();this.hero.setLidClosure()
  this.playing=false;this.seconds=this.power=this.yawn=this.voice=this.look=0
  this.finish()
 }
}
