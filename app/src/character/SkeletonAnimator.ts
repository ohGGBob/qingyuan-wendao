import {cupHand,sealHand} from './HanHand'
import {balanceTravelCoat} from './HanStature'
import {MathUtils,Matrix4,Quaternion,Vector3,type Bone} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'
import {Footwork} from './Footwork'
import {TurnWeight} from './TurnWeight'
import {torsoKeys,handKey,type GroundMotionRevision} from './GroundMotion'
import {NarrativeGesture,type GestureKind} from './NarrativeGesture'
import {SwordFlightMotion,type SwordFlightRevision} from './SwordFlightMotion'
import {NascentVolleyPose} from './NascentVolleyPose'
export type {GestureKind} from './NarrativeGesture'

const {sin,cos,PI,abs,sqrt,min,max}=Math
const {clamp,lerp}=MathUtils
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0)
const axis=new Vector3(),joint=new Vector3(),pin=new Vector3(),tmp=new Quaternion()
type Gesture={name:string;age:number;duration:number;windup?:number;fired?:boolean}
const ramp=(v:number,a:number,b:number)=>MathUtils.smoothstep(v,a,b)
const soften=(speed:number,dt:number)=>1-Math.exp(-speed*dt)
const envelope=(u:number,attack:number,release:number)=>ramp(u,0,attack)*(1-ramp(u,release,1))
const V=()=>new Vector3()
const armLength=.32,foreLength=.305
const reachSquare=armLength*armLength+foreLength*foreLength
const reachCross=2*armLength*foreLength
const flex=(spanSq:number)=>Math.acos(clamp((spanSq-reachSquare)/reachCross,-1,1))
// Spherical release, not a normalized chord through a near-opposite pair.
// The small side arc leaves room for the cuff and the shoulder on the return.
const readyEdge=V().set(.601,-.335,.743).normalize(),route=V(),edgeTurn=new Quaternion()
function lowerEdge(to:Vector3,from:Vector3,u:number){
  route.copy(to).normalize()
  edgeTurn.setFromUnitVectors(from,route)
  tmp.identity().slerp(edgeTurn,u)
  to.copy(from).applyQuaternion(tmp)
  const ease=sin(PI*u)
  if(route.z>.3){
    to.x+=ease*.26
    to.y+=ease*.42*max(0,-from.z)
    to.z-=ease*.36*max(0,from.y)
  }else if(from===readyEdge){
    to.x+=ease*.45;to.y+=ease*.18;to.z-=ease*.51
  }
  return to.normalize()
}
// Place a two-link chain in the plane spanned by the goal and the bend pole.
// Resolve in parent coordinates; near maximum extension, leave a slight bend.
function solve(first:Bone,second:Bone,goal:Vector3,pole:Vector3,a:number,b:number){
  const d=clamp(goal.length(),abs(a-b)+.002,a+b-.0006)
  axis.copy(goal).normalize()
  pin.copy(pole).addScaledVector(axis,-axis.dot(pole))
  if(pin.lengthSq()<.00001)pin.crossVectors(axis,abs(axis.y)>.8?new Vector3(0,0,1):up)
  const mid=(a*a-b*b+d*d)/(2*d)
  joint.copy(axis).multiplyScalar(mid).addScaledVector(pin.normalize(),sqrt(max(0,a*a-mid*mid)))
  pin.copy(axis).multiplyScalar(d).sub(joint).normalize()
  first.quaternion.setFromUnitVectors(down,joint.normalize())
  second.quaternion.setFromUnitVectors(down,pin).premultiply(tmp.copy(first.quaternion).invert())
}
// The blade root and tip are also read by effects. Seat the hand around
// the authored prop without moving either endpoint, even on scaled torsos.
// Work in the arm's parent space so chest/waist scale cancels exactly.
const fromWrist=V(),fromPole=V(),toWrist=V(),toPole=V(),beforeHand=new Quaternion(),beforeFingers=new Quaternion()
const foreFrame=new Quaternion(),palmFrame=new Quaternion(),propFrame=new Quaternion(),rollGrip=new Quaternion()
const palmUp=V(),palmSide=V(),gripBasis=new Matrix4()
const gripPoint=V(),wristPoint=V(),gripRay=V(),gripRow=V(),gripWeight=new Quaternion()
function seatHilt({arm,elbow,hand,fingers}:{arm:Bone;elbow:Bone;hand:Bone;fingers:Bone},
  sword:Bone,pole:Vector3,guard:boolean,weight:number,dt:number,previous:Vector3|null,prior:Quaternion){
  foreFrame.copy(arm.quaternion).multiply(elbow.quaternion)
  palmFrame.copy(foreFrame).multiply(hand.quaternion)
  // Quaternions decomposed upstream from a non-uniform chest can have
  // length slightly below one. Preserve the *matrix* Y column, not just
  // an approximate direction, so all shaft samples stay on their marks.
  const drawScale=sword.scale.y
  sword.updateMatrix()
  gripRay.setFromMatrixColumn(sword.matrix,1)
  sword.scale.y=gripRay.length()
  gripRay.normalize()
  propFrame.copy(sword.quaternion).normalize()
  rollGrip.setFromUnitVectors(wristPoint.copy(up).applyQuaternion(propFrame),gripRay)
  propFrame.premultiply(rollGrip).premultiply(palmFrame)
  gripPoint.copy(elbow.position).applyQuaternion(arm.quaternion)
    .add(wristPoint.copy(hand.position).applyQuaternion(foreFrame))
    .add(wristPoint.copy(sword.position).applyQuaternion(palmFrame))
  // Centre the hand over an exposed handle. During handoff only the
  // portion below the guard is exposed; slide to the pommel, not through
  // the guard, while the sword grows out of the scabbard.
  const rise=max(0,.060*(1-drawScale))
  gripRay.applyQuaternion(palmFrame)
  palmUp.copy(up).applyQuaternion(palmFrame)
  palmUp.addScaledVector(gripRay,-gripRay.dot(palmUp))
  const q=palmUp.length()
  if(q<.005)palmUp.crossVectors(gripRay,palmSide.set(1,0,0).applyQuaternion(palmFrame))
  palmUp.normalize().applyAxisAngle(gripRay,.12)
  const twist=previous!=null
  if(twist){
    gripRow.set(0,0,1).applyQuaternion(prior)
    rollGrip.setFromUnitVectors(gripRow,gripRay)
    gripRow.copy(up).applyQuaternion(prior).applyQuaternion(rollGrip)
    const spin=Math.atan2(gripRay.dot(axis.crossVectors(gripRow,palmUp)),gripRow.dot(palmUp))
    if(abs(spin)>dt*18)palmUp.copy(gripRow).applyAxisAngle(gripRay,Math.sign(spin)*dt*18)
  }
  palmSide.crossVectors(palmUp,gripRay).normalize()
  palmFrame.setFromRotationMatrix(gripBasis.makeBasis(palmSide,palmUp,gripRay))
  prior.copy(palmFrame)
  if(weight<1){
    gripWeight.copy(foreFrame).multiply(hand.quaternion)
    palmFrame.slerp(gripWeight,1-weight)
  }
  wristPoint.set(-.040,-.054,rise).lerp(sword.position,1-weight)
    .applyQuaternion(palmFrame).negate().add(gripPoint)
  gripRow.copy(wristPoint).normalize()
  gripRay.copy(palmUp).addScaledVector(gripRow,-palmUp.dot(gripRow)).normalize()
  pole.addScaledVector(gripRow,-pole.dot(gripRow)).normalize().lerp(gripRay,weight*(guard?.75:.45))
  if(previous){
    // Lower the guard by rolling the elbow back around its hinge, not
    // dropping it in one tick while the blade is still up.
    gripRow.copy(wristPoint).normalize()
    gripRay.copy(previous).addScaledVector(gripRow,-previous.dot(gripRow)).normalize()
    pole.addScaledVector(gripRow,-pole.dot(gripRow)).normalize()
    const angle=Math.atan2(gripRow.dot(axis.crossVectors(gripRay,pole)),gripRay.dot(pole))
    if(abs(angle)>dt*16)pole.copy(gripRay).applyAxisAngle(gripRow,Math.sign(angle)*dt*16)
  }
  solve(arm,elbow,wristPoint,pole,armLength,foreLength)
  foreFrame.copy(arm.quaternion).multiply(elbow.quaternion)
  hand.quaternion.copy(foreFrame).invert().multiply(palmFrame)
  // At full reach IK clamps by the real arm length. Absorb the residual
  // in the prop's local offset, never in the old blade trajectory.
  sword.position.copy(gripPoint).sub(wristPoint.copy(elbow.position).applyQuaternion(arm.quaternion))
    .sub(wristPoint.copy(hand.position).applyQuaternion(foreFrame)).applyQuaternion(palmFrame.invert())
  sword.quaternion.copy(palmFrame).multiply(propFrame)
  fingers.rotation.z=lerp(fingers.rotation.z,-.96,weight)
}

// Stylised pose controls in shoulder space and a separate blade direction
// in the spinning body's frame. Contact is timed by CombatSystem, not by a
// rendering clock. Pausing on hit therefore catches the intended silhouette.
const cuts=[
  [[.333,.235,-.189, .66,.734,-.118],[-.094,-.043,-.621, -.03,-.126,-1],[-.460,-.295,-.392, -.837,-.324,-.19]],
  [[-.451,-.234,-.391, -.942,-.164,-.18],[-.16,-.12,-.617, -.044,.026,-1],[.538,.039,-.176, .953,.164,-.016]],
  [[.378,-.454,.079, .743,-.535,.268],[-.082,-.157,-.618, -.036,-.126,-.998],[-.218,.447,-.326, -.329,.939,-.192]]
]
export class SkeletonAnimator {
  private story=new NarrativeGesture()
  private nascentVolley?:NascentVolleyPose
  private run=0
  private restPose=0
  private lastLeft=V()
  private looseArm=false
  private handBack=false
  private releaseTime=0
  private leftBend=0
  private leftHinge=new Quaternion()
  private leftKnuckle=new Quaternion()
  private armSource='off'
  private armClock=0
  private landingSwing=false
  private gripRelease=0
  private takeoffAge=Infinity
  private takeoffSoles=[V(),V()]
  private takeoffPoint=V()
  private settleGuard=0
  private lastGuardElbow=V()
  private priorPalm=new Quaternion()
  private ribFrame=new Quaternion()
  private armFrame=new Matrix4()
  private toShoulder=new Matrix4()
  private armState=[0,1].map(()=>({wrist:V(),pole:0,spanSq:0}))
  private returning=false
  private freeBoot=[0,1].map(()=>({last:V(),pitch:0,roll:0,known:false}))
  private panelSettle=false
  private panelAge=0
  private armedTravel=false
  private pace=0
  private side=0
  private jump=0
  private dash=0
  private climb=0
  private climbPhase=0
  private fly=0
  private drawPose=0
  private guard=0
  private last=''
  private charge=0
  private footwork:Footwork
  private transfer:TurnWeight
  private flight:SwordFlightMotion|null
  private goal=V()
  private pole=V()
  private blade=V()
  private grip=new Quaternion()
  private ready=false
  private lastGoal=[V(),V()]
  private lastBlade=V()
  // Visual residue only. No previous action is re-issued to combat or FX.
  private recovery={age:1,pressure:0,follow:0,reply:false,body:V(),chest:new Quaternion(),waist:new Quaternion(),
    spin:new Quaternion(),arms:[V(),V()],blade:V()}
  // A read-only view kept for the gait diagnostics in the browser.
  get planted(){return this.footwork.planted}
  get groundLift(){
    return Math.max(this.jump,this.dash,this.climb,this.fly)<.01?this.footwork.groundLift:0
  }
  // The host selects either this live boot contact OR displacement-based
  // fallback audio, never both. Consume once immediately after update.
  get ownsFootstepAudio(){return this.footwork.ownsFootstepAudio}
  consumeFootfalls(onLand:(x:number,y:number,z:number,side:-1|1)=>void){this.footwork.consumeFootfalls(onLand)}
  constructor(readonly character:CharacterSculptor,ground?:(x:number,z:number,fromY:number)=>number,private readonly revision:GroundMotionRevision='legacy',flight: SwordFlightRevision='legacy'){
    this.footwork=new Footwork(character,ground,revision)
    this.transfer=new TurnWeight(character)
    this.flight=flight==='balanced-sword-r1'?new SwordFlightMotion(character,ground):null
  }
  enableNascentVolleyPerformance(){this.nascentVolley??=new NascentVolleyPose()}
  gesture(kind:GestureKind,bearing?:number){this.story.play(kind,this.character.root.position,bearing)}
  endRiteHold(){this.story.endRiteHold()}
  endMagneticHold(){this.story.endMagneticHold()}
  setMagneticGrip(closed:boolean,inspect=false){this.story.setMagneticGrip(closed,inspect)}
  returnPickup(){this.story.returnPickup()}
  /** Blend an existing story prop into this pose, never spawn a second copy. */
  get pickupActive(){return this.story.pickupActive}
  get pickupWeight(){return this.story.pickupWeight}
  getPickupPosition(out:Vector3):Vector3{
    return this.character.parts.arms[1].hand.localToWorld(out.set(-.036,-.064,0))
  }
  resetContacts(){
    this.story.reset()
    this.nascentVolley?.reset()
    this.footwork.reset()
    this.flight?.reset()
    this.transfer.reset()
    this.armSource='off';this.armClock=0;this.landingSwing=false;this.settleGuard=0;this.panelSettle=false;this.panelAge=0
    this.returning=false;this.gripRelease=0;this.takeoffAge=Infinity
    for(const boot of this.freeBoot)boot.known=false
    this.restPose=this.run=this.pace=this.side=this.jump=this.dash=this.climb=this.fly=this.drawPose=this.charge=this.guard=0
    this.releaseTime=0
    this.handBack=this.looseArm=this.ready=this.armedTravel=false;this.last=''
    this.recovery.age=1;this.recovery.pressure=this.recovery.follow=0;this.recovery.reply=false
  }
  /** Capture the last solved feet when Physics commits a ground jump. */
  beginRunningJump(p:Player){
    const past=this.footwork.groundedFor
    if(this.revision!=='weighted-ground-v2'||!this.character.riverCoat||p.mode!=='air'||
      p.velocity.y<8.6||past<.33||this.dash>.06||this.climb>.01||this.fly>.01||
      this.story.active||this.story.weight>0||this.nascentVolley?.replacesOldVolley)return
    const speed=Math.hypot(p.velocity.x,p.velocity.z)
    if(speed<3.1||speed>12)return
    const {root,legs}=this.character.parts
    for(let i=0;i<2;i++)legs[i].foot.getWorldPosition(this.takeoffSoles[i]).sub(root.position)
    this.takeoffAge=0
  }
  update(dt:number,p:Player,action:Gesture|null,time:number,inCombat=false,dialogueOpen=false,plainPanel=false){
    const {arms,legs,body,waist,chest,head,neck,sky,sword,pony,satchel,hilt,scabbard}=this.character.parts
    const {goal,pole,blade,footwork:gait}=this
    const {x,y,z}=p.velocity,air=p.mode==='air',flying=p.mode==='fly',climbing=p.mode==='climb',dive=p.mode==='plunge'
    this.story.advance(dt,p,inCombat||!!action,dialogueOpen)
    // A nearby enemy only changes the ordinary combat stance. An actual
    // strike, guard or narrative gesture, not a proximity warning, owns pose.
    this.flight?.advance(dt,p,!action&&!dialogueOpen&&!this.story.active,inCombat)
    // Near a training target CombatSystem raises active before the first
    // attack. Keep one gait clock through locked strafes and retreats.
    // A heading threshold here used to reset both leg solvers halfway
    // through a turn even though the same foot was still supporting us.
    // Opening an ordinary conversation or the journal freezes the capsule in
    // place, but needn't throw away a running pose. Let the same ground solver
    // park the boots and empty hands against that now-stationary capsule.
    // A cinematic, salute, weapon, midair or stationary entry never acquires it.
    this.panelSettle=plainPanel&&dialogueOpen&&!inCombat&&!action&&!this.story.active&&this.story.weight===0
      &&p.mode==='ground'&&this.drawPose===0&&this.armSource==='travel'
      &&(this.panelSettle||gait.groundReadSpeed>.75)
    if(this.panelSettle){
      // Paused story frames can be 80 ms wide rather than a fixed sim tick.
      // Ease into the parked pose on its own clock. Don't spend a whole
      // low-FPS frame unwinding the leading arm on the very first sample.
      const middle=this.panelAge+dt*.5
      this.panelAge+=dt
      dt*=lerp(.16,1,ramp(middle,0,.16))
    }else this.panelAge=0
    const free=!action&&(!dialogueOpen||this.panelSettle)&&!this.story.active
    const travel=Math.hypot(x,z)
    if(!inCombat||!free||this.revision!=='weighted-ground-v2'||p.mode!=='ground'
      ||this.guard>.01||this.recovery.follow>0||this.recovery.age<1||travel>=17||this.dash>.03)this.armedTravel=false
    else if(travel>.18)this.armedTravel=true
    // At release retain the last ground owner until the boots are parked.
    gait.begin(dt,p,free&&(!inCombat||this.armedTravel),this.armedTravel)
    const speed=this.story.active?0:p.mode==='ground'?gait.travelSpeed:Math.hypot(x,z)
    this.nascentVolley?.advance(dt,p,action,speed,dialogueOpen||this.story.active)
    const lateral=x*cos(p.yaw)+z*sin(p.yaw)
    const ease=soften(14,dt),fast=soften(22,dt)
    const key=action?.name??'',t=action?clamp(action.age/max(.001,action.duration),0,1):0
    const stroke=key==='slash1'?0:key==='slash2'?1:key==='slash3'?2:-1
    const exit=this.recovery
    const cancelled=this.last==='slash3'&&stroke<0&&exit.pressure>.04
    const reply=this.last==='guard'&&stroke===0&&exit.follow>0
    if(this.last!==key)exit.reply=reply
    exit.follow=cancelled ? .86 : max(0,exit.follow-dt)
    if(this.ready&&(cancelled||reply)&&!dialogueOpen&&p.mode==='ground'){
      exit.age=0;exit.body.copy(this.transfer.nominal);exit.spin.copy(body.quaternion)
      exit.waist.copy(waist.quaternion);exit.chest.copy(chest.quaternion)
      exit.arms[0].copy(this.lastGoal[0]);exit.arms[1].copy(this.lastGoal[1])
      exit.blade.copy(this.lastBlade).normalize()
    }
    if(p.mode!=='ground'||dialogueOpen||!inCombat){exit.age=1;exit.reply=false;exit.follow=0}
    // Blend in seconds across all animation substeps, not for one substep.
    // A fresh combat beat owns its exact key pose before its windup ends.
    const length=action ? min(.168,action.windup ? .85*action.windup : .118) : .184
    exit.age=min(1,exit.age+dt/length)
    const tail=1-ramp(exit.age,0,1)
    const peak=action?.windup?clamp(action.windup/action.duration,.14,.72):stroke===0?.354:stroke===1?.33:.437
    const guarding=key==='guard'||key==='parry',healing=key==='heal',storm=key==='ultimate'||key==='arraySetup',bolt=key==='thunder',charging=key==='charge',needle=key==='swordQi'||key==='shadowSplit'
    const spell=storm||healing||bolt||charging||needle
    // A reply is already raised. Do not draw the arm back through the
    // entire opening windup a second time. It meets the same contact key.
    const prepare=exit.reply?ramp(t,.015,peak):1
    const cut=stroke>=0?envelope(t,.139,.691)*(.28+.72*prepare):0
    exit.pressure=stroke===2?cut:0
    if(charging)this.charge=ramp(t,0,.64)
    else if(!bolt)this.charge=0
    const cast=spell?(charging?this.charge:max(bolt?this.charge:0,ramp(t,0,.15))*(1-ramp(t,storm?.87:.71,1))):0
    this.guard=lerp(this.guard,guarding?1:0,soften(guarding?45:20,dt))
    const brace=this.guard*(1-max(cut,cast))
    const hit=key==='hurt'?envelope(t,.2,.34):0,lunge=key==='plunge'?1-ramp(t,.14,1):dive?1:0
    const low=key==='parry'?envelope(t,.22,.29):0
    const windUp=stroke===1?-1:1
    const a=exit.reply?prepare:ramp(t,peak*.39,peak),b=ramp(t,peak,peak+.24)
    const spin=stroke===2?-2*PI*ramp(t,.021,peak):0
    const pivot=sin(spin*.5)**2
    const bend=(u:number,v:number,w:number)=>lerp(lerp(u,v,a),w,b)
    const usingSword=stroke>=0||guarding||bolt||charging||dive||key==='plunge'
    const wantsSword=!climbing&&((inCombat&&!flying)||usingSword)
    // At the hand-over frame the right wrist actually rests on the grip.
    // Interrupting a draw with an attack immediately prioritises the attack.
    if(usingSword&&!climbing)this.drawPose=1
    else if(flying||climbing||dive)this.drawPose=0
    else this.drawPose=clamp(this.drawPose+(wantsSword?dt/.392:-dt/.583),0,1)
    const draw=this.drawPose
    sword.visible=!climbing&&draw>=.278
    hilt.visible=!sword.visible
    const grab=ramp(draw,.01,.236)*(1-ramp(draw,.31,.689))
    const sweep=ramp(draw,.312,.586)*(1-ramp(draw,.613,1))
    const armed=ramp(draw,.52,.94)
    this.run=lerp(this.run,p.mode==='ground'?ramp(speed,.05,2.62):0,ease)
    this.pace=lerp(this.pace,clamp(speed/10.8,0,1),ease)
    this.jump=lerp(this.jump,air?1:0,soften(air?18:38,dt))
    this.climb=lerp(this.climb,climbing?1:0,fast)
    this.dash=lerp(this.dash,p.mode==='ground'&&speed>17.5&&p.invulnerable>0?1:0,fast)
    this.fly=lerp(this.fly,flying?1:0,ease)
    if(climbing)this.climbPhase+=dt*min(13,abs(y)*3.85)
    this.side=lerp(this.side,speed>.08?clamp(lateral/speed,-1,1):0,ease)
    const {pace,fly,climb,jump,dash}=this,run=this.run*(1-cut*.66)*(1-dash)
    const {turn,impact,acceleration,stride,transfer,cutWeight,cutBank}=gait
    const step=stride*.74-transfer*.56
    const breathing=sin(time*2.15+.13*sin(time*1.09))
    const rest=(1-max(run,jump,climb,fly,dash,cast,cut,brace,hit,grab,lunge,armed,this.story.weight))
    const glance=sin(time*.87-.32)*.115+sin(time*1.49)*.04
    const readyStride=this.armedTravel?ramp(gait.groundReadSpeed,.06,1.35):0
    const groundLayer=gait.weightedGround&&free?
      (inCombat?readyStride:1)*(1-max(jump,climb,fly,dash,hit,cast,brace,inCombat?0:max(grab,.85*armed))):0
    // Ground travel alone owns this rest layer. Let the hand leave the
    // pouch side on take-off, but bring the weight back gradually, after
    // the last catch step. An authored action takes ownership immediately.
    // Story casts and holds may still permit walking. They own the hands.
    const unoccupied=free&&!inCombat&&draw<.001&&this.story.weight===0&&!this.nascentVolley?.replacesOldVolley
    const relaxedGround=unoccupied&&groundLayer>.995
    const quietTarget=relaxedGround?1-ramp(gait.groundReadSpeed,.05,1.27):0
    this.restPose=!relaxedGround||!this.ready?quietTarget:
      lerp(this.restPose,quietTarget,soften(quietTarget<this.restPose?24:6.4,dt))
    if(this.restPose<.0001)this.restPose=0
    const quiet=this.restPose
    const nativeHands=this.revision==='weighted-ground-v2'&&this.character.riverCoat
    const handOver=nativeHands&&p.mode==='ground'&&!dialogueOpen&&!this.story.active&&this.story.weight===0&&
      (key==='guard'||!action)&&!this.nascentVolley?.replacesOldVolley
    // A nearby target can put us into (or out of) a draw mid-stride.
    // The off hand is still empty. Keep its ground rhythm and tuck rather
    // than dropping back to the legacy pendulum for the length of the draw.
    // An authored beat, hold, landing or guard always takes over immediately.
    const passing=handOver&&!action&&draw>0&&gait.groundedFor>.33&&
      max(jump,climb,fly,dash,brace,hit,tail)<.001&&travel<17
    // The tabard is still swinging when the hilt is home. Clear the
    // raised knee for the next half stride, then return to free travel.
    this.releaseTime=passing?.49:handOver&&!action?max(0,this.releaseTime-dt):0
    const clearance=ramp(this.releaseTime,0,.27)
    const crossStep=ramp(abs(lateral),.48,4.6)
    const withdrawal=ramp(z*cos(p.yaw)-x*sin(p.yaw),.35,4.5)
    const offAxis=max(crossStep,withdrawal)
    const hidden=passing&&!sword.visible
    const hold=hidden?1:handOver?ramp(draw,.052,.263):0
    // A hand that is about to resume its ready grip should not display
    // a flat palm under the handle through the tail of the third cut.
    // These are existing skin shapes only: no joint or prop is moved.
    const liveStroke=nativeHands&&inCombat&&p.mode==='ground'&&travel<.12&&!dialogueOpen&&
      !this.story.active&&this.story.weight===0&&typeof action?.fired==='boolean'
    if(liveStroke&&stroke===2&&action?.fired){
      this.gripRelease=ramp(t,.953,.99)
    }else if(liveStroke&&stroke===0&&!action?.fired&&this.gripRelease>0){
      // The player can buffer another cut until the last fixed step.
      // Uncurl gradually inside the next wind-up; do not delay it.
      const carry=1-ramp(action.age,0,.033)
      this.gripRelease=min(this.gripRelease,carry)
    }else this.gripRelease=0
    // On the way out of a short dash the feet are already stepping.
    // Restore the narrow-shoulder wrist clearance on that same blend,
    // not in a single tick when the last dash lean vanishes.
    const dashBridge=unoccupied&&p.mode==='ground'&&dash>.001&&max(jump,climb,fly,hit,cast,brace)<.001
    const freeArm=ramp(gait.groundedFor,.33,.61)*
      (relaxedGround?1:dashBridge?ramp(groundLayer,.54,.995):0)
    // Keep steady running on its exact clock. Only carry an unsupported
    // wrist through a discontinuity (jump, landing, dodge or recovery).
    const mobile=unoccupied&&this.revision==='weighted-ground-v2'&&fly<.01&&climb<.01
    const phase=!mobile?'off':air?'air':p.mode!=='ground'?'off':
      !gait.weightedGround?'free':relaxedGround?'travel':'recover'
    const owner=phase!=='off'
    const handover=owner&&this.armSource!=='off'&&phase!==this.armSource
    // Only a continuous unarmed leap owns this follow-through. Reset
    // immediately for another pose, a warp, or a flight/climb dismount.
    this.landingSwing=owner&&!this.returning&&p.mode==='ground'&&gait.groundedFor<.58&&
      (gait.groundedFor===0?this.armSource==='air':this.landingSwing)
    this.armSource=phase
    this.armClock=handover?.23:owner?max(0,this.armClock-dt):0
    const bodyYaw=gait.groundCarry*groundLayer
    const weighted=torsoKeys(gait.groundReadSpeed,gait.groundForce,gait.strike,gait.propulsion,turn,
      gait.groundCarry,stride,transfer,gait.flank,gait.retreat,this.side)
    // The first unsupported swing after touching down can bring the
    // near knee and the falling hand together. Keep a bend as the foot
    // comes through; the ordinary running keys then take over.
    const gather=this.landingSwing?
      ramp(gait.groundedFor,.01,.13)*(1-ramp(gait.groundedFor,.34,.58))
      *ramp(speed,1.8,7.2)*(1-ramp(dash,.04,.26)):0
    const driveArm=freeArm*weighted.run
    const stroll=freeArm*weighted.moving*(1-weighted.run)
    const armLift=sin(time*.54)**8*rest*(1-groundLayer)
    const reach=cast*(charging?0:ramp(t,peak*.54,peak))
    const release=(bolt||storm?reach:0)*(1-ramp(t,peak,peak+.16))
    const swoop=clamp(-y/11,-1,1),rise=sin(this.climbPhase)
    const stance=max(.6*armed,brace,cast*.73,cut,lunge)
    const crouch=gait.hipY+.124*climb+.09*jump+.173*dash+.196*lunge+.112*low+.073*brace
      +cut*bend(.093,.063,.053)+.032*cast+.04*release+.109*hit+.126*impact+.027*abs(turn)
    // Keep the previous forward layer underneath the weighted ground
    // keys. Authored ledges, attacks, guard and casts retain priority.
    const forward=gait.forwardRun*run*(1-max(stance,cast,cut,hit,grab,this.story.weight,jump,fly,climb))
    const hipBeat=.94*stride-.18*transfer
    const shoulderBeat=.87*stride-.39*transfer
    // Sprint direction changes load the inside edge before the old chest
    // twist peaks. Reduce that twist briefly instead of rotating the
    // entire rig or pulling an already planted ankle around with the hips.
    const twist=turn*(1-.53*cutWeight)
    // Gesture/air/dodge owners keep their existing keyed torso. While
    // moving freely, retain a little old heading at the shoulders only.
    // The head tracks the new path ahead of the weighted shoulders.
    const carry=action||dialogueOpen||this.story.active||p.mode!=='ground'?0:gait.shoulderCarry*(1-max(stance,cast,cut,hit,grab,jump,fly,climb,dash))
    const bank=forward*(.024*transfer+.05*twist)
    const load=forward*(.050+.074*pace+.065*acceleration+.038*gait.strike)
    body.position.set(-.032*transfer*run+.013*rest*sin(time*.84)-.043*turn*fly+.034*cut*windUp*(1-2*a)
        +forward*(.014*transfer-.028*twist)-.039*cutBank,
      lerp(.93-crouch+.0042*breathing,.897+.008*sin(time*2.57)-.038*cast,fly),
      -cut*bend(-.03,.143,.115)-.078*dash-.044*impact-.043*release
        -forward*(.019+.045*pace+.046*acceleration-.009*gait.propulsion))
    body.rotation.set(0,spin,0)
    waist.rotation.y=lerp(step*run*.109,hipBeat*.126,forward)
      +cut*windUp*bend(-.171,.03,.264)+.116*twist-.067*stance
    chest.rotation.set(-.018-.18*run*pace-.49*dash-.152*climb-.24*lunge-.118*fly*pace+.27*hit-.12*brace
      -.231*cut*a+.008*breathing-.21*impact-.104*acceleration*run-.146*release+.037*cast-.06*grab-load,
      lerp(-.267*step*run,-.216*shoulderBeat,forward)+.323*fly+.235*rise*climb+windUp*cut*bend(-.714,.126,.884)+.371*brace
      +cast*(-.33+.477*reach)+.158*grab-.074*twist+.029*sin(time*.94)+.107*armed*(1-cut)+carry,
      -.227*turn*fly-.085*run*this.side+.1*hit+.109*cut*windUp*(1-2*a)+.078*twist*run+.067*grab-.084*stormTilt(t,storm)-bank+cutBank,'YXZ')
    if(groundLayer>.0001){
      body.position.x=lerp(body.position.x,weighted.x+.005*(1-weighted.moving)*sin(time*.84),groundLayer)
      body.position.z=lerp(body.position.z,weighted.z,groundLayer)
      body.rotation.y+=bodyYaw
      waist.rotation.y=lerp(waist.rotation.y,weighted.hipYaw,groundLayer)
      // Landing owns the lower body until its catch finishes. The
      // weighted gait restarts its *visual* speed from zero here, although
      // the actor is still running. Do not briefly straighten the ribs to
      // the nearly-idle walking pitch before the first full running step.
      // The first weighted step is still the original catch. Ease the
      // support under the ribs after its first observed read-speed sample.
      const resumed=gait.groundReadSpeed/max(.01,speed)
      const catchPitch=this.landingSwing?ramp(speed,2.9,4.6)
        *ramp(resumed,.14,.36)*(1-ramp(resumed,.18,.75)):0
      chest.rotation.x=lerp(chest.rotation.x,weighted.pitch+.0075*breathing,groundLayer*(1-catchPitch))
      // Keep a short shoulder follow-through during a hard running cut.
      // groundCarry handles only low speeds; the capsule, pelvis and
      // planted sole keep their own reference frames on a fast turn.
      const armedTwist=readyStride*(.107*armed+.158*grab)
      chest.rotation.y=lerp(chest.rotation.y,weighted.swingYaw*(1-.28*cutWeight)+.68*carry+.014*sin(time*.94)+armedTwist,groundLayer)
      chest.rotation.z=lerp(chest.rotation.z,weighted.roll-.049*this.side*weighted.moving+.26*cutBank,groundLayer)
    }
    if(quiet>0){
      // Load the back foot. The shoulder girdle counters the pelvis;
      // neither foot, the root nor either collar socket is translated.
      body.position.x+=quiet*(.014+.004*sin(time*.59))
      waist.rotation.y+=quiet*.036
      chest.rotation.y-=quiet*.019
      chest.rotation.z+=quiet*(.037+.005*sin(time*.73+.39))
    }
    if(owner){
      const angle=this.armClock>0?chest.quaternion.angleTo(this.ribFrame):0
      if(angle>dt*4.8)chest.quaternion.slerp(this.ribFrame,1-dt*4.8/angle)
      this.ribFrame.copy(chest.quaternion)
    }
    this.nascentVolley?.torso(body,waist,chest)
    if(tail>0){
      body.position.lerp(exit.body,tail);body.quaternion.slerp(exit.spin,tail)
      waist.quaternion.slerp(exit.waist,tail);chest.quaternion.slerp(exit.chest,tail)
    }
    this.flight?.torso(body,waist,chest,impact)
    neck.rotation.set(-chest.rotation.x*.417,-chest.rotation.y*.452,-chest.rotation.z*.372)
    head.rotation.set(-chest.rotation.x*.32-.301*climb+.22*lunge-.031*fly+.009*breathing-.079*hit-.037*armLift+.04*swoop*jump,
      -chest.rotation.y*.291+glance*rest-.11*turn+.025*sin(time*.873)+.31*carry-.24*bodyYaw,.016*sin(time*1.62)+.039*armLift)
    pony.rotation.set(-.056-.39*pace-.18*jump+.044*sin(time*4.1+.8*step),-.12*turn,.05*sin(time*3.6)+.18*turn)
    satchel.rotation.set(.156*run*step-.2*pace-.15*impact,0,-.067-.14*run*abs(transfer))
    if(this.character.travelCoatStudy){
      const centered=p.mode==='ground'&&!action&&!inCombat&&!dialogueOpen&&!this.story.active
      balanceTravelCoat(chest,neck,centered?(1-ramp(relaxedGround?gait.groundReadSpeed:speed,.09,2.35))*Math.max(0,rest):0)
    }
    this.story.torso(this.character.parts)
    sky.visible=flying
    sky.rotation.z=.025*sin(time*3.2)-.087*turn*fly
    this.flight?.blade(sky,flying)
    if(flying||climbing||dive)this.returning=true
    else if(gait.weightedGround)this.returning=false
    if(!air||action||dialogueOpen||this.story.active||this.story.weight!==0||dash>.055||p.invulnerable>0)this.takeoffAge=Infinity
    this.takeoffAge+=dt
    const takeoff=1-ramp(this.takeoffAge,.009,.083)
    const freeBoot=owner&&!this.returning
    const settle=freeBoot&&air?gait.prepareSole(p):0
    gait.solve(dt,p,stance,pivot,dash,exit.follow>0 ? .222 : undefined,freeBoot)
    for(const {leg,knee,foot,fan,s} of legs){
      const contact=gait.feet[(s+1)/2],lift=contact.lifted
      const limb=s*rise
      goal.copy(contact.goal)
      if(pivot>.001)goal.lerp(pin.set(s*.042,s>0?-.763:-.579,s>0?.08:-.242),pivot)
      if(dash>.001){
        const easeOut=exit.follow>0&&speed<20 ? .54*ramp(dash,.11,.55) : 0
        goal.lerp(pin.set(s*.073,-.53-.09*s,s*.389),dash+easeOut*(1-dash))
      }
      if(jump>.001&&(!contact.bearing||air)){
        // The physics integrator cancels vertical speed at contact.
        // Reusing that zero as "apex" would lift both knees for a frame.
        const extend=air?max(settle,ramp(swoop,.1,1)):1
        const reach=s>0?-.487-.284*extend:-.672-.022*extend
        goal.lerp(pin.set(s*.066,reach,s>0?-.281+.139*extend:.261-.082*extend),jump)
      }
      if(climb>.001)goal.lerp(pin.set(s*.103,-.482-.237*limb,-.279+.149*max(0,s*cos(this.climbPhase))),climb)
      if(fly>.001)goal.lerp(pin.set(-s*.097,-body.position.y+.091,s*.212),fly)
      if(dive)goal.set(.03*s,-.59+s*.117,s*.228)
      if(p.mode==='ground'&&(fly>.001||jump>.001||climb>.001||dash>.001&&dash<.11)){
        if(contact.bearing)goal.copy(contact.goal)
        else if(s>0||fly>.001)goal.y=contact.goal.y
        else goal.y=lerp(contact.goal.y,goal.y,max(jump,climb))
      }
      const soleDown=p.mode==='ground'&&(contact.bearing||s>0&&dash<.11)
      const oldToe=contact.toe-(soleDown?0:.54*jump+.41*climb+.17*dash)
      const match=this.flight?.boot(goal,s,leg,contact.bearing,oldToe)
      let toe=match?.pitch??lerp(oldToe,gait.landingPitch,settle),roll=contact.slopeRoll
      const boot=this.freeBoot[(s+1)/2]
      // Unsupported legs leave the actual previous stride. Never interpolate
      // a heel already taking weight against a moving pelvis.
      const release=freeBoot&&!match&&this.armClock>0&&boot.known&&!contact.bearing
      if(release){
        const length=goal.distanceTo(boot.last),step=dt*(7.15+1.6*weighted.sprint)
        if(length>step)goal.lerp(boot.last,1-step/length)
        // A ramp angle belongs to the leg that just left the hill.
        // If only the stride pitch is retained, it vanishes in one tick.
        toe=boot.pitch+clamp(toe+contact.slopePitch-boot.pitch,-12*dt,12*dt)-contact.slopePitch
        roll=boot.roll+clamp(roll-boot.roll,-12*dt,12*dt)
      }
      // Use the actual preceding running stride, rather than the airborne
      // neutral placeholder, until the old jump pose has taken over.
      if(takeoff>0&&!contact.bearing&&!match){
        this.takeoffPoint.copy(this.takeoffSoles[(s+1)/2]).add(p.position)
        waist.worldToLocal(this.takeoffPoint).sub(leg.position)
        goal.lerp(this.takeoffPoint,takeoff)
      }
      if(exit.follow>0&&p.mode==='ground'&&!contact.bearing&&dash>.001){
        // The right shoe can clip the paving when brace/cast and dash
        // crouches overlap. Limit the ankle goal before IK; bearing feet
        // are still governed solely by Footwork. Sole spans [-.184, .09].
        const pitch=sin(toe)
        goal.y=max(goal.y,contact.goal.y-lift+max(-.184*pitch,.09*pitch)+.024*dash)
      }
      const clearance=dash<.11&&(jump>.015||fly>.06||climb>.06||groundLayer>.60||!!match?.clear)
      if(!contact.bearing&&(settle>0||air&&release&&jump<.76||p.mode==='ground'&&(freeBoot||clearance))){
        gait.shieldLanding(goal,leg.position,p,-p.yaw+contact.roll+contact.yaw-s*(.301*fly+.081*stance),
          toe+contact.slopePitch,roll,dt,(s+1)/2)
      }
      boot.known=freeBoot&&!match
      if(boot.known){
        boot.last.copy(goal).clampLength(0,.8804)
        boot.pitch=toe+contact.slopePitch;boot.roll=roll
      }
      solve(leg,knee,goal,pole.set(s*.156,-.02,-1),.448,.433)
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      foot.rotateY(this.flight?.rides?-waist.rotation.y-bodyYaw+(match?.yaw??0):
        -waist.rotation.y-bodyYaw+contact.roll+contact.yaw-s*(.301*fly+.081*stance))
      foot.rotateX(toe+contact.slopePitch)
      if(roll!==0)foot.rotateZ(roll)
      fan.rotation.set(-.119-.255*run-.415*fly*pace+.19*run*s*step-.24*lift+.031*sin(time*3.98+s),.08*s,
        s*(.125+.157*abs(step)*run+.186*climb+.19*lift))
    }
    const leftFollow=passing||this.handBack&&owner&&p.mode==='ground'&&gait.groundedFor>.33&&travel<17
    if(owner||passing){
      // The chest can change from a counter-swing to a jump lean on
      // that same tick. Limit in the actor frame, not at a moving socket.
      body.updateMatrix();chest.updateMatrix()
      this.armFrame.multiplyMatrices(body.matrix,chest.matrix)
      if(this.armClock>0||leftFollow)this.toShoulder.copy(this.armFrame).invert()
    }
    const travelWeight=groundLayer,atEase=quiet,freeSwing=freeArm
    const runSwing=driveArm,walkSwing=stroll
    const reachPhase=min(1,draw/.274)
    const handoff=lerp(reachPhase,ramp(reachPhase,0,1),.35)
    blade.set(.601,-.335,.743)
    for(const limb of arms){
      const {arm,elbow,hand,fingers,s}=limb
      const right=s===1,swing=s*step,idx=(s+1)/2
      const carry=passing&&(!right||hidden)
      const groundLayer=carry?1:travelWeight
      const quiet=carry?1-weighted.moving:atEase
      const freeArm=carry?ramp(gait.groundedFor,.33,.61):freeSwing
      const driveArm=carry?freeArm*weighted.run:runSwing
      const stroll=carry?freeArm*weighted.moving*(1-weighted.run):walkSwing
      const relaxed=right?.013:-.013
      goal.set(s*(.071+.037*run+.041*dash+.009*breathing),-.583+relaxed+.013*breathing+run*(.156+.109*max(0,-swing)),
        -.072+relaxed+run*(.324*swing-.049)+rest*.011*sin(time*1.64+s))
      if(forward>.0001){
        // Elbow stays bent through the forward reach, rather than the hand
        // tracing a stiff pendulum. The right forward foot pairs with the
        // left forward wrist; the wrists stay at their own side.
        const pump=s*shoulderBeat
        goal.lerp(pin.set(s*(.059+.027*pace+.017*abs(pump)),
          -.455+.067*pace+.111*max(0,-pump)-.033*max(0,pump),
          -.056+(.197+.078*pace)*pump),forward)
      }
      if(groundLayer>.0001){
        const wrist=handKey(s,weighted.step,weighted.run,weighted.sprint,weighted.moving,gait.flank,gait.retreat)
        // The free hand keeps time. The authored draw, grip and stow
        // below remain the final owner of the weapon-side target.
        const wristWeight=right&&inCombat&&!carry?groundLayer*(1-max(grab,sweep,armed)):groundLayer
        goal.lerp(pin.set(wrist.x+.003*s*breathing,wrist.y+.010*breathing,wrist.z),wristWeight)
      }
      if(quiet>0){
        // The left wrist clears the hip pouch; the right hangs beside
        // the sash. Keep a small bend even at the end of the exhale.
        const drift=sin(time*1.53+.46*s+.25*sin(time*.63))
        goal.lerp(pin.set(s*(right?.046:.052)+.002*drift,
          (right?-.615:-.607)+.0015*breathing,
          (right?-.024:-.089)+.006*drift),quiet)
      }
      // Narrow-shoulder presets keep the same hip and belt. Match the
      // shortfall locally rather than scaling the chest or the hands.
      const inset=freeArm*clamp(.215-abs(arm.position.x),0,.035)
      if(freeArm>0){
        const front=max(0,-s*weighted.step),back=max(0,s*weighted.step)
        goal.x+=s*(1.32*inset+freeArm*(right?.004:.014)-driveArm*(.016+.032*front*front))
        goal.y+=.19*inset+driveArm*(.042+.092*front**1.6+.012*weighted.sprint)
        goal.z-=driveArm*(.035+.052*front)
        // The old pump sampled one displacement for both the reach and the
        // return: at the same fore-aft mark, the wrists retraced the very
        // same line. Let a loose forearm trail the shoulder and stay folded
        // a little longer on the way back. This quadrature is the derivative
        // of step = -transfer - .055*stride, with no extra running clock.
        // Fade before the blade appears; a target entering range at peak
        // swing must not cancel the whole vertical arc in one frame.
        // On stow, rejoin during the existing cuff-clearance envelope.
        const freeReturn=unoccupied&&draw===0?1-clearance:
          hidden&&inCombat?1-ramp(draw,0,.22):0
        if(freeReturn>0&&p.mode==='ground'){
          const recovery=s*(-stride+.055*transfer)
          goal.y+=freeReturn*recovery*driveArm*gait.forwardRun*(1-gait.cutWeight)*(.034+.009*weighted.sprint)
        }
        // A pitched chest lifts the retreating wrist. Counter that in
        // shoulder space so one fist climbs while the other clears the hip.
        goal.y+=driveArm*((.031+.041*weighted.sprint)*front-(.061+.035*weighted.sprint)*back)-.009*stroll
        goal.x+=s*((right?.002:.010)*stroll+(right?.006:.026)*driveArm*(1-front**2))
      }
      if(gather>0){
        const sizing=ramp(.215-abs(arm.position.x),0,.035)
        const lift=gather*(.76+.24*sizing)
        const arc=1-ramp(goal.z,-.18,.05)
        goal.y+=lift*(.028+.052*arc)
        goal.x+=s*lift*(.021+.021*arc)
      }
      if(!right&&carry){
        const poised=ramp(draw,.07,.57)
        // A little more clearance when the elbow is above the travelling
        // pouch. At rest the empty palm balances just ahead of the sash.
        const pass=ramp(goal.z,-.23,-.036)*(1-ramp(goal.z,.18,.32))
        goal.x-=poised*(.025*pass+.013*weighted.moving)
        goal.y+=poised*(.084*quiet+.017*stroll)
        goal.z-=poised*.036*quiet
      }
      if(clearance>0&&(carry||unoccupied)&&freeArm>0){
        const peakCut=this.character.travelStyle==='peak'
        const ankle=ramp(-goal.z,.119,.281)
        const hem=offAxis*(.024*crossStep+ankle*(peakCut?.098:.038))
        const cape=peakCut?.051*ramp(goal.z,-.045,.046):0
        goal.x+=s*clearance*freeArm*(hem+cape)
      }
      if(!right)goal.lerp(pin.set(-.027,-.401,-.072),armLift*.65)
      // A standing dialogue relinquishes the stride layer. Retain the
      // narrow-shoulder wrist clearance when the left cuff rises in that
      // unarmed idle, without changing a director's authored gesture.
      if(this.character.riverCoat&&dialogueOpen&&!inCombat&&!action&&!this.story.active&&this.story.weight===0
        &&p.mode==='ground'&&draw<.001&&max(jump,climb,fly,dash,hit,brace,tail)<.001){
        const narrow=clamp((.2145-abs(arm.position.x))/.03,0,1)
        goal.x+=s*narrow*(1-ramp(travel,.035,.24))*(.014+(right?0:.030*armLift))
      }
      if(right&&armed>0)goal.lerp(pin.set(.155,-.478+.056*run,-.129+.15*run*step),armed*.93)
      goal.lerp(pin.set(s*.377-.064*swoop,-.184+.184*s-.069*swoop,right?.134:-.246),jump)
      goal.lerp(pin.set(s*.064,.134+.302*s*rise,-.36+.102*cos(this.climbPhase+s)),climb)
      goal.lerp(pin.set(-s*.183,-.333+.061*s,.251+.032*s),fly)
      goal.x+=s*.206*sin(PI*fly)
      this.flight?.hand(goal,s)
      goal.lerp(pin.set(s*.147,-.328,.37),dash)
      if(right&&!hidden&&(grab>.0001||sweep>.0001)){
        // The scabbard and upper arm share the chest as parent, so this
        // also works after shoulder width or height customization.
        pin.set(0,.103+.226*ramp(draw,.315,.549),0).add(hilt.position).applyQuaternion(scabbard.quaternion).add(scabbard.position)
        goal.lerp(pin.sub(arm.position),grab)
        goal.lerp(pin.set(.303,.276,-.062),sweep)
        blade.lerp(pin.set(.875,.254,.35),sweep)
        blade.lerp(pin.copy(down).applyQuaternion(scabbard.quaternion).applyQuaternion(chest.quaternion),grab)
      }
      goal.lerp(pin.set(right?.218:-.373,right?-.483:.166,right?-.211:.165),lunge)
      goal.lerp(pin.set(s*.277,-.341,.14),hit)
      if(stroke>=0){
        const curve=cuts[stroke],v=(k:number)=>bend(curve[0][k],curve[1][k],curve[2][k])
        if(right){
          goal.lerp(pin.set(v(0),v(1),v(2)),cut)
          blade.lerp(pin.set(v(3),v(4),v(5)),cut)
          // Swing through open space on the return. Merely lerping
          // between two opposing poses takes the short route through
          // the chest when crossing back to the ready position.
          const arc=(stroke===0&&t>.5||stroke===1&&t<.19||stroke===2&&t>.55)?sin(PI*cut):0
          if(stroke===0&&exit.reply&&t>.615){
            // On a guard reply, make the long return around the front,
            // not a shortcut through the ground at the halfway vector.
            const h=lerp((t-.615)/.385,ramp(t,.615,1),.38)
            const yaw=lerp(Math.atan2(v(3),-v(5)),Math.atan2(readyEdge.x,-readyEdge.z),h)
            blade.set(sin(yaw),lerp(-.378,-.351,h)+.23*sin(PI*h),-cos(yaw))
          }else if(stroke===2&&t>.55&&cut<1){
            blade.set(v(3),v(4),v(5))
            // Reverse interpolation: start on the ready side, end at the lift.
            lowerEdge(blade,readyEdge,cut)
          }else blade.z-=.79*arc
          goal.z-=.124*arc
        }else goal.lerp(pin.set(-.23-.182*a*windUp,-.138+.131*a,.021+.274*a*windUp),cut)
      }
      if(brace>.001){
        goal.lerp(right?pin.set(-.157-.101*low,-.153+.201*low,-.415):pin.set(.097,-.102,-.327),brace)
        if(right){
          blade.lerp(pin.set(-.816+.63*low,.734,-.209-.671*low),brace)
          blade.z-=1.23*sin(PI*brace)
        }
      }
      const authoredVolley=key==='ultimate'&&this.nascentVolley?.replacesOldVolley
      if(spell&&!authoredVolley){
        if(needle){
          // Bare left hand points the fine beam while the right hand
          // retains the ordinary grip. The planted foot solver is shared.
          if(!right){
            goal.lerp(pin.set(-.087,-.126,-.254),cast)
            goal.lerp(pin.set(-.193,-.014,-.533),reach)
          }
        }else if(healing){
          // One cupped palm supports the green light, the other rises
          // through its axis. A small held pause lets the pulse read.
          goal.lerp(right?pin.set(-.159,-.223+.185*reach,-.347):pin.set(.142,-.24,-.319),cast)
          blade.lerp(pin.set(.943,.171,-.22),cast)
        }else if(storm){
          const series=sin(max(0,(action?.age??0)-(action?.windup??.36))*PI/.079)*.023
          goal.lerp(right?pin.set(-.082,.106,-.33):pin.set(.119,-.13,-.351),cast)
          goal.lerp(right?pin.set(.437,.176+series+.074*release,-.251):pin.set(-.369,.063-series,-.298),reach)
          blade.lerp(pin.set(.48,.87,-.118),cast)
        }else{
          goal.lerp(right?pin.set(.184,.117,-.183):pin.set(.155,-.106,-.34),cast)
          goal.lerp(right?pin.set(-.139,-.047,-.609):pin.set(-.287,.036,.231),reach)
          blade.lerp(pin.set(.465,.86,-.11),cast).lerp(pin.set(.021,.062,-1),reach)
        }
      }
      this.nascentVolley?.arm(goal,blade,s)
      if(lunge>0&&right)blade.lerp(pin.set(.089,-1,-.094),lunge)
      // Do not let abrupt cancellation (dodge, guard, hit) pop the elbow.
      // At authored contact keys the solver reaches the exact target.
      this.story.handGoal(this.character.parts,limb,goal)
      if(tail>0){
        goal.lerp(exit.arms[idx],tail)
        if(right)lowerEdge(blade,exit.blade,1-tail)
      }else if(this.ready&&this.last!==key&&stroke<0&&!spell&&!guarding){
        goal.lerp(this.lastGoal[idx],1-fast)
        if(right)blade.lerp(this.lastBlade,1-fast)
      }
      if(owner){
        const state=this.armState[idx]
        if(this.armClock>0){
          pin.copy(goal).add(arm.position).applyMatrix4(this.armFrame)
          const distance=pin.distanceTo(state.wrist),limit=dt*(5.8+2.2*weighted.sprint)
          if(distance>limit){
            pin.lerp(state.wrist,1-limit/distance)
            goal.copy(pin).applyMatrix4(this.toShoulder).sub(arm.position)
          }
          // Near full extension a tiny wrist change folds the elbow very
          // fast. Bound that second degree of freedom without stretching.
          const bend=flex(state.spanSq),change=flex(goal.lengthSq())-bend
          const turnLimit=dt*11.8
          if(abs(change)>turnLimit)goal.setLength(sqrt(reachSquare+reachCross*cos(bend+Math.sign(change)*turnLimit)))
        }
        state.spanSq=goal.lengthSq()
        state.wrist.copy(goal).add(arm.position).applyMatrix4(this.armFrame)
      }
      if(!right){
        if(passing||owner){
          pin.copy(goal).add(arm.position).applyMatrix4(this.armFrame)
          this.handBack=passing
          if(this.looseArm&&leftFollow){
            const span=pin.distanceTo(this.lastLeft),limit=dt*(5.05+1.65*weighted.sprint)
            if(span>limit){
              this.handBack=true
              pin.lerp(this.lastLeft,1-limit/span)
              goal.copy(pin).applyMatrix4(this.toShoulder).sub(arm.position)
            }
            const bend=flex(goal.lengthSq()),change=bend-this.leftBend
            if(abs(change)>dt*15){
              goal.setLength(sqrt(reachSquare+reachCross*cos(this.leftBend+Math.sign(change)*dt*15)))
              pin.copy(goal).add(arm.position).applyMatrix4(this.armFrame)
              this.handBack=true
            }
          }
          this.leftBend=flex(goal.lengthSq())
          this.lastLeft.copy(pin)
        }
        if(!passing&&!owner)this.handBack=false
      }
      this.nascentVolley?.rememberArm(goal,blade,s)
      this.lastGoal[idx].copy(goal)
      if(right)this.lastBlade.copy(blade)
      const crossing=ramp(-s*goal.x,.052,.264)*(1-ramp(goal.z,-.152,.042))
      pole.set(s*(.51+.23*crossing),-.476-.18*crossing,.883-1.29*crossing)
      // Fold in the sagittal plane instead of flaring both elbows.
      if(freeArm>0)pole.x=lerp(pole.x,s*(.18+.043*quiet-.091*weighted.run+4.6*inset),freeArm)
      if(owner){
        const state=this.armState[idx]
        if(this.armClock>0)pole.x=lerp(state.pole,pole.x,soften(28,dt))
        state.pole=pole.x
      }
      this.nascentVolley?.elbow(pole,s)
      solve(arm,elbow,goal,pole,armLength,foreLength)
      // A sideways balance key belongs to the free wrist, never the grip.
      const wristLayer=right&&inCombat&&!carry?groundLayer*(1-Math.max(gait.flank,gait.retreat)):groundLayer
      hand.rotation.set(lerp(right?-.121:.23*run,-.047+.126*weighted.run+.038*s*weighted.step,wristLayer),
        -s*.13,.096*step*run*(1-.40*wristLayer))
      if((spell||guarding)&&!right&&!authoredVolley){
        tmp.copy(arm.quaternion).multiply(elbow.quaternion).invert()
        tmp.multiply(this.grip.setFromAxisAngle(axis.set(1,0,0),healing?1.493:PI-.453))
        hand.quaternion.slerp(tmp,max(cast,brace))
      }
      // Hinge at the finger roots. Closing around the hilt or opening a
      // casting palm must not stretch the fingers to change the gesture.
      fingers.scale.y=1
      fingers.rotation.z=-s*(.087+.19*run+(right?.74*(hidden?0:max(armed,grab)):-.39*max(cast,brace)))
      if(quiet>0){
        hand.rotation.y+=s*(right?.335:.42)*quiet
        hand.rotation.z-=s*.015*quiet
        hand.rotation.x+=quiet*(right?.081:.114)
        fingers.rotation.z-=s*quiet*((right?.45:.395)+.014*sin(time*1.36+s))
      }
      // Keep the running hand loosely closed, not pointing straight out.
      // The thumb remains on the palm bone while the other four fold.
      fingers.rotation.z-=s*(.115*stroll+.358*driveArm)
      hand.rotation.y+=s*(.11*stroll+.19*driveArm)
      hand.rotation.x-=.035*driveArm
      const seal=nativeHands&&!right&&authoredVolley&&action
        ?ramp(action.age,.07,.296)*(1-ramp(action.age,1.48,1.849)):0
      if(nativeHands){
        fingers.rotation.y=0
        if(unoccupied||carry){
          // A loose fist is asymmetrical. The ulnar side folds first,
          // leaving the index free; the wrist rolls back on the return.
          const pump=s*weighted.step
          const front=max(0,-pump),back=max(0,pump)
          const gather=driveArm*(.101+.209*front+.047*weighted.sprint)
          const release=quiet*(right?-.024:-.007)
          const close=stroll*.23+driveArm*(.64+.185*front-.066*back+.06*weighted.sprint)
          fingers.rotation.z+=s*(.234*quiet+.045*stroll+.025*driveArm*pump-gather)
          fingers.rotation.y=-s*(.051*quiet+.036*stroll+.028*driveArm)
          hand.rotation.x+=.011*quiet-.035*stroll-.036*driveArm*pump
          hand.rotation.y-=s*(.13*quiet+.092*stroll+driveArm*(.205+.28*front-.13*back))
          hand.rotation.z-=s*(.03*quiet+.013*stroll+driveArm*(.035-.076*front))
          const tuck=driveArm*(.72+.2*front+.07*weighted.sprint)
          const contact=right&&hidden?handoff:0
          cupHand(hand,lerp(release+close,1,contact),lerp(.11*quiet+.89*close,1,contact),tuck*(1-contact))
        }else if(!(seal>0))cupHand(hand,right?max(hold,this.gripRelease):0,right?hold:0)
      }
      this.nascentVolley?.wrist(arm,elbow,hand,fingers,s)
      if(seal>0)sealHand(hand,fingers,seal)
      this.story.finishHand(limb)
      if(!right){
        if(this.looseArm&&leftFollow){
          const rate=8*dt
          if(this.leftHinge.angleTo(hand.quaternion)>rate){
            hand.quaternion.copy(this.leftHinge.rotateTowards(hand.quaternion,rate))
            this.handBack=true
          }
          if(this.leftKnuckle.angleTo(fingers.quaternion)>rate){
            fingers.quaternion.copy(this.leftKnuckle.rotateTowards(fingers.quaternion,rate))
            this.handBack=true
          }
        }
        this.looseArm=passing||owner
        this.leftHinge.copy(hand.quaternion);this.leftKnuckle.copy(fingers.quaternion)
      }
      if(right&&hidden){
        // Until the blade is visible solve two *bent* arm poses. Blending
        // Cartesian wrist targets through the shoulder flips the IK plane.
        // The hand closes at the same time as the thumb reaches the grip.
        fromPole.copy(elbow.position).applyQuaternion(arm.quaternion)
        fromWrist.copy(hand.position).applyQuaternion(elbow.quaternion).applyQuaternion(arm.quaternion).add(fromPole)
        beforeHand.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion);beforeFingers.copy(fingers.quaternion)
        goal.set(0,.103,0).add(hilt.position).applyQuaternion(scabbard.quaternion)
          .add(scabbard.position).sub(arm.position)
        blade.copy(down).applyQuaternion(scabbard.quaternion).applyQuaternion(chest.quaternion)
        solve(arm,elbow,goal,pole.set(.51,-.476,.883),armLength,foreLength)
        hand.rotation.set(-.121,-.13,.096*step*run)
        fingers.rotation.y=0
      }
    }
    const turningOut=stroke===2&&t>peak
    this.transfer.update(dt,gait,turningOut,
      p.mode!=='ground'||!inCombat||dialogueOpen||dash>.001||jump>.001||fly>.001||climb>.001||!!key&&!turningOut,solve)
    gait.captureSolved(dt,freeBoot&&air)
    this.nascentVolley?.rememberTorso(body,waist,chest)
    this.ready=true;this.last=key
    // The wrist follows the arm, while blade direction lives in the body
    // frame. Draws retract through the sheath mouth instead of clipping it.
    body.updateWorldMatrix(true,false)
    sword.parent!.getWorldQuaternion(this.grip).invert()
    body.getWorldQuaternion(tmp)
    sword.quaternion.copy(this.grip).multiply(tmp).multiply(tmp.setFromUnitVectors(up,blade.normalize()))
    sword.position.set(0,-.046,0)
    sword.scale.y=.12+.88*ramp(draw,.285,.722)
    if(hold){
      const high=key==='guard'||brace>.23
      seatHilt(arms[1],sword,pole,high,hold,dt,this.settleGuard>0?this.lastGuardElbow:null,this.priorPalm)
      this.settleGuard=1
    }else this.settleGuard=0
    if(nativeHands)this.lastGuardElbow.copy(arms[1].elbow.position).applyQuaternion(arms[1].arm.quaternion)
    if(hidden){
      const {arm,elbow,hand,fingers}=arms[1]
      toPole.copy(elbow.position).applyQuaternion(arm.quaternion)
      toWrist.copy(hand.position).applyQuaternion(elbow.quaternion).applyQuaternion(arm.quaternion).add(toPole)
      // Sleeve describes a smooth bow outside the shoulder, rather than
      // collapsing across the chest and popping out on the other side.
      const bow=sin(PI*handoff)
      goal.copy(fromWrist).lerp(toWrist,handoff)
      goal.x+=.116*bow;goal.z-=.248*bow
      pole.copy(fromPole).lerp(toPole,handoff)
      pole.z+=.142*bow;pole.x+=.411*bow;pole.y-=.072*bow
      foreFrame.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion)
      foreFrame.slerp(beforeHand,1-handoff+.031*bow+.017*sin(2*PI*handoff))
      solve(arm,elbow,goal,pole,armLength,foreLength)
      hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(foreFrame)
      fingers.quaternion.slerp(beforeFingers,1-handoff)
    }
  }
}
function stormTilt(t:number,active:boolean){return active?envelope(t,.26,.68):0}
