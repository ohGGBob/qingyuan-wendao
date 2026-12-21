import {Quaternion,Ray,Vector3 as V,type Object3D,type PerspectiveCamera,type Scene} from 'three'
import type {Collider,Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {GreenVialCore,type VialFault,type VialHand,type VialPhase} from './GreenVialCore'
import {GreenVialVisual} from './GreenVialVisual'

type Arm={s:number;arm:Object3D;elbow:Object3D;hand:Object3D;fingers:Object3D}
type Field={colliders:Collider[];terrain?:(x:number,z:number)=>number}
const fault:Record<VialFault,string>={
 spent:'站稳再试',blocked:'中间有遮挡，换个位置',
 left:'镜头稍向左',right:'镜头稍向右',screen:'让练影与瓶位回到画面',close:'退开几步',far:'再走近些',
 offset:'瓶口偏离练影',miss:'霞光未触影',lip:'练影未过瓶口',withdrawn:'已收势'
}
const focused=()=>typeof document==='undefined'||!document.hidden&&document.hasFocus()
const ease=(v:number)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
const DOWN=new V(0,-1,0)

export class GreenVialTrial{
 readonly rules:GreenVialCore
 readonly visual:GreenVialVisual
 readonly hand:VialHand={at:new V(),sleeve:new V(),yaw:0,able:false,inFrame:v=>this.inFrame(v)}
 private readonly ray=new Ray()
 private readonly delta=new V()
 private readonly at=new V()
 private readonly ndc=new V()
 private readonly orientation=new Quaternion()
 private readonly localArm=new Quaternion()
 private readonly localElbow=new Quaternion()
 private readonly palm=new Quaternion()
 private readonly bones:{bone:Object3D;before:Quaternion}[]
 private holding=false
 round=0
 private hintPhase:VialPhase='idle'
 private hint=''
 private remaining=0

 constructor(scene:Scene,private world:Field,entry:V,private limb:Arm,
   private camera:PerspectiveCamera|null,private sound:(key:string,v:number)=>void,
   reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){
  const {arm,elbow,hand,fingers}=limb
  this.bones=[arm,elbow,hand,fingers].map(bone=>({bone,before:new Quaternion()}))
  this.rules=new GreenVialCore(entry,(a,b)=>this.clear(a,b))
  this.visual=new GreenVialVisual(reduced);scene.add(this.visual.root)
 }
 private clear(a:V,b:V){
  const len=this.delta.subVectors(b,a).length()
  if(!Number.isFinite(len))return false
  if(len>.00001)this.ray.set(a,this.delta.divideScalar(len))
  for(const {box} of this.world.colliders){
   if(box.isEmpty()||box.min.x>Math.max(a.x,b.x)||box.max.x<Math.min(a.x,b.x)||
      box.min.z>Math.max(a.z,b.z)||box.max.z<Math.min(a.z,b.z))continue
   if(box.containsPoint(a)||box.containsPoint(b))return false
   if(len>.00001&&this.ray.intersectBox(box,this.at)&&this.at.distanceTo(a)<=len)return false
  }
  if(this.world.terrain){
   const samples=Math.max(1,Math.ceil(len/.31))
   for(let i=0;i<=samples;i++){
    this.at.lerpVectors(a,b,i/samples)
    if(this.at.y<=this.world.terrain(this.at.x,this.at.z)+.008)return false
   }
  }
  return true
 }
 private inFrame(v:V){
  const c=this.camera;if(!c)return true
  const p=this.ndc.subVectors(v,c.position).applyQuaternion(this.orientation.copy(c.quaternion).invert())
  if(p.z>=0)return false
  p.applyMatrix4(c.projectionMatrix)
  return Math.abs(p.x)<.945&&Math.abs(p.y)<.92&&Math.abs(p.z)<1&&this.clear(c.position,v)
 }
 private sample(p:Player,yaw:number){
  const h=this.hand;h.at.copy(p.position);h.yaw=yaw
  h.able=p.mode==='ground'&&p.health>0&&p.qi>0
  this.limb.hand.localToWorld(h.sleeve.set(-.018,-.03,-.018))
 }
 // After SkeletonAnimator and before ClothSim. Only one sleeve, no player
 // transform or gameplay state. A pause restores the saved pose immediately.
 applyPose(){
  const n=this.rules
  this.holding=false
  if(!n.showBottle)return
  const flick=n.phase==='rising',point=n.phase==='turning',take=n.phase==='returning'
  const t=n.age
  const grip=flick?ease(t/.15)*(1-ease((t-.24)/.41)):point?ease(t/.14)*(1-ease((t-.28)/.48)):take?ease(t/.22)*(1-ease((t-.42)/.33)):0
  if(grip<=0)return
  for(const saved of this.bones)saved.before.copy(saved.bone.quaternion)
  this.holding=true
  const {arm,elbow,hand,fingers,s}=this.limb,v=this.delta
  const tip=point?.23:0
  this.localArm.setFromUnitVectors(DOWN,v.set(s*(point?.04:.176),-.14+tip*.46,-.38).normalize())
  this.localElbow.setFromUnitVectors(DOWN,v.set(s*(flick?.22:-.082),.15+tip*.5,-.47).normalize())
  this.palm.setFromUnitVectors(DOWN,v.set(-s*.14,.29+tip,-.85).normalize())
  arm.quaternion.slerp(this.localArm,grip)
  hand.quaternion.slerp(this.palm.premultiply(this.orientation.copy(this.localElbow).invert()),grip)
  elbow.quaternion.slerp(this.localElbow.premultiply(this.localArm.invert()),grip)
  fingers.rotation.z-=s*.11*grip
 }
 private reason(k:'Q'|'K'){
  const n=this.rules
  if(!n.active)return '先按 F 摆练影'
  if(n.free)return k==='Q'?'自由影不出瓶 · F 换靶':'未受制，不可收 · F 换靶'
  if(n.phase==='bound'&&k==='K')return '先按 Q 出瓶'
  if(n.phase==='rising'&&k==='K')return '瓶未到顶，等它停稳'
  if(n.phase==='inside'&&k==='Q'&&!n.recallable)return '练影已入瓶，待瓶转正'
  const why=n.reason(this.hand,k)
  if(why==='free'||why==='wait')return k==='Q'?n.phase==='returning'?'绿瓶正在归袖':'本轮已出瓶':'本轮已点瓶'
  return why?fault[why]:undefined
 }
 get controls():PracticeControls{
  const n=this.rules
  return {
   F:{name:n.phase==='idle'?'摆影':n.free?'换靶':n.active?'中止':'重演'},
   Q:{name:n.phase==='inside'||n.phase==='returning'?'收瓶':'出瓶',reason:this.reason('Q')},
   K:{name:'点瓶',reason:this.reason('K')},
  }
 }
 get promptKey():'F'|'Q'|'K'|null{
  const n=this.rules
  if(!n.active||n.free)return 'F'
  if((n.phase==='bound'||n.recallable)&&!this.reason('Q'))return 'Q'
  if(n.phase==='overhead'&&!this.reason('K'))return 'K'
  return null
 }
 get cue():string{
  const n=this.rules
  if(this.remaining>0&&n.phase===this.hintPhase)return this.hint
  switch(n.phase){
   case 'idle':return 'F 摆自由练影 · 先试 Q 和 K'
   case 'free':return '自由影不收 · F 换已制练影'
   case 'bound':return this.reason('Q')??'换好已制练影 · Q 出瓶'
   case 'rising':return '绿瓶离袖，等它飞到影上方'
   case 'overhead':return this.reason('K')??'绿瓶停稳 · K 轻点瓶身'
   case 'turning':return '瓶口倒转 · 留意白光'
   case 'stream':return '白霞正向下探'
   case 'lifting':return '白霞已触影 · 看它回卷'
   case 'inside':return n.recallable?(this.reason('Q')??'练影已入瓶 · Q 收瓶'):'练影已入瓶 · 稍后收瓶'
   case 'returning':return '练影已入瓶，绿瓶归袖中'
   case 'returned':return '练影已入瓶，绿瓶已收 · F 重演'
   case 'stopped':return (n.fault?fault[n.fault]:'已中止')+' · F 重演'
  }
 }
 operate(k:string,p:Player,yaw:number){
  if(!focused()){this.pause();return false}
  this.sample(p,yaw);this.remaining=0
  const n=this.rules
  if(k==='F'){
   this.round++;this.releasePose();n.toggle();this.visual.update(n,this.hand,0)
   this.sound(n.free?'lock':n.bound?'censer-wake':'ward-wax-flick',.26);return true
  }
  if(k!=='Q'&&k!=='K')return false
  const why=this.reason(k)
  if(why){
   this.hintPhase=n.phase;this.hint=why;this.remaining=.72;return false
  }
  const ok=k==='Q'?n.q(this.hand):n.point(this.hand)
  if(ok){this.sound(k==='K'?'ring-stone':'ward-wax-flick',.38);this.visual.update(n,this.hand,0)}
  return ok
 }
 tick(dt:number,p:Player,yaw:number){
  if(!focused()){this.pause();return}
  if(!Number.isFinite(dt)||dt<=0)return
  this.sample(p,yaw);this.remaining=Math.max(0,this.remaining-dt)
  const n=this.rules,before=n.phase,could=n.recallable
  n.tick(dt,this.hand)
  if(n.phase!==before||could!==n.recallable)this.remaining=0
  if(before!==n.phase){
   if(n.phase==='overhead')this.sound('lock',.42)
   if(n.phase==='stream')this.sound('soar',.19)
   if(n.phase==='lifting')this.sound('censer-ebb',.40)
   if(n.phase==='inside')this.sound('ring-stone',.50)
   if(n.phase==='returned')this.sound('ward-wax-flick',.22)
  }
  if(!n.active&&this.holding)this.releasePose()
  this.visual.update(n,this.hand,dt)
 }
 private releasePose(){
  if(this.holding)for(const saved of this.bones)saved.bone.quaternion.copy(saved.before)
  this.holding=false
 }
 pause(){
  if(this.rules.phase!=='idle')this.round++
  this.rules.reset();this.remaining=0;this.hint='';this.visual.hide();this.releasePose()
 }
 dispose(){this.pause();this.visual.dispose()}
}
