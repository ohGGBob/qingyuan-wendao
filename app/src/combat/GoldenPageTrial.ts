import {AdditiveBlending,BoxGeometry,BufferAttribute,BufferGeometry,DoubleSide,Group,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial,OctahedronGeometry,PlaneGeometry,Ray,TorusGeometry,Vector3,type Object3D,type ColorRepresentation} from 'three'
import type {Player} from '../types'
import type {seeing} from './LowArts'
import {PageRuneFlow} from './PageRuneFlow'
type Field=Parameters<typeof seeing>[2]&{ground?:(x:number,z:number,y?:number)=>number}
type Kind='ice'|'sword'
type Stage='idle'|'study'|'full'|'fall'|'rest'|'trace'|'done'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {sin,cos,PI}=Math
const c=(x:number)=>Math.min(1,Math.max(0,x))
const ease=(x:number)=>{const a=c(x);return a*a*(3-2*a)}
const forward=(y:number)=>v(sin(y),0,-cos(y))
const light=(color:ColorRepresentation,opacity=.8)=>new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,toneMapped:false,blending:AdditiveBlending,side:DoubleSide})
const gold=new MeshStandardMaterial({color:0xa58443,emissive:0x886729,emissiveIntensity:.85,roughness:.39,metalness:.35,side:DoubleSide})
const prick=new OctahedronGeometry(1,0)
const finite=(p:Vector3)=>Number.isFinite(p.x+p.y+p.z)
const fullTime=2.3
/** #241: float the page, an ice arrow knocks it away rather than charging
 * it. Repeated Qingyuan light fills it; the full page reflects another
 * beam, falls, and its glyphs enter through the hand. Rehearsal does not
 * grant a level or the full Three Revolutions method. */
export class GoldenPageTrial{
 readonly root=new Group()
 readonly sheet=new Group()
 private readonly print=new PageRuneFlow(this.sheet,true)
 private readonly stream=new PageRuneFlow(this.root)
 readonly symbols=this.print.marks
 readonly migrators=this.stream.marks
 private readonly ledge=new Group()
 private readonly effect=new Group()
 private readonly bowl:Mesh
 private readonly beam:Mesh<OctahedronGeometry,MeshBasicMaterial>
 private readonly flare:Mesh<TorusGeometry,MeshBasicMaterial>
 private readonly pin=new Vector3()
 private readonly gt=new Vector3()
 private readonly viewEye=v()
 private readonly viewFocus=v()
 private readonly viewForward=v()
 private readonly viewSide=v()

 private readonly beginAt=new Vector3()
 private t=0
 private phaseSince=0
 private spell:{kind:Kind;start:number;from:Vector3;goal:Vector3;last:Vector3;reflection:boolean}|null=null
 private phaseValue:Stage='idle'
 private stock=0
 private iceChecks=0
 private bounces=0
 private handTouch=false
 private absorbed=false
 private lastPulse=-10
 private skew=0
 private arc:LineSegments[]
 private floatActive=false
 private readonly ray=new Ray()
 private readonly hit=v()
 private readonly fromPage=v()
 private readonly catchAt=v()
 private readonly face=v()
 private readonly palm=v()
 private readonly trail=v()
 private readonly cursor=v()
 private readonly target=v()
 private readonly imprint=new Group()
 private readonly incision=new Mesh(new TorusGeometry(.072,.013,5,20),light(0xffd384,.96))
 private traceStarted=false
 get marked(){return this.incision.visible}
 constructor(scene:Object3D,private field:Field,origin:Vector3,private hand:Object3D,private head:Object3D,private notify:(s:string)=>void,private sound:(k:string,volume?:number)=>void){
  scene.add(this.root);this.root.add(this.sheet,this.migrators,this.ledge,this.effect)
  this.pin.copy(origin).add(v(.16,1.64,-3.64));this.gt.copy(this.pin).add(v(0,-1.53,0))
  this.ledge.position.copy(this.gt).add(v(0,.12,.14))
  this.bowl=new Mesh(new BoxGeometry(.79,.36,.48), new MeshStandardMaterial({color:0x544e43,roughness:.93}))
  this.bowl.position.y=-.08;this.ledge.add(this.bowl)
  this.effect.position.copy(this.pin)
  const leaf=new Mesh(new PlaneGeometry(.34,.259,5,3),gold);this.sheet.add(leaf)
  const frame=new Mesh(new PlaneGeometry(.316,.232),light(0x9f6322,.20));frame.position.z=.003;this.sheet.add(frame)
  this.beam=new Mesh(prick,light(0x6ef5d6,.9));this.effect.add(this.beam);this.beam.visible=false
  this.flare=new Mesh(new TorusGeometry(.18,.019,4,37),light(0xffd684,.87));this.effect.add(this.flare);this.flare.visible=false
  this.arc=Array.from({length:2},(_,i)=>{
   const geo=new BufferGeometry();geo.setAttribute('position',new BufferAttribute(new Float32Array(14*6),3))
   const w=new LineSegments(geo,new LineBasicMaterial({color:i===0?0x55e8b4:0xf0de94,transparent:true,opacity:.86,toneMapped:false,depthWrite:false,blending:AdditiveBlending}))
   w.visible=false;w.frustumCulled=false;this.root.add(w);return w
  })
  this.sheet.position.copy(this.gt).add(v(0,.18,0))
  // A ghost seal is a practice witness, not a solid wall in the open world.
  this.target.copy(this.pin).add(v(-1.9,.15,-2.68))
  this.target.y=Math.max(this.target.y,(field.ground?.(this.target.x,this.target.z,this.target.y+.35)??origin.y)+.66)
  this.imprint.position.copy(this.target);this.imprint.lookAt(this.pin)
  const seal=new Mesh(new PlaneGeometry(.74,.74),new MeshBasicMaterial({color:0x354459,transparent:true,opacity:.69,depthWrite:false,side:DoubleSide}))
  seal.rotation.z=PI*.25
  const border=new Mesh(new TorusGeometry(.465,.012,4,4),light(0x95d3bb,.76))
  border.position.z=.003;this.incision.position.z=.016;this.incision.visible=false
  this.incision.scale.set(.58,1.58,1);this.incision.rotation.z=-.51
  this.imprint.add(seal,border,this.incision);this.imprint.visible=false;this.root.add(this.imprint)
 }
 get state(){return this.phaseValue}
 get charges(){return this.stock}
 get reflected(){return this.bounces}
 get iceDeflections(){return this.iceChecks}
 get caught(){return this.handTouch}
 get complete(){return this.absorbed}
 get flying(){return !!this.spell}
 get cue(){
  if(this.state==='idle')return '朝金页按 F 施漂浮术'
  if(this.flying)return this.spell?.reflection?'回芒反射 · 看后方试印':'术光在途 · 等待触页'
  if(this.state==='study'&&!this.floatActive)return this.iceChecks?'冰箭撞偏 · 等金页停稳':'金页升起中'
  if(this.state==='study'&&this.iceChecks===0)return '朝浮页按 Q 试冰箭 · 耗 3 气'
  if(this.state==='study')return '朝浮页按 G 注剑芒 · '+this.stock+'/3 · 耗 7 气'
  if(this.state==='full')return '金字已现 · 可再按 G 试反弹，或等金页落下'
  if(this.state==='fall')return this.sheet.position.y<this.gt.y+.4?'未及时接稳 · 等金页落地':(this.marked?'回芒留痕 · ':'')+'金页下落，靠近按 F 接住'
  if(this.state==='rest')return '靠近按 F 重演落页 · 无需再注剑芒'
  if(this.state==='trace')return this.t-this.phaseSince<.79?'光字入手，流遍周身':'光字聚向眉心'
  return '已识金页 · 未授新功法 · F8 返回'
 }
 stageView(){
  if(this.state!=='trace')return null
  const t=this.t-this.phaseSince
  if(t<.055)return null
  // Orbit around the shoulder on an arc, never lerp through the face.
  const m=ease((t-.055)/.94),a=.19+2.15*m,r=6.10-4.18*m
  this.head.updateWorldMatrix(true,false);this.head.getWorldPosition(this.viewFocus)
  this.viewForward.set(0,0,-1).transformDirection(this.head.matrixWorld).setY(0).normalize()
  this.viewSide.set(-this.viewForward.z,0,this.viewForward.x)
  this.viewEye.copy(this.viewFocus).addScaledVector(this.viewForward,-r*cos(a)).addScaledVector(this.viewSide,r*sin(a))
  this.viewEye.y+=.53-.41*m;this.viewFocus.y-=.41
  return {eye:this.viewEye,focus:this.viewFocus,blend:1,fov:51,shot:'金页识文'}
 }
 get promptKey(){
  if(this.flying)return null
  if(this.state==='idle'||this.state==='rest'||(this.state==='fall'&&this.sheet.position.y>=this.gt.y+.4))return 'F'
  if(this.state==='study'&&this.floatActive)return this.iceChecks?'G':'Q'
  return this.state==='full'&&this.bounces===0?'G':null
 }
 private open(a:Vector3,b:Vector3){
  if(!finite(a)||!finite(b))return false
  const distance=this.ray.direction.subVectors(b,a).length()
  this.ray.origin.copy(a)
  if(distance>1e-8)this.ray.direction.multiplyScalar(1/distance)
  for(const {box} of this.field.colliders){
   if(box.containsPoint(a)||box.containsPoint(b))return false
   if(distance>1e-8&&this.ray.intersectBox(box,this.hit)&&this.hit.distanceToSquared(a)<distance*distance)return false
  }
  return true
 }
 interact(p:Player){
  if(!(p.health>0)||p.mode!=='ground'||!finite(p.position))return false
  if(this.state==='idle'){
   if(p.position.distanceTo(this.pin)>9)return false
   this.phaseValue='study';this.phaseSince=this.t;this.beginAt.copy(this.sheet.position);this.floatActive=false
   return true
  }
  const delta=this.cursor.subVectors(p.position,this.sheet.position)
  if(Math.abs(delta.y)>2.24||delta.setY(0).length()>1.55)return false
  if(this.state==='rest'){
   this.phaseValue='fall';this.phaseSince=this.t;this.beginAt.copy(this.pin);this.beginAt.y-=.27;this.sheet.position.copy(this.beginAt)
   return true
  }
  if(this.state!=='fall'||this.sheet.position.y<this.gt.y+.4)return false
  const hand=this.hand.getWorldPosition(this.palm)
  if(hand.distanceTo(p.position)>2.6||hand.distanceTo(this.sheet.position)>2.07||!this.open(hand,this.sheet.position))return false
  // Reserve the catch immediately so the regular animator reaches out. No
  // moving glyphs or sound until the sheet reaches the actual moving palm.
  this.handTouch=true;this.traceStarted=false;this.phaseValue='trace';this.phaseSince=this.t
  this.fromPage.copy(this.sheet.position);this.catchAt.copy(hand);this.imprint.visible=false;this.flare.visible=false
  return true
 }
 cast(kind:Kind,p:Player,yaw:number){
  if(this.flying||!(p.health>0)||p.mode!=='ground'||!this.floatActive||!Number.isFinite(yaw)||!finite(p.position))return false
  const valid=this.state==='study'&&(kind==='ice'?this.iceChecks===0:this.iceChecks>0)||
    this.state==='full'&&kind==='sword'&&this.bounces===0
  const cost=kind==='ice'?3:7
  if(!valid||!Number.isFinite(p.qi)||p.qi<cost)return false
  const from=this.hand.getWorldPosition(v()),goal=this.sheet.position.clone(),d=goal.clone().sub(p.position)
  if(!finite(from)||from.distanceTo(p.position)>2.6||d.length()>10||d.setY(0).normalize().dot(forward(yaw))<.82||!this.open(from,goal))return false
  p.qi-=cost
  this.spell={kind,start:this.t,from,goal,last:from.clone(),reflection:false}
  this.beam.material.color.setHex(kind==='ice'?0xa6e3ff:0x61ebbb)
  this.beam.position.subVectors(from,this.effect.position);this.beam.scale.set(.024,.024,.052);this.beam.lookAt(goal)
  this.beam.visible=true;return true
 }
 clear(){
  this.finishSpell();this.lastPulse=-10;this.flare.visible=false
  if(this.state==='trace'){
   this.stream.hide();this.handTouch=false;this.traceStarted=false;this.phaseValue='rest';this.print.reveal(1)
   this.sheet.position.copy(this.gt);this.sheet.rotation.set(PI*.5,0,0)
  }else if(this.state==='full'&&this.bounces>0)this.drop(this.t)
 }
 private softBeam(w:LineSegments,a:Vector3,b:Vector3,age:number){
  if(a.distanceToSquared(b)<.0001){w.visible=false;return}
  const mesh=w.geometry.getAttribute('position'),tmp=this.hit
  for(let i=0;i<14;i++)for(let j=0;j<2;j++){
   const k=(i+j)/14
   tmp.copy(a).lerp(b,k)
   tmp.x+=.043*sin(k*8+age*19)*sin(k*PI);tmp.y+=.04*cos(k*8+age*24)*sin(k*PI)
   mesh.setXYZ(i*2+j,tmp.x,tmp.y,tmp.z)
  }
  mesh.needsUpdate=true;w.visible=true
 }
 private finishSpell(){
  this.beam.visible=false;this.arc.forEach(a=>a.visible=false);this.spell=null
 }
 private pulse(where:Vector3,at:number,color:number){
  this.lastPulse=at;this.flare.position.subVectors(where,this.effect.position)
  this.flare.material.color.setHex(color)
 }
 // At most two legs: spend only once, then let the remaining fraction of
 // the very same frame reach the seal, even when a low frame rate skips a hit.
 private advance(){
  for(let n=0;n<2&&this.spell;n++){
   const b=this.spell,duration=b.kind==='ice'?.35:b.reflection?.37:.27,clock=Math.max(0,this.t-b.start)
   const u=c(clock/duration),arrive=b.start+duration
   // Follow only the page's small settling sway, never seek a second target.
   if(!b.reflection&&b.goal.distanceToSquared(this.sheet.position)<.04)b.goal.copy(this.sheet.position)
   const point=this.cursor.lerpVectors(b.from,b.goal,u)
   if(!this.open(b.last,point)){
    this.finishSpell()
    if(b.reflection){this.drop(this.t);this.notify('回芒被挡，试印未留痕。')}
    else{
     if(this.state==='full'&&this.t-this.phaseSince>=fullTime)this.drop(this.t)
     this.notify('术光被遮挡，没触到金页。')
    }
    return
   }
   this.beam.position.subVectors(point,this.effect.position);this.beam.scale.set(.052,.047,b.kind==='ice'?.185:.215)
   if(u<1)this.beam.lookAt(b.goal)
   const tail=this.trail.lerpVectors(b.from,b.goal,Math.max(0,u-.24))
   this.softBeam(this.arc[b.reflection?1:0],tail,point,clock)
   if(clock+1e-8<duration){b.last.copy(point);return}
   if(b.reflection){
    this.finishSpell();this.incision.visible=true;this.pulse(this.target,arrive,0xffd381);this.drop(arrive)
    this.notify('回芒击中试印 · 接住金页！')
   }else if(point.distanceToSquared(this.sheet.position)>.0169){
    this.finishSpell();this.notify('金页已偏开，术光落空。')
   }else if(b.kind==='ice'){
    this.iceChecks++;this.skew=.43;this.floatActive=false;this.pulse(point,arrive,0xa3dcff)
    this.sound('gold-page-ice',.37);this.finishSpell();this.notify('冰箭撞偏金页，没有注入剑芒。')
   }else if(this.state==='full'){
    this.bounces++;this.arc[0].visible=false
    this.spell={kind:'sword',start:arrive,from:point.clone(),goal:this.target.clone(),last:point.clone(),reflection:true}
    this.beam.material.color.setHex(0xffcb88);this.pulse(point,arrive,0xffdd95);this.sound('gold-page-reflect',.42)
   }else{
    this.stock++;this.pulse(point,arrive,this.stock===3?0xffdf87:0xa0e6c8);this.sound('gold-page-charge',.39);this.finishSpell()
    if(this.stock===3){
     this.phaseValue='full';this.phaseSince=arrive;this.print.reveal(0);this.imprint.visible=true
     this.notify('金页已满 · 可再按 G 试回芒。')
    }
   }
  }
 }
 update(dt:number){
  if(!Number.isFinite(dt)||dt<=0)return
  this.t+=dt
  if(this.state==='study'){
   const age=this.t-this.phaseSince
   this.skew*=Math.exp(-3.3*dt)
   const f=ease(age/.58);this.sheet.position.copy(this.beginAt).lerp(this.pin,f)
   this.sheet.position.x+=this.skew*sin(this.t*18.9);this.sheet.position.y+=this.skew*.18*cos(this.t*13)
   this.sheet.rotation.set(.02+this.skew*.7,.16*sin(this.t*1.7)+this.skew*.8,.06*sin(this.t*1.3))
   this.floatActive=age>=.58&&this.skew<.09
  }
  if(this.spell)this.advance()
  if(this.state==='full'){
   const age=this.t-this.phaseSince
   this.sheet.rotation.y=.15*sin(age*7);this.print.reveal(age)
   if(age>=fullTime&&!this.flying)this.drop(this.phaseSince+fullTime)
  }
  if(this.state==='fall'){
   const r=c((this.t-this.phaseSince)/1.12)
   this.sheet.position.copy(this.beginAt).lerp(this.gt,Math.pow(r,1.8))
   this.sheet.rotation.set(.21+PI*.55*r,.83*r,-.11*sin(r*PI))
   if(r>=1){this.phaseValue='rest';this.sound('gold-page-charge',.17)}
  }
  if(this.state==='trace'){
   const age=this.t-this.phaseSince
   const palm=this.hand.getWorldPosition(this.palm),face=this.head.getWorldPosition(this.face)
   if(!finite(palm)||!finite(face)||palm.distanceTo(face)>2.4){this.clear();return}
   const f=ease(age/.117)
   if(!this.traceStarted&&(this.catchAt.distanceTo(palm)>1.18||!this.open(this.sheet.position,palm))){
    this.clear();this.notify('没有接稳，靠近按 F 再试。');return
   }
   this.sheet.position.lerpVectors(this.fromPage,palm,f);this.sheet.position.y+=.064*sin(PI*f)
   this.sheet.rotation.set(-PI*.35*f,0,0)
   if(f===1&&!this.traceStarted){this.print.hide();this.sound('gold-page-glyphs',.41);this.traceStarted=true}
   if(this.traceStarted)this.stream.trace(age,palm,face,this.hand,this.head)
   if(age>=1.5){this.stream.hide();this.phaseValue='done';this.absorbed=true;this.sheet.visible=false}
  }
  const f=this.t-this.lastPulse
  this.flare.visible=f<.44&&this.state!=='trace'
  if(this.flare.visible){this.flare.scale.setScalar(.63+f*2.1);this.flare.material.opacity=(1-c(f/.44))*.76}
 }
 private drop(at:number){
  if(this.state!=='full')return
  this.phaseValue='fall';this.phaseSince=at;this.beginAt.copy(this.sheet.position);this.floatActive=false
 }
}
