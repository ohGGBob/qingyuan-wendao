import * as T from 'three';
import type {Player} from '../types';
import {CharacterSculptor} from '../character/CharacterSculptor';
import {SkeletonAnimator} from '../character/SkeletonAnimator';
import {WardInnBellReach,wardInnKnockCycle} from '../character/WardInnBellReach';
import type {WardInnRoom} from '../world/harbor/WardInnRoom';
import {WardInnBellAnnex} from '../world/harbor/WardInnBellAnnex';
import {WardInnBellProp} from '../world/harbor/WardInnBellProp';
import type {WorldBuilder} from '../world/WorldBuilder';
import {Physics} from '../engine/Physics';
import {WardInnBellExit,wardInnSafeSunTrade} from './WardInnBellExit';
import {WardInnBellRules,type WardInnBellReceipt} from './WardInnBellRules';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const make=(name:keyof HTMLElementTagNameMap,text='')=>{const node=document.createElement(name);node.textContent=text;return node}
const actor=():Player=>({position:V(),velocity:V(),mode:'ground',yaw:0,health:100,maxHealth:100,qi:0,maxQi:0,stamina:100,maxStamina:100,herbs:0,stones:0,pearls:0,invulnerable:0})
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const intro=[
 {who:'韩立',text:'你们帮主近来有什么动静？说说你知道的。'},
 {who:'孙二狗',text:'他近日常去西城，几位护法总跟着。帮里的事，小人也还没做得了主。'},
 {who:'孙二狗',text:'帮中比我资历深的人不少。公子肯相助，小人还是怕镇不住他们。'},
 {who:'韩立',text:'我会让曲魂暂时跟着你。你先等一等，他就在隔屋。'},
] as const

export type WardInnExitReceipt={sunLeftInn:true;quHunFollowed:true}
const goodbye=[
 {who:'韩立',text:'帮主若遭变故，你便接手四平帮。那位见过两名修仙人的目击者，要好好带来，我有话问。'},
 {who:'孙二狗',text:'小人记下了，一定将他安然带到。'},
 {who:'韩立',text:'去准备吧，曲魂跟你一道。'},
] as const
export class WardInnBellPlay{
 readonly annex:WardInnBellAnnex
 readonly prop:WardInnBellProp
 readonly rules:WardInnBellRules
 private readonly sun=new CharacterSculptor('dockBroker')
 private readonly qh=new CharacterSculptor('broad')
 private readonly sp=actor()
 private readonly qp=actor()
 private readonly sa:SkeletonAnimator
 private readonly qa:SkeletonAnimator
 private readonly motor:Physics
 private readonly arm:WardInnBellReach
 private readonly receiver:WardInnBellReach
 private readonly panel=make('section')
 private readonly normal:T.Vector3
 private readonly side:T.Vector3
 private readonly knot:T.Vector3
 private readonly giverSpot:T.Vector3
 private readonly receiverSpot:T.Vector3
 private readonly lens={eye:V(),focus:V(),shot:'ward-inn-bell-knocking',fov:45,blend:.92}
 private introPage=-1
 private introAge=0
 private introDone=false
 private signature=''
 private stroke=-1
 private startTaps=0
 private handing=-1
 private pauseAge=0
 private quhunStep=0
 private lastTip?:T.Vector3
 private lastPalm?:T.Vector3
 private lastReceiver?:T.Vector3
 private bellPoint?:T.Vector3
 private place:T.Vector3
 private p?:Player
 private completed=false
 private didTone=false
 private goodbyePage=-1
 private goodbyeAge=0
 private exit?:WardInnBellExit
 private exitGrip?:T.Vector3
 private readonly departureSpot: T.Vector3
 private departed=false
 private yieldExitCamera=false
 private readonly exitViewPoint=V()
 constructor(scene:T.Scene,private world:WorldBuilder,private inn:WardInnRoom,private hero:CharacterSculptor,
   prior:{beat:number;heardMeetingUncertain?:true;sunAgreed?:true;knockedForQuHun?:true;bellGivenToSun?:true;sunLeftInn?:true;quHunFollowed?:true},private modal:(on:boolean)=>void,private say:(s:string)=>void,
   private cue:(key:string,value:number)=>void,private complete:(p:Player,r:WardInnBellReceipt)=>void,private completeExit:(p:Player,r:WardInnExitReceipt)=>void=()=>{}){
  this.annex=new WardInnBellAnnex(inn);this.annex.install(world.colliders)
  this.prop=new WardInnBellProp(scene)
  const a=this.annex
  this.departureSpot=a.heroTrade.clone();
  this.departed=prior.beat>=92&&prior.sunLeftInn===true&&prior.quHunFollowed===true;
  this.rules=new WardInnBellRules({partition:a.partition,meet:a.innerPath.at(-1)!,quhunSide:a.innerPath[0]!,knuckle:a.knuckle,handOff:a.bellHandOff},this.departed?{...prior,beat:91}:prior)
  this.knot=a.knuckle
  this.normal=a.partition.clone().sub(a.knuckle).setY(0).normalize()
  this.side=a.sunTrade.clone().sub(a.heroTrade).setY(0).normalize()
  this.giverSpot=a.bellHandOff.clone().addScaledVector(this.side,-.059)
  this.receiverSpot=a.bellHandOff.clone().addScaledVector(this.side,.058).add(V(0,-.031,0))
  this.completed=prior.beat>=91&&this.rules.receipt!==null;this.introDone=this.completed;
  this.sp.position.copy(wardInnSafeSunTrade(inn));this.qp.position.copy(this.completed?a.innerPath.at(-1)!:a.innerPath[0]!);this.quhunStep=this.completed?a.innerPath.length-1:0;this.place=a.partition.clone()
  this.motor=new Physics(world)
  this.sa=new SkeletonAnimator(this.sun,(x,z,y)=>world.ground(x,z,y))
  this.qa=new SkeletonAnimator(this.qh,(x,z,y)=>world.ground(x,z,y))
  this.arm=new WardInnBellReach(hero,1);this.receiver=new WardInnBellReach(this.sun,1)
  this.sun.root.name='孙二狗 · 接钟';this.qh.root.name='曲魂 · 隔屋应召'
  for(const x of [this.sun,this.qh]){x.parts.sword.visible=x.parts.sky.visible=x.parts.satchel.visible=false;scene.add(x.root)}
  this.sun.root.position.copy(this.sp.position);this.sun.root.visible=!this.departed;this.qh.root.visible=false
  this.panel.className='qy-story qy-white-wax';this.panel.hidden=true;this.panel.setAttribute('aria-label','隔屋引魂钟');document.body.append(this.panel)
 }
 private focus(){return document.hasFocus()&&!document.hidden}
 private sample(p:Player){return {hero:p,sun:this.sp,quhun:this.qp,focused:this.focus()}}
 private near(p:Player,d:T.Vector3,r:number){return p.mode==='ground'&&p.position.distanceToSquared(d)<r*r}
 private face(p:Player,t:T.Vector3){p.yaw=Math.atan2(t.x-p.position.x,p.position.z-t.z);this.hero.root.rotation.y=Math.PI-p.yaw;this.hero.root.updateMatrixWorld(true)}
 get active(){return this.goodbyePage>=0||(this.introPage>=0&&!this.introDone)||this.stroke>=0||this.handing>=0}
 get mark(){return this.completed?this.departureSpot:!this.introDone?this.inn.bedside:this.rules.phase==='present'?this.annex.heroTrade:this.place}
 get state(){return {phase:this.rules.phase,taps:this.rules.tapsSeen,owner:this.rules.owner,walked:this.rules.quhunDistance,receipt:this.rules.receipt,
  exit:this.departed?'out':this.exit?'walking':this.goodbyePage>=0?'speaking':'wait',intro:this.introDone,stroke:this.stroke,handing:this.handing,sun:this.sp.position.toArray(),quhun:this.qp.position.toArray(),
  partition:this.annex.partition.toArray(),offer:this.annex.heroTrade.toArray(),contact:this.lastTip?.distanceTo(this.knot)??null,bell:this.bellPoint?.toArray()??null}}
 prompt(p:Player){
  if(this.completed)return !this.exit&&!this.departed&&this.near(p,this.departureSpot,1.45)?'临别叮嘱孙二狗':'';
  if(!this.introDone)return this.near(p,this.inn.bedside,1.38)?'与孙二狗说定曲魂的事':''
  if(this.rules.phase==='waitQuHun'&&this.near(p,this.place,1.8))return '隔屋有脚步 · 等曲魂进门'
  if((this.rules.phase==='ready'||this.rules.phase==='knock')&&this.near(p,this.place,1.2))return this.stroke>=0?'木面上传来轻叩':'靠近隔木 · 轻敲（'+this.rules.tapsSeen+'／3）'
  if(this.rules.phase==='present'&&this.near(p,this.annex.heroTrade,1.22))return '近身把引魂钟交给孙二狗'
  return ''
 }
 open(p:Player){
  this.p=p;if(!this.focus()||p.velocity.length()>.40)return false
  if(this.completed){
   if(this.departed||this.exit||this.goodbyePage>=0||!this.near(p,this.departureSpot,1.08))return false
   this.goodbyePage=0;this.goodbyeAge=0;this.signature='';this.modal(true);this.paint();return true
  }
  if(!this.introDone){
   if(this.introPage>=0||!this.near(p,this.inn.bedside,.88))return false
   this.introPage=0;this.introAge=0;this.modal(true);this.paint();return true
  }
  const s=this.sample(p),phase=this.rules.phase
  if((phase==='ready'||phase==='knock')&&this.stroke<0&&this.near(p,this.place,.265)){
   if(phase==='ready'&&!this.rules.prepare(s))return false
   this.face(p,this.knot);this.startTaps=this.rules.tapsSeen;this.stroke=0;this.lastTip=undefined;return true
  }
  if(phase==='present'&&this.near(p,this.annex.heroTrade,.23)&&this.rules.offer(s)){
   this.face(p,this.annex.bellHandOff);this.handing=0;this.pauseAge=0;this.modal(true);this.didTone=false;return true
  }
  return false
 }
 next(){
  if(this.goodbyePage>=0){
   if(!this.focus()||this.goodbyeAge<1.12)return false
   if(this.goodbyePage===goodbye.length-1){
    const exit=new WardInnBellExit(this.inn,this.world,{sun:this.sp,quhun:this.qp})
    if(!exit.ready){this.say('等曲魂先站稳');return false}
    this.showCarried()
    this.exitGrip=WardInnBellExit.captureGrip(this.sun.parts.arms[1].hand,this.bellPoint!)
    this.receiver.release();this.exit=exit;this.goodbyePage=-1;this.panel.hidden=true
    this.hero.setVocalPose(0);this.sun.setVocalPose(0);this.modal(false);
    this.say('二人正沿门离开 · 可转身目送');return true
   }
   this.goodbyePage++;this.goodbyeAge=0;this.paint();return true
  }
  if(this.introPage<0||this.introDone||!this.focus()||this.introAge<1.17)return false
  this.introAge=0;
  if(++this.introPage>=intro.length){this.introPage=-1;this.introDone=true;this.panel.hidden=true;this.signature='';this.modal(false);this.say('到隔木近处 · 分三下轻敲');}
  else this.paint()
  return true
 }
 cancel(){
  if(this.goodbyePage>=0){this.goodbyePage=-1;this.goodbyeAge=0;this.signature='';this.panel.hidden=true;this.hero.setVocalPose(0);this.sun.setVocalPose(0);this.modal(false);return true}
  if(this.introPage>=0&&!this.introDone){this.introPage=-1;this.introAge=0;this.signature='';this.panel.hidden=true;this.modal(false);this.sun.setVocalPose(0);return true}
  if(this.handing>=0&&this.rules.cancel()){this.handing=-1;this.modal(false);this.arm.release();this.receiver.release();this.prop.hide();return true}
  if(this.rules.cancel()){this.stroke=-1;this.arm.release();return true}
  return false
 }
 private paint(){
  const line=this.goodbyePage>=0?goodbye[this.goodbyePage]:intro[this.introPage];if(!line)return
  const ready=this.goodbyePage>=0?this.goodbyeAge>=1.12:this.introAge>=1.17;const sig=line.who+line.text+ready
  if(sig===this.signature)return;this.signature=sig
  const row=make('div');row.className='qy-story-actions'
  const b=make('button',ready?'继续':'听完这一句') as HTMLButtonElement;b.type='button';b.disabled=!ready;b.dataset.innBell='next';if(this.goodbyePage>=0)b.dataset.innGoodbye=String(this.goodbyePage);b.onclick=()=>this.next()
  const c=make('button','先歇片刻') as HTMLButtonElement;c.type='button';c.dataset.innBell='pause';c.onclick=()=>this.cancel()
  row.append(b,c);this.panel.hidden=false;this.panel.replaceChildren(make('small','嘉元城 · 客栈隔屋'),make('h2',line.who),make('p',line.text),row)
  if(ready)b.focus({preventScroll:true})
 }
 private advanceQuHun(dt:number,p:Player,t:number){
  const mayWalk=['waitQuHun','present','receive','given'].includes(this.rules.phase)
  this.qh.root.visible=mayWalk
  if(!mayWalk)return
  const path=this.annex.innerPath,goal=path[Math.min(this.quhunStep+1,path.length-1)]!
  const q=this.qp,dx=goal.x-q.position.x,dz=goal.z-q.position.z,d=Math.hypot(dx,dz)
  if(d<.12&&this.quhunStep<path.length-1)this.quhunStep++
  const speed=d>.105?Math.min(.37,d*.60):0
  const input:[number,number]=d>1e-7?[speed*dx/d,-speed*dz/d]:[0,0]
  if(this.focus()){
   const n=Math.ceil(Math.min(.08,dt)/(1/90));
   for(let i=0;i<n;i++)this.motor.update(Math.min(.08,dt)/n,q,{axes:()=>input,down:()=>false,shift:false} as never,0,0)
  }else q.velocity.set(0,0,0)
  const yaw=speed?Math.atan2(dx,-dz):Math.atan2(p.position.x-q.position.x,q.position.z-p.position.z)
  q.yaw+=angle(yaw-q.yaw)*(1-Math.exp(-dt*10.5))
  this.qh.root.position.copy(q.position);this.qh.root.rotation.y=Math.PI-q.yaw
  this.qa.update(dt,q,null,t,false,true);this.qh.animateDetail(t,.025,q.position.distanceTo(p.position))
 }
 update(dt:number,p:Player,t:number){
  this.p=p;if(this.departed)return;
  if(this.exit){
   this.exit.update(dt,!this.focus(),p)
   for(const [a,body,anim] of [[this.sp,this.sun,this.sa],[this.qp,this.qh,this.qa]] as const){
    body.root.position.copy(a.position);body.root.rotation.y=Math.PI-a.yaw;
    anim.update(dt,a,null,t,false,true);body.animateDetail(t,.025,a.position.distanceTo(p.position));
   }
   this.showExitingBell()
   if(this.exit.done){this.departed=true;this.completeExit(p,{sunLeftInn:true,quHunFollowed:true})}
   return
  }
  const shouldPause=!this.focus(),h=shouldPause?0:Math.min(.095,Math.max(0,dt))
  if(this.introPage>=0&&!this.introDone){this.introAge+=h;this.paint();}
  if(this.goodbyePage>=0){this.goodbyeAge+=h;this.paint();}
  this.sun.root.position.copy(this.sp.position)
  const target=this.handing>=0||this.completed?this.annex.bellHandOff:p.position
  const yaw=Math.atan2(target.x-this.sp.position.x,this.sp.position.z-target.z)
  this.sp.yaw+=angle(yaw-this.sp.yaw)*(1-Math.exp(-dt*8.8));this.sun.root.rotation.y=Math.PI-this.sp.yaw
  this.sa.update(dt,this.sp,null,t,false,true);this.sun.animateDetail(t,.026,this.sp.position.distanceTo(p.position))
  this.advanceQuHun(dt,p,t)
  if(this.completed){this.showCarried();return}
  const taps=this.rules.tapsSeen,before=this.rules.phase
  this.rules.tick(dt,this.sample(p),this.handing>=0?this.lastPalm:this.lastTip,this.lastReceiver,this.bellPoint)
  if(this.rules.tapsSeen>taps)this.cue('ward-knock-single',.30)
  if(before!==this.rules.phase&&this.rules.phase==='present')this.say('曲魂已从隔屋进来 · 到近旁把钟交给孙二狗')
  if(this.stroke>=0){this.stroke+=h;if(this.stroke>=wardInnKnockCycle){this.stroke=-1;this.lastTip=undefined;this.arm.release();if(this.rules.tapsSeen===this.startTaps)this.say('尚未敲到 · 站到隔木前再按 F');}}
  if(this.handing>=0&&!this.completed){
   this.handing+=h
   if(this.handing>2.35&&!this.rules.receipt&&this.rules.cancel()){this.handing=-1;this.modal(false);this.arm.release();this.receiver.release();this.prop.hide();this.say('钟还没接住 · 再靠近些重试');return}
   if(this.rules.receipt){
    if(!this.didTone){this.cue('hill-bell',.20);this.didTone=true}
    this.pauseAge+=h
    if(this.pauseAge>.46){this.completed=true;this.handing=-1;this.arm.release();this.receiver.release();this.modal(false);this.complete(p,this.rules.receipt);}
   }
  }
 }
 beforeCloth(){
  if(!this.p)return
  if(this.exit){this.showExitingBell();return}
  if(this.departed)return
  if(this.stroke>=0){this.lastTip=this.arm.stroke(this.knot,this.normal,this.stroke)??undefined;return}
  if(this.handing>=0){
   const h=this.handing,s=T.MathUtils.smootherstep(h,.11,.72),bell=this.annex.bellHandOff.clone()
   const from=this.hero.parts.chest.getWorldPosition(V()).addScaledVector(this.side,.16).add(V(0,-.27,0))
   const at=from.lerp(bell,s);at.y+=Math.sin(s*Math.PI)*.05
   const relative=at.clone().sub(bell)
   this.lastPalm=this.arm.aim(this.giverSpot.clone().add(relative),this.normal,'palm',T.MathUtils.smootherstep(h,.015,.17))??undefined
   this.lastReceiver=this.receiver.aim(this.receiverSpot,this.normal.clone().negate(),'palm',T.MathUtils.smootherstep(h,.42,.70))??undefined
   this.bellPoint=at;this.prop.pose(at,this.p.yaw,h*.75);return
  }
  if(this.completed)this.showCarried();
  else this.prop.hide()
  const line=this.goodbyePage>=0?goodbye[this.goodbyePage]:this.introPage>=0?intro[this.introPage]:undefined
  const age=this.goodbyePage>=0?this.goodbyeAge:this.introAge;
  const w=Math.max(0,1-age/1.08)*(.10+.23*Math.sin(age*28)**2)
  this.hero.setVocalPose(line?.who==='韩立'?w:0);this.sun.setVocalPose(line?.who==='孙二狗'?w:0)
 }
 private showExitingBell(){
  this.bellPoint=WardInnBellExit.carriedAt(this.sun.parts.arms[1].hand,this.bellPoint,this.exitGrip)
  this.prop.pose(this.bellPoint,this.sp.yaw,0)
 }
 private showCarried(){
  const at=this.receiver.aim(this.receiverSpot,this.normal.clone().negate(),'palm',.75)??this.receiver.sample('palm')
  this.bellPoint=at.clone().addScaledVector(this.side,-.038).add(V(0,.036,0))
  this.prop.pose(this.bellPoint,this.sp.yaw,0)
 }
 camera(manual=false){
  if(this.exit&&!this.departed){
   if(manual)this.yieldExitCamera=true;
   if(this.yieldExitCamera)return null;
   const local=this.inn.group.worldToLocal(this.exitViewPoint.copy(this.sp.position).lerp(this.qp.position,.5));
   const narrow=innerWidth<innerHeight*.82;
   this.lens.eye.copy(this.inn.group.localToWorld(V(-1.03,2.22,Math.min(-1.34,Math.max(-5.12,local.z-2.16)))));
   this.lens.focus.copy(this.inn.group.localToWorld(V(local.x,1.17,local.z+.16)));
   this.lens.shot='ward-inn-actual-departure';this.lens.fov=narrow?58:46;this.lens.blend=1;
   return this.lens;
  }
  if(this.introPage<0&&this.handing<0&&this.stroke<0&&!['waitQuHun','present'].includes(this.rules.phase))return null
  const narrow=innerWidth<innerHeight*.82;
  const target=this.handing>=0?this.annex.bellHandOff:this.stroke>=0?this.knot:this.rules.phase==='waitQuHun'?this.qp.position.clone().add(V(0,1.05,0)):this.sp.position.clone().add(V(0,1.29,0))
  this.lens.eye.copy(this.inn.group.localToWorld(this.handing>=0?V(-1.19,1.48,-2.42):this.stroke>=0?V(-1.41,1.62,-4.12):V(-1.10,1.76,-5.63)))
  this.lens.focus.copy(target);this.lens.shot=this.handing>=0?'ward-inn-bell-hand':this.stroke>=0?'ward-inn-bell-knocking':'ward-inn-quhun-surfaces'
  this.lens.fov=narrow?54:46;return this.lens
 }
}

