import {
 BoxGeometry,Group,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,Quaternion,Ray,Vector3,
 type Object3D,type PerspectiveCamera
} from 'three'
import type {Player} from '../types'
import type {PracticeControls} from './PracticeControl'
import {makeTrialFigure,seeing} from './LowArts'

type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type View={readonly yaw:number;readonly pitch:number;readonly camera:PerspectiveCamera}
type Mode='idle'|'contest'|'dazed'|'done'
type Weapon={
 cold:Mesh<OctahedronGeometry,MeshStandardMaterial>;warm:Mesh<OctahedronGeometry,MeshStandardMaterial>
 stub:Mesh;tip:Mesh;thread:Mesh<BoxGeometry,MeshBasicMaterial>;trail:Mesh;broken:boolean
 initial:Vector3;aim:Vector3;last:Vector3;delta:Vector3;contact:Vector3;splitAt:number
}
const {sin,cos,min,max,atan2,abs,PI}=Math
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const cap=(t:number)=>min(1,max(0,t))
const ease=(x:number)=>{const t=cap(x);return t*t*(3-2*t)}
const steel=(color:number,emissive:number)=>new MeshStandardMaterial({color,emissive,emissiveIntensity:.75,metalness:.46,roughness:.34})
const silver=()=>steel(0x266596,0x4ec8ff),gold=()=>steel(0xb18735,0xffbf36)
const box=(color:number,x:number,y:number,z:number,opacity=1)=>{
 const m=new Mesh(new BoxGeometry(1,1,1),new MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,toneMapped:false}))
 m.scale.set(x,y,z);return m
}
function sword(cold:boolean){
 const blade=new Mesh(new OctahedronGeometry(1,0),cold?silver():gold())
 blade.scale.set(.074,.48,.048)
 const guard=box(cold?0x336091:0xac6c24,4.2,.11,1.7),grip=box(0x243042,.83,.43,1)
 guard.position.y=-.81;grip.position.y=-1.05
 blade.add(grip,guard)
 return blade
}
function link(mesh:Mesh,a:Vector3,b:Vector3){
 mesh.position.copy(a).lerp(b,.5)
 mesh.scale.z=a.distanceTo(b)
 if(mesh.scale.z>.0001)mesh.lookAt(b)
}
// Rehearsal tuning, not chapter numbers, power levels or damage multipliers.
const WINDOW=.94, RECOVER=1.77, DIM=.112, LEAD=.28, FLIGHT=.256, TOUCH=.104
const STEP=WINDOW-DIM-LEAD
/** Ch.1101: disorient one controller; only the independently urged swords
 * cut a fraction of the ice swords. The ch.1105 incident is not this drill. */
export class DisorderTrial{
 readonly root=new Group()
 readonly partner:Group
 readonly pieces:Weapon[]=[]
 readonly marker=new Group()
 readonly ticks:Mesh[]=[]
 readonly flare=new Group()
 private readonly reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 private mode:Mode='idle'
 private time=0
 private cycle=0
 private lapse=-10
 private next=0
 private launched=-10
 private pausedSince=0
 private reply=false
 private returning=-10
 private counters=0
 private effect=0
 private reason=''
 private missed=''
 private low=false
 private lastFlash=-10
 private readonly eye=v()
 private readonly head=v()
 private readonly point=v()
 private readonly rest=v()
 private readonly aimDelta=v()
 private readonly relative=v()
 private readonly inverse=new Quaternion()
 private readonly ray=new Ray()
 constructor(scene:Object3D,private field:Field,private entry:Vector3,_notice:(s:string)=>void,
             private sound:(s:string,n?:number)=>void,private readonly view?:View){
  scene.add(this.root)
  this.partner=makeTrialFigure(0xe9e5dc)
  this.partner.position.copy(entry).add(v(0,0,-7.77))
  this.partner.position.y=field.ground(this.partner.position.x,this.partner.position.z,entry.y+.8)
  this.root.add(this.partner,this.marker,this.flare)
  for(let i=0;i<3;i++){
   const cold=sword(true),warm=sword(false)
   const stub=new Mesh(new OctahedronGeometry(1,0),silver()),tip=new Mesh(new OctahedronGeometry(1,0),silver())
   stub.scale.set(.066,.21,.05);tip.scale.set(.06,.24,.045)
   const thread=box(0x8ed9ff,.025,.025,1,.64),trail=box(0xffd976,.048,.048,1,.68)
   this.root.add(cold,warm,stub,tip,thread,trail)
   this.pieces.push({cold,warm,stub,tip,thread,trail,broken:false,initial:v(),aim:v(),last:v(),delta:v(),contact:v(),splitAt:-10})
  }
  const tile=new Mesh(new BoxGeometry(.82,.055,.65),new MeshStandardMaterial({color:0x58686b,metalness:.22,roughness:.59}))
  tile.position.copy(this.partner.position).add(v(0,.027,-.38));tile.receiveShadow=true;this.root.add(tile)
  // World-space marks above the controller: depth-tested, never a HUD hit-test.
  this.marker.position.copy(this.partner.position);this.marker.position.y+=2.24
  const base=box(0x102736,1.76,.298,.028)
  base.material.fog=false
  this.marker.add(base)
  for(let i=0;i<6;i++){
   const mark=box(0xffd35a,.225,.185,.04)
   mark.material.fog=false;mark.position.set((i-2.5)*.275,0,.026);this.ticks.push(mark);this.marker.add(mark)
   const glint=box(i%2?0x9eefff:0xffe7a1,.038,.23,.034)
   glint.rotation.z=i*PI/3;this.flare.add(glint)
  }
  this.clear()
 }
 get state(){return this.mode}
 get dim(){return this.mode==='dazed'}
 get cracks(){return this.counters}
 get weakness(){return this.effect}
 get complete(){return this.mode==='done'&&this.counters>0}
 private get wait(){return max(0,this.next-this.time)}
 private get reserve(){return this.lapse-this.time-LEAD}
 private get winding(){return this.dim&&this.time-this.pausedSince<DIM}
 private get ready(){return this.dim&&!this.winding&&!this.missed&&!this.reply&&!this.counters&&this.reserve>0&&!this.reason}
 private get castReason(){
  if(this.mode==='idle')return '先起剑相持'
  if(this.complete)return '按 F 再练'
  if(this.dim)return '已扰乱神念，不可叠加'
  if(this.wait>0)return '回气 '+(Math.ceil(this.wait*10)/10).toFixed(1)+' 秒'
  if(this.low)return '灵力不足，需 10 点'
  return this.reason||undefined
 }
 private get followReason(){
  if(this.mode==='idle')return '先起剑相持'
  if(this.complete)return '按 F 再练'
  if(!this.dim)return '先用失神刺'
  if(this.counters)return '已折剑'
  if(this.reply)return '已出剑，保持对准'
  if(this.missed)return this.missed
  if(this.winding)return '稍候，等冰剑暗下'
  if(this.reserve<=0)return '来不及碰剑，等下一次'
  return this.reason||undefined
 }
 get controls():PracticeControls{
  return {
   F:{name:this.complete?'再练':this.mode==='idle'?'起剑':'相持中',reason:this.complete||this.mode==='idle'?undefined:'已在相持'},
   K:{name:'失神刺',reason:this.castReason},
   X:{name:'催剑',reason:this.followReason}
  }
 }
 get cue(){
  if(this.complete)return '折一留二 · 再练，或 F8 返回'
  if(this.mode==='idle')return '请白衣陪练起剑相持'
  if(this.counters)return '金光碰剑 · 仅断一柄'
  if(this.dim){
   if(this.ready)return '绕斩 · 余 '+(Math.ceil(this.reserve*10)/10).toFixed(1)+' 秒'
   return this.followReason
  }
  if(this.wait>0)return (this.missed||'冰剑复明')+' · '+this.castReason
  return this.castReason||'对准白衣人 · 失神刺'
 }
 get promptKey(){
  if(this.complete||this.mode==='idle')return 'F'
  if(this.ready)return 'X'
  return this.castReason?null:'K'
 }
 begin(){
  if(this.complete){const next=this.next;this.clear();this.next=next}
  if(this.mode!=='idle')return false
  this.mode='contest';this.sound('censer-wake',.22)
  this.pose()
  return true
 }
 private sight(p:Player,yaw:number){
  if(p.mode!=='ground'||p.health<=0)return '落地后对准白衣人'
  const eye=this.eye.copy(p.position),head=this.head.copy(this.partner.position)
  eye.y+=1.39;head.y+=1.46
  const dx=head.x-eye.x,dz=head.z-eye.z,d=Math.hypot(dx,dz)
  if(eye.distanceToSquared(head)>=10.8**2)return '走近白衣人再出手'
  if(d<1.2)return '退开两步看清白衣人'
  const angle=atan2(dx,-dz)-yaw,gap=atan2(sin(angle),cos(angle))
  // Over-shoulder camera: allow the player-facing line and the optical center.
  if(abs(gap)>.21)return gap>0?'向右转，对准白衣人':'向左转，对准白衣人'
  if(this.view){
   const {camera,pitch}=this.view
   const vertical=atan2(head.y-eye.y,d)-pitch
   if(abs(vertical)>.32)return vertical>0?'抬高视线，对准白衣人':'压低视线，对准白衣人'
   // Camera matrices need not have rendered yet; use the actual camera pose.
   const ndc=this.point.copy(head).sub(camera.position).applyQuaternion(this.inverse.copy(camera.quaternion).invert())
   if(ndc.z>=0)return '转回白衣人正面'
   ndc.applyMatrix4(camera.projectionMatrix)
   if(abs(ndc.x)>.96||abs(ndc.y)>.96||abs(ndc.z)>1)return '让白衣人回到画面中'
   if(!seeing(camera.position,head,this.field))return '视线受阻，侧移看清白衣人'
  }
  return seeing(eye,head,this.field)?'':'前有遮挡，换个位置'
 }
 cast(p:Player,yaw:number){
  this.reason=this.sight(p,yaw);this.low=p.qi<10
  if(this.castReason)return false
  p.qi-=10;this.lapse=this.time+WINDOW;this.next=this.time+RECOVER;this.pausedSince=this.time
  this.mode='dazed';this.reply=false;this.missed='';this.effect=0
  this.sound('paper-pierce',.21)
  return true
 }
 follow(p:Player,yaw:number){
  this.reason=this.sight(p,yaw)
  if(!this.ready)return false
  this.reply=true;this.launched=this.time
  for(const [i,o] of this.pieces.entries()){
   // Freeze three distinct paths ONCE. The middle sword goes for the
   // opening; flankers wheel around the outside. No lerp to a live target.
   o.initial.copy(o.warm.position);o.delta.copy(o.initial).sub(o.cold.position)
   o.aim.copy(o.cold.position)
   if(i===0)o.aim.x-=.51
   if(i===2)o.aim.y+=.6
   o.aim.y-=(1-this.effect)*.36 // remaining drop, not a live target correction
  }
  this.sound('slash2',.21)
  return true
 }
 clear(){
  this.mode='idle';this.reply=false;this.effect=0;this.counters=0;this.next=0
  this.reason=this.missed='';this.low=false;this.lastFlash=this.returning=this.lapse=-10
  this.marker.visible=this.flare.visible=false
  this.partner.rotation.set(0,0,0)
  for(const o of this.pieces){
   o.broken=false;o.cold.visible=o.warm.visible=o.tip.visible=o.stub.visible=o.thread.visible=o.trail.visible=false
   o.splitAt=-10
  }
 }
 private reel(reason:string){
  this.reply=false;this.returning=this.time
  for(const o of this.pieces){o.last.copy(o.warm.position);o.trail.visible=false}
  if(reason){this.missed=reason;this.sound('conceal-gather',.13)}
 }
 update(dt:number,p?:Player){
  this.time+=dt
  if(this.mode==='idle')return
  if(p){this.reason=this.sight(p,this.view?.yaw??p.yaw);this.low=p.qi<10}
  const now=this.time,wasWinding=this.effect<.6
  if(this.dim&&now>=this.lapse){
   if(this.reply)this.reel(this.counters?'':'冰剑已回势')
   this.mode=this.counters?'done':'contest'
  }
  if(this.reply&&!this.counters&&this.reason)this.reel('失去目标，已收剑')
  this.effect=this.dim?ease((now-this.pausedSince)/.174):max(0,this.effect-dt*6.5)
  if(this.dim&&wasWinding&&this.effect>=.6)this.sound('ring-stone',.102)
  this.cycle+=dt*3.48*(1-.85*this.effect)
  this.partner.rotation.x=(this.reduced?.09:.23)*this.effect
  this.partner.rotation.z=this.reduced?0:.09*sin(now*8)*this.effect
  this.pose()
 }
 private blocked(a:Vector3,b:Vector3){
  // Unlike an eye ray, even the very end of a short travel step matters.
  const dir=this.relative.copy(b).sub(a),n=dir.lengthSq()
  if(n<1e-10)return false
  this.ray.set(a,dir.normalize())
  for(const {box} of this.field.colliders){
   if(box.containsPoint(a)||this.ray.intersectBox(box,this.point)&&this.point.distanceToSquared(a)<=n)return true
  }
  return false
 }
 private fly(o:Weapon,i:number){
  const t=cap((this.time-this.launched)/FLIGHT),arc=sin(PI*t)
  o.last.copy(o.warm.position)
  o.warm.position.copy(o.initial).lerp(o.aim,t)
  o.warm.position.x+=arc*(i===0?-.48:i===1?.51:.035)
  o.warm.position.y+=arc*(i===1?.28:.44)
  o.warm.rotation.set(.95,0,(i===0?1:-1)*(.21+(i===2?.36:1.4)*t))
  if(this.blocked(o.last,o.warm.position)){
   this.reel(this.counters?'':'剑路受阻，已收剑')
   return
  }
  o.trail.visible=!this.reduced
  if(o.trail.visible){
   this.point.copy(o.last).sub(o.warm.position).setLength(.44).add(o.warm.position)
   link(o.trail,o.warm.position,this.point)
  }
  // Swept closest approach in the moving sword's frame. A passing arc,
  // blocked path, expired lapse, or merely elapsed timer never awards a hit.
  const a=o.delta,b=this.relative.copy(o.warm.position).sub(o.cold.position)
  const chord=this.aimDelta.copy(b).sub(a)
  const along=cap(-a.dot(chord)/max(1e-10,chord.lengthSq()))
  const close=this.point.copy(a).addScaledVector(chord,along).lengthSq()<TOUCH*TOUCH
  if(!o.broken&&close&&this.dim&&this.effect>=.6&&!this.counters){
   o.broken=true;this.counters++;o.contact.copy(o.cold.position);o.splitAt=this.time
   this.lastFlash=this.time;this.flare.position.copy(o.contact)
   this.sound('parry',.29)
  }
  o.delta.copy(b)
 }
 private pose(){
  const now=this.time,loss=this.effect,age=now-this.lastFlash
  const retreat=this.counters?ease(age/.4):0
  for(const [i,o] of this.pieces.entries()){
   const phase=this.cycle+i*1.6,x=i===0?-1.9:i===1?.82:1.43,high=i===2?.58:0
   const cold=o.cold,warm=o.warm
   cold.position.copy(this.entry)
   cold.position.x+=x+.13*sin(phase)
   cold.position.y+=1.56+high+.19*cos(phase*.81)-.36*loss
   cold.position.z+=-4.74+.23*cos(phase)-1.24*retreat
   cold.rotation.set(-.35+.3*loss,phase*.17,.37*sin(phase)+loss*.61)
   cold.material.emissiveIntensity=1.16-.99*max(loss,.79*retreat)
   cold.material.roughness=.29+.44*loss
   cold.visible=!o.broken
   o.thread.visible=!o.broken&&loss<.72&&!this.counters
   if(o.thread.visible){
    const hand=this.point.copy(this.partner.position)
    hand.x+=i===0?-.31:.31;hand.y+=.88
    link(o.thread,hand,cold.position);o.thread.material.opacity=.7*(1-loss)
   }
   warm.visible=true
   if(this.reply)this.fly(o,i)
   if(!this.reply){
    const back=ease((now-this.returning)/.24)
    this.rest.copy(this.entry)
    this.rest.x+=x-(i===2?.035:.15)*sin(phase)
    this.rest.y+=1.48+high+.16*sin(phase*.66)
    this.rest.z+=-3.06+.27*cos(phase)-(i===2?.22:0)
    warm.position.copy(o.last).lerp(this.rest,back)
    warm.rotation.set(.64,.31*sin(phase),-.33*sin(phase))
    o.trail.visible=false
   }
   warm.material.emissiveIntensity=this.reply?1.92:this.ready?1.03:.58
   cold.visible=!o.broken
   const fly=now-o.splitAt
   o.stub.visible=o.tip.visible=o.broken&&fly<.87
   if(o.stub.visible){
    const spread=this.reduced?.42:1
    o.stub.position.copy(o.contact).add(v(-(.10+.52*fly)*spread,.13+.45*fly-1.72*fly**2,-.15*fly));o.stub.rotation.set(fly*3,0,-.74-fly*2.2)
    o.tip.position.copy(o.contact).add(v((.14+.57*fly)*spread,-.07+.59*fly-1.83*fly**2,.1+.21*fly));o.tip.rotation.set(fly*4,-.88,.72+fly*2.6)
   }
  }
  if(this.reply&&now-this.launched>=FLIGHT)this.reel(this.counters?'':'擦过冰剑，等下一次')
  this.marker.visible=this.ready
  if(this.marker.visible){
   if(this.view)this.marker.quaternion.copy(this.view.camera.quaternion)
   const left=this.reserve/STEP
   for(const [i,tick] of this.ticks.entries())tick.visible=i<this.ticks.length*left
  }
  this.flare.visible=!this.reduced&&age<.19
  if(this.flare.visible){
   if(this.view)this.flare.quaternion.copy(this.view.camera.quaternion)
   const r=age/.19
   for(const [i,g] of this.flare.children.entries()){
    g.position.set(-sin(i*PI/3)*(.13+.52*r),cos(i*PI/3)*(.13+.52*r),0)
    g.scale.y=.32*(1-r)
   }
  }
 }
}
