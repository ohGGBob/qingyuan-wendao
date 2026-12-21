import {MathUtils, Vector3 as V, type Object3D} from 'three'
import type {Player,Collider} from '../types'
import type {WardInterior} from '../world/harbor/WardInterior'
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact'
import {canonOrder,readCanonSave,type CanonState} from './CanonRules'

/**
 * One non-hostile encounter, with no writes to the player or the save.
 * 116 L67–75: the fourth visitor supplies the name, the guest declines
 * to disclose his precautions. No novel remedy is learned or demonstrated.
 * 117 L11–25: a pin, a second challenge, a stand-off, consent, return.
 * Stops before the renewed question about the past (L26). Visual cues,
 * framing, timings and the west aisle are staging choices, not quotations.
 */
export const truceSources=Object.freeze({
 book:'https://www.webnovel.com/ru/book/22305390000123802',
 afterTheCandles:'https://www.webnovel.com/ru/book/22305390000123802/95801075208796283',
 returnToTheChair:'https://www.webnovel.com/ru/book/22305390000123802/95801075208829051'
})
export type TruceAction='turn'|'withhold'|'observe'|'reply'|'agree'|'sit'
export type TruceRole='self'|'second'|'third'|'fourth'|'fifth'
type Cue={step:string;seconds:number;line:string;speaker?:TruceRole;action?:TruceAction;prompt?:string}
const script=[
 {step:'besideWax',seconds:0,line:'两支白烛还亮着。你听见严氏在身后开口。',action:'turn',prompt:'从西案前回身，听她说'},
 {step:'turn',seconds:.64,line:'你笑着转过身来。'},
 {step:'challenge',seconds:2.92,speaker:'fourth',line:'你还笑得出来？烛里藏着千人醉。你在这儿坐了这么久，还能撑多久？'},
 {step:'luck',seconds:1.38,speaker:'self',line:'我笑自己这回运气好。'},
 {step:'lesson',seconds:2.68,speaker:'self',line:'当年在七玄门，我吃过这种暗亏。后来就给自己留了一手。'},
 {step:'expectant',seconds:1.42,line:'对面几道目光都追着你，等你往下说。'},
 {step:'secret',seconds:0,line:'她们等的，是你防身的底细。',action:'withhold',prompt:'话到嘴边，留住自己的秘密'},
 {step:'refusal',seconds:1.76,speaker:'self',line:'这点保命的本事，就恕我不说了。'},
 {step:'flush',seconds:1.22,line:'几人先前脸上的苍白，渐渐转成了恼红。'},
 {step:'watch',seconds:0,line:'有人先定下了神。',action:'observe',prompt:'把目光移向严氏'},
 {step:'hairpin',seconds:1.32,line:'严氏抬手，轻轻扶正发髻上的玉钗。'},
 {step:'leverage',seconds:2.32,speaker:'fourth',line:'这点香气奈何不了你。那你身上的阴毒呢？'},
 {step:'cold',seconds:1.45,line:'你收了笑。师父果然把这件事也告诉了她们。'},
 {step:'standFirm',seconds:0,line:'严氏看着你，等你的答复。',action:'reply',prompt:'直认旧患，把话说清楚'},
 {step:'admit',seconds:2.84,speaker:'self',line:'寒毒确实还在。可要是把我逼到绝路，墨府也休想独善其身。'},
 {step:'silence',seconds:1.87,line:'严氏没接话。旁边三人也都静了下来。'},
 {step:'offer',seconds:2.45,speaker:'fourth',line:'你我都有所顾忌。何不坐下，把话谈开？'},
 {step:'decide',seconds:0,line:'她在等你点头。',action:'agree',prompt:'同意坐下来谈'},
 {step:'consent',seconds:1.78,speaker:'self',line:'好。我也不想这么早就把命搭上。'},
 {step:'return',seconds:0,line:'沿西边的过道，走回严氏对面的单椅旁。',action:'sit',prompt:'停稳，在她对面坐下'},
 {step:'sit',seconds:.76,line:'你转向严氏，重新落座。'},
 {step:'seated',seconds:0,line:'你们重新相对坐下。'}
] as const satisfies readonly Cue[]
export type TruceStep=typeof script[number]['step']
export type TruceCue=Readonly<Cue&{step:TruceStep}>
export const truceCues:readonly TruceCue[]=Object.freeze(script.map(c=>Object.freeze(c)))
const stage=new Map(truceCues.map((c,i)=>[c.step,i]))
const {smoothstep:fade}=MathUtils
const authentic=Symbol('after the scent')
type Court=Pick<WardInterior,'audience'|'ground'|'surface'|'colliders'>
type Feet=Pick<Player,'mode'|'position'|'velocity'>
const finite=(v:V)=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)
const dist=(a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
const stop=(p:Feet)=>p.velocity.lengthSq()<=.25
const near=(a:V,b:V)=>dist(a,b)<=.38
const eps=1e-7
// A released movement key can settle a few micrometres on the first
// blurred frame. Bound the total unwitnessed shift, not each frame.
const blurredFootToleranceSq=.0005**2

/** Bind to the lit western pair, the original single chair and the absent
 * eastern table. A coincident floor elsewhere is not a scene receipt. */
function fixtures(court:Court){
 const room=court?.audience,t=room?.markers?.threshold
 if(!t||!finite(t)||!room.root||!room.sideTable||!room.whiteCandlesChair)return null
 const wax=room.root.getObjectByName('西案上两支白烛')
 const seat=room.root.getObjectByName('花厅西侧单椅')
 const table=room.root.getObjectByName('东侧小几')
 if(!wax||!seat||!table)return null
 const chair=room.whiteCandlesChair,ash=room.sideTable,floor=room.floor
 const center=chair.box.getCenter(new V())
 if(center.distanceTo(t.clone().add(new V(-.79,.455,-2.58)))>.003||
    Math.abs(floor-t.y)>.002||ash.box.min.y<=floor+PLAYER_HEIGHT)return null
 const fixed=chair.box.clone(),gone=ash.box.clone()
 const belongs=(o:Object3D)=>o.parent===room.root
 return ()=>room.open&&room.swing>=.99&&room.root.visible&&
  belongs(wax)&&wax.visible&&belongs(seat)&&seat.visible&&belongs(table)&&!table.visible&&
  room.whiteCandlesChair===chair&&room.sideTable===ash&&court.colliders.includes(chair)&&
  court.colliders.includes(ash)&&chair.box.equals(fixed)&&ash.box.equals(gone)
}

/** Swept XZ capsule bounds, not just the destination; a very small
 * corner must not tunnel through a chair between two low-rate samples. */
function blocked(a:V,b:V,boxes:readonly Collider[],floor:number){
 const dx=b.x-a.x,dz=b.z-a.z,r=PLAYER_RADIUS-eps
 for(const {box:{min:lo,max:hi}} of boxes){
  if(hi.y<=floor+.04||lo.y>=floor+PLAYER_HEIGHT)continue
  const x0=lo.x-r,x1=hi.x+r,z0=lo.z-r,z1=hi.z+r
  if(Math.max(a.x,b.x)<=x0||Math.min(a.x,b.x)>=x1||
     Math.max(a.z,b.z)<=z0||Math.min(a.z,b.z)>=z1)continue
  const xa=dx?(x0-a.x)/dx:-Infinity,xb=dx?(x1-a.x)/dx:Infinity
  const za=dz?(z0-a.z)/dz:-Infinity,zb=dz?(z1-a.z)/dz:Infinity
  if(Math.max(0,Math.min(xa,xb),Math.min(za,zb))<=Math.min(1,Math.max(xa,xb),Math.max(za,zb)))return true
 }
 return false
}

export class WardTruceRules {
 readonly inspect:V
 readonly west:V
 readonly seat:V
 private index=0
 private elapsed=0
 private readonly last=new V()
 private readonly start=new V()
 private readonly mid=new V()
 private player?:Feet
 private ready=false
 private tracing=false
 private net=0
 private stopped=0
 private passed=false
 private focusPause=false
 private constructor(token:symbol,private readonly court:Court,private readonly staged:()=>boolean){
  if(token!==authentic)throw new TypeError('A completed western candle observation is required')
  const {threshold,west}=court.audience.markers
  this.inspect=threshold.clone().add(new V(-2.87,0,-7))
  this.west=west.clone()
  // This is the same accessible approach as the first visit, NOT the
  // centre of the rendered seat. The pose layer handles the short turn.
  this.seat=threshold.clone().add(new V(.02,0,-3.30))
 }
 static afterCandles(completed:Readonly<CanonState>,court:Court){
  if(!completed||typeof completed!=='object'||Array.isArray(completed)||'toJSON' in completed||
     completed.beat!==82||completed.noticedCandles!==true||completed.sawMourning!==true||
     completed.metMorningPair!==true||completed.walkedWithYan!==true||canonOrder[81]!=='noticeWhiteCandles')return null
  const receipt=readCanonSave({getItem:()=>JSON.stringify(completed)})
  if(receipt.beat!==82||!receipt.noticedCandles||!receipt.sawMourning||
     !receipt.metMorningPair||!receipt.walkedWithYan)return null
  const staged=fixtures(court)
  return staged?.()?new WardTruceRules(authentic,court,staged):null
 }
 get cue(){return truceCues[this.index]}
 get done(){return this.cue.step==='seated'}
 get walking(){return this.cue.step==='besideWax'||this.cue.step==='return'}
 get active(){return !this.walking&&!this.done}
 get quietLock(){return this.cue.seconds>0}
 get progress(){return this.quietLock?this.elapsed/this.cue.seconds:0}
 get state(){
  return {step:this.cue.step,seconds:this.elapsed,metres:this.net,crossed:this.passed,
   returned:this.at('sit'),seated:this.done} as const
 }
 private at(step:TruceStep){return this.index>=stage.get(step)!}
 get staging(){
  const s=this.cue.step,q=this.progress
  return {
   speaker:this.cue.speaker??null,
   turn:s==='turn'?fade(q,0,1):this.at('challenge')&&!this.at('return')?1:0,
   pin:s==='hairpin'?fade(q,.015,.46)*(1-fade(q,.612,.995)):0,
   sit:s==='sit'?fade(q,0,1):this.done?1:0,
   flush:s==='flush'?fade(q,.03,.96):this.at('watch')?1:0,
   cold:s==='cold'?fade(q,.01,.57):this.at('standFirm')?1:0
  } as const
 }
 get marker(){
  if(!this.walking)return null
  if(this.cue.step==='besideWax'||!this.tracing)return this.inspect
  return this.passed?this.seat:this.west
 }
 get action(){
  const p=this.player,aim=this.at('return')?this.seat:this.inspect
  return this.ready&&p&&this.cue.action&&this.valid(p)&&near(p.position,aim)&&stop(p)&&
   p.position.distanceToSquared(this.last)<eps*eps?this.cue.action:null
 }
 get prompt(){return this.action?this.cue.prompt??'':''}
 private onFloor(a:V){
  const room=this.court.audience
  if(!finite(a)||!room.contains(a)||Math.abs(a.y-room.floor)>.07||this.court.surface(a.x,a.z)==='water')return false
  const y=this.court.ground(a.x,a.z,room.floor+.08)
  return Number.isFinite(y)&&Math.abs(y-room.floor)<.025
 }
 private valid(p:Feet){
  return this.staged()&&p.mode==='ground'&&finite(p.velocity)&&this.onFloor(p.position)&&
   !blocked(p.position,p.position,this.court.colliders,this.court.audience.floor)
 }
 private discard(){
  this.tracing=this.ready=this.passed=this.focusPause=false
  this.net=this.stopped=0
 }
 private trace(dt:number,p:Feet){
  const a=p.position,back=this.cue.step==='return'
  if(this.tracing){
   const delta=dist(this.last,a)
   if(delta>(dt===0?eps:14*dt+.035)||blocked(this.last,a,this.court.colliders,this.court.audience.floor)){
    this.discard()
   }else if(delta>.08){
    const steps=Math.ceil(delta/.08)
    for(let j=1;j<steps;j++)if(!this.onFloor(this.mid.lerpVectors(this.last,a,j/steps))){
     this.discard();break
    }
   }
  }
  if(!this.tracing){
   if(!near(a,this.inspect)||dt<=0)return
   this.start.copy(a);this.last.copy(a);this.tracing=true
  }
  if(back){
   // A two-metre-wide gate across the aisle, not a prescribed route or
   // a small circle to click. Interpolate the crossing between samples.
   const z=this.west.z-.22
   if(this.last.z<z&&a.z>=z){
    const x=this.last.x+(a.x-this.last.x)*(z-this.last.z)/(a.z-this.last.z)
    this.passed=Math.abs(x-this.west.x)<=1
   }else if(a.z<z)this.passed=false
   this.net=dist(a,this.start)
  }
  const earned=back?this.passed&&this.net>=3.75&&near(a,this.seat):near(a,this.inspect)
  this.stopped=earned&&stop(p)?this.stopped+Math.min(dt,.1):0
  this.ready=this.stopped+eps>=.12
  this.last.copy(a)
 }
 private advance(){
  this.index++;this.elapsed=0;this.ready=false
  if(this.cue.step==='return'){
   const p=this.player!
   this.discard()
   this.start.copy(p.position);this.last.copy(p.position);this.tracing=true
  }
 }
 tryInteract(action:TruceAction,focused=true,repeat=false,by:TruceRole='self'){
  if(!focused||repeat||by!=='self'||!action||action!==this.action)return false
  this.advance()
  return true
 }
 update(dt:number,focused:boolean,p?:Feet):TruceStep|null{
  if(this.done)return null
  if(!focused){
   this.player=undefined;this.ready=false;this.stopped=0
   // A tab switch is a pause, not a trip back to the other side of the
   // room. Keep the earned route only if the last witnessed feet have
   // not moved or left the real floor. No stale prompt survives blur.
   this.focusPause=this.walking&&this.tracing
   if(this.focusPause&&(!p||!this.valid(p)||
      p.position.distanceToSquared(this.last)>blurredFootToleranceSq))this.discard()
   return null
  }
  if(!Number.isFinite(dt)||dt<0||dt>.15||!p||!this.valid(p)){
   this.player=undefined;this.ready=false
   if(this.walking)this.discard()
   return null
  }
  if(this.focusPause&&this.walking&&this.tracing&&
      p.position.distanceToSquared(this.last)>blurredFootToleranceSq)this.discard()
  this.focusPause=false
  this.player=p
  if(this.walking){this.trace(dt,p);return null}
  const mark=this.at('sit')?this.seat:this.inspect
  this.last.copy(p.position)
  this.ready=near(p.position,mark)&&stop(p)
  if(!this.ready||!this.quietLock||dt===0)return null
  this.elapsed+=Math.min(dt,.1)
  if(this.elapsed+eps<this.cue.seconds)return null
  const rest=Math.max(0,this.elapsed-this.cue.seconds)
  this.advance()
  if(this.quietLock)this.elapsed=rest
  else if(this.cue.action&&!this.walking)this.ready=true
  return this.cue.step
 }
 /** Before agreeing to a conversation, the exchange can be replayed in
  * place. No cut, re-entry or repeated press awards a walk or a sitting. */
 cancel(){
  if(!this.active||this.at('consent'))return false
  this.reset()
  return true
 }
 reset(){
  this.index=0;this.elapsed=0;this.player=undefined;this.discard()
 }
}
