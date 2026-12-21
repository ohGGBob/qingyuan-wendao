import {
 AdditiveBlending, Box3, BoxGeometry, DoubleSide, Group, LineSegments, Mesh, MeshBasicMaterial,
 MeshStandardMaterial, Object3D, Quaternion, Ray, RingGeometry, SphereGeometry, Vector3
} from 'three'
import {SoulBeastVisual} from './SoulBeastVisual'

export interface SoulTrialPlayer {position:Vector3; yaw:number; health:number; mode:string}
export interface SoulTrialField {ground(x:number,z:number,fromY?:number):number;colliders:ReadonlyArray<{box:Box3}>}
type Kind='soul'|'decoy'
type Cast={kind:Kind; age:number}
type Fault='range'|'aim'|'blocked'|'none'
const UP=new Vector3(0,1,0)
const START=.23, DRAW=1.04, DURATION=START+DRAW+.12
const RANGE=7.7, ARENA=12, AIM=.9659 // 15 degrees; encounter tuning, not a canon measurement
const saturate=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{const t=saturate(n);return t*t*(3-2*t)}

/** Ch.492–493: a sign in the bag precedes deployment. The animal, not
 * the player, responds to the order with a nasal wash, then fine yellow
 * threads draw green soul-light inward. This rehearsal uses a free ghost,
 * a soulless straw target and a screen; no ability unlocks on a save. */
export class SoulBeastTrial {
 readonly root=new Group()
 readonly beast=new Group()
 readonly screen:Mesh
 readonly targets:Readonly<Record<Kind,Group>>
 private readonly arm:Group[]=[]
 private readonly head=new Group()
 private readonly snout=new Object3D()
 private readonly spectral=new Group()
 readonly visual:SoulBeastVisual
 private readonly screenBox=new Box3()
 private readonly origin:Vector3
 private readonly eye=new Vector3()
 private readonly nose=new Vector3()
 private readonly aim=new Vector3()
 private readonly look=new Vector3()
 private readonly delta=new Vector3()
 private readonly hit=new Vector3()
 private readonly ray=new Ray()
 private readonly targetPoint=new Vector3()
 private readonly knot=new Vector3()
 private readonly place=new Vector3()
 private readonly yawQ=new Quaternion()
 private readonly originSoul=new Vector3()
 private elapsed=0
 private cooldown=0
 private _progress=0
 private _complete=false
 private _equipped=false
 private closed=false
 private cast:Cast|null=null
 private fault:Fault='none'
 private focus:Kind|null=null
 private testedDummy=false
 private availableHere=true
 private cut:'eye'|'nose'='eye'
 private releasedOnce=false
 private refused:Fault='none'
 private needsPet=false

 constructor(scene:Object3D,private readonly field:SoulTrialField,origin:Vector3,
  private readonly tell:(s:string)=>void,private readonly sound:(id:string,volume?:number)=>void=()=>{}){
  this.origin=origin.clone()
  this.root.name='原著第493章 · 啼魂演练（非剧情复刻）'
  this.beast.name='啼魂兽';this.beast.visible=false
  this.root.add(this.beast)
  // A low reflected fill keeps the companion legible against its shadow.
  // It is local to this practice prop, never a scene light.
  const fur=new MeshStandardMaterial({color:0x2c3935,emissive:0x182827,roughness:.95})
  const dark=new MeshStandardMaterial({color:0x171f21,emissive:0x10191a,roughness:.96})
  const mask=new MeshStandardMaterial({color:0x7a7763,roughness:.92})
  const noseMat=new MeshStandardMaterial({color:0x736757,roughness:.9})
  const iris=new MeshBasicMaterial({color:0xd0b25f})
  const form=new SphereGeometry(1,14,10)
  const lump=(obj:Object3D,mat:MeshStandardMaterial|MeshBasicMaterial,x:number,y:number,z:number,sx:number,sy:number,sz:number,tilt=0)=>{
   const m=new Mesh(form,mat);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.rotation.x=tilt
   m.castShadow=true;obj.add(m);return m
  }
  lump(this.beast,fur,0,.47,.085,.29,.36,.235,-.25)
  lump(this.beast,mask,0,.46,-.088,.174,.22,.092,-.17)
  for(const side of [-1,1]){
   lump(this.beast,dark,side*.16,.18,.15,.16,.152,.203,-.29)
   lump(this.beast,fur,side*.17,.085,-.018,.119,.07,.17)
   const arm=new Group();arm.position.set(side*.252,.57,.02);arm.rotation.z=side*.20
   this.arm.push(arm);this.beast.add(arm)
   lump(arm,fur,side*.073,-.173,.018,.12,.214,.111,.27)
   lump(arm,dark,side*.089,-.367,-.056,.09,.117,.091,.12)
  }
  this.head.position.set(0,.73,-.075);this.beast.add(this.head)
  lump(this.head,fur,0,.151,-.009,.268,.238,.237)
  lump(this.head,mask,0,.088,-.178,.195,.16,.111)
  lump(this.head,noseMat,0,.085,-.267,.121,.086,.104)
  lump(this.head,dark,0,.014,-.255,.081,.013,.022)
  for(const side of [-1,1]){
   lump(this.head,fur,side*.266,.164,.002,.078,.109,.070)
   lump(this.head,mask,side*.279,.164,-.038,.044,.07,.031)
   lump(this.head,dark,side*.091,.16,-.257,.046,.028,.023)
   lump(this.head,iris,side*.092,.163,-.276,.019,.014,.008)
   lump(this.head,dark,side*.093,.163,-.283,.008,.011,.003)
   lump(this.head,dark,side*.044,.070,-.353,.021,.014,.013)
  }
  this.snout.name='吸魂神光 · 鼻孔发光原点'
  this.snout.position.set(0,.078,-.365);this.head.add(this.snout)

  this.targets={soul:new Group(),decoy:new Group()}
  const pedestal=new MeshStandardMaterial({color:0x514c39,roughness:.9})
  const stone=new BoxGeometry(.72,.23,.67)
  const phantom=new MeshBasicMaterial({color:0x69c59c,transparent:true,opacity:.79,depthWrite:false})
  const haze=new MeshBasicMaterial({color:0x389d80,transparent:true,opacity:.19,depthWrite:false,blending:AdditiveBlending})
  const trim=new MeshBasicMaterial({color:0x99937d,side:DoubleSide})
  for(const kind of ['soul','decoy'] as const){
   const target=this.targets[kind],x=origin.x+(kind==='soul'?-1.75:1.75),z=origin.z-5.7
   target.position.set(x,this.floor(x,z),z)
   target.name=kind==='soul'?'离体鬼魂':'无魂幻靶'
   this.root.add(target)
   const base=new Mesh(stone,pedestal);base.position.y=.105;base.receiveShadow=true
   const band=new Mesh(new RingGeometry(.38,.43,28),trim);band.rotation.x=-Math.PI/2;band.position.y=.232
   target.add(base,band)
  }
  this.targets.soul.add(this.spectral)
  this.originSoul.copy(this.targets.soul.position).addScaledVector(UP,1.12)
  lump(this.spectral,haze,0,.045,0,.38,.54,.37)
  lump(this.spectral,phantom,0,.1,0,.205,.297,.196,-.31)
  lump(this.spectral,phantom,.076,-.18,.063,.108,.195,.108,-.56)
  for(const side of [-1,1])lump(this.spectral,dark,side*.063,.157,.171,.03,.049,.03)
  const fake=this.targets.decoy
  const straw=new MeshStandardMaterial({color:0x788468,roughness:.96})
  const stake=new Mesh(new BoxGeometry(.09,.80,.09),pedestal);stake.position.y=.62;fake.add(stake)
  lump(fake,straw,0,1.01,0,.215,.313,.19,-.21)
  lump(fake,dark,0,.88,.02,.155,.036,.16)
  this.screen=new Mesh(new BoxGeometry(1.03,1.88,.19),new MeshStandardMaterial({color:0x625b51,roughness:.97}))
  this.screen.name='吸魂演练 · 石屏（可绕过）'
  this.screen.castShadow=this.screen.receiveShadow=true
  const sx=origin.x-1.16,sz=origin.z-4.42
  this.screen.position.set(sx,this.floor(sx,sz)+.94,sz);this.root.add(this.screen)
  // The caller registers this same box in world collision for an impassable screen.
  // It still blocks the spell within the standalone module if omitted.
  this.root.updateMatrixWorld(true);this.screenBox.setFromObject(this.screen)

  this.visual=new SoulBeastVisual(this.root,this.screenBox)
  this.spectral.position.copy(this.originSoul).sub(this.targets.soul.position)
  scene.add(this.root)
 }

 get equipped(){return this._equipped}
 get complete(){return this._complete}
 get progress(){return this._progress}
 get active(){return this.cast!==null}
 get obstacle(){return this.screenBox.clone()}
 get state(){
  if(this.closed)return 'closed'
  if(this.complete)return 'complete'
  if(!this.availableHere)return 'unavailable'
  if(!this.equipped)return 'bag'
  if(this.cast){
   if(this.cast.age<START)return 'lift'
   if(this.cast.kind==='decoy')return 'pass'
   return this.progress===1?'inhale':'draw'
  }
  if(this.fault!=='none')return this.fault
  if(this.cooldown>0)return 'settling'
  if(this.focus==='decoy')return this.testedDummy?'empty':'straw'
  return this.focus==='soul'?'ready':'aim'
 }
 get promptKey():'F'|'X'|null{
  switch(this.state){
   case 'bag':return 'F'
   case 'ready':case 'straw':case 'empty':return 'X'
   default:return null
  }
 }
 get cue(){
  switch(this.state){
   case 'closed':return ''
   case 'bag':return this.needsPet?'F 先放出啼魂，再下令':this.releasedOnce?'F 再次放出啼魂':'F 放出啼魂 · 袋中微响'
   case 'unavailable':return '回到场内，落地再试'
   case 'complete':return '已摄走离体鬼魂 · F8 返回'
   case 'blocked':return this.cut==='nose'?'石屏挡住啼魂 · 带它绕开':'石屏遮住视线 · 绕到侧面'
   case 'range':return this.focus==='decoy'?'幻靶太远 · 带啼魂靠近':'鬼魂太远 · 带啼魂靠近'
   case 'aim':return this.refused==='aim'?'没有对准 · 转镜头找绿光':'转镜头对准绿光或草靶'
   case 'straw':return '下令试探草靶'
   case 'empty':return '幻靶无魂 · 可以再试'
   case 'ready':return '下令摄魂 · 保持朝向'
   case 'lift':return '啼魂凝息 · 稳住镜头'
   case 'pass':return '黄霞掠过 · 幻靶无魂'
   case 'draw':return '正在摄魂 · '+Math.floor(this.progress*100)+'%'
   case 'inhale':return '绿光近鼻 · 保持朝向'
   case 'settling':return this.testedDummy?'幻靶无魂 · 未伤靶':'稍候再下令'
  }
 }

 equip(p:SoulTrialPlayer){
  if(this.closed||this.complete)return false
  if(this.equipped){
   this.cancel();this._equipped=false;this.beast.visible=false;return true
  }
  if(!this.available(p))return false
  this._equipped=true;this.beast.visible=true;this.availableHere=true;this.releasedOnce=true;this.needsPet=false
  this.follow(0,p,true)
  this.readFocus(p)
  return true
 }

 activate(p:SoulTrialPlayer){
  if(this.closed||this.complete||!this.available(p)||this.cast||this.cooldown>0)return false
  if(!this.equipped){this.needsPet=true;return false}
  // Recheck both sight lines at the actual input, never trust an old hint.
  this.readFocus(p)
  if(!this.focus||this.fault!=='none'){this.fail(this.fault);return false}
  this.cast={kind:this.focus,age:0};this.testedDummy=false
  return true
 }

 cancel(){
  this.cast=null;this._progress=this.complete?1:0;this.testedDummy=false;this.focus=null;this.fault=this.refused='none'
  this.visual.clear();this.updateGhost()
 }
 dispose(){
  if(this.closed)return
  this.cancel();this.closed=true
  this.root.removeFromParent()
  const assets=new Set<{dispose():void}>()
  this.root.traverse(o=>{
   if(o instanceof Mesh||o instanceof LineSegments){
    assets.add(o.geometry)
    for(const m of Array.isArray(o.material)?o.material:[o.material])assets.add(m)
   }
  })
  for(const a of assets)a.dispose()
 }

 update(dt:number,p:SoulTrialPlayer){
  if(this.closed||!Number.isFinite(dt)||dt<=0)return
  // Bound the encounter tick across hitches; don't finish a capture during tab suspension.
  const step=Math.min(dt,.075)
  this.elapsed+=step;this.cooldown=Math.max(0,this.cooldown-step)
  this.availableHere=this.available(p)
  if(!this.equipped)return
  if(!this.availableHere){this.cancel();this.beast.visible=false;return}
  this.beast.visible=true
  this.follow(step,p,false)
  if(!this.cast){
   this.updateGhost()
   if(!this.complete)this.readFocus(p)
   return
  }
  const attempt=this.cast,old=attempt.age
  this.readAim(p)
  const obstruction=this.validate(attempt.kind)
  if(obstruction!=='none'){
   this.cancel();this.focus=attempt.kind;this.fail(obstruction);this.cooldown=.18;return
  }
  attempt.age+=step
  if(attempt.age<START){
   this.updateGhost()
   this.visual.lift(this.nose,this.targetPoint,attempt.age/START)
   return
  }
  if(old<START){
   this.sound('censer-wake',.43)
   if(attempt.kind==='decoy')this.say('黄光掠过，幻靶并无离体鬼魂。')
  }
  if(attempt.kind==='decoy'){
   this.targetCenter('decoy',this.targetPoint)
   this.visual.pass(this.nose,this.targetPoint,(attempt.age-START)/.34)
   if(attempt.age>=START+.34){
    this.cancel();this.focus='decoy';this.testedDummy=true;this.cooldown=.28
   }
   return
  }
  this._progress=saturate((attempt.age-START)/DRAW)
  this.updateGhost()
  this.visual.draw(this.nose,this.knot,this._progress,attempt.age-START-DRAW)
  if(attempt.age>=DURATION){
   this._complete=true
   this.cancel()
   this.say('黄丝收尽，离体鬼魂已摄入；无魂幻靶未受伤。')
   this.sound('censer-ebb',.38)
  }
 }

 // Informational only, never casts. Clearing an obstacle or changing the
 // aim must clear the previous refusal, even without pressing X again.
 private readFocus(p:SoulTrialPlayer){
  this.readAim(p)
  this.focus=this.pickTarget()
  this.fault=this.focus?this.validate(this.focus):'aim'
  if(this.fault!==this.refused)this.refused='none'
  if(this.focus!=='decoy'||this.fault!=='none')this.testedDummy=false
 }
 private say(s:string){this.tell(s)}
 private fail(f:Fault){
  // A persistent toast could survive re-aiming. Keep refusals in the
  // live cue instead and dismiss them on the next valid sight line.
  this.fault=this.refused=f
 }
 private floor(x:number,z:number){
  const y=this.field.ground(x,z,this.origin.y+1.8)
  return Number.isFinite(y)?y:this.origin.y
 }
 private available(p:SoulTrialPlayer){
  return p.health>0&&p.mode==='ground'&&Number.isFinite(p.yaw)&&
   Math.hypot(p.position.x-this.origin.x,p.position.z-this.origin.z)<ARENA
 }
 private follow(dt:number,p:SoulTrialPlayer,snap:boolean){
  // Stay beside the player rather than spawning on top of the target.
  this.place.set(.72,0,.28).applyAxisAngle(UP,-p.yaw).add(p.position)
  if(this.screenBox.containsPoint(this.hit.copy(this.place).addScaledVector(UP,.3)))
   this.place.copy(p.position)
  const b=this.beast.position
  const oldX=b.x,oldZ=b.z
  b.lerp(this.place,snap?1:1-Math.exp(-dt*9))
  const gait=snap?0:saturate(Math.hypot(oldX-b.x,oldZ-b.z)/Math.max(dt*3.6,.001))
  b.y=this.floor(b.x,b.z)+gait*.052*Math.abs(Math.sin(13*this.elapsed))
  let angle=-p.yaw
  if(this.cast){
   this.targetCenter(this.cast.kind,this.targetPoint)
   angle=Math.atan2(b.x-this.targetPoint.x,b.z-this.targetPoint.z)
  }
  this.yawQ.setFromAxisAngle(UP,angle)
  if(snap)this.beast.quaternion.copy(this.yawQ)
  else this.beast.quaternion.slerp(this.yawQ,1-Math.exp(-dt*17))
  this.head.rotation.x=this.cast?.10*Math.sin(this.elapsed*15)-.12:.043*Math.sin(this.elapsed*3.6)
  this.arm.forEach((arm,i)=>{arm.rotation.x=gait*.36*Math.sin(this.elapsed*13+i*Math.PI)})
  // Position the visible strands and all collision tests from the model's nose.
  this.snout.getWorldPosition(this.nose)
 }
 private readAim(p:SoulTrialPlayer){
  this.eye.copy(p.position).addScaledVector(UP,1.33)
  this.look.set(Math.sin(p.yaw),0,-Math.cos(p.yaw))
 }
 private targetCenter(kind:Kind,out:Vector3){
  const t=this.targets[kind]
  return out.copy(t.position).addScaledVector(UP,1.10)
 }
 private dot(kind:Kind){
  this.targetCenter(kind,this.aim).sub(this.eye);this.aim.y=0
  return this.aim.normalize().dot(this.look)
 }
 private pickTarget():Kind|null{
  let best:Kind|null=null,score=AIM
  for(const kind of ['decoy','soul'] as const){
   const aim=this.dot(kind)
   if(aim>score){best=kind;score=aim}
  }
  return best
 }
 private validate(kind:Kind):Fault{
  if(this.dot(kind)<AIM-.021)return 'aim'
  this.targetCenter(kind,this.targetPoint)
  if(this.nose.distanceToSquared(this.targetPoint)>RANGE*RANGE||this.eye.distanceToSquared(this.targetPoint)>(RANGE+.3)**2)return 'range'
  if(!this.sees(this.eye,this.targetPoint)){this.cut='eye';return 'blocked'}
  if(!this.sees(this.nose,this.targetPoint)){this.cut='nose';return 'blocked'}
  return 'none'
 }
 private sees(a:Vector3,b:Vector3){
  const d=this.delta.subVectors(b,a),len=d.length()
  if(len<.02)return true
  this.ray.set(a,d.multiplyScalar(1/len))
  const cuts=(box:Box3)=>{
   if(box.isEmpty())return false
   if(box.containsPoint(a))return true
   const hit=this.ray.intersectBox(box,this.hit)
   return !!hit&&a.distanceToSquared(hit)<(len-.019)**2
  }
  if(cuts(this.screenBox))return false
  for(const {box} of this.field.colliders)if(cuts(box))return false
  return true
 }
 private updateGhost(){
  this.spectral.visible=!this.complete
  const t=smooth(this._progress)
  this.knot.copy(this.originSoul);this.knot.y+=.062*Math.sin(this.elapsed*4.3)
  this.knot.lerp(this.nose,t)
  this.spectral.position.copy(this.knot).sub(this.targets.soul.position)
  this.spectral.rotation.y=.55*Math.sin(this.elapsed*5.1)+this._progress*3
  this.spectral.scale.setScalar(1-t*.94)
 }
}
