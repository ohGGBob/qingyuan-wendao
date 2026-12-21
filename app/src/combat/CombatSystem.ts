import {VolleyGuideMarks} from './VolleyGuideMarks'
import {FormationHitMarks} from './FormationHitMarks'
import { Box3, Object3D, Ray, Vector3, type Camera } from 'three'
import type { Enemy, EnemyManager } from './EnemyManager'
import type { Player } from '../types'
import { CombatCover, mountainBlocks } from './CombatCover'
import { SwordEffects } from './SwordEffects'
import { ThunderGear } from './ThunderGear'
import { BixieThunderVisual,firstContactFraction,type BixieReceiver } from './BixieThunder'
import { DaGengFormation,daGeng } from './DaGengFormation'
import { flightOrder, profileOf, schools, type CombatProfile, type ProfileInput } from './CombatProfile'

export interface CombatAction { name:string; age:number; duration:number; windup:number; fired:boolean }
type Reaction='miss'|'parry'|'hit'
type Spell='blade'|'wave'|'swordQi'|'wardQi'|'shadowBlade'
type Projectile={
  type:Spell
  pos:Vector3
  last:Vector3
  dir:Vector3
  slot:number
  born:number
  delay:number
  owner:Enemy|null
  // Captured at release. A later camera unlock is not consent to
  // redirect a committed strike to a different guard.
  designated?:boolean
  travelling:boolean
  power?:number
  bixie?:boolean
  fold?:number
  covered?:number
}
interface CombatWorld {
  canon?:boolean
  colliders: {box:Box3}[]
  ground?(x:number,z:number,fromY?:number):number
  terrain?(x:number,z:number):number
  surface(x:number,z:number):string
  ripple(x:number,z:number,strength?:number):void
}
interface AudioBus {play(name:string,volume?:number):void}

const {abs,sin,cos,PI,hypot,max,min,atan2,exp}=Math
const TURN=PI*2
const ward={cost:14,life:2.4,recast:4.2}
const up=new Vector3(0,1,0)
const facing=(yaw:number)=>new Vector3(sin(yaw),0,-cos(yaw))
const side=(yaw:number)=>new Vector3(cos(yaw),0,sin(yaw))
const sat=(x:number)=>max(0,min(1,x))
const ease=(x:number)=>{const t=sat(x);return t*t*(3-2*t)}
const ready=(e:Enemy|null):e is Enemy=>!!e&&e.health>0&&e.alive
const timers=(dt:number,t:number)=>max(0,t-dt)
const center=(p:Player,h=1.22)=>p.position.clone().addScaledVector(up,h)
const bearing=(p:Player,e:Enemy)=>atan2(e.position.x-p.position.x,p.position.z-e.position.z)
const angle=(a:number)=>abs(atan2(sin(a),cos(a)))
const slashTimes=[[.39,.138],[.37,.122],[.56,.245]]
const canAct=(p:Player)=>p.health>0&&p.mode!=='plunge'&&p.mode!=='climb'
const aimingPoint=(e:Enemy)=>e.target
const formationLockNear={name:'拉开布阵',reason:'锁定目标太近 · 拉开再布阵'} as const
const formationLockFar={name:'靠近布阵',reason:'锁定目标太远 · 靠近再布阵'} as const
const formationLockHint=(p:Player,locked:Enemy|null)=>{
  if(!locked)return
  const off=locked.position.distanceTo(p.position)
  return off<8?formationLockNear:off>daGeng.distance?formationLockFar:undefined
}
// Range activation belongs to EnemyManager, not to the camera frustum.
// A live but inactive camp is neither a destination nor a body for the 72-sword volley.
const inFanDistrict=(e:Enemy)=>!e.culledByRange&&e.model.visible
const thunderOutcome=(e:Enemy,unbroken:boolean)=>
  !e.alive?'defeat':unbroken&&e.mode==='stunned'?'stagger':'contact'
// A weak point, an existing stagger or the last few HP may change the
// settlement. Never show the unmodified spell power as a hit receipt.
const hurt=(value:number)=>value>0&&value<.05?'＜0.1伤':Math.round(value*10)/10+'伤'

/** Simulation uses seconds, metres and the same Y-up, -Z-forward convention as Physics.
 * The main loop consumes hitstop and slow in wall-clock time; no setTimeout can leak
 * into the character editor or a paused map. */
export class CombatSystem {
  readonly cooldowns={Q:0,F:0,R:0,G:0,V:0}
  readonly effects:SwordEffects
  readonly bixie:BixieThunderVisual
  private bixieReceiver:BixieReceiver|null=null
  private readonly thunderGear=new ThunderGear()
  readonly formation=new DaGengFormation()
  private readonly formationMarks:FormationHitMarks
  private volleyGuides?:VolleyGuideMarks
  private formationDrill=false
  private readonly formationOrigin=new Vector3()
  private readonly formationContacts=new Map<Enemy,{edge:number;next:number;chain:number}>()
  private readonly tally={cuts:0,damage:0,kills:0,closures:0,closingDamage:0}
  private readonly formationPulse={at:-Infinity,loss:0,targets:0}
  private formationSettledAt=-Infinity
  private readonly onSilk=(e:Enemy)=>{
    const pin=this.formationContacts.get(e)
    return e.alive&&!!pin&&pin.edge>=0&&this.formation.visible(pin.edge)
  }
  private silkTornAt=-100
  private silkDirty=false
  private readonly silkTear={edge:-1,fraction:0}
  private readonly silkPin={edge:-1,fraction:0}
  // A target can be inside the broad radius but behind cover just outside the ring.
  private readonly silkClear=(a:Vector3,b:Vector3,k:number,at:Vector3)=>
    !this.blocked(this.candidate.lerpVectors(a,b,k),at)
  private foldMask=0
  readonly stats={hits:0,light:0,thunder:0,parries:0,dodges:0,swords:0,plunges:0,bottles:0,swordQi:0,formations:0,formationHits:0,formationDispersed:0}
  readonly projectiles:Projectile[]=[]
  target:Enemy|null=null
  // An unfinished 72-blade order keeps its original guide policy even if
  // the body/camera lock is released at the edge of an inactive camp.
  private departedVolleyLock:Enemy|null=null
  action:CombatAction|null=null
  hitstop=0
  shake=0
  slow=0
  active=false
  private thunderDanger=false
  guardActive=false
  private time=0
  private threat=0
  private riposte=0
  private shieldAge=0
  private swordWard=0
  private nextSwordWard=0
  private swordWardDrill=false
  private wardContacts=0
  private wardEvent?:{at:number;shot?:Projectile;answer:string;exposed?:boolean}
  private nextSplit=0
  private splitResult?:{sent:number;hits:number;loss:number;stops:number}
  private splitLoadout:{layer:number;treasure:'sword'|'sabre'}|null=null
  get splitCooldown(){return max(0,this.nextSplit-this.time)}
  get wardCooldown(){return max(0,this.nextSwordWard-this.time)}
  setSplitLoadout(layer:number,treasure:'sword'|'sabre'|null){
    this.splitLoadout=Number.isInteger(layer)&&layer>=7&&treasure?{layer,treasure}:null
  }
  get swordWardActive(){return this.swordWard>0}
  setSwordWardDrill(active:boolean){
    this.swordWardDrill=active
    if(!active){this.swordWard=0;this.wardContacts=0;this.wardEvent=undefined}
  }
  // Z is instant. Its cover counts DOWN; the unprotected recast ring then
  // fills UP. A receipt is historical and never prolongs the actual cover.
  wardReadout(p:Player){
    if(!this.swordWardDrill||(this.profile!=='core'&&this.profile!=='nascent'))return
    const active=this.swordWardActive&&canAct(p),left=this.swordWard||this.wardCooldown
    const remaining=left>0?(max(1,Math.ceil(left*10-1e-8))/10).toFixed(1):''
    const name=this.swordWardActive?(!active?'暂失护体':left<=.5?'剑盾将散':'护体中'):
      left?'剑盾已散':p.mode!=='ground'?'落地开盾':p.qi<ward.cost?'灵力不足':'护体剑盾'
    const reason=this.swordWardActive?'剑盾余 '+remaining+' 秒':left?remaining+' 秒后可再开盾':
      p.mode!=='ground'?'落地后再开护体剑盾':p.qi<ward.cost?'护体剑盾需 '+ward.cost+' 点灵力':undefined
    const recent=this.wardEvent&&this.time-this.wardEvent.at<1.05?this.wardEvent:undefined
    return {name,reason,active,remaining,
      progress:this.swordWardActive?sat(left/ward.life):1-sat(left/(ward.recast-ward.life)),
      receipt:!recent?'':recent.exposed?'剑盾已散 · 受击':'剑盾减伤 '+this.wardContacts+' 次 · '+recent.answer,
      exposed:!!recent?.exposed}
  }
  private wardReply(s:Projectile,answer:string){
    // Compare the projectile itself. An older, longer return can arrive
    // after a later contact, and must not claim that newer result.
    if(this.wardEvent?.shot===s)this.wardEvent.answer=answer
  }
  private dodging=0
  private bottleTime=0
  private held=-1
  private queued:''|'light'|'thunder'|'swordQi'|'shadowSplit'=''
  private aimYaw:(()=>number)|null=null
  private chain=0
  private chainEnd=0
  private arrayTime=-100
  private readonly volley={fired:0,hits:0,damage:0,kills:0,stops:0,misses:0,until:-100,scan:0,revision:-1}
  private currentProfile:CombatProfile
  private blade:Object3D|null=null
  private focusHand:Object3D|null=null
  private lastPlayer:Player|null=null
  private lastVolleySound=-100
  private lastVolleyPulse=-100
  private readonly cover=new CombatCover()
  private formationRevision=0
  private formationLesson?:{
    guard:Enemy
    last?:{at:number;kind:'cut'|'closure';chain:number;loss:number}|{at:number;kind:'release'}
  }
  private readonly screenSilk=(a:Vector3,b:Vector3)=>this.blocked(a,b)
  private readonly ray=new Ray()
  private readonly contact=new Vector3()
  private readonly along=new Vector3()
  private readonly axis=new Vector3()
  private readonly steer=new Vector3()
  private readonly hitPoint=new Vector3()
  private readonly candidate=new Vector3()
  // This is a transient HUD readout, not a Tab lock. It must never steer
  // the camera, rotate movement, or postpone the out-of-combat recharge.
  private pursuitEcho:Enemy|null=null
  private pursuitUntil=0
  get pursuitTarget():Enemy|null{
    if(!this.permissions.active||ready(this.target))return null
    let reserve:Enemy|null=null
    for(let i=this.projectiles.length-1;i>=0;i--){
      const s=this.projectiles[i]
      if(!ready(s.owner)||s.owner.culledByRange)continue
      if(s.travelling)return s.owner
      reserve??=s.owner
    }
    if(reserve)return reserve
    return this.time<this.pursuitUntil&&ready(this.pursuitEcho)&&!this.pursuitEcho.culledByRange?this.pursuitEcho:null
  }
  get hits(){return this.stats.hits}
  get combo(){return this.time<this.chainEnd?this.chain:0}
  get profile(){return this.currentProfile}
  get permissions(){return schools[this.currentProfile]}
  lendThunderToWings(){return this.thunderGear}
  get thunderCharges(){return this.thunderGear.equipped?this.thunderGear.charges:null}
  get thunderRecovery(){return this.thunderGear.recovery}
  /** Initial configuration only: special canon trials keep their own budgets. */
  enableThunderRecovery(){this.thunderGear.configure(this.profile,true)}
  settleThunder(dt:number,p:Player,wingBusy=false){
    const quiet=p.health>0&&p.mode==='ground'&&p.velocity.x*p.velocity.x+p.velocity.z*p.velocity.z<=2.25&&
      !this.thunderDanger&&this.threat<=0&&!this.action&&!wingBusy
    return this.thunderGear.advance(dt,quiet)
  }

  constructor(parent:Object3D,private readonly world:CombatWorld,
    private readonly enemies:EnemyManager,private readonly sound:AudioBus,
    private readonly notify:(message:string)=>void){
    this.currentProfile=world.canon?'mortal':'legacy'
    this.effects=new SwordEffects(parent)
    this.formationMarks=new FormationHitMarks(this.effects.root)
    this.effects.bambooClearance.bind(this.cover.columns,world)
    this.bixie=new BixieThunderVisual(parent)
  }
  setProfile(value:ProfileInput){
    const next=profileOf(value)
    if(this.currentProfile===next)return
    this.reset()
    this.cooldowns.F=this.cooldowns.Q=this.cooldowns.R=this.cooldowns.G=this.cooldowns.V=0
    this.currentProfile=next
    this.thunderGear.configure(next)
  }
  // Only the two opt-in arena routes show these visual, read-only witnesses.
  paintVolleyGuides(p:Player,camera:Camera,w:number,h:number,visible=true){
    if(!visible||p.health<=0||w<1||h<1||this.permissions.blades!==72){this.volleyGuides?.suspend();return}
    if(!this.volleyGuides&&this.projectiles.some(s=>s.type==='blade'&&s.travelling&&s.owner))
      this.volleyGuides=new VolleyGuideMarks(this.effects.root,this.world)
    this.volleyGuides?.draw(camera,p.position,this.projectiles,w,h)
  }
  bindBlade(node:Object3D){this.blade=node}
  bindFocusHand(node:Object3D){this.focusHand=node}
  /** Only the separate comparison stand receives this binding. Live enemy
   * types are not blanket-marked as yin, and no sword or wing key is stolen. */
  bindBixieReceiver(receiver:BixieReceiver|null){this.bixieReceiver=receiver}
  /** Trial-only: look input is consumed after the action queue, so sample the
   * camera during the windup, not in the key handler or during flight. */
  bindAimYaw(read:()=>number){this.aimYaw=read}
  setFormationDrill(active:boolean,firstLesson=false){
    this.formationDrill=active
    this.formationSettledAt=-Infinity
    if(this.formationLesson)this.enemies.holdFormationSentry(null)
    const guard=active&&firstLesson&&this.profile==='nascent'?this.enemies.enemies.find(e=>e.id==='guardian-0-0'&&e.kind==='melee'&&e.alive):undefined
    this.formationLesson=guard?{guard}:undefined
    if(guard)this.enemies.holdFormationSentry(guard)
    if(active)this.enemies.silkBound=this.onSilk
    else{
      this.formationMarks.clear()
      if(this.enemies.silkBound===this.onSilk)this.enemies.silkBound=undefined
      this.formation.clear();this.formationContacts.clear();this.effects.clearSilkContact()
    }
  }
  receiveOrbSilk(from:Vector3,to:Vector3){
    if(!this.formationDrill||this.formation.phase!=='armed')return 0
    const removed=this.formation.disruptSweep(from,to,.31,this.silkTear)
    this.stats.formationDispersed+=removed
    if(removed){
      // EnemyManager continues the original flight. A parry flash and
      // shield clang here would tell the player it was safe not to move.
      this.silkTornAt=this.time;this.silkDirty=true
      if(!this.bixie.quiet)this.effects.silkBreak(this.silkTear.edge,this.silkTear.fraction,this.time)
    }
    return removed
  }
  // Sample AFTER the animator and the enemy pose have updated. Reading in
  // update() would land one physics tick behind the frozen hit frame.
  afterPose(){
    if(!this.permissions.active)return
    // The incoming sweep follows the combat step, so its sealed ink still
    // showed the previous weave. Rebuild once, without advancing any clock.
    if(this.silkDirty&&this.lastPlayer)this.paint(this.lastPlayer,0)
    for(const e of this.enemies.enemies)if(e.reflectedImpact){
      e.reflectedImpact=false
      this.effects.burst('counter',e.position,atan2(e.boltDir.x,-e.boltDir.z))
      this.play('hit',.58)
      this.stats.hits++
      if(this.lastPlayer)this.paint(this.lastPlayer,0)
    }
    const a=this.action,p=this.lastPlayer,buffered=this.queued==='swordQi'||this.queued==='shadowSplit'
    const gather=a&&a.name==='swordQi'&&!a.fired?a.age/a.windup:buffered?.15:0
    this.effects.pose(this.time,this.blade,a,this.enemies.enemies,
      p&&gather>0?this.fingerFocus(p,gather,a?.name==='swordQi'&&!a.fired):undefined)
    if(this.lastPlayer){
      this.effects.footing.draw(this.time,this.lastPlayer,this.enemies.enemies,this.world)
      // Use the current rendered sword/target matrices, not their poses
      // from before the animator's latest substep.
      this.paintBixie(this.lastPlayer)
    }
  }
  private play(cue:string,volume=1){this.sound.play(cue,volume)}
  private cue(name:string,duration:number,windup=0){
    this.action={name,age:0,duration,windup,fired:false}
  }
  private feedback(freeze:number,shake:number){
    this.hitstop=max(this.hitstop,freeze)
    this.shake=max(this.shake,shake)
  }
  private aliveTarget(p:Player,r:number,frontOnly=false):Enemy|null{
    if(ready(this.target)&&p.position.distanceTo(this.target.position)<r+this.target.radius)return this.target
    if(!frontOnly)return this.enemies.nearest(p.position,r)
    let best:Enemy|null=null,score=Infinity
    for(const e of this.enemies.enemies){
      if(!ready(e))continue
      const distance=p.position.distanceTo(e.position)-e.radius
      if(distance>r)continue
      const off=angle(bearing(p,e)-p.yaw)
      if(off>1.41&&distance>1.91)continue
      if(distance+off*3<score){score=distance+off*3;best=e}
    }
    return best
  }
  private viewYaw(p:Player){
    const view=this.aimYaw?.()
    return Number.isFinite(view)?view!:p.yaw
  }
  // One selection at release, not a nearest-enemy poll every frame. A Tab
  // lock wins even off-axis; an obstructed lock never silently picks a rival.
  // Free aim weights the view direction, with a close fallback for crossing
  // a foe in a thunder blink. Only live EnemyManager actors participate.
  private seek(from:Vector3,view:number,range:number,cone:number,near=0,preferLock=true,witness?:Vector3,inDistrict?:(e:Enemy)=>boolean,lockSource=this.target){
    const locked=preferLock&&ready(lockSource)?lockSource:null
    let best:Enemy|null=null,score=Infinity
    for(const e of this.enemies.enemies){
      if(!ready(e)||(locked&&locked!==e)||(inDistrict&&!inDistrict(e)))continue
      const at=aimingPoint(e),distance=from.distanceTo(at)
      if(distance>range)continue
      const off=angle(atan2(at.x-from.x,from.z-at.z)-view)
      if(!locked&&off>cone&&distance>near)continue
      const rank=distance+off*min(18,range*.45)
      if(rank>=score||this.blocked(from,at)||(witness&&this.blocked(witness,at)))continue
      // Check the ridge as well as the endpoint. The subsequent real
      // travel sweep remains authoritative even for a moving enemy.
      if(this.world.terrain){
        let hidden=false
        for(let d=2;d<distance;d+=2){
          const a=this.along.copy(from).lerp(at,d/distance)
          if(this.world.terrain(a.x,a.z)>a.y){hidden=true;break}
        }
        if(hidden)continue
      }
      best=e;score=rank
    }
    return best
  }
  // EnemyManager, not the camera frustum or a second distance threshold,
  // decides whether a camp is inactive. Reconcile after its update, before
  // this fixed step reads combat state for recovery, controls or the HUD.
  releaseDormantLock(){
    const old=this.target
    if(!old?.culledByRange)return
    if(this.permissions.blades===72&&this.projectiles.some(s=>s.type==='blade'))this.departedVolleyLock=old
    this.target=null
    this.active=this.thunderDanger
  }
  toggleLock(p:Player) {
    if(!this.permissions.active)return
    this.departedVolleyLock=null
    // Two edges can arrive in one frame; even if they reacquire the same
    // foe, the old aim sample belongs to the earlier manual lock.
    if(this.swordQiLead)this.clearSwordQiSample()
    // A reflected orb can finish its caster after combat's update. A dead
    // reference must not consume a new Tab: only a live lock toggles off.
    if(ready(this.target)){this.target=null;return}
    // A blind lock prevents Q/Y/F from using a different, exposed guard.
    // Apply the real projectile occlusion test once at the input edge. Keep
    // the existing 360° nearest-body range (including large actor radii);
    // looking away, or a door closing AFTER a lock, is not a command to
    // silently switch enemies or start a cast.
    const origin=center(p,1.23)
    this.cover.invalidate()
    let best:Enemy|null=null,nearest=132
    for(const e of this.enemies.enemies){
      if(!ready(e)||e.culledByRange||!e.model.visible)continue
      const at=aimingPoint(e)
      const distance=min(e.position.distanceTo(p.position),at.distanceTo(p.position))-e.radius
      if(!Number.isFinite(distance)||distance>nearest||this.blocked(origin,at))continue
      nearest=distance;best=e
    }
    this.target=best
    if(!best)this.notify('周围未发现无遮挡的可锁定目标')
  }
  private formationInterrupted(why:string){
    const left=this.cooldowns.V
    this.notify(why+' · 飞剑已收'+(left>0?'，约 '+(Math.ceil(left*10)/10).toFixed(1)+' 秒后可重布':''))
  }
  get thunderReadout():{cue:string;label:string;progress:number}|undefined{
    const cast=this.action
    if(!this.aimYaw||cast?.name!=='thunder'||cast.fired)return undefined
    const n=this.thunderCharges
    return {cue:'蓄雷中 · 尚未放出'+(n===null?'':'，余雷 '+n),label:'蓄雷中',progress:sat(cast.age/max(.001,cast.windup))}
  }
  private get formationReceipt(){
    const {cuts,damage,kills,closures,closingDamage}=this.tally
    if(!cuts)return '未触敌'
    const closure=closures===1?'合绞'+hurt(closingDamage)+' · ':closures?'合绞'+closures+'次 · ':''
    return closure+cuts+'斩'+hurt(damage)+(kills?' · 击破'+kills:'')
  }
  /** Only explain hard misses of a live, visible Tab lock. A point inside
   * the enclosing disk need not intersect an actual finite strand. */
  private silkGapCue(){
    const e=this.target,f=this.formation,p=this.lastPlayer
    if(!p||!ready(e)||!e.model.visible||f.obstructed)return
    const at=e.target,r=Math.min(1.58,.52+e.radius*.38)
    const outside=hypot(at.x-f.center.x,at.z-f.center.z)>daGeng.radius+r+.13
    if(!outside&&!f.blades.every(b=>b.placed&&b.intact&&at.y>b.place.y+r+.09))return
    if(this.blocked(center(p,1.19),at))return
    return outside?'锁点在阵外':'锁点高于金丝'
  }
  private formationLessonCue(lesson:NonNullable<CombatSystem['formationLesson']>){
    const f=this.formation,{cuts,damage,kills}=this.tally
    const showOutcome=()=>cuts?'累计 '+hurt(damage)+(kills?' · 击破 '+kills:''):'未触丝 · 0 伤'
    if(f.phase==='idle'){
      if(this.time-this.formationSettledAt<2.4)return '飞剑归位 · '+showOutcome()
      if(this.lastPlayer&&this.enemies.holdingFormationSentry(lesson.guard)&&
        lesson.guard.position.distanceTo(this.lastPlayer.position)<=daGeng.distance)
        return '守卫在等 · 站稳按 V 布阵'
      return undefined
    }
    if(f.phase==='laying')return '落剑 '+f.placed+'/'+daGeng.blades+' · 未成阵，不伤敌'
    if(f.phase==='recalling')return '金丝已收 · '+showOutcome()
    const event=lesson.last
    if(event&&this.time-event.at<1.05){
      if(event.kind==='release')return '已离丝 · 连触重计 · '+showOutcome()
      if(event.kind==='closure')return '第三次触丝 · 合绞实扣 '+hurt(event.loss)+' · '+showOutcome()
      return '触丝 '+event.chain+'/3 · 实扣 '+hurt(event.loss)+' · '+showOutcome()
    }
    if(f.obstructed)return '金丝部分受阻 · '+showOutcome()
    if(this.time-this.silkTornAt<.74)return '来球能穿丝 · '+showOutcome()
    if(!cuts)return (this.silkGapCue()??'金丝已成，引敌穿丝')+' · 0 伤'
    return '引敌穿丝 · '+showOutcome()+' · V 收阵'
  }
  /** Existing Q/阵 shared line: only a recent, genuine health delta may join Q's cue. */
  get formationStrikeDuringThunder():string|undefined{
    const {at,loss,targets}=this.formationPulse
    if(this.formation.phase!=='armed'||this.formationLesson||loss<=0||this.time-at>.30)return undefined
    return (targets>1?'大庚 · '+targets+'敌共扣 ':'大庚实扣 ')+hurt(loss)+' · Q蓄雷'
  }
  get formationCue():string|undefined{
    if(!this.formationDrill||this.profile!=='nascent')return undefined
    if(this.formationLesson)return this.formationLessonCue(this.formationLesson)
    if(this.formation.phase==='laying')return this.formation.placed?'落剑 '+this.formation.placed+'/'+daGeng.blades+' · 尚未结阵':'飞剑出袖 · 定住身形，尚未结阵'
    if(this.formation.phase==='armed'){
      let bound=0,chain=0
      for(const [e,pin] of this.formationContacts)if(this.onSilk(e)){bound++;chain=pin.chain}
      // Only label a single target's chain. Multiple enemies never pool cuts.
      const {closures,closingDamage,kills,damage}=this.tally
      const torn=this.time-this.silkTornAt<.74
      const status=bound===1&&chain>0
        ?'缚1 · 合绞'+chain+'/3'+(closures?' · 上次合绞'+hurt(closingDamage):'')+
          ' · 共'+hurt(damage)+(kills?' · 击破'+kills:'')
        :(bound?'缚'+bound+' · ':'')+(this.tally.cuts?this.formationReceipt:torn?'剑阵不挡球':
          (!bound&&this.silkGapCue())||'引敌触丝')
      const weave=this.formation.obstructed?'阻断'+this.formation.obstructed+'丝'+(torn?' · 来球穿丝':'')
        :torn?'来球穿丝':'金丝已结'
      return weave+' · '+status+' · V收'+Math.max(0,daGeng.endure-this.formation.coverage).toFixed(1)+'秒'
    }
    if(this.formation.phase==='recalling')return '金丝已收 · '+this.formationReceipt+' · 归袖中'
    // After the swords really reach the sleeve, don't let a transient
    // toast be the only result. The next volley still gets the line first.
    const volley=this.volleyCue
    if(volley)return volley
    if(this.time-this.formationSettledAt<2.4){
      const {cuts,damage,kills}=this.tally
      return '大庚归袖 · '+(cuts?'累计 '+hurt(damage)+(kills?' · 击破 '+kills:''):'未触敌 · 0伤')
    }
    return undefined
  }
  /** Flight and settlement are independent of the V rehearsal gate. */
  get volleyCue():string|undefined{
    const n=this.permissions.blades
    if(n!==72||this.time>=this.volley.until)return
    const {fired,hits,damage,kills,stops,misses}=this.volley
    if(!fired)return '列剑 · 六列 '+n+' 口'
    // One row, not a toast per sword. Launched and settled are distinct:
    // a blade counts exactly once as in flight, stopped, expired or landed.
    const flying=fired-hits-stops-misses
    return '列剑 '+fired+'/'+n+' · 命中'+hits+' · '+hurt(damage)+(kills?' · 击破'+kills:'')+
      (stops?' · 受阻'+stops:'')+(misses?' · 落空'+misses:'')+(flying?' · 在途'+flying:'')
  }
  /** Groupable HUD readout; no shortcut rebinding, selection or cast side effects. */
  formationControl(p:Player){
    if(!this.formationDrill||this.profile!=='nascent')return undefined
    const phase=this.formation.phase
    const name=phase==='armed'?'收阵归袖':phase==='laying'?'中止布阵':phase==='recalling'?'归袖中':'布大庚阵'
    const reason=phase==='recalling'?'须等真剑归袖':
      phase!=='idle'?undefined:p.mode!=='ground'?'落稳后再布阵':
      this.projectiles.some(s=>s.type==='blade'||s.type==='shadowBlade')?'收回列剑或分光再布阵':
      p.qi<daGeng.cost?'布阵需 '+daGeng.cost+' 点灵力':undefined
    // Only the combined rehearsal needs this preview. Do not replace a
    // higher-priority restriction, a cancel/recall label, or the lesson text.
    const range=phase==='idle'&&!reason&&!this.formationLesson&&canAct(p)&&!this.guardActive&&!this.action&&this.cooldowns.V<=0
      ? formationLockHint(p,ready(this.target)?this.target:null):undefined
    return {key:'V',group:'sword',name:range?.name??name,phase,reason:reason??range?.reason,cooldown:phase==='idle'?this.cooldowns.V:0} as const
  }
  cancelInput(reason?:'dash'){
    this.held=-1
    this.queued=''
    this.guard(false)
    if(this.action?.name==='charge'||this.action?.name==='swordQi'||this.action?.name==='shadowSplit'||(this.action?.name==='thunder'&&!this.action.fired&&this.thunderGear.equipped))this.action=null
    if(this.formation.cancelSetup()){
      if(this.action?.name==='arraySetup')this.action=null
      if(reason==='dash')this.formationInterrupted('闪身中止布阵')
    }
  }
  /** Chapter 217: a body-covering azure prickled ward; a strike draws sword qi.
   * Duration, resource cost and strength are sparring rules. */
  castSwordWard(p:Player){
    if(!this.swordWardDrill||(this.profile!=='core'&&this.profile!=='nascent')||!canAct(p)||p.mode!=='ground'||this.time<this.nextSwordWard)return false
    if(p.qi<ward.cost){this.notify('灵力不足 · 护体剑盾');return false}
    p.qi-=ward.cost;this.swordWard=ward.life;this.nextSwordWard=this.time+ward.recast
    this.wardContacts=0;this.wardEvent=undefined
    this.play('block',.34);this.paint(p,0);return true
  }
  reset(){
    this.cancelInput()
    this.action=this.target=this.pursuitEcho=this.departedVolleyLock=null
    this.pursuitUntil=0
    this.lastPlayer=null;this.silkDirty=false;this.silkTornAt=-100
    this.active=false;this.thunderDanger=false
    this.chain=this.chainEnd=this.shake=this.hitstop=this.slow=this.threat=0
    this.guardActive=false;this.swordWard=0;this.nextSwordWard=0;this.nextSplit=0
    this.wardContacts=0;this.wardEvent=undefined
    this.splitResult=undefined
    this.shieldAge=this.dodging=this.riposte=this.bottleTime=0
    this.volley.until=-100
    this.arrayTime=this.lastVolleySound=this.lastVolleyPulse=-100
    this.projectiles.length=0
    this.formationSettledAt=-Infinity
    this.formationMarks.clear();this.volleyGuides?.clear();this.formation.clear();this.formationContacts.clear()
    if(this.formationLesson){
      this.formationLesson.last=undefined
      this.enemies.holdFormationSentry(this.formationLesson.guard)
    }
    this.bixie.clear()
    this.effects.clear()
  }
  guard(active:boolean) {
    if(active&&!this.permissions.active)return
    if(active===this.guardActive)return
    this.guardActive=active;this.shieldAge=0;this.riposte=0
    if(active){
      this.held=-1;this.queued=''
      this.cue('guard',1)
    }else if(this.action?.name==='guard')this.action=null
  }
  dodge(p:Player){
    if(!this.permissions.active)return
    this.cancelInput('dash')
    this.dodging=.25
    this.action=null
    this.effects.burst('dodge',p.position,p.yaw)
  }
  lightDown(p:Player) {
    if(!this.permissions.active)return
    if(!canAct(p)||this.held>=0||this.guardActive)return
    this.held=0
  }
  lightUp(p:Player){
    if(!this.permissions.active)return
    if(this.held<0)return
    const strong=this.held>=.33
    this.held=-1
    if(this.action?.name==='charge')this.action=null
    if(strong)this.thunder(p);else this.light(p)
  }
  light(p:Player){
    if(!this.permissions.active)return
    if(!canAct(p)||this.guardActive)return
    if(this.action&&this.action.name!=='charge'){
      if(!this.queued)this.queued='light'
      return
    }
    this.chain=this.time<this.chainEnd?this.chain%3+1:1
    this.chainEnd=this.time+.94
    const [length,windup]=slashTimes[this.chain-1]
    this.cue('slash'+this.chain,length,windup)
    const enemy=this.aliveTarget(p,5.4,true)
    if(enemy)p.yaw=bearing(p,enemy)
    this.threat=max(.86,this.threat)
  }
  thunder(p:Player){
    if(!this.permissions.active)return
    if(!canAct(p)||this.guardActive)return
    if(this.thunderCharges===0){
      if(this.action?.name==='charge')this.action=null
      this.notify(this.thunderRecovery?'金雷竹剑 · 雷力已尽，落地离敌后静息可恢复':'金雷竹剑 · 雷力已尽，重开演练可补充')
      return
    }
    if(this.cooldowns.Q>0){
      if(this.action?.name==='charge')this.action=null
      this.notify('辟邪神雷 · '+this.cooldowns.Q.toFixed(1)+' 秒后可用')
      return
    }
    if(this.action&&this.action.name!=='charge'){
      if(!this.queued||this.queued==='light')this.queued='thunder'
      return
    }
    this.held=-1
    this.chainEnd=0
    const enemy=this.aimYaw?(ready(this.target)?this.target:null):this.aliveTarget(p,94,true)
    if(enemy&&p.position.distanceTo(enemy.position)<=94+enemy.radius)p.yaw=bearing(p,enemy)
    this.cue('thunder',.69,.29)
    this.threat=max(1.19,this.threat)
  }
  castFormation(p:Player,viewYaw=p.yaw){
    if(!this.formationDrill||this.profile!=='nascent'||p.health<=0)return
    if(this.formation.beginRecall()){
      this.formationContacts.clear();this.effects.clearSilkContact()
      if(this.action?.name==='arraySetup')this.action=null
      this.notify('收阵 · 三十六真剑归袖');this.play('lock',.44);return
    }
    if(this.formation.phase==='recalling')return
    if(this.formation.cancelSetup()){
      if(this.action?.name==='arraySetup')this.action=null
      this.formationInterrupted('自行中止布阵');return
    }
    if(p.mode!=='ground'){this.notify('落地后再布阵 · E 是御剑，不是布阵');return}
    if(!canAct(p)||this.guardActive||this.action)return
    if(this.projectiles.some(s=>s.type==='blade'||s.type==='shadowBlade')){
      this.notify('飞剑仍在运转，不能重复布阵');return
    }
    if(this.cooldowns.V>0){this.notify('大庚剑阵 · '+this.cooldowns.V.toFixed(1)+' 秒后可重布');return}
    if(p.qi<daGeng.cost){this.notify('灵力不足 · 大庚剑阵需 '+daGeng.cost+' 点');return}
    const yaw=Number.isFinite(viewYaw)?viewYaw:p.yaw
    const locked=ready(this.target)?this.target:null
    const range=formationLockHint(p,locked)
    if(range){this.notify(range.reason);return}
    // Without a live lock, use the glance and a stationary point. Neither the
    // array nor its silk tracks a moving foe once the player has committed.
    this.cover.invalidate()
    const point=locked?locked.position.clone():p.position.clone().addScaledVector(facing(yaw),11)
    if(this.world.terrain)point.y=this.world.terrain(point.x,point.z)
    if(this.blocked(center(p,1.1),point.clone().addScaledVector(up,1.0))||
      !this.formation.start(point,yaw,(x,z)=>this.world.terrain?.(x,z)??p.position.y)){
      this.notify('剑阵落点被挡，须在可见近处平地布设');return
    }
    const axis=point.clone().addScaledVector(up,1)
    const nodes=this.formation.blades
    if(nodes.some(node=>this.blocked(axis,node.place))||
      this.formation.thread.some(({from,to})=>this.blocked(nodes[from].place,nodes[to].place))){
      this.formation.cancelSetup()
      this.notify('剑阵边缘有阻隔，金丝无法连通');return
    }
    this.formationRevision=this.cover.revision
    this.volley.until=-100
    this.formationOrigin.copy(p.position);this.effects.clearSilkContact();this.silkTornAt=-100
    this.tally.cuts=this.tally.damage=this.tally.kills=this.tally.closures=this.tally.closingDamage=0
    this.formationPulse.at=-Infinity
    this.formationSettledAt=-Infinity
    if(this.formationLesson){this.formationLesson.last=undefined}
    this.held=-1;this.queued=''
    p.qi-=daGeng.cost;this.cooldowns.V=daGeng.recast
    this.formationContacts.clear();this.cue('arraySetup',daGeng.assemble+.05,daGeng.assemble)
    this.threat=max(this.threat,2.5);this.play('lock',.61)
  }
  private updateFormation(p:Player,dt:number){
    const stepAway=hypot(p.position.x-this.formationOrigin.x,p.position.z-this.formationOrigin.z)>daGeng.drift
    if(this.formation.phase==='laying'&&(stepAway||p.mode!=='ground'||!canAct(p)||this.guardActive||this.action?.name!=='arraySetup')){
      this.formation.cancelSetup()
      if(this.action?.name==='arraySetup')this.action=null
      this.formationInterrupted(p.mode!=='ground'?'离地断阵':this.guardActive?'格挡收阵':stepAway?'移步太急 · 布阵中断':'布阵中断');return
    }
    const before=this.formation.phase
    if(before==='laying'||before==='armed'){
      this.cover.refresh(this.world.colliders,this.time)
      if(this.formationRevision!==this.cover.revision){
        this.formationRevision=this.cover.revision
        const field=this.formation
        field.screen(this.screenSilk)
        // Do not draw unsupported strands, bind through cover, or use a
        // damage chain from before a door closed. Unaffected strands remain.
        if(before==='laying'){
          const axis=this.along.copy(field.center).addScaledVector(up,1)
          if(field.obstructed||this.blocked(center(p,1.1),axis)||field.blades.some(blade=>this.blocked(axis,blade.place))){
            field.cancelSetup()
            if(this.action?.name==='arraySetup')this.action=null
            this.formationInterrupted('新障挡住阵位');return
          }
        }
      }
    }
    this.formation.step(dt)
    if(this.formation.phase==='idle'){
      if(before!=='idle'){
        this.formationContacts.clear();this.effects.clearSilkContact()
        this.formationSettledAt=this.time
        this.notify('大庚剑阵 · '+this.formationReceipt+' · 飞剑归位')
      }
      return
    }
    if(this.formation.phase==='recalling'&&before!=='recalling'){
      this.formationContacts.clear();this.effects.clearSilkContact()
      this.notify('阵势将尽 · 真剑归袖')
    }
    if(this.formation.phase==='armed'&&before==='laying'){
      if(this.formationLesson)this.enemies.holdFormationSentry(null)
      this.stats.formations++;this.play('ultimate',.67);this.notify('大庚剑阵 · 三十六剑已成阵')
    }
    if(this.formation.phase!=='armed')return
    for(const e of this.enemies.enemies){
      if(!ready(e)){
        if(this.formationContacts.delete(e))this.effects.resonance.released(e)
        continue
      }
      let hit=this.formationContacts.get(e)
      // Evaluate occupancy independently of damage cadence. A vanished
      // thread releases the guard now; re-entry cannot bypass the cooldown.
      if(!this.formation.intersects(e.target,Math.min(1.58,.52+e.radius*.38),this.silkPin,this.silkClear)){
        if(hit&&hit.edge>=0){
          if(this.formationLesson&&hit.chain>0&&this.formationLesson.last?.at!==this.time)
            this.formationLesson.last={at:this.time,kind:'release'}
          hit.edge=-1;hit.chain=0;this.effects.resonance.released(e)
        }
        continue
      }
      const {edge,fraction}=this.silkPin
      if(!hit){hit={edge,next:0,chain:0};this.formationContacts.set(e,hit)}
      hit.edge=edge
      if(hit.next>this.time){
        this.effects.resonance.follow(e,edge,fraction)
        continue
      }
      hit.next=this.time+daGeng.interval
      const close=++hit.chain===3,hp=e.health
      if(close){hit.chain=0;this.tally.closures++}
      this.strike(p,e,close?daGeng.close:daGeng.cut,close?36:9,'cut',0,!close)
      this.stats.formationHits++;this.tally.cuts++
      const loss=hp-e.health
      this.formationMarks.settled(e,e.target,loss,close,this.time)
      this.tally.damage+=loss
      if(close)this.tally.closingDamage=loss
      if(this.formationLesson)this.formationLesson.last={at:this.time,kind:close?'closure':'cut',chain:close?3:hit.chain,loss}
      else if(loss>0){
        const pulse=this.formationPulse
        if(pulse.at!==this.time){pulse.at=this.time;pulse.loss=0;pulse.targets=0}
        pulse.loss+=loss;pulse.targets++
      }
      if(!e.alive)this.tally.kills++
      if(close||e.alive)this.effects.resonance.touch(e,this.formation,edge,fraction,close?3:hit.chain,this.time)
      if(close)this.effects.silkClose(edge,fraction,this.time)
      else if(e.alive)this.effects.silkContact(edge,fraction,this.time)
    }
  }
  ultimate(p:Player){
    if(this.formation.phase!=='idle'){this.notify('大庚剑阵占用飞剑');return}
    if(this.projectiles.some(s=>s.type==='shadowBlade')){this.notify('剑影分光仍在运转');return}
    const count=this.permissions.blades
    if(!count)return
    if(!canAct(p))return
    if(this.cooldowns.F>0){this.notify('列剑 · '+this.cooldowns.F.toFixed(1)+' 秒后可用');return}
    if(p.qi<p.maxQi-.001){
      this.notify(this.permissions.healing?'灵力未满 · 连击、弹反或聚灵可回灵':'灵力未满 · 连击或弹反可回灵')
      return
    }
    this.cancelInput()
    p.qi=0;this.cooldowns.F=10
    this.cue('ultimate',count===72?1.94:1.41,count===72?.55:.36)
    this.arrayTime=this.time
    if(count===72){
      this.volleyGuides?.clear()
      this.volley.fired=this.volley.hits=this.volley.damage=0
      this.volley.kills=this.volley.stops=this.volley.misses=0
      this.volley.until=this.time+1.2
      this.effects.footing.cast(this.time,p,'fan')
    }
    this.threat=3
    this.cover.invalidate()
    const victim=count===72?this.seek(center(p,1.81),this.viewYaw(p),136,PI,0,true,undefined,inFanDistrict):this.aliveTarget(p,136)
    if(count===72){this.volley.scan=0;this.volley.revision=this.cover.revision}
    if(victim)p.yaw=bearing(p,victim)
    this.play('ultimate')
    // Opposite spokes fire in pairs so the rotating ring stays balanced.
    for(let i=0;i<count;i++){
      const {slot,delay}=flightOrder(count,i),pos=center(p,1.73)
      this.projectiles.push({type:'blade',slot,pos,last:pos.clone(),dir:facing(p.yaw),born:this.time,
        delay,owner:victim,travelling:false})
    }
  }
  bottle(p:Player){
    if(!this.permissions.healing)return
    if(!canAct(p))return
    if(this.cooldowns.R>0){this.notify('聚灵 · '+this.cooldowns.R.toFixed(1)+' 秒后可用');return}
    if(p.health>=p.maxHealth&&p.qi>=p.maxQi){this.notify('气血与灵力已满');return}
    this.cancelInput()
    this.cue('heal',.84,.22)
    this.cooldowns.R=16
    this.bottleTime=1.85
    this.play('heal')
    this.effects.burst('heal',center(p,.84),p.yaw)
  }
  plunge(p:Player){
    if(!this.permissions.active)return
    if(p.health<=0)return
    this.cancelInput()
    this.cue('plunge',.39)
    this.stats.plunges++
    this.play('plunge')
    this.effects.burst('fall',center(p,.15),p.yaw)
    if(this.world.surface(p.position.x,p.position.z)==='water')this.world.ripple(p.position.x,p.position.z,2.2)
    this.feedback(.06,.49)
    for(const e of this.enemies.enemies){
      if(ready(e)&&this.closeEnough(p,e,8.2,5))this.strike(p,e,50,46,'blast',6)
    }
  }
  receive(p:Player,damage:number,source:Enemy,kind:string):Reaction{
    if(!this.permissions.active)return 'miss'
    if(p.health<=0||damage<=0)return 'miss'
    this.threat=3.4
    if(p.invulnerable>0){
      if(this.dodging>0){
        this.dodging=0;this.slow=.25;this.stats.dodges++
        this.feedback(0,.14);this.play('dash',.64)
      }
      return 'miss'
    }
    if(this.guardActive&&this.shieldAge<=.2200001&&this.riposte<=0&&canAct(p)){
      this.wardEvent=undefined
      this.stats.parries++
      this.riposte=.22
      this.feedback(.06,.42)
      this.play('parry')
      p.qi=min(p.maxQi,p.qi+p.maxQi*.36)
      const yaw=bearing(p,source)
      this.cue('parry',.34)
      this.effects.footing.cast(this.time,p,'parry')
      this.effects.burst('parry',center(p).addScaledVector(facing(yaw),.84),yaw)
      // Enemies update after combat. Draw the contact now, not after the freeze.
      this.paint(p,0)
      if(kind!=='orb'&&ready(source)){this.enemies.damage(source,19,70,4);this.stats.hits++}
      return 'parry'
    }
    if(this.swordWardActive&&canAct(p)){
      const from=center(p,1.16),at=aimingPoint(source)
      const side=at.clone().sub(from).normalize()
      // For a travelling orb the shooter may already be somewhere else.
      // Pin this side at receipt, before EnemyManager retires the sphere.
      if(kind==='orb'&&source.kind==='orb'&&source.globe?.visible&&source.boltAge>=0&&!source.reflected){
        const radial=this.candidate.subVectors(source.globe.position,from)
        if(radial.lengthSq()>.0001&&radial.dot(source.boltDir)<0)side.copy(radial).normalize()
        else if(source.boltDir.lengthSq()>.0001)side.copy(source.boltDir).negate().normalize()
      }
      if(side.lengthSq()<.01)side.copy(facing(p.yaw))
      const rim=from.clone().addScaledVector(side,.64)
      this.effects.burst('wardImpact',rim,atan2(side.x,-side.z))
      const slot=this.wardContacts%8
      this.wardContacts++
      let shot:Projectile|undefined
      if(ready(source)&&!this.blocked(from,rim)){
        const dir=at.clone().sub(rim)
        // A return is not a parry. Its own Qi leaves the struck side, not
        // the back of the ward if the caster has crossed behind the player.
        const forward=dir.dot(side)>0
        const guide=forward&&dir.lengthSq()<=(.55*53)**2&&!this.blocked(rim,at)
        if(forward)dir.normalize();else dir.copy(side)
        shot={type:'wardQi',slot,pos:rim,last:rim.clone(),dir,owner:guide?source:null,delay:0,born:this.time,travelling:true}
      }
      if(shot)this.projectiles.push(shot)
      this.wardEvent={at:this.time,shot,answer:shot?'回芒飞出':'未发回芒'}
      p.health=max(0,p.health-damage*.31)
      p.invulnerable=.16;this.play('block',.62);this.paint(p,0)
      return 'hit'
    }
    const blocked=this.guardActive&&canAct(p)
    if(!blocked&&this.formation.cancelSetup()){this.action=null;this.formationInterrupted('受击断阵')}
    p.health=max(0,p.health-damage*(blocked?.24:1))
    p.invulnerable=blocked?.18:.38
    if(blocked){this.wardEvent=undefined;this.play('block',.8)}
    else {
      if(this.swordWardDrill&&this.wardCooldown>0&&!this.swordWardActive)this.wardEvent={at:this.time,answer:'',exposed:true}
      this.play('hurt',.91)
      if(!this.action||this.action.name==='charge'){this.held=-1;this.cue('hurt',.24)}
    }
    this.feedback(blocked?.018:.036,blocked?.13:.32)
    const yaw=bearing(p,source)
    this.effects.burst(blocked?'deflect':'hurt',center(p).addScaledVector(facing(yaw),blocked?.59:.31),yaw)
    this.paint(p,0)
    return 'hit'
  }
  private closeEnough(p:Player,e:Enemy,reach:number,vertical:number){
    const y=p.position.y-e.position.y
    return y>=-vertical&&y<e.height+vertical&&
      hypot(p.position.x-e.position.x,p.position.z-e.position.z)<reach+e.radius
  }
  private strike(p:Player,e:Enemy,damage:number,posture:number,kind:'blast'|'hit'|'cut'|'thunder',gain:number,subtle=false,
    tip?:{point:Vector3,yaw:number,slot:number},goldRay?:Vector3){
    if(!ready(e))return
    const at=aimingPoint(e).clone()
    if(!goldRay&&e.kind==='boss'&&p.position.y-e.position.y<5&&p.position.distanceTo(e.position)<11){
      at.copy(center(p)).addScaledVector(facing(bearing(p,e)),1.51)
    }
    const unbroken=e.mode!=='stunned'
    this.enemies.damage(e,damage,posture,kind==='hit'?this.chain:kind==='thunder'?5:0)
    if(goldRay){
      // Follow the struck model; never paint a floor seal, reach another
      // enemy, or turn a normal hit into a ward/armor breaker.
      // firstContact checked this exact chord. A grazing hit is not
      // necessarily on the same side as the intended enemy or view yaw.
      at.lerp(this.hitPoint,min(1,min(.55,e.radius*.61)/max(1e-6,at.distanceTo(this.hitPoint))))
      const anchor=e.model.visible?e.model:undefined
      this.bixie.hit(at,goldRay,'ordinary',this.time,e.radius,anchor,
        {from:this.hitPoint,outcome:thunderOutcome(e,unbroken)})
      if(!this.bixie.quiet)this.effects.bambooBurst('thunder',at,goldRay,anchor)
      this.play('hit',.56)
    }else if(kind==='thunder'&&e.kind==='melee')this.effects.footing.at(this.time,e.position,p.yaw,'contact')
    if(!goldRay&&(!subtle||!e.alive)){
      if(tip)this.effects.burst(kind==='blast'?'leafImpact':'swordImpact',tip.point,tip.yaw,tip.slot)
      else this.effects.burst(kind,at,p.yaw,this.chain)
      this.play('hit',kind==='blast'||kind==='thunder'?.74:.58)
    }
    this.stats.hits++
    this.threat=max(this.threat,2.45)
    p.qi=min(p.maxQi,p.qi+gain)
    if(!e.alive || e.health<=0) {
      if(this.target===e)this.target=null
      if(e.kind==='boss')this.play('victory')
      p.qi=min(p.maxQi,p.qi+8)
    }
  }
  private slash(p:Player,stage:number){
    this.stats.light++
    this.effects.burst('slash',center(p,stage===3?1.14:1.27),p.yaw,this.blade?stage:0)
    this.play('slash'+stage)
    for(const e of this.enemies.enemies){
      if(!ready(e)||!this.closeEnough(p,e,3.37,1.52)||angle(bearing(p,e)-p.yaw)>(stage===3?2.69:1.54))continue
      this.strike(p,e,[19,22,32][stage-1],[18,21,32][stage-1],'hit',stage===3?16:12)
      this.feedback(stage===3?.045:.03,stage===3?.29:.18)
    }
  }
  // Single follow-up during recovery, never a delayed repeat or a reserved
  // spend. Guard, dodge, blur, modal entry and reset clear this same slot.
  private bufferSword(name:'swordQi'|'shadowSplit'){
    const a=this.action
    if(!a||!a.fired||a.name===name||a.duration-a.age>.15||this.queued||
      !(a.name==='swordQi'||a.name==='shadowSplit'||a.name.startsWith('slash')))return false
    this.queued=name
    return true
  }
  private pointSword(a:CombatAction,p:Player,dt:number){
    if(!this.aimYaw||ready(this.target))return // Tab lock belongs to Physics.
    const yaw=this.viewYaw(p)
    const range=a.name==='thunder'?108:a.name==='shadowSplit'?27:29
    const aim=this.bixieReceiver?null:this.seek(center(p,1.23),yaw,range,a.name==='swordQi'?.51:1.15,a.name==='swordQi'?0:10)
    const d=(aim?bearing(p,aim):yaw)-p.yaw
    const travel=atan2(sin(d),cos(d))*sat(dt/max(.001,a.windup-a.age-.025))
    p.yaw=atan2(sin(p.yaw+travel),cos(p.yaw+travel))
  }
  private finger(p:Player){
    const body=center(p,1.19),point=this.focusHand?.localToWorld(new Vector3(0,-.077,0))
    return point&&point.distanceToSquared(body)<=1.75?point:body
  }
  private swordQiLead=false
  private swordQiCast:CombatAction|null=null
  private swordQiLock:Enemy|null=null
  private readonly swordQiBase=new Vector3()
  private swordQiSampleAt=-Infinity

  /** Only the two ordinary F8 combat rooms opt in. The authored trials
   * and the free-aim path keep their existing straight-line release. */
  setSwordQiLead(active:boolean){
    this.swordQiLead=active
    this.clearSwordQiSample()
  }
  private clearSwordQiSample(){
    this.swordQiCast=null
    this.swordQiLock=null
    this.swordQiSampleAt=-Infinity
  }
  private sampleSwordQi(a:CombatAction){
    const e=ready(this.target)&&inFanDistrict(this.target)?this.target:null
    if(this.swordQiCast===a&&this.swordQiLock===e)return
    this.swordQiCast=a
    this.swordQiLock=e
    this.swordQiSampleAt=this.time
    if(e)this.swordQiBase.copy(aimingPoint(e))
  }
  private qiAxis(p:Player,hand:Vector3,atRelease=false){
    const target=this.seek(hand,this.viewYaw(p),29,.51)
    const ray=target&&aimingPoint(target).clone().sub(hand)
    if(!target||!ray||ray.lengthSq()<=.0001)return facing(p.yaw)
    if(atRelease&&this.swordQiLead&&target===this.target&&target===this.swordQiLock&&
      this.swordQiCast===this.action&&inFanDistrict(target)&&ray.lengthSq()>100){
      const window=this.time-this.swordQiSampleAt
      if(window>=.056&&window<=.20){
        const speed=53
        const velocity=aimingPoint(target).clone().sub(this.swordQiBase).multiplyScalar(1/window)
        const v2=velocity.lengthSq(),free=speed*speed-v2,dot=ray.dot(velocity)
        if(v2>=.25&&v2<=100){
          const eta=(dot+Math.sqrt(dot*dot+free*ray.lengthSq()))/free
          if(eta>0&&eta<=.55){
            // Aim once at a finite lead; keep the fixed ballistic ray after
            // release. A cliff or box on the lead ray is not aim permission.
            const intercept=velocity.multiplyScalar(eta).clampLength(0,1.45).add(aimingPoint(target))
            if(intercept.distanceToSquared(hand)<=29*29&&!this.blocked(hand,intercept))ray.copy(intercept).sub(hand)
          }
        }
      }
    }
    return ray.normalize()
  }
  private fingerFocus(p:Player,amount:number,preview:boolean){
    const hand=this.finger(p)
    if(this.blocked(center(p,1.19),hand))return
    const axis=preview?this.qiAxis(p,hand):facing(p.yaw)
    let space=.42
    if(this.blocked(hand,this.candidate.copy(hand).addScaledVector(axis,space))){
      let lo=0,hi=space
      for(let i=0;i<6;i++){
        const d=(lo+hi)/2
        if(this.blocked(hand,this.candidate.copy(hand).addScaledVector(axis,d)))hi=d
        else lo=d
      }
      space=max(0,lo-.012)
    }
    return {hand,yaw:p.yaw,amount,ray:preview?axis:undefined,space}
  }
  /** 青元剑芒: fingertip sword qi, not a flying sword or a thunder wave.
   * Reference: <https://www.webnovel.com/book/22305390000123802/95801105264720000>.
   * Gameplay distances, damage and cooldown are rehearsal tuning, not canon values. */
  swordQi(p:Player){
    if(this.profile!=='core'&&this.profile!=='nascent')return
    if(!canAct(p)||this.guardActive||this.cooldowns.G>0)return
    if(p.mode!=='ground'){this.notify('落地后再发剑芒');return}
    if(p.qi<8){this.notify('灵力不足 · 青元剑芒需 8 点');return}
    if(this.action){this.bufferSword('swordQi');return}
    this.cancelInput()
    this.cue('swordQi',.38,.14)
    this.threat=max(this.threat,1.03)
  }
  /** Chapter 217: a real flying treasure and one weaker, visually identical
   * shadow per layer starting at 7. Mid-tier damage and timing are game balance. */
  castSwordShadows(p:Player){
    const g=this.splitLoadout
    if(!g||(this.profile!=='core'&&this.profile!=='nascent')||!canAct(p)||this.guardActive||this.splitCooldown)return false
    if(p.mode!=='ground'){this.notify('落地后再分剑');return false}
    if(this.formation.phase!=='idle'||this.projectiles.some(s=>s.type==='blade')){
      this.notify('飞剑已出，暂不能分光');return false
    }
    if(p.qi<20){this.notify('灵力不足 · 剑影分光术');return false}
    if(this.action)return this.bufferSword('shadowSplit')
    this.cancelInput()
    this.cue('shadowSplit',.47,.19)
    // Windup and free flight count as combat, even beyond the 17 m alert radius.
    this.threat=max(this.threat,1.03)
    return true
  }
  private splitLanes(origin:Vector3,u:Vector3,count:number){
    let mask=0
    for(let i=0;i<=count;i++){
      // Reserve the true guard radius at the .81 visual scale.
      const lane=(i-count*.5)*.52
      const q=this.candidate.copy(origin).addScaledVector(u,lane+Math.sign(lane)*.165)
      if(!this.blocked(origin,q))mask|=1<<i
    }
    // A lone free lane cannot hold both the real treasure and its shadow.
    return (mask&(mask-1))?mask:0
  }
  private emitSwordShadows(p:Player){
    const g=this.splitLoadout
    if(!g||!canAct(p)||p.mode!=='ground'||p.qi<20||this.formation.phase!=='idle')return
    const origin=center(p,1.35),face=facing(p.yaw),u=side(p.yaw)
    const aim=this.seek(origin,this.viewYaw(p),27,1.15,10)
    const to=aim?aimingPoint(aim).clone():origin.clone().addScaledVector(face,18)
    const count=min(3,g.layer-6),power=count===1?.10:count===2?.22:1/3
    const mask=this.splitLanes(origin,u,count)
    if(!mask){this.notify('两侧受阻，无法分光 · 灵力未耗');return}
    const group:Projectile[]=[]
    for(let i=0;i<=count;i++){
      if(!(mask&(1<<i)))continue
      const lane=(i-count*.5)*.52,pos=origin.clone().addScaledVector(u,lane)
      const end=to.clone().addScaledVector(u,lane*.20)
      const dir=end.sub(pos).normalize()
      const owner=aim&&!this.blocked(pos,aimingPoint(aim))?aim:null
      group.push({type:'shadowBlade',slot:i,pos,last:pos.clone(),dir,owner,delay:0,born:this.time,
        travelling:true,power,designated:owner!==null&&owner===this.target})
    }
    // Ch. 217: a real sword gives rise to the shadows. If the left lane
    // is obstructed, keep one full-strength blade in an open lane instead
    // of emitting three orphaned shadows. Their silhouettes stay identical.
    const real=group.find(s=>s.owner)??group[0]
    real.power=1
    this.projectiles.push(...group)
    this.splitResult={sent:group.length,hits:0,loss:0,stops:0}
    p.qi-=20;this.nextSplit=this.time+2.8;this.play('slash',.57)
  }
  private emitSwordQi(p:Player){
    if(p.mode!=='ground'||!canAct(p)||p.qi<8||this.guardActive)return
    const origin=this.finger(p),body=center(p,1.19)
    // An animated hand can extend past a thin pillar even if the player
    // collider cannot. Never spawn a damaging projectile on the far side.
    if(this.blocked(body,origin)){
      this.effects.burst('intercept',body,p.yaw)
      this.notify('指尖受阻，换个身位');return
    }
    // G assists only at release. It remains a straight fingertip ray.
    const dir=this.qiAxis(p,origin,true)
    this.cooldowns.G=1.10;p.qi-=8;this.stats.swordQi++
    this.projectiles.push({type:'swordQi',slot:0,pos:origin,last:origin.clone(),dir,owner:null,delay:0,born:this.time,travelling:true})
    this.play('slash',.38)
  }
  private thunderOrigin(body:Vector3){
    if(!this.thunderGear.equipped||!this.blade)return body
    const at=this.blade.localToWorld(new Vector3(0,1.147,0))
    return at.distanceToSquared(body)<=4.3?at:body
  }
  private wave(p:Player){
    const bixie=this.thunderGear.equipped
    if(bixie&&(!canAct(p)||this.guardActive))return
    const body=center(p,1.23)
    const origin=this.thunderOrigin(body)
    if(origin!==body&&this.blocked(body,origin)){
      this.notify('剑尖受阻 · 雷力未耗')
      return
    }
    if(bixie&&!this.thunderGear.spend())return
    const view=this.viewYaw(p)
    // The copper/yin comparison stand still demands a real directed hit.
    const owner=this.bixieReceiver?null:bixie?this.seek(origin,view,108,1.15,10):this.aliveTarget(p,108,true)
    const dir=owner?aimingPoint(owner).clone().sub(origin).normalize():facing(view)
    if(dir.lengthSq()<.05)dir.copy(facing(view))
    this.cooldowns.Q=2.4
    this.stats.thunder++
    this.projectiles.push({type:'wave',slot:0,pos:origin,last:origin.clone(),dir,owner,delay:0,born:this.time,
      travelling:true,bixie,designated:!!bixie&&owner!==null&&owner===this.target})
    if(bixie){
      if(!this.bixie.quiet)this.effects.bambooBurst('cast',origin,dir)
      this.play('thunder',this.bixie.quiet?.64:.89)
    }else{
      this.effects.burst('cast',origin,p.yaw);this.effects.footing.cast(this.time,p,'thunder');this.play('thunder')
    }
  }
  private blocked(a:Vector3,b:Vector3,parkedRow?:number){
    if(mountainBlocks(this.world,a,b))return true
    this.cover.refresh(this.world.colliders,this.time)
    this.axis.subVectors(b,a)
    const distance=this.axis.length()
    if(distance<.0001)return false
    this.ray.set(a,this.axis.divideScalar(distance))
    const highX=Math.floor(max(a.x,b.x)/16),highZ=Math.floor(max(a.z,b.z)/16)
    for(let i=Math.floor(min(a.x,b.x)/16);i<=highX;i++){
      for(let j=Math.floor(min(a.z,b.z)/16);j<=highZ;j++){
        const bucket=this.cover.columns.get(i*2048+j)
        if(!bucket)continue
        for(const box of bucket){
          if(box.containsPoint(a)){
            // Keep the existing escape rule for an embedded origin, but a cast
            // exactly ON a face must not tunnel inward from that face.
            const {min:lo,max:hi}=box,d=this.axis
            if((a.x===lo.x&&d.x<=0)||(a.x===hi.x&&d.x>=0)||
               (a.y===lo.y&&d.y<=0)||(a.y===hi.y&&d.y>=0)||
               (a.z===lo.z&&d.z<=0)||(a.z===hi.z&&d.z>=0))continue
            if(a.x===lo.x||a.x===hi.x||a.y===lo.y||a.y===hi.y||a.z===lo.z||a.z===hi.z)return true
            continue
          }
          const x=this.ray.intersectBox(box,this.contact)
          // Include the *entering* endpoint. On the next step that exact
          // boundary would count as containing the origin and be skipped.
          if(x&&x.distanceToSquared(a)<=distance*distance+1e-9){
            if(parkedRow!==undefined)this.effects.parkedCover[parkedRow]=box
            return true
          }
        }
      }
    }
    return false
  }
  // FX only, after an already blocked trial Q. The broad phase answers
  // yes/no in insertion order; do not stamp its first (possibly far) box.
  private bankThunder(s:Projectile){
    const a=s.last,b=s.pos
    if(mountainBlocks(this.world,a,b))return // no known face
    const dir=this.axis.subVectors(b,a),length=dir.length()
    if(length<.0001)return
    this.ray.set(a,dir.divideScalar(length))
    let front=length,incidence=1,found=false
    for(const {box} of this.world.colliders){
      if(box.isEmpty())continue
      if(box.containsPoint(a))return
      const x=this.ray.intersectBox(box,this.contact)
      if(!x)continue
      const t=x.distanceTo(a)
      if(t>front+1e-6)continue
      found=true
      // At a shared corner, respect every entering face, not the
      // distance to its finite box alone. Ambiguous faces fail closed.
      let cosine=Infinity
      for(const k of ['x','y','z'] as const){
        if(dir[k]&&abs(x[k]-(dir[k]>0?box.min[k]:box.max[k]))<1e-6)cosine=min(cosine,abs(dir[k]))
      }
      if(!Number.isFinite(cosine))cosine=0
      incidence=t<front-1e-6?cosine:min(incidence,cosine)
      front=min(front,t)
    }
    if(!found)return
    // Inscribe the fold on the near side. Reserve even the largest
    // shader-expanded stroke (.16 m) for grazing shots and tight corners.
    const back=min(.72,front+55*(this.time-s.born))
    const o=this.ray.at(front-back,this.contact)
    let room=back*incidence
    for(const {box} of this.world.colliders)room=min(room,box.distanceToPoint(o))
    if(this.world.terrain)room=min(room,o.y-this.world.terrain(o.x,o.z))
    if(room>.28)this.effects.burst('bankThunder',o,atan2(dir.x,-dir.z),room-.17)
  }
  // Selection steers the cast; actual contact still belongs to the first
  // reachable body. The broad radius cannot cross a wall, even one step
  // before the ribbon reaches the wall. Only assigned F blades pass others.
  private firstContact(s:Projectile,blade:boolean,shadow:boolean,qi:boolean){
    const fan=blade&&this.permissions.blades===72
    let chosen:Enemy|null=null,first=Infinity,nearest=Infinity
    for(const e of this.enemies.enemies){
      if(!ready(e)||(blade&&s.owner&&s.owner!==e)||(fan&&!inFanDistrict(e)))continue
      const at=aimingPoint(e),r=(blade?.61:shadow?.26:qi?.16:1.42)+min(qi||shadow?.72:1.35,e.radius*.56)
      const k=firstContactFraction(s.last,s.pos,at,r)
      if(k>1||k>first)continue
      const gap=s.last.distanceToSquared(at)
      if(k===first&&gap>=nearest)continue
      this.candidate.lerpVectors(s.last,s.pos,k)
      if(this.blocked(s.last,this.candidate)||this.blocked(this.candidate,at))continue
      this.hitPoint.copy(this.candidate);chosen=e;first=k;nearest=gap
    }
    return chosen
  }
  private roomForBlade(c:Vector3,s:Projectile,scale:number){
    const grip=this.candidate.lerpVectors(c,s.pos,scale)
    const reach=1.65*(.36+Math.floor(s.slot/12)*.032)*scale
    const tip=this.hitPoint.copy(grip).addScaledVector(s.dir,reach)
    const row=scale===1?Math.floor(s.slot/6):undefined
    return !this.blocked(c,grip,row)&&!this.blocked(c,tip,row)&&!this.blocked(grip,tip,row)
  }
  // Only fold an obstructed blade. Count and release time are unchanged;
  // clear ranks keep their full silhouette. No ray or vector allocation.
  private parkBlade(c:Vector3,s:Projectile){
    s.fold=1
    if(this.roomForBlade(c,s,1))return
    this.foldMask|=1<<Math.floor(s.slot/6)
    let low=0,high=1
    for(let i=0;i<5;i++){
      const k=(low+high)*.5
      if(this.roomForBlade(c,s,k))low=k
      else high=k
    }
    s.fold=low*.94
    s.pos.lerp(c,1-s.fold)
  }
  private stepShots(p:Player,dt:number){
    this.foldMask=0
    const prior=this.departedVolleyLock
    if(prior&&(!ready(prior)||prior.position.distanceToSquared(p.position)>157*157||
      !this.projectiles.some(s=>s.type==='blade')))this.departedVolleyLock=null
    const volleyLock=this.target??this.departedVolleyLock
    if(this.projectiles.length===0)return
    const c=center(p,1.81),u=side(p.yaw),f=facing(p.yaw),squad=this.permissions.blades===72
    // The six fans share the caster's reserve guide, not the entire flight.
    // A door change requires an immediate check. In an unchanged world test
    // one sixth of the active paths per step for runners crossing a ridge.
    let moved=false,reserve:Enemy|null|undefined
    if(squad&&this.projectiles.some(s=>s.type==='blade')){
      this.effects.parkedCover.fill(undefined)
      this.cover.refresh(this.world.colliders,this.time)
      moved=this.volley.revision!==this.cover.revision
      this.volley.revision=this.cover.revision
      this.volley.scan=(this.volley.scan+1)%6
    }
    for(let i=this.projectiles.length-1;i>=0;i--){
      const s=this.projectiles[i],blade=s.type==='blade',shadow=s.type==='shadowBlade',qi=s.type==='swordQi'||s.type==='wardQi'
      const t=this.time-s.born
      if(!s.travelling){
        if(squad){
          if(reserve===undefined){
            reserve=s.owner
            if(reserve&&(!ready(reserve)||!inFanDistrict(reserve)||this.blocked(c,reserve.target)))
              reserve=this.seek(c,this.viewYaw(p),142,PI,0,true,undefined,inFanDistrict,volleyLock)
          }
          s.owner=reserve
          // Six split jade fans. The middle stays open for aiming, and no
          // trailing blades sit between the player and the chase camera.
          const rank=Math.floor(s.slot/12),wing=s.slot%12<6?-1:1
          const k=ease((t-rank*.029)/.255),r=1.40+.71*rank
          const a=(s.slot%6-2.5)*.446+.022*sin(t*3.6+rank)+.102*(rank%2-.5)
          const lift=.14+(.48+.319*r)*sin(a)
          s.pos.copy(c).addScaledVector(u,wing*r*cos(a)*k)
            .addScaledVector(f,(.23+.228*rank-.19*cos(a))*k)
          s.pos.y+=lift*k+.037*sin(t*4.8+rank)
          s.dir.copy(u).multiplyScalar(wing*cos(a)).addScaledVector(up,.60*sin(a)+.10)
            .addScaledVector(f,-.145).normalize()
        }else{
          const a=s.slot*TURN/12+t*1.36,k=ease(t/.275)
          s.pos.copy(c).addScaledVector(u,cos(a)*2.77*k).addScaledVector(f,sin(a)*2.77*k)
          s.pos.y+=.63*sin(a)+.089*sin(t*8+s.slot)
          s.dir.copy(up).addScaledVector(u,.28*cos(a)).addScaledVector(f,.28*sin(a)).normalize()
        }
        if(t<s.delay){
          if(t>s.delay-.18){
            const v=ready(s.owner)?this.steer.subVectors(s.owner.target,s.pos).normalize():f
            s.dir.lerp(v,ease((t-s.delay+.18)/.18)).normalize()
          }
          if(squad)this.parkBlade(c,s)
          continue
        }
        s.travelling=true
        this.stats.swords++
        if(squad)this.volley.fired++
        // A fan visually spread against a wall cannot launch from beyond it.
        if(squad&&this.blocked(c,s.pos))s.pos.copy(c)
        if(!ready(s.owner)||(squad&&!inFanDistrict(s.owner))||this.blocked(s.pos,s.owner.target))
          s.owner=squad?this.seek(s.pos,this.viewYaw(p),142,PI,0,true,c,inFanDistrict,volleyLock):this.enemies.nearest(s.pos,142)
        if(ready(s.owner))s.dir.subVectors(s.owner.target,s.pos).normalize()
        else s.dir.copy(f)
        if(squad) {
          // An unbound volley disperses instead of collapsing to a dot.
          if(!s.owner)s.dir.addScaledVector(u,s.slot%12<6?-.042:.042)
            .addScaledVector(up,.013*(s.slot%6-2.2)).normalize()
          if(s.slot%6===3)this.effects.burst('cut',s.pos,p.yaw,s.slot)
          if(this.time-this.lastVolleySound>.14){
            this.lastVolleySound=this.time;this.play('slash',.31)
          }
        }else{
          this.effects.burst('cut',s.pos,p.yaw,s.slot)
          if(s.slot%3===0)this.play('slash',.23)
        }
      }
      if(t-s.delay>(blade?3.46:shadow?.64:qi?.55:2.2)){
        if(blade&&squad){this.volley.misses++;this.volley.until=this.time+1.2}
        if(s.type==='wardQi')this.wardReply(s,'回芒落空')
        if(shadow||qi)this.effects.burst('fizzle',s.pos,atan2(s.dir.x,-s.dir.z),s.slot)
        if(s.bixie)this.bixie.stop()
        if(s.type==='wave'&&this.aimYaw)this.notify('雷光散去 · 未触及目标')
        this.projectiles.splice(i,1);continue
      }
      // Keep the chosen foe while it moves. Only a *lost* target can
      // trigger a new search, and never beyond the remaining travel budget.
      // A deliberate free shot is not magnetised to the next camp.
      if(s.type==='wardQi'){
        // A counter follows only its own attacker. After loss of sight,
        // expiry of that attacker or a crossing, coast along the last ray.
        if(s.owner&&(!ready(s.owner)||this.steer.subVectors(s.owner.target,s.pos).dot(s.dir)<=0||
          this.blocked(s.pos,s.owner.target)))s.owner=null
      }else if(s.owner&&(!ready(s.owner)||(blade&&squad&&!inFanDistrict(s.owner))||
        ((s.bixie||shadow||(blade&&squad&&(moved||s.slot%6===this.volley.scan)))&&this.blocked(s.pos,s.owner.target)))){
        // A living guard behind a newly closed wall is no longer a guide.
        // Retarget only a free cast with a valid line from both the caster
        // and this blade. With no successor, coast to a real hit or cover.
        const left=(blade?3.46:shadow?.64:2.2)-(t-s.delay)
        const reach=min(blade?88:shadow?27:108,left*(blade?66:shadow?43:55))
        // The vanguard can continue beyond a wall behind it. A live
        // manual lock prevents deliberate diversion, not physical contact.
        const locked=s.designated||(blade&&ready(s.owner)&&s.owner===(squad?volleyLock:this.target))
        s.owner=locked?null:this.seek(s.pos,atan2(s.dir.x,-s.dir.z),reach,blade?PI:1.56,5,false,c,blade&&squad?inFanDistrict:undefined)
      }
      if(ready(s.owner)){
        const v=this.steer.subVectors(s.owner.target,s.pos)
        if(v.lengthSq()>.002){
          if(blade&&squad&&v.lengthSq()>36){
            const curl=sat(1-(t-s.delay)/.33)*(s.slot%12<6?-1:1)
            v.normalize().addScaledVector(u,.31*curl).addScaledVector(up,.126*abs(curl))
          }
          // Turn gently in midair, then close the last few metres without
          // circling an enemy that sidestepped or crossed the flight path.
          const snap=blade||v.lengthSq()<25
          s.dir.lerp(v.normalize(),snap?1:1-exp(-(shadow?20:14)*dt)).normalize()
        }
      }
      s.last.copy(s.pos)
      s.pos.addScaledVector(s.dir,(blade?66:shadow?43:qi?53:55)*dt)
      const sample=s.bixie?this.bixieReceiver?.contact(s.last,s.pos):null
      if(sample&&!this.blocked(s.last,sample.point)){
        const kind=this.bixieReceiver!.receive()
        this.bixie.trace(s.last,sample.point,this.time,dt,true)
        this.bixie.hit(sample.point,s.dir,kind,this.time,sample.radius)
        if(!this.bixie.quiet)this.effects.bambooBurst('thunder',sample.point,s.dir,undefined,kind)
        this.play('hit',kind==='ordinary'?.45:.52)
        this.notify(kind==='dispel'?'神雷触煞 · 阴煞已散':kind==='resisted'?'神雷削煞 · 厚阴煞仍在':'金弧贴靶 · 普通护材未破')
        this.projectiles.splice(i,1);continue
      }
      const e=this.firstContact(s,blade,shadow,qi)
      if(!e&&this.blocked(s.last,s.pos)){
        if(s.bixie)this.bixie.stop()
        // Stop the dry fragments on the last open side, not beyond a wall.
        if(s.type==='wardQi')this.wardReply(s,'回芒受阻')
        if(s.type==='swordQi'&&this.aimYaw)this.notify('青元剑芒 · 受阻')
        if(shadow&&this.splitResult)this.splitResult.stops++
        if(s.type==='wave'&&(this.aimYaw||s.bixie)){this.bankThunder(s);this.notify('雷光被地形挡下')}
        else if(shadow||qi)this.effects.burst('intercept',s.last,atan2(s.dir.x,-s.dir.z),s.slot)
        else if(blade&&squad){
          this.volley.stops++;this.volley.until=this.time+1.2
          if(s.slot%6===2)this.effects.burst('intercept',s.last,atan2(s.dir.x,-s.dir.z),s.slot)
        }else this.effects.burst('blast',s.pos,p.yaw)
        this.projectiles.splice(i,1);continue
      }
      if(e){
        const fan=blade&&squad,quiet=fan&&this.time-this.lastVolleyPulse<.103,hp=e.health
        const unbroken=e.mode!=='stunned'
        const tip=qi||shadow||fan?{point:this.hitPoint,yaw:atan2(s.dir.x,-s.dir.z),
          slot:fan?s.slot:shadow?s.slot+1:0}:undefined
        this.strike(p,e,blade?(fan?4.3:17):shadow?30*(s.power??0):qi?(s.type==='wardQi'?11:22):58,
          blade?(fan?3.6:14):shadow?17*(s.power??0):qi?13:110,blade?'blast':tip?'cut':'thunder',blade||tip?0:12,quiet,tip,s.bixie?s.dir:undefined)
        if(s.bixie)this.bixie.trace(s.last,this.hitPoint,this.time,dt,true)
        if(s.bixie&&this.aimYaw){
          const event=thunderOutcome(e,unbroken)
          const result=event==='defeat'?' · 击破':event==='stagger'?' · 破势':''
          this.notify('辟邪神雷 · '+hurt(hp-e.health)+result)
        }
        if(shadow&&this.splitResult){
          this.splitResult.hits++;this.splitResult.loss+=hp-e.health
          this.effects.resonance.shade(s.slot,s.last,this.hitPoint,this.time,dt,true)
        }
        if(fan){
          this.volley.hits++;this.volley.damage+=hp-e.health
          if(!e.alive)this.volley.kills++
          this.volley.until=this.time+1.2
          this.effects.resonance.trace(s.slot,s.last,this.hitPoint,this.time,dt,true)
        }
        if(s.owner&&ready(e)){this.pursuitEcho=e;this.pursuitUntil=this.time+.62}
        if(s.type==='swordQi'&&this.aimYaw)this.notify('青元剑芒 · '+hurt(hp-e.health)+(e.alive?'':' · 击破'))
        if(s.type==='wardQi'){
          this.effects.resonance.reply(s.slot,s.last,this.hitPoint,this.time,dt,true)
          this.wardReply(s,'回芒命中 · '+hurt(hp-e.health))
        }
        if(!quiet){
          if(fan)this.lastVolleyPulse=this.time
          this.feedback(s.bixie?(this.bixie.quiet?0:.025):blade?.019:qi||shadow?.018:.06,s.bixie?0:blade?.15:qi||shadow?.11:.35)
        }
        this.projectiles.splice(i,1);continue
      }
      // Only accepted movement survives the wall/occlusion gates above.
      // A removed projectile ends at the closest contact, not the full step.
      if(s.bixie)this.bixie.trace(s.last,s.pos,this.time,dt)
      if(shadow)this.effects.resonance.shade(s.slot,s.last,s.pos,this.time,dt)
      if(qi)s.covered=(s.covered??0)+s.last.distanceTo(s.pos)
      if(s.type==='wardQi')this.effects.resonance.reply(s.slot,s.last,s.pos,this.time,dt)
      if(blade&&squad){
        this.effects.resonance.trace(s.slot,s.last,s.pos,this.time,dt)
        this.volley.until=this.time+1.2
      }
    }
    if(this.splitResult&&!this.projectiles.some(s=>s.type==='shadowBlade')){
      const {sent,hits,loss,stops}=this.splitResult
      const paid=hits?hits+'中 · '+hurt(loss):stops===sent?'尽数受阻':'未触敌'
      if(this.aimYaw)this.notify('分光 · 1真'+(sent-1)+'影 · '+paid)
      this.splitResult=undefined
    }
  }
  private paint(p:Player,dt:number) {
    this.formationMarks.tick(this.time,this.bixie.quiet)
    this.silkDirty=false
    this.lastPlayer=p
    const fx=this.effects
    fx.begin(dt,this.time,p.position,p.yaw)
    const primed=this.action?.name==='charge'||(this.action?.name==='thunder'&&!this.action.fired)
    // The sword-local filaments complement the original brush strokes;
    // they replace the larger effects only under reduced motion.
    if(primed&&(!this.thunderGear.equipped||!this.bixie.quiet)){
      const a=this.action!
      fx.charge(p.position,p.yaw,a.name==='charge'?sat(a.age/.33)*.51:sat(a.age/.29),this.thunderGear.equipped)
    }
    if(this.formation.phase!=='idle')fx.daGeng(this.formation,this.finger(p),p.position,p.yaw)
    fx.swordWard(p.position,this.swordWard,p.yaw,canAct(p),p.health<=0)
    const a=this.action
    if(a&&!a.fired&&a.name==='shadowSplit'&&this.splitLoadout){
      const count=min(3,this.splitLoadout.layer-6),origin=center(p,1.35),u=side(p.yaw)
      const mask=this.splitLanes(origin,u,count)
      const flare=mask===(1<<(count+1))-1&&
        !this.blocked(origin,this.candidate.copy(origin).addScaledVector(u,1.85))&&
        !this.blocked(origin,this.candidate.copy(origin).addScaledVector(u,-1.85))
      fx.splitRise(p.position,p.yaw,a.age/a.windup,count,mask,flare)
    }
    if(this.guardActive)fx.shield(p.position,p.yaw,this.shieldAge)
    if(p.mode==='plunge')fx.diving(p.position)
    const age=this.time-this.arrayTime
    const squad=this.permissions.blades===72
    if(squad&&age>=0&&age<1.81)fx.fan(center(p,1.81),p.yaw,age,this.foldMask)
    else if(!squad&&age>=0&&age<1.38)fx.formation(center(p,1.81),p.yaw,age,2.77*ease(age/.275))
    for(const s of this.projectiles){
      if(s.type==='wave'){
        if(!s.bixie||!this.bixie.quiet)fx.wave(s.pos,s.dir,this.time-s.born,s.bixie)
      }
      else if(s.type==='swordQi'||s.type==='wardQi')fx.swordQi(s.pos,s.dir,this.time-s.born,s.type==='wardQi',s.covered??0)
      else if(s.type==='shadowBlade')fx.sword(s.pos,s.dir,s.slot,.81,true,false,this.time-s.born)
      else{
        const shift=squad?Math.floor(s.slot/12)*.029:0
        const rank=Math.floor(s.slot/12)
        const size=ease((this.time-s.born-shift)/.176)*(squad?(s.travelling?.55:(.36+rank*.032)*(s.fold??1)):s.travelling?.86:1)
        fx.sword(s.pos,s.dir,s.slot,size,s.travelling,squad)
      }
    }
    fx.end()
    this.paintBixie(p)
  }
  private paintBixie(p:Player){
    if(!this.thunderGear.equipped)return
    const a=this.action,aQ=a&&(a.name==='charge'||a.name==='thunder'&&!a.fired)?a:null
    this.bixie.draw(this.time,this.projectiles,aQ?{at:this.thunderOrigin(center(p,1.23)),
      dir:facing(p.yaw),progress:sat(aQ.age/(aQ.name==='charge'?.66:.29))}:undefined)
  }
  update(dt:number,time:number,p:Player) {
    this.time=time
    if(!this.permissions.active)return
    this.shake*=exp(-17*dt)
    this.threat=timers(dt,this.threat)
    this.riposte=timers(dt,this.riposte)
    this.swordWard=timers(dt,this.swordWard)
    this.dodging=timers(dt,this.dodging)
    for(const key of ['Q','F','R','G','V'] as const)this.cooldowns[key]=timers(dt,this.cooldowns[key])
    if(this.target&&(!ready(this.target)||this.target.position.distanceTo(p.position)>157))this.target=null
    if(this.guardActive)this.shieldAge+=dt
    if(this.held>=0){
      this.held+=dt
      if(this.held>.064&&!this.action)this.cue('charge',.33)
      if(this.held>=.33){this.held=-1;this.thunder(p)}
    }
    this.updateFormation(p,dt)
    const next=this.action
    if(next&&!next.fired&&(next.name==='swordQi'||next.name==='shadowSplit')){
      if(!canAct(p)||p.mode!=='ground')this.cancelInput()
      else this.pointSword(next,p,dt)
    }
    const a=this.action
    if(this.swordQiLead&&a&&!a.fired&&a.name==='swordQi')this.sampleSwordQi(a)
    if(a&&!a.fired&&a.name==='thunder'&&this.aimYaw)this.pointSword(a,p,dt)
    if(a){
      a.age+=dt
      if(!a.fired&&a.age>=a.windup){
        a.fired=true
        if(a.name.startsWith('slash'))this.slash(p,this.chain)
        if(a.name==='thunder')this.wave(p)
        if(a.name==='swordQi')this.emitSwordQi(p)
        if(a.name==='shadowSplit')this.emitSwordShadows(p)
      }
      if(a.age>=a.duration&&a.name!=='guard'){
        this.action=null
        const queued=this.queued;this.queued=''
        if(this.guardActive)this.cue('guard',1)
        else if(queued==='thunder')this.thunder(p)
        else if(queued==='light')this.light(p)
        else if(queued==='swordQi')this.swordQi(p)
        else if(queued==='shadowSplit')this.castSwordShadows(p)
      }
    }
    if(this.bottleTime>0){
      // Integrate the envelope, so recovery is independent of frame rate.
      const before=this.bottleTime
      this.bottleTime=timers(dt,before)
      const q=ease(before/1.85)-ease(this.bottleTime/1.85)
      p.health=min(p.maxHealth,p.health+p.maxHealth*.53*q)
      p.qi=min(p.maxQi,p.qi+p.maxQi*.67*q)
      if(before===1.85)this.stats.bottles++
    }
    this.stepShots(p,dt)
    this.paint(p,dt)
    // Distant casters are still engaged between telegraph and impact. Avoid
    // re-entering exploration music or passive healing during a long cast.
    this.thunderDanger=this.threat>0||!!this.enemies.nearest(p.position,17)||
      this.enemies.enemies.some(e=>e.alive&&(e.kind==='boss'&&e.mode!=='idle'&&e.position.distanceToSquared(p.position)<100*100||
        e.kind==='orb'&&(e.mode==='wind'||e.boltAge>=0)&&e.position.distanceToSquared(p.position)<55*55))
    this.active=this.thunderDanger||!!this.target
  }
  dispose(){this.setFormationDrill(false);this.reset();this.formationMarks.dispose();this.volleyGuides?.dispose();this.effects.dispose();this.bixie.dispose()}
}

