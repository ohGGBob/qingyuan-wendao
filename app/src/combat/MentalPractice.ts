import { Box3,BoxGeometry,CapsuleGeometry,CylinderGeometry,Group,Mesh,MeshStandardMaterial,Scene,SphereGeometry,Vector3 } from 'three'
import {SensePracticeGround} from './SensePracticeGround'
import {SenseField} from './SenseField'
import {SenseFieldVisual,type SenseVisualPhase} from './SenseFieldVisual'
import {PressureField,type PressureReaction} from './PressureField'
import {PressureFieldVisual,type PressureMark,type PressureLabel} from './PressureFieldVisual'
import {PressureFocus,type PressureFocusTarget,type PressureFocusResult} from './PressureFocus'
import type {SenseReadout} from '../ui/SenseStatusHud'
import type {Glimpse,MentalDrill,MentalRealm,Presence,PressureResponse} from './MentalArts'
interface Player {position:Vector3;health:number;mode:string}
interface World {
 ground(x:number,z:number,fromY?:number):number
 colliders:{box:Box3}[]
 surface(x:number,z:number):string
}
type Side={upperLeg:Mesh,lowerLeg:Mesh,foot:Mesh,upperArm:Mesh,forearm:Mesh,palm:Mesh}
type Style={root:Group,body:Mesh,head:Mesh,knees:Group,sides:Side[],pose:number,catchBreath?:number}
const dollBody=new CapsuleGeometry(.237,.45,4,12)
const dollHead=new SphereGeometry(.138,16,12)
const robeLeg=new CylinderGeometry(.095,.117,1,9)
const sleeve=new CylinderGeometry(.074,.108,1,9)
const clothTrim=new CylinderGeometry(.25,.25,.046,12)
const footShape=new BoxGeometry(.155,.097,.287)
const handShape=new SphereGeometry(.078,11,8)
const hairShape=new SphereGeometry(.142,12,8,0,Math.PI*2,0,Math.PI*.53)
const bunShape=new SphereGeometry(.068,10,8)
const lapelShape=new BoxGeometry(.046,.29,.016)
const badgeShape=new BoxGeometry(.037,.11,.018)
const upright=new Vector3(0,1,0),center=new Vector3(),direction=new Vector3()
const hipN=new Vector3(), kneeN=new Vector3(), ankleN=new Vector3(), shoulderN=new Vector3(), elbowN=new Vector3(), handN=new Vector3()
function link(mesh:Mesh,a:Vector3,b:Vector3){
 direction.copy(b).sub(a);const span=direction.length()
 mesh.position.copy(center.copy(a).lerp(b,.5))
 mesh.scale.y=Math.max(.01,span)
 if(span>.001)mesh.quaternion.setFromUnitVectors(upright,direction.multiplyScalar(1/span))
}
function stance(m:Style,t:number,r?:PressureReaction,lift=0,pause=0){
 for(const [i,l] of m.sides.entries()){
  const s=i?1:-1
  hipN.set(s*.116,.71-.343*t,-.035-.093*t)
  kneeN.set(s*(.125+.023*t),.364-.206*t,.019+.205*t)
  ankleN.set(s*(.131+.006*t),.119-.027*t,-.018-.202*t)
  shoulderN.set(s*.223,1.29-.635*t,.023+.222*t)
  elbowN.set(s*(.267+.064*t),.982-.744*t,.054+.303*t)
  handN.set(s*(.244+.093*t),.733-.668*t,.107+.412*t)
  // Both feet must not skate with the root. Reuse the actual clipped
  // displacement: lead foot, weight transfer, trailing foot. On withdrawal
  // the same path plays in reverse, never exceeding the allowed endpoint.
  let stepLift=0
  if(r?.recoil&&r.shift.lengthSq()>0){
   const first=(r.shift.x<0?-1:1)===s
   const u=Math.max(0,Math.min(1,2*r.recoil-(first?0:1)))
   const rel=u*u*(3-2*u)/r.recoil-1
   const sole=.078*Math.sin(Math.PI*u)
   stepLift=sole+r.shift.y*rel
   ankleN.addScaledVector(r.shift,rel);ankleN.y+=sole
   kneeN.addScaledVector(r.shift,rel*.54);kneeN.y+=sole*.74;kneeN.z+=sole
   const catchStep=4*r.recoil*(1-r.recoil)
   elbowN.x+=s*.091*catchStep;handN.x+=s*.154*catchStep;handN.z+=.11*catchStep;handN.y+=.046*catchStep
  }
  shoulderN.y+=lift;elbowN.y+=.48*lift
  // A halted word, not paralysis: just the speaker catches a sleeve
  // against the collar. Keep the free arm and both feet undisturbed.
  if(i===1&&pause>0){
   const arc=Math.sin(Math.PI*pause)
   elbowN.x+=.154*pause;elbowN.y+=.118*pause;elbowN.z+=.104*pause+.064*arc
   handN.x-=.061*pause;handN.y+=.588*pause;handN.z+=.167*pause+.172*arc
  }
  link(l.upperLeg,kneeN,hipN);link(l.lowerLeg,ankleN,kneeN)
  link(l.upperArm,elbowN,shoulderN);link(l.forearm,handN,elbowN)
  l.palm.position.copy(handN);l.palm.scale.set(.82,1-.21*t,.84+.22*t)
  const pitch=.24*t
  l.foot.position.set(ankleN.x,.004+stepLift+.0485*Math.cos(pitch)+.1435*Math.sin(pitch),ankleN.z+.052-.073*t)
  l.foot.rotation.set(pitch,s*.076,0,'YXZ')
 }
}
const mats=new Map<number,MeshStandardMaterial>()
const material=(color:number)=>{let m=mats.get(color);if(!m){m=new MeshStandardMaterial({color,roughness:.83});mats.set(color,m)}return m}
function makeFigure(color:number):Style{
 const root=new Group(),knees=new Group();const robe=material(color),skin=material(0xd49c78),dark=material(0x25242a),trim=material(0x364247)
 const body=new Mesh(dollBody,robe),head=new Mesh(dollHead,skin)
 body.position.y=1.03;head.position.y=1.56
 const belt=new Mesh(clothTrim,trim);belt.position.y=-.238;body.add(belt)
 for(const side of [-1,1]){
  const flap=new Mesh(lapelShape,trim);flap.rotation.z=side*.42;flap.position.set(side*.071,.128,.225);body.add(flap)
 }
 const badge=new Mesh(badgeShape,material(0x687c69));badge.position.set(.126,.085,.241);body.add(badge)
 const hair=new Mesh(hairShape,dark);hair.position.set(0,.028,-.016);head.add(hair)
 const knot=new Mesh(bunShape,dark);knot.position.set(0,.151,-.065);head.add(knot)
 const sides:Side[]=[]
 for(let i=0;i<2;i++){
  const upperLeg=new Mesh(robeLeg,robe),lowerLeg=new Mesh(robeLeg,robe),foot=new Mesh(footShape,dark),
   upperArm=new Mesh(sleeve,robe),forearm=new Mesh(sleeve,robe),palm=new Mesh(handShape,skin)
  knees.add(upperLeg,lowerLeg,foot,upperArm,forearm,palm)
  sides.push({upperLeg,lowerLeg,foot,upperArm,forearm,palm})
 }
 root.add(body,knees,head)
 for(const mesh of [body,head,...knees.children])mesh.castShadow=true
 const style={root,body,head,knees,sides,pose:0};stance(style,0);return style
}
type Witness=Presence&{mesh:Style;before:Vector3;response:PressureResponse;translation:Vector3;focusId:string;stamp:PressureMark}
const neutral:PressureReaction={response:'none',down:0,recoil:0,flinch:0,hush:false,protected:false,blocked:false,shift:new Vector3()}
const canClipRemote=(result:PressureFocusResult)=>result.state==='lost'||result.state==='warded'||result.state==='invalid'
export class MentalPractice{
 readonly root=new Group()
 readonly witnesses:Witness[]=[]
 readonly realm:MentalRealm
 readonly kind:MentalDrill
 observed:Glimpse[]=[]
 private identifiedWitness?:Witness
 readonly field?:SenseField
 readonly pressure?:PressureField
 readonly pressureVisual?:PressureFieldVisual
 readonly remotePressure?:PressureFocus
 private readonly focusRoster:PressureFocusTarget[]=[]
 private readonly pressureMarks:PressureMark[]=[]
 private readonly backStep=new Vector3()
 private remoteVisible=false
 readonly visual?:SenseFieldVisual
 private confirmedTime=0
 private castSerial=0
 private audioSense=''
 private breathPhase=0
 private pressurePhase=''
 private fieldPhase=''
 private screenGrace=0
 get active(){return this.pressure?.active??this.field?.active??false}
 get completed(){return this.pressure?.completed??(!!this.identifiedWitness&&!this.combined)}
 private get readyToReplay(){return this.completed&&!!this.field&&!this.combined&&this.confirmedTime<=0}
 private lessonGround?:SensePracticeGround
 constructor(scene:Scene,world:World,origin:Vector3,kind:MentalDrill,private readonly notice:(text:string)=>void,private readonly combined=false,private readonly sound:(name:string,gain:number)=>void=()=>{}){
  this.kind=kind;this.realm=kind==='core-sense'?'结丹':'元婴';
  scene.add(this.root);this.root.name='神识与灵压 · 独立练习'
  const pressure=kind==='nascent-pressure'
  if(!pressure&&!this.combined)this.lessonGround=new SensePracticeGround(this.root,world,origin)
  if(pressure)this.pressure=new PressureField(this.realm,world,{repeatable:combined})
  if(this.realm==='元婴'){
   this.pressureVisual=new PressureFieldVisual(this.root)
   this.remotePressure=new PressureFocus(()=>this.root.parent&&this.root.visible?this.focusRoster:[],this.realm)
  }
  if(!pressure){
   const wards=this.lessonGround?[this.lessonGround.screen]:undefined
   this.field=new SenseField(this.realm,{colliders:world.colliders,ground:(x,z,y)=>world.ground(x,z,y),wards})
   this.visual=new SenseFieldVisual(this.root)
  }
  const layout:readonly [string,number,number,MentalRealm,number,boolean,boolean?][] = pressure?
   [['近处低阶甲',-1.14,3.3,'炼气',0x485c63,false],['近处低阶乙',1.22,3.1,'筑基',0x796346,false],
    ['结丹旁观者',0,6.2,'结丹',0x61687a,false],['被护同行者',-1.9,-1.35,'筑基',0x3b6b57,false,true],
    ['同境见证者',3.6,6.6,'元婴',0x556759,false]] :
   [['隐藏修士',-4.8,13.2,'筑基',0x566c66,true],['受隔挡的气息',1.3,15.8,'结丹',0x705b4b,true],
    ['远处气息',9.8,31.9,'结丹',0x786d54,true]]
  for(const [id,x,z,realm,color,concealed,favored] of layout){
   const px=origin.x+x,pz=origin.z-z,y=world.ground(px,pz,origin.y+2)
   const place=new Vector3(px,Number.isFinite(y)?y:origin.y,pz)
   const mesh=makeFigure(color);mesh.root.position.copy(place);mesh.root.visible=!concealed
   this.root.add(mesh.root)
   const focusId=kind+':'+this.witnesses.length,seal=id==='受隔挡的气息'?'screening':undefined
   this.witnesses.push({id,place,realm,concealed,seal:seal??'none',favored,mesh,before:place.clone(),response:'none',
    translation:new Vector3(),focusId,stamp:{at:mesh.root.position,head:1.78,level:0}})
   this.focusRoster.push({id:focusId,at:place,realm,seal,favored,height:1.72,identity:mesh.root})
  }
 }
 private get meetingScreen(){
  const s=this.field?.state
  return this.screenGrace>0&&s?.phase==='sweep'&&s.obstruction==='ward'
 }
 get cue(){
  if(this.pressure)return this.pressure.cue
  if(this.completed)return '已验明隐匿气息 · F8 返回'
  if(this.meetingScreen)return '遇到禁制 · 仍在探查'
  const s=this.field?.state
  // The last integration slice can include a contact after the sweep has
  // become memory. It is no longer a fresh collision in our readout.
  if(s?.phase==='echo'&&s.obstruction)return s.signals[0]?s.signals[0].sector+' · 余息渐淡，循迹靠近':'未察觉气息 · 转向再探'
  return s?.cue??''
 }
 readout(p:Player):SenseReadout{
  const state=this.field?.state,phase=state?.phase??'idle'
  if(this.completed)return {phase:'verified',title:'已验明',detail:this.readyToReplay?'K 重演，也可按 F8 返回':'试游不会改正式存档',canVerify:false,replayReady:this.readyToReplay}
  const near=this.canVerify(p),best=state?.signals[0],blocked=this.field?.active?state?.obstruction:null
  const denied=!!blocked&&!best?.live&&!this.meetingScreen
  // At phone width keep the admitted direction first, without separating
  // the last character of the obstruction hint onto a third line.
  const reading=phase==='sweep'&&best?.live
  const band=best?.band==='中'?'中距':best?.band==='近'?'近处':'远处'
  const title=near?'可近察':denied?(blocked==='ward'?'触到禁制':'此向受阻'):phase==='focus'?'凝识中':
   reading?band+'气息':phase==='sweep'?'外放中':best?'余息渐淡':phase==='echo'?'未察觉气息':'未展开'
  const trend=best?.live&&best.trend!=='静'?(best.trend==='近'?' · 正靠近':' · 正远去'):''
  const hint=best?best.sector+(reading?'':' · '+band+(best.live?'气息':'余息'))+(best.discernedRealm?' · '+best.discernedRealm:'')+trend:''
  const detail=near?'按 F 近身验明':denied?(hint||'转个方向再探'):hint+(blocked&&hint?'｜另有阻隔':'')||this.cue
  // Mention only a second admitted *live* direction. Never surface exact
  // distances, identities, screened subjects or a direction for a stale echo.
  const extra=best?.live?state?.signals.find((x,i)=>i>0&&x.live&&x.sector!==best.sector&&Math.abs(Math.atan2(Math.sin(x.bearing-best.bearing),Math.cos(x.bearing-best.bearing)))>=.29):undefined
  return {phase,title,detail,secondary:extra?.sector?extra.sector+'另有微息':undefined,canVerify:near,phaseProgress:state?.progress}
 }
 sense(p:Player,yaw:number){
  const f=this.field
  if(!f)return false
  if(this.completed){
   const w=this.identifiedWitness
   if(!w||!this.readyToReplay||!f.sweep(p,yaw))return false
   // Only re-hide the actor this isolated exercise just revealed.
   w.mesh.root.visible=false;w.concealed=true;this.identifiedWitness=undefined
   this.visual?.clear();this.beginSweep()
   this.notice('重演已开始 · 须重新近身验明')
   return true
  }
  if(f.state.phase==='focus')return f.releaseFocus()
  if(f.state.phase==='sweep'){
   const focus=f.focus();if(focus)this.sound('sense-focus',.68);return focus
  }
  const started=f.sweep(p,yaw)
  if(started)this.beginSweep()
  return started
 }
 private beginSweep(){this.screenGrace=this.lessonGround ? .14 : 0;this.castSerial++;this.fieldPhase='sweep';this.audioSense='';this.sound('sense-sweep',.75)}
 canVerify(p:Player){return !this.completed&&(this.field?.canVerify(p,this.witnesses)??false)}
 verify(p:Player){
  if(!this.field||this.completed)return false
  const picked=this.field.verify(p,this.witnesses)
  const w=picked&&this.witnesses.find(x=>x.id===picked.id)
  if(!w){this.notice('循回声走近，仍受阻就换个角度再探');return false}
  w.mesh.root.visible=true;w.concealed=false;this.identifiedWitness=w
  this.confirmedTime=.94;this.observed=[];this.field.cancel()
  this.sound('sense-verified',.75)
  this.notice('隐匿气息已近身验明 · 不改变正式存档');return true
 }
 /** Remote sense exposes only opaque markers, never witness names. */
 remoteTargets(){return this.remotePressure?.targets()??[]}
 selectRemote(id:string,p:Player):PressureFocusResult{
  if(this.pressure?.phase&&this.pressure.phase!=='idle')return {ok:false,text:'本体仍在施压 · 先收势',state:'busy'}
  const receipt=this.remotePressure?.selectRemote(id,p)??{ok:false,text:'未能借神识施压',state:'invalid'} as const
  if(receipt.ok)this.sound('pressure-rise',.52)
  return receipt
 }
 clearRemotePressure(){
  const was=!!this.remotePressure?.current||this.remoteVisible
  this.remotePressure?.clear()
  if(!was)return
  this.remoteVisible=false
  this.sound('pressure-clear',0)
  if(this.pressure?.phase==='rising'||this.pressure?.phase==='holding')return
  this.pressureVisual?.clear();this.clearPressurePose()
 }
 togglePressure(p:Player,yaw=0){
  const field=this.pressure;if(!field)return false
  this.clearRemotePressure()
  const active=field.active
  const ok=field.readyToReplay?field.replay(p,this.witnesses,yaw):field.toggle(p,this.witnesses,yaw)
  if(ok){
   this.pressurePhase=field.phase;this.sound(active?'pressure-release':'pressure-rise',.72)
   if(active)this.notice(field.cue)
  }
  return ok
 }
 clear(voluntary=false){
  const clearing=this.active||!!this.observed.length||this.confirmedTime>0
  this.clearRemotePressure()
  const hadPose=this.pressure?.phase&&this.pressure.phase!=='idle'
  this.field?.cancel();this.pressure?.cancel();this.visual?.clear();this.pressureVisual?.clear()
  if(hadPose)this.clearPressurePose()
  this.confirmedTime=0;this.screenGrace=0;this.observed=[];this.fieldPhase='';this.audioSense='';this.pressurePhase=''
  if(clearing){this.sound(this.pressure?'pressure-clear':'sense-clear',0);if(voluntary&&this.field)this.sound('sense-cancel',.58)}
 }
 tick(p:Player,dt:number,yaw=0){
  if(!Number.isFinite(dt)||dt<=0)return
  if(this.pressure||this.remotePressure)this.tickPressure(p,dt,yaw)
  if(this.field&&this.visual){
   const f=this.field,s=f.tick(p,dt,yaw,this.witnesses),best=s.signals[0]
   this.observed=f.glimpses(this.witnesses)
   this.confirmedTime=Math.max(0,this.confirmedTime-dt)
   // The edge of a broad first pass can graze the practice screen just
   // before an unrelated side echo settles. Acknowledge the screen now,
   // but don't reject the whole cast. Focus and solid obstacles never wait.
   if(s.phase!=='sweep'||best?.live||s.progress>=1)this.screenGrace=0
   else if(s.obstruction==='ward')this.screenGrace=Math.max(0,this.screenGrace-dt)
   const blocked=f.active&&!!s.obstruction&&!best?.live&&!this.meetingScreen
   let phase:SenseVisualPhase=this.confirmedTime>0?'confirmed':blocked?'blocked':s.phase==='focus'?'focus':best?'faint':s.phase==='echo'?'empty':s.phase==='sweep'?'sweep':'idle'
   // Grounding / UI blur can clear the model immediately; a dead actor cannot keep a confirmation veil.
   if(p.health<=0){this.clear();phase='idle'}
   if(this.fieldPhase!==s.phase&&s.phase==='echo'&&!best&&!s.obstruction)this.sound('sense-empty',.63)
   if(this.audioSense!==(blocked?'blocked':best&&best.live?'echo':'')){
    this.audioSense=blocked?'blocked':best&&best.live?'echo':''
    if(this.audioSense)this.sound(this.audioSense==='blocked'?'sense-blocked':'sense-echo',.64)
   }
   this.fieldPhase=s.phase
   this.visual.tick(dt,{origin:p.position,yaw,phase,bearing:best?.bearing,strength:best?.strength,certainty:best?.certainty,live:best?.live,progress:s.progress,focus:s.focus,realm:this.realm,pulse:this.castSerial,
    solidFront:phase==='blocked'&&s.obstruction==='solid'&&p.mode==='ground'?s.radius:undefined,
    echoes:s.signals.slice(1,3).map(x=>({bearing:x.bearing,strength:x.strength,live:x.live})),opacity:phase==='faint'?Math.max(.14,best?.strength??.14):undefined})
   return
  }
 }
 private clearPressurePose(){
  for(const w of this.witnesses){
   const m=w.mesh
   w.response='none';w.translation.set(0,0,0)
   m.root.position.copy(w.before);m.root.visible=!w.concealed;m.pose=m.catchBreath=0
   m.body.position.y=1.03;m.body.rotation.set(0,0,0)
   m.head.position.set(0,1.56,0);m.head.rotation.set(0,0,0)
   stance(m,0)
  }
 }
 private tickPressure(p:Player,dt:number,yaw:number){
  const f=this.pressure,remote=this.remotePressure
  const previous=remote?.current,wasVisible=this.remoteVisible
  f?.tick(p,dt,this.witnesses,yaw);remote?.tick(dt,p)
  const focus=remote?.current
  this.remoteVisible=!!focus
  if(previous&&!focus){
   this.sound('pressure-release',.52)
   const receipt=remote?.readout
   if(receipt&&canClipRemote(receipt))this.notice(receipt.text)
  }
  if(!f&&!focus){
   if(wasVisible){this.pressureVisual?.clear();this.clearPressurePose()}
   return
  }
  if(f&&this.pressurePhase!==f.phase){
   if(f.phase==='falling')this.sound('pressure-release',.67)
   else if(f.phase==='idle'&&(this.pressurePhase==='rising'||this.pressurePhase==='holding'))this.sound('pressure-clear',0)
   this.pressurePhase=f.phase
  }
  const witnessed=!!(f?.active&&f.witnessed)
  if(f){
   if(witnessed&&this.audioSense!=='pressure-seen'){
    this.audioSense='pressure-seen';this.sound('pressure-hold',.63);this.notice(f.cue)
   }
   else if(!witnessed)this.audioSense=''
  }
  const intensity=focus?.level??f?.level??0,marks=this.pressureMarks
  marks.length=0
  this.breathPhase=(this.breathPhase+dt*3.1)%(Math.PI*2)
  for(const w of this.witnesses){
   const m=w.mesh,selected=focus?.id===w.focusId?focus:null
   let r:PressureReaction=selected??f?.reaction(w.id)??neutral
   const down=r.down
   w.response=r.response;w.translation.copy(r.shift)
   if(selected&&f&&r.recoil>0){
    f.retreatOffset(this.backStep,p.position,w)
    w.translation.copy(this.backStep).multiplyScalar(r.recoil)
    r={...r,response:r.response,protected:r.protected,shift:w.translation}
   }
   if(!w.concealed||selected)m.root.visible=true
   else if(wasVisible)m.root.visible=false
   m.catchBreath=f?.phase==='idle'&&!selected?0:Math.min(1,Math.max(0,(m.catchBreath??0)+(r.hush?10:-8)*dt))
   const pause=m.catchBreath*m.catchBreath*(3-2*m.catchBreath)
   const air=.012*Math.sin(this.breathPhase+1.27*w.before.x)*(1-down*.93)*(1-pause)
   const relief=.053*Math.sin(Math.PI*down)*Math.min(1,Math.max(0,(m.pose-down)/(dt*2)))
   const lift=air+relief-.034*pause
   m.pose=down;stance(m,down,r,lift,pause)
   const look=r.attending??selected?.brace??0
   const angle=Math.atan2(p.position.x-w.place.x,p.position.z-w.place.z)
   const glance=Math.min(.58,Math.max(-.58,angle))*look*(1-down)
   m.body.position.y=1.03-.52*down+lift
   m.body.rotation.x=.93*down-r.recoil*.16+r.flinch*.055-.067*pause
   const bow=down*Math.PI*.5
   m.head.position.y=m.body.position.y+.53*Math.cos(bow)
   m.head.position.z=.50*Math.sin(bow)-.044*pause
   m.head.rotation.x=.60*down+r.flinch*.23+.20*pause
   m.head.rotation.y=glance
   m.root.position.copy(w.before).add(w.translation)
   // Sentiment tags are observational, tied to a visible exercise actor.
   // Screened or merely detected targets never enter this branch.
   const bearing=r.attending??0
   if((!m.root.visible||intensity<.09)||(selected===null&&focus))continue
   let label:PressureLabel|undefined,amount=0
   if(selected?.state==='resisted'){label='威压抗住';amount=selected.level}
   else if(r.hush){label='结丹 · 止言';amount=.92*intensity}
   else if(r.response==='press-down'){
    if(down>.84)label='伏地 · 失语'
    amount=.33+.61*down
   }else if(r.response==='step-back'&&r.recoil>.19){
    label='护持 · 退步';amount=.84*intensity
   }else if((down>.12||r.recoil>.12)&&(f?.phase==='falling'||selected?.phase==='releasing')){
    label='灵息回缓';amount=(.27+.64*intensity)*Math.max(down,r.recoil)
   }else if(r.response==='startled'&&(selected||bearing>.46)){
    label='结丹 · 察觉';amount=.74*intensity
   }else if(w.realm==='元婴'&&f?.active&&bearing>.59){
    label='同阶 · 未被压制';amount=.87*intensity
   }
   if(amount>.05){
    const stamp=w.stamp,dx=w.place.x-p.position.x,dz=w.place.z-p.position.z
    const side=Math.cos(yaw)*dx+Math.sin(yaw)*dz
    stamp.head=m.head.position.y+(down>.12?.44:.33)
    stamp.bias=down>.12&&Math.abs(side)>.22?30*Math.sign(side):0
    stamp.level=amount;stamp.label=label;marks.push(stamp)
   }
  }
  this.pressureVisual?.tick(dt,focus?.at??p.position,intensity,marks)
 }
}
