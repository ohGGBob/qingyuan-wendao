import {
 Box3,CylinderGeometry,
 Group,LatheGeometry,Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,
 OctahedronGeometry,PointLight,Quaternion,Ray,RingGeometry,SphereGeometry,TorusGeometry,Vector2,Vector3,type PerspectiveCamera
} from 'three'
import {seeing} from './LowArts'
import {SkyVesselWeave} from './SkyVesselWeave'
import type {PracticeControls} from './PracticeControl'
import type {Player} from '../types'

type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
type View={readonly pitch:number;readonly camera:PerspectiveCamera}
type Stage='off'|'raising'|'ready'|'windup'|'bind'|'near'|'wrap'|'sealed'|'retract'
const {max,min,sin,cos,PI,abs,atan2}=Math
const up=new Vector3(0,1,0)
const clamp=(v:number)=>min(max(v,0),1)
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
const bronze=(color:number)=>new MeshStandardMaterial({color,roughness:.65,metalness:.49})
const pr=()=>new Vector3()
// Drill timings, not canon ranks or a universal capture mechanic.
const COST=12,FLIGHT=.31,PULL=.95,HOLD=2.76,WRAP=.46,CAST_RANGE=8.8
const IMPACT=.14,REGROUP=.56,RETURN=.34
// The pull is interrupted by opposing gold script. Retrace a short section
// of its swept arc, then resume from the actual position, never a teleport.
function reel(age:number){
 if(age<IMPACT)return .21*smooth(age/IMPACT)
 if(age<REGROUP)return .21-.065*smooth((age-IMPACT)/(REGROUP-IMPACT))
 return .145+.855*smooth((age-REGROUP)/(PULL-REGROUP))
}
const seconds=(n:number)=>(Math.ceil(max(0,n)*10)/10).toFixed(1)+' 秒'
/** Demonstrates a confined use of the Sky Vessel. Ch.1100 captures a moving
 * treasure using azure threads; ch.1161 explicitly distinguishes opening the
 * lid by the second layer. Binds, timers and dummy equipment are rehearsals. */
export class SkyVesselTrial {
 readonly root=new Group()
 readonly vessel=new Group()
 readonly lid=new Group()
 readonly target=new Group()
 readonly ball=new Group()
 readonly rim=new Mesh(new RingGeometry(.43,.473,48),new MeshBasicMaterial({color:0xffd574,toneMapped:false}))
 private readonly fire=new Group()
 private readonly blueLid=new Group()
 private readonly weave=new SkyVesselWeave()
 private readonly silk=this.weave.root
 private readonly shell=new MeshBasicMaterial({color:0x11b399,transparent:true,opacity:.78,depthWrite:false,toneMapped:false})
 private readonly reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 private readonly origin=new Vector3()
 private readonly mouth=new Vector3()
 private readonly shift=new Vector3()
 private readonly front=pr()
 private readonly launch=pr()
 private readonly aim=pr()
 private readonly contact=pr()
 private readonly dock=pr()
 private readonly last=pr()
 private readonly previousTarget=pr()
 private readonly a=pr()
 private readonly b=pr()
 private readonly c=pr()
 private readonly hit=pr()
 private readonly ray=new Ray()
 private readonly inverse=new Quaternion()
 private readonly bounds=new Box3()
 private readonly exact=new Box3()
 private readonly light=new PointLight(0x49edc7,0,2.3,1.3)
 private turning=-1
 private chimes=0
 private stowing=false
 private sealTime=0
 private t=0
 private orbit=0
 private bearing=0
 private since=0
 private wrapAt=0
 private heldLast=0
 private dropped=-10
 private cueUntil=-10
 private problem=''
 private outcome=''
 private begin=-5
 private attachmentTime=0
 private waitTo=0
 private success=false
 private shown=false
 private phase:Stage='off'
 constructor(scene:Object3D,private field:Field,spawn:Vector3,_tell:(s:string)=>void,
   private readonly layer=1,private readonly note:(id:string,volume?:number)=>void=()=>{},private readonly view?:View){
  this.origin.copy(spawn)
  scene.add(this.root);this.root.add(this.vessel,this.target,this.light,this.silk,this.rim,this.ball)
  this.root.name='虚天鼎 · 卷回乾蓝鼎'
  this.vessel.name='虚天鼎（闭盖）';this.vessel.visible=false;this.vessel.add(this.lid)
  this.lid.name='鼎盖 · 第一层不可揭起'
  const center=bronze(0x36896c),trim=bronze(0xd3b869),end=bronze(0x24524d)
  center.emissive.setHex(0x135748);trim.emissive.setHex(0x7e581e);end.emissive.setHex(0x123431)
  const ring=(r:number,w:number)=>new TorusGeometry(r,w,7,32).rotateX(PI/2)
  const lat=(p:number[][])=>new LatheGeometry(p.map(([x,y])=>new Vector2(x,y)),40)
  this.vessel.add(new Mesh(lat([[.05,.10],[.195,.12],[.255,.187],[.303,.303],[.306,.375],[.256,.453],[.288,.489],[.307,.506]]),center))
  for(const [y,r] of [[.194,.262],[.343,.311],[.487,.296]]){
    const rim=new Mesh(ring(r,.016),trim);rim.position.y=y;this.vessel.add(rim)
  }
  const cover=new Mesh(lat([[.292,.503],[.289,.53],[.252,.565],[.181,.594],[.079,.610],[0,.614]]),end)
  const bead=new Mesh(new OctahedronGeometry(.077,1),trim);bead.position.y=.65
  this.lid.add(cover,bead)
  for(let i=0;i<3;i++){
    const angle=i*PI*2/3
    const leg=new Mesh(new CylinderGeometry(.049,.033,.20,7),end)
    leg.position.set(.18*cos(angle),.10,.18*sin(angle));leg.rotation.set(.29*sin(angle),0,.25*cos(angle));this.vessel.add(leg)
  }
  for(const s of [-1,1]){
    const handle=new Mesh(new TorusGeometry(.099,.021,7,18),trim)
    handle.position.set(.33*s,.454,0);handle.rotation.y=PI/2;this.vessel.add(handle)
  }
  // Ch.1100: the other vessel is already open and carries a blue flame.
  // The lid on the player's vessel stays seated throughout. No inventory transfer.
  this.target.name='乾蓝鼎 · 练场飞鼎'
  const blue=bronze(0x37609b),ice=bronze(0x80c1ef)
  blue.emissive.setHex(0x0a3382);ice.emissive.setHex(0x347dda)
  const bowl=new Mesh(lat([[0,-.20],[.19,-.17],[.253,-.09],[.262,.078],[.223,.142],[.236,.18],[.193,.18],[.17,.06],[0,.035]]),blue)
  // Only the fleeing practice vessel opens. The player vessel's lid is
  // never animated (ch.1161: opening it is the separate second-layer act).
  this.blueLid.name='乾蓝鼎 · 蓝焰破盖'
  const blueCap=new Mesh(lat([[.234,0],[.223,.024],[.104,.060],[0,.072]]),blue)
  const top=new Mesh(new OctahedronGeometry(.046,1),ice);top.position.y=.097
  this.blueLid.add(blueCap,top,new Mesh(ring(.226,.014),ice))
  this.target.add(bowl,this.fire,this.blueLid)
  for(const y of [-.108,.075,.18]){
   const belt=new Mesh(ring(y>.09?.229:y>0?.264:.236,.016),ice);belt.position.y=y;this.target.add(belt)
  }
  for(const sign of [-1,1]){
   const handle=new Mesh(new TorusGeometry(.079,.018,7,16),ice)
   handle.position.set(.27*sign,.12,0);this.target.add(handle)
  }
  for(let i=0;i<3;i++){
   const a=PI*2*i/3,leg=new Mesh(new CylinderGeometry(.03,.025,.145,7),blue)
   leg.position.set(.161*cos(a),-.21,.161*sin(a));this.target.add(leg)
   const plume=new Mesh(new OctahedronGeometry(1),new MeshBasicMaterial({color:i===1?0xb4f9ff:0x3798ff,toneMapped:false}))
   plume.scale.set(.081,i===1?.247:.159,.09);plume.rotation.z=(1-i)*.25
   plume.position.set((i-1)*.094,.26,0);this.fire.add(plume)
  }
  this.ball.name='再弹鼎 · 青丝结球'
  const orb=new Mesh(new SphereGeometry(.363,32,24),this.shell)
  orb.renderOrder=7
  this.ball.add(orb,this.weave.braid())
  this.cancel()
 }
 get equipped(){return this.shown}
 get lidClosed(){return this.lid.position.lengthSq()===0&&this.lid.quaternion.w===1}
 get bound(){return this.phase==='bind'||this.phase==='near'||this.phase==='wrap'||this.phase==='sealed'}
 get complete(){return this.success}
 get countered(){return this.phase==='bind'&&this.t-this.attachmentTime>=IMPACT&&this.t-this.attachmentTime<REGROUP}
 get state(){return this.phase}
 private get wait(){return max(0,this.waitTo-this.t)}
 // The second X belongs to the same casting, not another paid launch.
 get cooldown(){return this.bound?0:this.wait}
 private get remaining(){return this.attachmentTime+HOLD-WRAP-this.t}
 get canWrap(){return this.phase==='near'&&this.remaining>0&&this.target.position.distanceToSquared(this.dock)<.0144}
 private get reason(){
  if(!this.shown)return '先祭虚天鼎'
  if(this.layer<1)return '须炼成第一层通宝诀'
  if(this.phase==='raising')return '小鼎正起'
  if(this.phase==='windup')return '青丝在途，保持朝向'
  if(this.countered)return '金文震丝 · 稳住朝向'
  if(this.phase==='bind')return this.t-this.attachmentTime>=REGROUP?'青丝重聚 · 正在卷回':'已缠住，正在卷回'
  if(this.phase==='near')return this.canWrap?undefined:'来不及结球，待青丝收回'
  if(this.phase==='wrap')return '正在结球'
  if(this.phase==='sealed')return '青丝已结球，收回虚天鼎'
  if(this.wait>0)return '回气 '+seconds(this.wait)
  return this.problem||undefined
 }
 get controls():PracticeControls{
  return {
   F:{name:this.shown?'收鼎':this.phase==='retract'?'收鼎中':'祭鼎',reason:this.phase==='retract'?'等鼎归位':undefined},
   X:{name:this.canWrap?'弹鼎结球':'青丝缚器',reason:this.reason}
  }
 }
 get promptKey(){
  if(this.phase==='retract')return null
  if(!this.shown||this.success)return 'F'
  return this.reason?null:'X'
 }
 get cue(){
  if(this.phase==='retract')return this.stowing?'青球入袖 · 仅试演':'虚天鼎收回中'
  if(!this.shown)return this.success?'再练 · 或 F8 返回':'祭出闭盖虚天鼎'
  if(this.canWrap)return '再弹鼎结球 · 余 '+seconds(this.remaining)
  if(this.success)return '青丝成球 · 拂袖收鼎'
  if(this.phase==='ready'&&this.outcome&&this.t<this.cueUntil)return this.outcome+(this.wait>0?' · 回气 '+seconds(this.wait):'')
  return this.reason||'出青丝 · 卷住乾蓝鼎'
 }
 toggle(p:Player){
  if(this.phase==='retract')return false
  if(this.shown){
   this.stowing=this.phase==='sealed'
   this.release()
   if(this.stowing){
    // The ball is a rehearsal prop; F folds it away without a loot event.
    this.ball.visible=true
    this.contact.copy(this.ball.position);this.target.visible=false
    this.dropped=this.t+RETURN
   }
   this.shown=false;this.phase='retract';this.since=this.t
   this.note('conceal-gather',.16);return true
  }
  if(p.mode!=='ground'||p.health<=0)return false
  this.turning=this.orbit;this.stowing=false
  this.success=false;this.shown=this.vessel.visible=true;this.phase='raising';this.since=this.t
  this.problem=this.outcome='';this.poseVessel(p,p.yaw,1)
  this.vessel.scale.setScalar(.12);this.note('censer-wake',.20);return true
 }
 cast(p:Player,yaw:number){
  if(!this.shown||this.layer<1||p.mode!=='ground'||p.health<=0)return false
  if(this.phase==='near'){
   if(!this.canWrap||this.sight(p,yaw,true)||!this.closeEnough(p))return false
   this.phase='wrap';this.wrapAt=this.t;this.rim.visible=false;this.note('ring-stone',.27)
   return true
  }
  if(this.phase!=='ready'||this.wait>0)return false
  this.problem=this.sight(p,yaw)||this.stock(p)
  if(this.problem)return false
  this.begin=this.t;this.phase='windup';this.outcome='';this.bearing=yaw
  this.launch.copy(this.mouth);this.front.copy(this.launch)
  // One intercept, not an attachment that homes through scenery.
  this.flightPoint(this.orbit+FLIGHT,this.aim)
  this.note('paper-pierce',.26);return true
 }
 private release(){
  if(this.bound)this.dropped=this.t
  this.silk.visible=this.rim.visible=this.ball.visible=false
  this.light.intensity=0
 }
 cancel(){
  this.release();this.shown=this.vessel.visible=this.success=false
  this.phase='off';this.begin=-5;this.dropped=-10;this.problem=this.outcome=''
  this.stowing=false;this.turning=-1;this.target.visible=true
  this.poseTarget()
 }
 private fail(hint:string){
  this.release();this.cueUntil=this.t+.94;this.phase='ready';this.outcome=hint
  this.note('conceal-gather',.13)
 }
 private stock(p:Player){return p.qi<COST?'灵力不足 12 · F8 重开练场':''}
 private sight(p:Player,yaw:number,held=false){
  if(p.mode!=='ground'||p.health<=0)return '须在地面催鼎'
  const target=this.target.position,dx=target.x-p.position.x,dz=target.z-p.position.z
  const d=Math.hypot(dx,dz),angle=atan2(dx,-dz)-yaw,gap=atan2(sin(angle),cos(angle))
  if(d>(held?CAST_RANGE+.2:CAST_RANGE))return '走近蓝焰小鼎'
  if(d<(held?.58:1.9))return '退开两步再催丝'
  if(abs(gap)>(held?.96:.36)||held&&cos(yaw-this.bearing)<.83)return gap>0?'向右转，对准蓝焰':'向左转，对准蓝焰'
  if(this.view){
   const {camera,pitch}=this.view
   if(abs(pitch)>.38)return pitch>0?'压低镜头，找蓝焰':'抬起镜头，找蓝焰'
   const ndc=this.a.copy(target).sub(camera.position).applyQuaternion(this.inverse.copy(camera.quaternion).invert())
   if(ndc.z>=0)return '让乾蓝鼎回到画面'
   ndc.applyMatrix4(camera.projectionMatrix)
   if(abs(ndc.x)>.96||abs(ndc.y)>.96||abs(ndc.z)>1)return '让乾蓝鼎回到画面'
   if(!seeing(camera.position,target,this.field))return '视线受阻，侧移看清乾蓝鼎'
  }
  this.b.copy(p.position);this.b.y+=1.4
  return seeing(this.mouth,target,this.field)&&seeing(this.b,target,this.field)&&seeing(this.b,this.mouth,this.field)?'':'前有遮挡，换个位置'
 }
 private closeEnough(p:Player){
  const target=this.target.position
  return Math.hypot(target.x-p.position.x,target.z-p.position.z)<1.98&&target.distanceToSquared(this.mouth)>.67**2
 }
 private poseVessel(p:Player,yaw:number,t:number){
  const x=p.position.x+sin(yaw)*.63-cos(yaw)*.84,z=p.position.z-cos(yaw)*.63-sin(yaw)*.84
  this.shift.set(x,p.position.y+.91+.031*sin(this.t*4.1),z)
  this.vessel.position.lerp(this.shift,t);this.vessel.rotation.y=.21*yaw+.18*sin(this.t*1.3)
  this.mouth.copy(this.vessel.position).addScaledVector(up,.51)
 }
 private flightPoint(t:number,out:Vector3){
  // Predict the same curved turn after F that the fleeing blue vessel uses.
  const age=t-this.turning,k=age<1?sin(PI*clamp(age))**2:0
  const x=this.origin.x+1+.47*sin(t*2.24)-.53*k,z=this.origin.z-5.05+.37*cos(t*1.91)-.82*k
  const y=this.field.ground(x,z,this.origin.y+.65)
  return out.set(x,(Number.isFinite(y)?y:this.origin.y)+1.49+.12*sin(t*3),z)
 }
 private poseTarget(){
  this.flightPoint(this.orbit,this.target.position)
  this.target.rotation.set(.12+.12*sin(this.orbit*1.8),this.orbit*.73,.14*sin(this.orbit*2.3))
  this.target.scale.setScalar(1)
  const age=this.orbit-this.turning
  this.blueLid.visible=this.turning<0||age<.30
  const pop=this.turning<0?0:clamp(age/.30)
  this.blueLid.position.set(-.45*pop,.18+.89*pop,-.19*pop)
  this.blueLid.rotation.z=pop*2.38
  this.blueLid.scale.setScalar(1-smooth((pop-.54)/.46))
  this.fire.visible=this.turning>=0&&age>.02
  this.fire.scale.y=this.reduced?1:.95+.17*sin(this.t*14)+.66*sin(PI*clamp(age/.6))
  this.fire.rotation.z=this.reduced?0:.46*sin(PI*2*clamp(age))
 }
 private blocked(a:Vector3,b:Vector3,r:number){
  const d=this.c.copy(b).sub(a),length=d.lengthSq()
  if(length<1e-10)return false
  this.ray.set(a,d.normalize())
  this.bounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByScalar(r)
  for(const {box} of this.field.colliders){
   if(!box.intersectsBox(this.bounds))continue
   this.exact.copy(box).expandByScalar(r)
   if(this.exact.containsPoint(a)||this.ray.intersectBox(this.exact,this.hit)&&this.hit.distanceToSquared(a)<=length)return true
  }
  return false
 }
 private advance(p:Player,yaw:number){
  if(this.sight(p,yaw)){this.fail('偏离目标，未耗灵');return}
  const age=this.t-this.begin,u=clamp(age/FLIGHT)
  this.last.copy(this.front)
  this.front.copy(this.launch).lerp(this.aim,u)
  this.front.y+=.57*sin(PI*u)
  if(this.blocked(this.last,this.front,.018)){this.fail('青丝受阻，未耗灵');return}
  // Swept approach in the moving training vessel's frame; a near miss
  // cannot turn into a bind just because a wind-up timer has expired.
  const delta=this.a.copy(this.last).sub(this.previousTarget)
  const chord=this.b.copy(this.front).sub(this.target.position).sub(delta)
  const f=clamp(-delta.dot(chord)/max(1e-10,chord.lengthSq()))
  if(delta.addScaledVector(chord,f).lengthSq()>.244**2){
   if(u>=1)this.fail('青丝落空，未耗灵')
   else this.paint(u)
   return
  }
  if(p.qi<COST){this.fail('灵力不足，青丝已收');return}
  this.chimes=0;this.blueLid.visible=false
  p.qi-=COST;this.phase='bind';this.attachmentTime=this.t;this.waitTo=this.t+2.75;this.heldLast=0
  this.contact.copy(this.target.position)
  const s=sin(yaw),c=cos(yaw)
  this.dock.set(p.position.x+.92*c+1.12*s,p.position.y+1.4,p.position.z+.92*s-1.12*c)
  this.note('block',.29)
 }
 private haul(p:Player,yaw:number){
  if(this.sight(p,yaw,true)){this.fail('失去牵引，乾蓝鼎已松脱');return}
  const age=this.t-this.attachmentTime,q=this.target.position
  if(age>HOLD){this.fail('未及时弹鼎，青丝已松');return}
  if(this.phase==='bind'){
   const u=reel(age),previous=this.heldLast
   const counter=(age-IMPACT)/(REGROUP-IMPACT)
   if(counter>=0&&this.chimes<3&&counter>=this.chimes*.235){
    this.note('block',this.chimes===0?.24:.13);this.chimes++
   }
   this.last.copy(q)
   // Integrate the pull instead of teleporting to the destination. Disturbed
   // or obstructed practice vessels really have to reach the side of the caster.
   q.addScaledVector(this.a.copy(this.dock).sub(this.contact),u-previous)
   q.y+=.34*(sin(PI*u)-sin(PI*previous));this.heldLast=u
   if(this.blocked(this.last,q,.24)){
    q.copy(this.last);this.fail('卷回受阻，已松开');return
   }
   this.target.rotation.z=.18*(1-u)+(!this.reduced&&this.countered?.22*sin(PI*counter*4):0);this.fire.visible=u<.84
   this.fire.scale.y=max(.1,1-u)
   if(u>=1){
    if(!this.closeEnough(p)||q.distanceToSquared(this.dock)>.0144){this.fail('未卷回身侧，已松开');return}
    this.phase='near';this.note('ring-stone',.13)
   }
  }else if(!this.closeEnough(p)||q.distanceToSquared(this.dock)>.0144){
   this.fail('离开乾蓝鼎，已松开');return
  }
  this.front.copy(q)
  this.rim.visible=this.canWrap
  if(this.rim.visible){
   this.rim.position.copy(q)
   if(this.view)this.rim.quaternion.copy(this.view.camera.quaternion)
   this.rim.geometry.setDrawRange(0,6*Math.ceil(48*clamp(this.remaining/(HOLD-PULL-WRAP))))
  }
  if(this.phase==='wrap'){
   const second=clamp((this.t-this.wrapAt)/WRAP),u=clamp((second-.36)/.64)
   // A wall clipping the growing shell cannot be ignored simply because
   // the centre line still has line of sight. No additional mana cost.
   this.bounds.setFromCenterAndSize(q,this.a.setScalar(.52+.24*u))
   if(this.field.colliders.some(({box})=>box.intersectsBox(this.bounds))){
    this.fail('结球受阻，青丝已松');return
   }
   this.ball.position.copy(q);this.ball.visible=u>0
   this.ball.scale.set(1+.32*(1-u),.12+.88*smooth(u),1+.32*(1-u))
   this.shell.opacity=.12+.82*smooth(u)
   if(!this.reduced)this.ball.rotation.y=u*1.28
   if(u>=1){
    this.phase='sealed';this.sealTime=this.t;this.success=true
    this.silk.visible=this.target.visible=false
    this.note('three-flames-shield',.18)
    this.light.position.copy(q);this.light.intensity=.65
    return
   }
  }
  this.paint(1)
 }
 update(dt:number,p:Player,yaw:number){
  this.t+=dt
  if(!this.bound&&!this.stowing){
   const back=this.t-this.dropped
   this.previousTarget.copy(this.target.position)
   if(back<.13)this.target.scale.setScalar(max(.005,1-smooth(back/.13)))
   else{
    this.orbit+=dt;this.poseTarget()
    if(back<.29)this.target.scale.setScalar(max(.005,smooth((back-.13)/.16)))
   }
  }
  if(this.phase==='retract'){
   const u=clamp((this.t-this.since)/(this.stowing?RETURN:.24))
   if(this.stowing){
    const s=sin(this.bearing),c=cos(this.bearing)
    const sleeve=this.a.copy(p.position)
    sleeve.x+=.31*c+.23*s;sleeve.z+=.31*s-.23*c;sleeve.y+=1.15
    this.ball.position.copy(this.contact).lerp(sleeve,smooth(u))
    this.ball.position.y+=.20*sin(PI*u)
    this.ball.scale.setScalar(1-smooth(u))
   }
   this.vessel.scale.setScalar(max(.01,1-smooth(u)))
   this.vessel.position.lerp(this.shift.copy(p.position).addScaledVector(up,1.22),1-Math.exp(-dt*12))
   if(u>=1){
    this.vessel.visible=this.ball.visible=this.stowing=false
    this.turning=-1;this.target.visible=true;this.poseTarget()
    if(this.success){this.target.scale.setScalar(.005);this.dropped=this.t-.13}
    this.phase='off'
   }
   return
  }
  if(!this.shown)return
  this.poseVessel(p,yaw,1-Math.exp(-dt*14))
  if(this.phase==='raising'){
   const u=clamp((this.t-this.since)/.16)
   this.vessel.scale.setScalar(.12+.88*smooth(u))
   if(u>=1)this.phase='ready'
  }
  if(this.phase==='ready')this.problem=this.sight(p,yaw)||this.stock(p)
  if(this.phase==='windup')this.advance(p,yaw)
  if(this.phase==='sealed'){
   if(!this.closeEnough(p)||p.mode!=='ground'||p.health<=0)this.toggle(p)
   else if(!this.reduced){
    const age=this.t-this.sealTime
    this.ball.rotation.y=1.28+age*.71
    this.ball.position.y=this.dock.y+.045*sin(age*4.2)
    this.light.intensity=.47+.18*cos(age*4.2)
   }
   return
  }
  if(this.bound)this.haul(p,yaw)
 }
 private paint(travel:number){
  const counter=this.phase==='bind'?(this.t-this.attachmentTime-IMPACT)/(REGROUP-IMPACT):-1
  const second=this.phase==='wrap'?clamp((this.t-this.wrapAt)/WRAP):0
  this.weave.draw(this.mouth,this.front,travel,this.bound,counter,second,this.t,this.view?.camera.quaternion,this.reduced)
  this.light.position.copy(this.mouth)
  this.light.intensity=this.bound?.58:.38
  if(this.countered){
   this.light.position.lerp(this.front,.62)
   this.light.color.setHex(0xffad46)
   this.light.intensity=this.reduced?.60:.68+.50*sin(PI*counter)
  }else{
   this.light.color.setHex(0x49edc7)
   if(second>0)this.light.position.lerp(this.front,clamp(second/.36))
  }
 }
}

