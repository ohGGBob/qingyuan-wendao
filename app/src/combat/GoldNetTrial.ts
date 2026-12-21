import {Quaternion,Ray,Vector3 as V,type Object3D,type PerspectiveCamera,type Scene} from 'three'
import type {Collider,Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {GoldNetCore,type NetFault,type NetHands,type NetPhase} from './GoldNetCore'
import {GoldNetVisual} from './GoldNetVisual'

type Arm={s:number;arm:Object3D;elbow:Object3D;hand:Object3D;fingers:Object3D}
type Field={colliders:Collider[];terrain?:(x:number,z:number)=>number}
const fault:Record<NetFault,string>={
 spent:'双掌断了力，站稳后重试',blocked:'中间有遮挡，换个位置',away:'回到金网正面',unready:'先看剑压触网',
 left:'镜头稍向左',right:'镜头稍向右',screen:'让目标回到画面中',close:'退开几步',far:'再走近些',
 late:'错过补持，金网已散', 'wrong-face':'剑锋未落在同一网结', 'no-contact':'剑锋擦空，金网未破',
 'no-path':'未能验证网外现身',withdrawn:'已收势'
}
const focused=()=>typeof document==='undefined'||!document.hidden&&document.hasFocus()
const ease=(v:number)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
const DOWN=new V(0,-1,0)

export class GoldNetTrial{
 readonly rules:GoldNetCore
 readonly visual:GoldNetVisual
 readonly hands:NetHands={at:new V(),left:new V(),right:new V(),yaw:0,able:false,inFrame:v=>this.inFrame(v)}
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
 private hintPhase:NetPhase='idle'
 private hint=''
 private remaining=0

 constructor(scene:Scene,private world:Field,entry:V,private arms:readonly Arm[],
   private camera:PerspectiveCamera|null,private sound:(key:string,v:number)=>void,
   reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){
  this.bones=arms.flatMap(({arm,elbow,hand,fingers})=>[arm,elbow,hand,fingers]).map(bone=>({bone,before:new Quaternion()}))
  this.rules=new GoldNetCore(entry,(a,b)=>this.clear(a,b))
  this.visual=new GoldNetVisual(reduced);scene.add(this.visual.root)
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
  const h=this.hands;h.at.copy(p.position);h.yaw=yaw
  h.able=p.mode==='ground'&&p.health>0&&p.qi>0
  this.arms[0].hand.localToWorld(h.left.set(.018,-.063,-.009))
  this.arms[1].hand.localToWorld(h.right.set(-.018,-.063,-.009))
 }
 // Local post-pose layer only, after the animator and before the cloth pass.
 // The two wrists gather, fan open and brace. No body/camera/player transform,
 // no stretching the rig, and no spawned projectiles from the chest.
 applyPose(){
  const n=this.rules
  this.holding=false
  if(!n.active||n.phase==='marked')return
  for(const saved of this.bones)saved.before.copy(saved.bone.quaternion)
  this.holding=true
  const k=n.phase==='fall'?ease(n.age/.108):1
  const flare=n.phase==='fall'?ease((n.age-.085)/.263):1
  const strain=n.phase==='feed'?Math.sin(Math.PI*Math.min(1,n.age/.18)):n.shock*.48
  const open=flare*(.89+.11*strain)
  for(const {arm,elbow,hand,fingers,s} of this.arms){
   const v=this.delta
   this.localArm.setFromUnitVectors(DOWN,v.set(s*(.055+.12*open),-.238+.108*open,-.193-.047*open).normalize())
   this.localElbow.setFromUnitVectors(DOWN,v.set(s*(-.64+.87*open),.42+.13*open+.12*strain,-.475-.43*open).normalize())
   this.palm.setFromUnitVectors(DOWN,v.set(s*(.14-.21*open),.5+.21*open,-.71).normalize())
   arm.quaternion.slerp(this.localArm,k)
   hand.quaternion.slerp(this.palm.premultiply(this.orientation.copy(this.localElbow).invert()),k)
   elbow.quaternion.slerp(this.localElbow.premultiply(this.localArm.invert()),k)
   fingers.rotation.z-=s*.09*k
  }
 }
 private reason(key:'Q'|'X'){
  const n=this.rules
  if(n.phase==='idle'||!n.active)return '先按 F 唤出练影'
  if(key==='Q'&&n.phase!=='marked')return '本轮已出网'
  if(key==='X'){
   if(n.phase==='marked')return '先按 Q 落网'
   if(n.reinforced||n.phase==='feed')return '本轮已补过金弧'
  }
  const why=n.reason(this.hands,key)
  return why?fault[why]:undefined
 }
 get controls():PracticeControls{
  const n=this.rules
  return {
   F:{name:n.phase==='idle'?'唤影':n.phase==='marked'?'收影':n.active?'收网':'重演'},
   Q:{name:'落网',reason:this.reason('Q')},
   X:{name:'加持',reason:this.reason('X')},
  }
 }
 get promptKey():'F'|'Q'|'X'|null{
  const n=this.rules
  if(!n.active)return 'F'
  if(n.phase==='marked'&&!this.reason('Q'))return 'Q'
  if(n.phase==='shaken'&&!this.reason('X'))return 'X'
  return null
 }
 get cue():string{
  const n=this.rules
  if(this.remaining>0&&n.phase===this.hintPhase)return this.hint
  switch(n.phase){
   case 'idle':return 'F 唤影 · 近身落网，等剑压先到'
   case 'marked':return this.reason('Q')??'对准微光 · Q 双掌落网'
   case 'fall':return '双掌扬网 · 留意网下'
   case 'rising':return '蓝影吐剑 · 等金网震动'
   case 'wave':return '剑压袭来，尚未触网'
   case 'shaken':return (this.reason('X')??'剑压震网 · X 加持')+' · '+(Math.ceil(n.elapsedWindow*10)/10).toFixed(1)+' 秒'
   case 'feed':return '双掌金弧正送向网结'
   case 'strike':case 'recoil':return n.contacts?'蓝剑连斩 · 同一网结 '+n.contacts+'/3':'金弧已粗 · 看剑锋落在何处'
   case 'gap':return '只裂一隙 · 看蓝影掐诀'
   case 'blink':return '蓝影原地消失 · 留意网外'
   case 'outside':return n.receipt+' · F 重演'
   case 'stopped':return (n.fault?fault[n.fault]:'已收势')+' · F 重演'
  }
 }
 operate(key:string,p:Player,yaw:number){
  if(!focused()){this.pause();return false}
  this.sample(p,yaw);this.remaining=0
  const n=this.rules
  if(key==='F'){
   this.round++;this.releasePose();n.toggle();this.visual.update(n,this.hands,0)
   this.sound(n.active?'lock':'ward-wax-flick',.24);return true
  }
  if(key!=='Q'&&key!=='X')return false
  const why=this.reason(key)
  if(why){
   this.hintPhase=n.phase;this.hint=why;this.remaining=.52
   return false
  }
  const ok=key==='Q'?n.cast(this.hands):n.feed(this.hands)
  if(ok){this.sound(key==='Q'?'thunder':'lightning',key==='Q'?.30:.48);this.visual.update(n,this.hands,0)}
  return ok
 }
 tick(dt:number,p:Player,yaw:number){
  if(!focused()){this.pause();return}
  if(!Number.isFinite(dt)||dt<=0)return
  this.sample(p,yaw);this.remaining=Math.max(0,this.remaining-dt)
  const n=this.rules,before=n.phase,hits=n.contacts
  n.tick(dt,this.hands)
  if(n.phase!==before)this.remaining=0
  if(n.phase==='shaken'&&before!==n.phase)this.sound('land',.39)
  if(n.contacts>hits)this.sound('parry',.19+.12*n.contacts)
  if(n.phase==='blink'&&before!==n.phase)this.sound('dash',.38)
  if(n.phase==='outside'&&before!==n.phase)this.sound('soar',.27)
  if(!n.active&&this.holding)this.releasePose()
  this.visual.update(n,this.hands,dt)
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
