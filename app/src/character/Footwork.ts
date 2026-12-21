import {Euler,MathUtils,Matrix4,Quaternion,Vector3} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'
import {walkRhythm,swingKey,pelvicLoad,type GroundMotionRevision} from './GroundMotion'

const {lerp,clamp,smoothstep}=MathUtils
const {PI,sin,cos,max,min,sqrt,abs}=Math
const V=()=>new Vector3()
const TAU=2*PI
const ankleHeight=.067
const toeReach=.184, heelReach=.09
// An envelope around the real sole/heel mesh, not bones or capsule.
const bootCorners=[
  [-.066,-ankleHeight,-toeReach],[.066,-ankleHeight,-toeReach],
  [-.066,-ankleHeight,heelReach],[.066,-ankleHeight,heelReach]
] as const
// The rolled toe projects past the sole. When the ankle extends, the
// raised seam is the leading point at a stair, not the lower corners.
const bootProfile=[...bootCorners,[0,-.050,-.192]] as const
const wrapAngle=(a:number)=>Math.atan2(sin(a),cos(a))
const pivotRate=22
const smooth5=(u:number)=>u*u*u*(u*(6*u-15)+10)
const nextContact=(contact:number,distance:number)=>min(.57,contact/distance)
// Compact velocity lobe, zero slope at its far end. Smooth both ends of
// swing without spending the whole return pulling the foot backwards.
function edgeVelocity(t:number,span:number){
  if(t>=span)return 0
  const u=1-t/span
  return t*u*u*u
}

// An ankle raised only by this amount is still touching the floor.
function toeClearance(pitch:number){
  const q=sin(pitch)
  return ankleHeight*(cos(pitch)-1)+max(-toeReach*q,heelReach*q)
}
const legSpan=.448+.433-.002
const solvedSpan=.448+.433-.0006
// Observe the same passive horizontal decay as Physics; no input state
// or velocity is written by the pose. Movement still works for analog.
const groundDamping=17
type Ground=(x:number,z:number,fromY:number)=>number

// The stance portion of a stride is linear, so a boot can be locked to
// a *world* point, not merely interpolated towards the pelvis each frame.
// The return uses a Hermite arc with the same root-relative velocity at
// both ends: the heel decelerates before touch down and lifts before swing.
class Step {
  anchor=V()
  local=V()
  goal=V()
  push=V()
  lifted=0
  angle=0
  yaw=0
  toe=0
  bearing=false
  released=1
  roll=0
  lockedRoll=0
  lastHeading=0
  velocity=V()
  extraSwing=0
  parkFrom=V()
  parkTo=V()
  parkRetried=false
  shortCatch=false
  parkHold=false
  armedStopCatch=false
  parkV=V()
  parkWait=0
  parkSpan=0
  parkClear=0
  parkToe=0
  parkLift=.069
  previous=V()
  previousWorld=V()
  solved=V()
  solvedBefore=false
  stopWorld=V()
  slopePitch=0
  slopeRoll=0
  supportLift=0
  initialized=false
  stopping=-1
  stopPosition=V()
}

// A contact rhythm independent from arm/camera animation. The frame is
// 'base', after root orientation but before pelvis lean, weight and spin.
export class Footwork {
  readonly feet=[new Step(),new Step()]
  readonly planted=[false,false]
  private cycle=.03
  private run=0
  forwardRun=0
  strike=0
  propulsion=0
  private stepLength=2.96
  private duty=.22
  private speed=0
  private direction=V()
  private drive=V()
  private desiredDrive=V()
  private observed=V()
  private braking=-1
  private brakeEvidence=0
  private brakeEntry=0
  private brakeTest=V()
  private brakeCentre=V()
  private last=V()
  private first=true
  private inverse=new Matrix4()
  private baseInverse=new Matrix4()
  private sample=V()
  private guided=V()
  private guideDelta=V()
  private measured=V()
  private liftRotation=new Quaternion()
  private liftEuler=new Euler(0,0,0,'YXZ')
  private liftProbe=V()
  private scale=1
  private moving=false
  private exploration=false
  private contacts=0
  private contactAudio=false
  // Same world-space easing used by the free-roam follow camera.
  get groundLift(){return this.freeGround?this.treadOffset*this.scale:0}
  get ownsFootstepAudio(){return this.contactAudio}
  consumeFootfalls(onLand:(x:number,y:number,z:number,side:-1|1)=>void){
    const contacts=this.contacts;this.contacts=0
    for(let k=0;k<2;k++){
      if((contacts&(1<<k))===0)continue
      const foot=this.feet[k],{x,y,z}=foot.anchor
      onLand(x,y-ankleHeight*this.scale-foot.supportLift,z,k===0?-1:1)
    }
  }
  private turning=0
  private wasMoving=false
  private prevMode=''
  private heading=0
  private lag=0
  private drop=0
  private recovering=0
  // At high yaw rates the stance can rotate *past* a planted boot before
  // the hip runs out of reach. Keep a turning envelope on free travel only.
  private pivotLoad=0
  private armedTurnClear=0
  private turnCatch=0
  private turnLanded=0
  private treadOffset=0
  private freeGround=false
  private guardBoot=false
  landingPitch=0
  private groundAge=.84
  private restAge=0
  private launchCatch=0
  weightedGround=false
  groundCarry=0
  groundForce=0
  groundReadSpeed=0
  private sideLoad=0
  private backLoad=0
  flank=0
  retreat=0
  private touchdown=0
  // Public pose parameters: one cycle per pair of footsteps.
  stride=0
  transfer=0
  hipY=0
  impact=0
  turn=0
  acceleration=0
  // Upper-body response and swing speed control only. The capsule and
  // all physics input still follow the existing movement simulation.
  cutWeight=0
  cutBank=0
  // Only the upper body uses this inertial carry. Yaw of the capsule,
  // pelvis and all sole anchors remains authoritative.
  shoulderCarry=0
  // Grounded motion must track the capsule, not an input velocity which
  // survives a dialogue pause or can push indefinitely against a wall.
  get reachDrop(){return this.lag}
  get groundedFor(){return this.groundAge}
  get travelSpeed(){return this.speed*this.scale}
  constructor(private actor:CharacterSculptor,private ground?:Ground,private readonly revision:GroundMotionRevision='legacy'){}
  reset(){
    this.first=true;this.cycle=.03;this.run=this.turning=this.lag=this.speed=0
    this.impact=this.touchdown=this.acceleration=this.drop=this.turn=0
    this.forwardRun=this.strike=this.propulsion=this.cutWeight=this.cutBank=this.shoulderCarry=0
    this.moving=this.wasMoving=this.weightedGround=false
    this.armedTurnClear=0
    this.pivotLoad=this.treadOffset=this.turnCatch=this.turnLanded=0;this.freeGround=false
    this.guardBoot=false;this.landingPitch=0
    this.launchCatch=0
    this.groundAge=.84;this.restAge=this.groundCarry=this.groundForce=this.groundReadSpeed=0
    this.flank=this.retreat=this.sideLoad=this.backLoad=0
    this.direction.set(0,0,0);this.drive.set(0,0,0)
    this.observed.set(0,0,0);this.braking=-1;this.brakeEvidence=this.brakeEntry=0
    this.planted.fill(false)
    this.contacts=0;this.contactAudio=false
    for(const f of this.feet){
      f.bearing=f.initialized=f.solvedBefore=false
      f.stopping=-1;f.released=1
      f.slopePitch=f.slopeRoll=f.extraSwing=f.supportLift=0;f.velocity.set(0,0,0)
    }
  }
  begin(dt:number,p:Player,explore=false,armedTravel=false){
    const d=max(.001,dt),g=p.mode==='ground'
    this.contacts=0;this.contactAudio=false
    const {base}=this.actor.parts
    base.updateWorldMatrix(true,false)
    this.baseInverse.copy(base.matrixWorld).invert()
    const scale=this.scale=max(.2,this.actor.root.scale.y)
    if(!this.first&&p.position.distanceToSquared(this.last)>4)this.reset()
    if(this.exploration!==explore){
      for(const foot of this.feet){foot.stopping=-1;foot.released=1;foot.solvedBefore=false}
      this.drive.set(0,0,0)
      this.cutWeight=this.cutBank=0
      this.exploration=explore
    }
    const vx=this.first?p.velocity.x:(p.position.x-this.last.x)/d
    const vz=this.first?p.velocity.z:(p.position.z-this.last.z)/d
    const speed=Math.hypot(vx,vz)/scale
    const rise=this.first?0:p.position.y-this.last.y
    this.last.copy(p.position)
    const delta=this.first?0:p.yaw-this.heading
    const measuredYaw=Math.atan2(sin(delta),cos(delta))
    const omega=measuredYaw/d
    this.heading=p.yaw
    this.groundAge=g?(this.prevMode==='ground'||this.first?this.groundAge+dt:0):0
    this.weightedGround=this.revision==='weighted-ground-v2'&&explore&&g&&this.groundAge>.33&&speed<17
    this.freeGround=this.weightedGround&&!armedTravel
    // Only absorb individual treads. A smooth hillside, airborne arc,
    // authored pose and teleport must keep their original world path.
    const ledge=smoothstep(abs(rise),.034,.087)*(1-smoothstep(abs(rise),.216,.35))
    this.treadOffset=this.freeGround&&abs(rise)<.35?
      clamp((this.treadOffset-ledge*rise/scale)*Math.exp(-d*21),-.167,.067):0
    if(abs(this.treadOffset)<.00012)this.treadOffset=0
    this.pivotLoad=this.freeGround?
      max(smoothstep(abs(omega),1.8,6.0),this.pivotLoad*Math.exp(-d*11)):0
    if(this.pivotLoad<.002)this.pivotLoad=0
    // The trunk changes direction more slowly than the boots. Hold the
    // last heading while the stick decays through zero, so a backstep
    // does not suddenly finish with one forward arm pump on release.
    if(!this.weightedGround||!armedTravel){
      this.flank=this.retreat=0
    }else if(speed>.31){
      const forward=(vx*sin(p.yaw)-vz*cos(p.yaw))/(speed*scale)
      const across=abs(vx*cos(p.yaw)+vz*sin(p.yaw))/(speed*scale)
      const follow=1-Math.exp(-d*15)
      this.flank=lerp(this.flank,smoothstep(across,.20,.89),follow)
      this.retreat=lerp(this.retreat,smoothstep(-forward,.12,.97),follow)
    }else if(this.groundReadSpeed<.07)this.flank=this.retreat=0
    const rested=this.restAge
    this.restAge=g&&speed<.112&&abs(omega)<.20?this.restAge+dt:0
    // Under a low-speed U-turn the physics yaw must respond at once.
    // Carry a little old heading only in the visual hips. Lock each boot's
    // world yaw independently of this carry at the final IK solve.
    this.groundCarry=this.weightedGround?clamp(
      this.groundCarry*Math.exp(-d*11.1)+measuredYaw*.69*(1-smoothstep(max(this.speed,speed),2.7,5.1)),
      -.42,.42):0
    if(abs(this.groundCarry)<.0003)this.groundCarry=0
    // Infer a release of the stick from measured displacement, not
    // from an input button (a wall or a cinematic may own the capsule).
    // Physics' ground damper is 17/s. Subtract the passive rollout;
    // an actual reversal has a large remaining command even at zero.
    const damping=Math.exp(-d*groundDamping)
    const steerX=vx-this.observed.x*damping,steerZ=vz-this.observed.z*damping
    const steering=Math.hypot(steerX,steerZ)/((1-damping)*scale)
    // A hard steering input arrives a few genuinely observed frames
    // before the body finishes turning. Compare its residual to the old
    // travel vector: wall presses, release, dash and narrative poses are
    // not turns. No normalisation or angle inference at a standing pivot.
    const fastCut=g&&explore&&!this.first&&this.prevMode==='ground'
      &&this.speed>3.9&&speed<17&&steering>3.1&&abs(omega)>.43
    const cut=fastCut?Math.atan2(this.observed.x*steerZ-this.observed.z*steerX,
      this.observed.x*steerX+this.observed.z*steerZ):0
    // Let the first real support carry the redirection. The returning
    // boot then needs a little more time to slow for its first landing.
    if(!this.freeGround||steering<5.58||steering>7.51){
      this.turnCatch=this.turnLanded=0
    }else if(fastCut&&this.speed>4.85&&abs(cut)>1.96&&abs(cut)<2.74){
      this.turnCatch=.425;this.turnLanded=0
    }else this.turnCatch=max(0,this.turnCatch-d)
    // A running armed reversal can miss its first plant. While that free
    // sole is still sweeping over the floor, lift it rather than drawing
    // an inaudible sliding contact. Leave the actual bearing boot alone.
    this.armedTurnClear=this.weightedGround&&armedTravel?
      (fastCut&&abs(cut)>2.92&&this.speed>5.3?.18:max(0,this.armedTurnClear-d)):0
    const loadCut=smoothstep(this.speed,4.0,8.3)*smoothstep(abs(cut),.50,1.89)
    const directionCut=abs(cut)>2.68?Math.sign(omega):Math.sign(cut)
    const bankTarget=-directionCut*.184*loadCut
    if(g&&explore){
      this.cutWeight=lerp(this.cutWeight,loadCut,1-Math.exp(-d*(loadCut>this.cutWeight?24:9.4)))
      this.cutBank=lerp(this.cutBank,bankTarget,1-Math.exp(-d*(abs(bankTarget)>abs(this.cutBank)?18:11.8)))
      // Hips must face travel for IK, but shoulders needn't follow the
      // entire capsule yaw in one tick. Carry only measured run turns,
      // then let the upper body settle while the next step takes weight.
      const mass=fastCut?smoothstep(this.speed,3.9,6.25)*smoothstep(abs(cut),.36,1.37):0
      const decay=Math.exp(-d*(mass>.09?13.1:15.7))
      this.shoulderCarry=clamp(this.shoulderCarry*decay
        +measuredYaw*(.50+.17*mass)*mass*(1+decay)*.5,-.48,.48)
      if(abs(this.shoulderCarry)<.0004)this.shoulderCarry=0
    }else{
      this.cutWeight=this.cutBank=0
      // Drawing into combat while still turning should not throw away
      // the whole carry at once. Air/teleport poses own the reset.
      this.shoulderCarry=g?this.shoulderCarry*Math.exp(-d*16.8):0
      if(abs(this.shoulderCarry)<.0004)this.shoulderCarry=0
    }
    this.observed.set(vx,0,vz)
    // The residual gives the last real walking/running command without
    // consulting InputManager or applying a force. Only an ordinary run
    // may use the short alternate catch below; sprint and turns keep
    // their own stride and landing priorities.
    if(!this.freeGround||this.prevMode!=='ground')this.brakeEntry=0
    else if(steering>.52)this.brakeEntry=steering*scale
    const reengaging=this.braking>=0&&(steering>.22||speed>this.speed+.065)
    if(this.first||!g||this.prevMode!=='ground'||!explore||steering>.52||abs(omega)>2.12||reengaging){
      this.braking=-1;this.brakeEvidence=0
    }else if(this.braking>=0){
      this.braking+=dt
    }else if(speed>.18&&speed<4.55&&this.speed-speed>d*3.5){
      this.brakeEvidence+=dt
      if(this.brakeEvidence>=.012)this.braking=0
    }else this.brakeEvidence=0
    const smooth=1-Math.exp(-d*14)
    this.turn=lerp(this.turn,clamp(omega*.29,-1,1),smooth)
    this.turning=lerp(this.turning,g&&speed<.9?smoothstep(abs(omega),.5,3.3):0,smooth)
    this.acceleration=lerp(this.acceleration,clamp((speed-this.speed)/d/42,-1,1),1-Math.exp(-d*10))
    this.groundForce=this.weightedGround?lerp(this.groundForce,this.acceleration,1-Math.exp(-d*8.2)):0
    this.groundReadSpeed=this.weightedGround?lerp(this.groundReadSpeed,speed,1-Math.exp(-d*13.2)):0
    this.speed=speed
    this.wasMoving=this.moving
    // A temporary wind spell runs at 13.1 m/s, a dash at 25.8 m/s.
    // Scale compensation can raise the former to ~14.8 in local space.
    this.moving=g&&(speed>.24||this.turning>.17)&&speed<18
    const catchOnLaunch=this.freeGround&&this.moving&&this.braking<0&&this.pivotLoad<.06&&steering>2.70
    this.launchCatch=catchOnLaunch?max(0,this.launchCatch-dt):0
    const running=smoothstep(speed,1.3,5.4)
    this.run=lerp(this.run,this.moving?max(smoothstep(speed,.04,1.24),this.turning):0,smooth)
    if(g&&!this.first&&this.prevMode!=='ground'){
      this.touchdown=clamp(.25+this.drop/16,.25,1.25);this.recovering=0
      // Catch the landing on the extended right leg before the left
      // swings through. Do not resume the stride midway through flight.
      this.cycle=0
    }
    if(g)this.drop=0
    else{this.drop=max(this.drop,-p.velocity.y);this.touchdown=0}
    this.recovering+=dt
    const t=this.recovering
    // Keep the first ground frame extended. Compression follows impact,
    // then the body rebounds a little before settling.
    this.impact=this.touchdown*(smoothstep(t,.0,.072)*(1-smoothstep(t,.072,.236))
      -.135*smoothstep(t,.148,.233)*(1-smoothstep(t,.233,.385)))
    this.sideLoad=this.backLoad=0
    if(this.moving){
      const s=max(speed,this.turning*1.36)
      if(explore){
        // The measured velocity can change sign in one tick, when it is
        // nearly zero. Normalizing that tiny vector to unit length throws
        // the swing to the other side of the pelvis. Track the unwrapped
        // world-space drive and scale the reach continuously through zero.
        // A walking swing must actually reach in front of the hip even
        // with a short input. Keep that reach through ordinary walking;
        // suppress it only as speed crosses zero during a turn.
        const full=this.weightedGround?lerp(1.91,3.56,abs(this.groundCarry)/.42):3.85
        const gain=smoothstep(speed,this.weightedGround?.15:.12,full)/max(.001,speed*scale)
        this.desiredDrive.set(vx*gain,0,vz*gain)
        this.drive.lerp(this.desiredDrive,1-Math.exp(-d*26))
        const x=this.drive.x,z=this.drive.z,c=cos(p.yaw),y=sin(p.yaw)
        this.direction.set(x*c+z*y-.12*this.turn*(1-smoothstep(speed,.12,1.10)),0,z*c-x*y)
      }else if(speed>.15){
        const mx=vx/(speed*scale),mz=vz/(speed*scale)
        this.direction.set(mx*cos(p.yaw)+mz*sin(p.yaw),0,mz*cos(p.yaw)-mx*sin(p.yaw))
      }else this.direction.set(-.12*this.turn,0,0)
      // An ordinary 6.75 m/s run keeps the familiar step distance. The
      // higher speeds gain distance per step rather than just flailing
      // faster. Capsule speed/physics still come entirely from Physics.
      const forward=explore?smoothstep(-this.direction.z,.57,.95):0
      const longer=forward*(.10*smoothstep(s,5.4,6.75)+.65*smoothstep(s,6.75,9.8)+.29*smoothstep(s,9.8,13.1))
      let strideLength=lerp(.92+.224*min(2.2,s),2.96,running)
        +.39*smoothstep(s,7.25,10)+.54*smoothstep(s,10,14)+longer
      const contact=lerp(.534,.645,running)+.025*smoothstep(s,7.25,10)
        +forward*running*(.044+.088*smoothstep(s,6.75,10))
      const rhythm=1-Math.exp(-d*24)
      let targetDuty=nextContact(contact,strideLength)
      if(this.weightedGround){
        const profile=walkRhythm(s,strideLength,targetDuty)
        strideLength=profile.length;targetDuty=profile.duty
        if(armedTravel){
          // Read filtered local displacement, not the camera or a key.
          // Shorten the lateral contact (not the capsule's speed): an
          // anchored ankle must be released before it crosses the other.
          this.sideLoad=smoothstep(abs(this.direction.x),.20,.89)
          this.backLoad=smoothstep(this.direction.z,.12,.97)
          const lateral=this.sideLoad
          strideLength=lerp(strideLength,.54+.174*min(s,2.65),lateral*(1-smoothstep(s,2.32,4.85)))
          strideLength+=lateral*.23*smoothstep(s,6.75,9.8)
          targetDuty=lerp(targetDuty,min(targetDuty,.430/strideLength),lateral)
        }
        if(!this.wasMoving&&rested>.12&&speed<3.45){
          this.cycle=.164
          // At the rest seam the left boot already leads the first swing.
          // Only a straight acceleration may own its initial touchdown.
          if(catchOnLaunch&&this.feet[0].bearing&&this.feet[1].bearing&&
            vx*sin(p.yaw)-vz*cos(p.yaw)>.91*speed*scale)this.launchCatch=.35
        }
      }
      // Starting from rest keeps an easy two-foot stance rather than
      // lifting a boot 10 cm on the very first idle-turn sample.
      if(explore&&!this.wasMoving&&speed<1.45&&this.run<.16){
        this.stepLength=strideLength
        this.duty=targetDuty
      }
      this.stepLength=explore?lerp(this.stepLength,strideLength,rhythm):strideLength
      this.duty=explore?lerp(this.duty,targetDuty,rhythm):targetDuty
      this.cycle=(this.cycle+dt*s/this.stepLength)%1
    }else if(explore){
      this.drive.multiplyScalar(Math.exp(-d*26))
      this.direction.multiplyScalar(Math.exp(-d*26))
    }
    const forward=explore&&this.moving?smoothstep(-this.direction.z,.52,.94)*smoothstep(speed,2.05,5.45):0
    this.forwardRun=lerp(this.forwardRun,forward,1-Math.exp(-d*(forward>this.forwardRun?12:17)))
    const support=(this.cycle*2)%1
    const dutyHalf=min(.999,2*this.duty)
    // A soft eccentric load shortly after touchdown and a separate
    // late push-off. Both are zero at the phase seam when unsupported.
    this.strike=support<dutyHalf?sin(PI*clamp(support/(dutyHalf*.9),0,1))**2:0
    this.propulsion=sin(PI*smoothstep(support,.22,dutyHalf+.28))**2
    this.stride=cos(TAU*(this.cycle-this.duty*.5))
    this.transfer=sin(TAU*(this.cycle-this.duty*.5))
    const general=.037+.029*running+.038*this.stride*this.stride
    const spring=.084+.023*this.strike-.018*(1-this.strike)*this.propulsion
    this.hipY=this.run*(this.weightedGround?pelvicLoad(speed,this.stride):
      lerp(general,spring,this.exploration?this.forwardRun:0))
    this.prevMode=p.mode
    this.first=false
  }

  // Project the free landing pose toward a flat sole while the capsule
  // is still descending; never use the visual foot to move the player.
  prepareSole(p:Player){
    this.landingPitch=0
    if(!this.ground)return 0
    const {position:{x,y,z},velocity:v}=p
    const floor=this.ground(x,z,y+.43),gap=y-floor
    if(!Number.isFinite(gap)||gap<-.431||gap>max(1.8,-v.y*.14))return 0
    // A short dash can be rising yet still meet an uphill path. Sample
    // the approach along its velocity, never edit the physical trajectory.
    const ahead=this.ground(x+v.x*.067,z+v.z*.067,y+.43)
    const slope=Number.isFinite(ahead)?clamp((ahead-floor)/.067,-8,11):0
    const closing=slope-v.y
    if(gap>=0&&closing<.1)return 0
    const prepare=1-smoothstep(gap/max(.24,closing),0,.12)
    if(prepare===0)return 0
    const dx=.155*sin(p.yaw),dz=-.155*cos(p.yaw)
    const front=this.ground(x+dx,z+dz,y+.43),back=this.ground(x-dx,z-dz,y+.43)
    if(abs(front+back-2*floor)<.025&&abs(front-back)<.20)
      this.landingPitch=Math.atan((front-back)/.31)
    return prepare
  }
  captureSolved(dt:number,leap=false){
    // Carry the actual ankle back to the first landing. Its ground
    // solver target is only a neutral placeholder while airborne.
    if(leap){
      for(let i=0;i<2;i++){
        const foot=this.feet[i]
        this.actor.parts.legs[i].foot.getWorldPosition(foot.previousWorld)
        foot.velocity.set(0,0,0);foot.solvedBefore=false
      }
      return
    }
    if(!this.exploration||!this.contactAudio){
      for(const f of this.feet)f.solvedBefore=false
      return
    }
    // A constrained IK limb can finish short of its requested point.
    // The next swing starts at the actual ankle, and footsteps are only
    // emitted for supports that survived the final two-link solve.
    for(let i=0;i<2;i++){
      const foot=this.feet[i]
      const at=this.actor.parts.legs[i].foot.getWorldPosition(this.measured)
      if(foot.bearing&&at.distanceToSquared(foot.anchor)>(.0015*this.scale)**2){
        this.planted[i]=foot.bearing=false
        this.contacts&=~(1<<i)
        foot.released=1
      }
      if(foot.solvedBefore&&!foot.bearing){
        foot.velocity.copy(at).sub(foot.solved).setY(0)
          .divideScalar(max(.001,dt))
      }else foot.velocity.set(0,0,0)
      if(i===0&&foot.bearing)this.launchCatch=0
      foot.previousWorld.copy(at)
      foot.solved.copy(at);foot.solvedBefore=true
    }
    // A claimed point that the chain could not actually reach is not
    // a support. Only register the two legs after this last solve.
    if(this.turnCatch>0)this.turnLanded|=this.contacts
  }

  private turnApproach(i:number,swing:number){
    return this.turnCatch>0&&this.turnLanded===(1<<(1-i))&&this.braking<0&&
      this.speed>4.5&&swing>.64
  }

  // On the first grounded frames, the jump blend can still pitch an
  // unsupported toe below an otherwise valid contact target. Test the
  // final local jump goal, after its XZ blend, against reachable ground.
  // Lift only that leg, never the planted support, capsule or camera.
  shieldLanding(goal:Vector3,hip:Vector3,p:Player,yaw:number,pitch:number,roll:number,dt:number,sideIndex:number){
    if(!this.exploration||!this.ground||p.mode!=='ground'&&!(this.guardBoot&&p.mode==='air'))return
    const waist=this.actor.parts.waist
    waist.updateWorldMatrix(true,false)
    // Sample where the IK can actually place the ankle. At the end of
    // a downhill stride, the unreachable goal may be one stair farther
    // than the solved heel. Raising this free leg then only shortens it.
    if(this.guardBoot&&goal.lengthSq()>solvedSpan*solvedSpan)goal.setLength(solvedSpan)
    const pos=this.sample.copy(goal).add(hip).applyMatrix4(waist.matrixWorld)
    const floor=this.surface(pos,p)
    if(!Number.isFinite(floor))return
    // A missed catch during a hard turn is still a swing. A shoe that
    // hasn't decelerated yet must not travel along the floor as though
    // taking weight; raise it only while it is being redirected.
    const step=this.feet[sideIndex], previous=step.solved
    const turn=this.freeGround&&this.moving&&this.braking<0&&step.solvedBefore?
      smoothstep(this.pivotLoad,.075,.34):0
    // The first stepping boot can reach ordinary stance height while it
    // is still sweeping forwards. Clearance follows its real ground
    // speed, not the gait phase; don't drag an unloaded sole into load.
    const landing=sideIndex===0&&this.launchCatch>0&&step.solvedBefore
    const phase=(this.cycle+(sideIndex===0?.5:0))%1
    const upcoming=this.turnApproach(sideIndex,clamp((phase-this.duty)/(1-this.duty),0,1))||
      phase<this.duty&&this.turnApproach(sideIndex,1)
    const armed=step.solvedBefore&&this.braking<0?smoothstep(this.armedTurnClear,0,.055):0
    const glide=turn>0||landing||upcoming||armed>0?Math.hypot(pos.x-previous.x,pos.z-previous.z)/(max(.001,dt)*this.scale):0
    const gap=max(.034*this.scale*armed*smoothstep(glide,1.9,5.5),.047*this.scale*turn*smoothstep(glide,2.35,7.30),
      landing?.038*this.scale*smoothstep(glide,.90,5.5):0,
      upcoming?.032*this.scale*smoothstep(glide,3.15,6.45):0)
    goal.y+=this.soleLift(pos,p,floor,yaw,pitch,roll,gap)/this.scale
  }

  // Check the footprint rather than just the ankle. A short lip can
  // lie entirely between the old .155 probe and the edge of the sole.
  private soleLift(pos:Vector3,p:Player,floor:number,yaw:number,pitch:number,roll:number,gap=0){
    const scale=this.scale
    const limit=this.guardBoot?.216:.102*scale
    this.liftEuler.set(pitch,yaw,roll,'YXZ')
    this.liftRotation.setFromEuler(this.liftEuler)
    let lift=0
    for(const [x,y,z] of this.guardBoot?bootProfile:bootCorners){
      const v=this.liftProbe.set(x,y,z).applyQuaternion(this.liftRotation).multiplyScalar(scale).add(pos)
      const h=this.surface(v,p)
      if(!Number.isFinite(h)||abs(h-floor)>=limit)continue
      lift=max(lift,h+gap-v.y)
      // A tipped sole can clear a step with both ends and still catch
      // the riser in the middle. Distinguish a lip from a sloping plane.
      if(this.guardBoot&&abs(h-floor)>.041&&((h>floor&&v.y>pos.y-ankleHeight*scale+.003)||h<floor)){
        const mid=this.ground?.((pos.x+v.x)*.5,(pos.z+v.z)*.5,p.position.y+.43)
        if(mid!==undefined&&abs(2*mid-h-floor)>.034)
          lift=max(lift,max(h,floor)+ankleHeight*scale-pos.y,floor-v.y)
      }
    }
    return min(this.guardBoot?.226:.086*scale,lift)
  }

  // Ground projections are restricted to the support surface that physics
  // can actually reach. A boot by an edge must never chase the ravine below.
  private surface(anchor:Vector3,p:Player){
    const y=p.position.y
    const sample=this.ground?.(anchor.x,anchor.z,y+.43)??y
    return Number.isFinite(sample)&&Math.abs(sample-y)<.435?sample:NaN
  }

  private floor(anchor:Vector3,p:Player){
    const y=this.surface(anchor,p)
    return Number.isFinite(y)?y:p.position.y
  }
  private stillOnSurface(foot:Step,p:Player){
    const ground=this.surface(foot.anchor,p)
    return abs(ground+ankleHeight*this.scale+foot.supportLift-foot.anchor.y)<.012
  }

  private dropFor(ankle:Vector3,hip:Vector3){
    const v=this.sample.copy(ankle).applyMatrix4(this.inverse).sub(hip)
    const horiz2=v.x*v.x+v.z*v.z
    return horiz2>=legSpan*legSpan?Infinity:max(0,-v.y-sqrt(legSpan*legSpan-horiz2))
  }

  // Bound a swing's *world* trajectory. The nominal phase is still the
  // conductor; it cannot teleport a delayed foot to the next mark, or
  // drag an already planted boot toward a new heading.
  private steerSwing(foot:Step,target:Vector3,dt:number,speed:number,landing:boolean){
    const gain=1/max(.001,dt)
    // Take the peak out of the airborne boot's whip on a sprint cut.
    // The loaded boot remains fixed, and straight-line cadence is unchanged.
    const limited=this.weightedGround?(1-smoothstep(speed,2.75,5.85)):0
    // At walking duty (.54–.57) the swing has only 43–46% of a
    // cycle to advance an entire stride. A cubic needs 1.5 * speed /
    // swingTime at mid-pass. A running cap here starves the first half,
    // then the heel is still moving at full speed on touchdown.
    const paceLimit=1.50*speed/(1-min(.58,this.duty))
    const gaitSpeed=lerp(max(1.02+speed*1.98,paceLimit),.91+speed*1.13,abs(this.groundCarry)/.42)
    const speedLimit=lerp(1.53+speed*1.68,gaitSpeed,limited)*(1-.16*this.cutWeight*smoothstep(speed,4.6,9.4))
    // A narrow shuffle has a shorter acceleration window than a
    // running arc; keep the boot inside its lane through the gather.
    const brake=lerp(155,120,limited)+14*speed+this.sideLoad*speed*speed*4
    const steer=this.guided.copy(target).sub(foot.previousWorld).setY(0)
    const distance=steer.length()
    const v=foot.velocity
    // Near rest, do not oscillate across a target that's already within
    // this tick's stopping distance. Keep the last recovery monotonic.
    if(landing&&speed<.60&&!this.weightedGround){
      steer.multiplyScalar(gain).clampLength(0,speedLimit)
      v.copy(steer)
      target.x=foot.previousWorld.x+v.x*dt
      target.z=foot.previousWorld.z+v.z*dt
      return
    }
    steer.multiplyScalar(gain).clampLength(0,landing?min(speedLimit,sqrt(brake*1.55*distance)):speedLimit)
    v.add(this.guideDelta.copy(steer).sub(v).clampLength(0,brake*dt)).clampLength(0,speedLimit)
    if(this.weightedGround&&landing&&speed<.67&&distance<.022){
      // Approach, don't swing past the last centimetre of a stop.
      v.x=(target.x-foot.previousWorld.x)*gain
      v.z=(target.z-foot.previousWorld.z)*gain
    }
    target.x=foot.previousWorld.x+v.x*dt
    target.z=foot.previousWorld.z+v.z*dt
  }

  private planPark(dt:number,p:Player,foot:Step,width:number,side:number,stance:number,lead:boolean){
    const rest=foot.parkTo.set(width+side*(.024+.058*stance),ankleHeight,side*(.056+.102*stance))
      .applyMatrix4(this.actor.parts.base.matrixWorld)
    // The sum of the remaining geometric velocity series in Physics.
    rest.addScaledVector(this.observed,dt/Math.expm1(max(.001,dt)*groundDamping))
    const from=foot.parkFrom.copy(foot.previousWorld)
    const scale=this.scale
    foot.parkV.copy(foot.velocity).clampLength(0,7.2*scale)
    let dist=Math.hypot(rest.x-from.x,rest.z-from.z)/scale
    // The first catch can end in a staggered stance. Do not demand
    // that a boot cross the whole stride in order to stabilize us.
    const stepLimit=this.weightedGround?.268:.385
    foot.shortCatch=this.freeGround&&lead&&dist>stepLimit+.127
    if(lead&&dist>stepLimit){
      const reach=stepLimit/dist
      rest.x=lerp(from.x,rest.x,reach)
      rest.z=lerp(from.z,rest.z,reach)
      dist=stepLimit
    }
    foot.parkWait=foot.bearing?(this.weightedGround?.085:.095):0
    const clear=foot.parkClear=max(0,(from.y-this.floor(from,p))/scale-ankleHeight)
    const time=lead?(this.weightedGround?.054:.062)+.064*smoothstep(dist,.07,.57)+.027*smoothstep(clear,.035,.23):
      lerp(.139,.197,smoothstep(dist,.03,.44))
    // Peak derivative of the quintic is 1.875. Use actual world path
    // length to keep a wide late catch from flicking across the ground.
    foot.parkSpan=max(time,1.875*Math.hypot(dist,clear*.85)/(this.weightedGround&&!lead?4.88:6.1))
    foot.parkLift=lead?(this.weightedGround?.017:.035):(this.weightedGround?.054:.069)
    foot.parkToe=foot.toe;foot.parkHold=false
    foot.armedStopCatch=lead&&this.weightedGround&&!this.freeGround&&this.feet[(1-side)/2].bearing&&
      dist>.105&&dist<.286&&clear>.034&&this.stopOnEvenFloor(from,rest,p)

    if(this.freeGround){
      // A shoe that's already planted within a few cm of the final pose
      // needn't shuffle to the exact rest key after the torso has stopped.
      foot.parkHold=foot.bearing&&dist<.075&&abs(wrapAngle(p.yaw-foot.angle))<.20
      if(foot.parkHold){
        rest.copy(foot.anchor)
        foot.parkV.set(0,0,0)
      }
      const stroll=1-smoothstep(this.groundReadSpeed,1.65,5.20)
      // Slower than a run's catch step, quicker than a full second stride.
      if(lead)foot.parkSpan=max(foot.parkSpan,.077+.03*stroll,1.875*dist/(6.1-2.31*stroll))
      foot.parkClear=max(0,clear-toeClearance(foot.parkToe))
      // Do not add an extra hop to a heel already high in flight.
      foot.parkLift=lead?lerp(.037,.027,smoothstep(foot.parkClear,.036,.12)):.054
    }
  }

  // Keep the standard stop at lips and on a grade. Test the sole's
  // reach around both endpoints against the actual supporting layer.
  private stopOnEvenFloor(from:Vector3,to:Vector3,p:Player){
    if(!this.ground)return false
    const y=this.surface(from,p),sample=this.brakeCentre
    if(!Number.isFinite(y))return false
    const rim=.155*this.scale
    for(const at of [from,to])for(const dx of [-rim,0,rim])for(const dz of [-rim,0,rim]){
      const value=this.surface(sample.set(at.x+dx,at.y,at.z+dz),p)
      if(!(abs(value-y)<.013*this.scale))return false
    }
    return true
  }

  // A lateral lip or steep side slope wants the original lane and
  // height guard, not a different foot chosen by a forward estimate.
  private canTransferBrake(p:Player){
    const check=this.brakeTest.copy(p.position),d=.155*this.scale
    const x=d*cos(p.yaw),z=d*sin(p.yaw)
    check.x+=x;check.z+=z
    const left=this.surface(check,p)
    check.x-=2*x;check.z-=2*z
    return abs(left-this.surface(check,p))<.086*this.scale
  }
  // Try the planned catch against the ground and hip position at its
  // arrival: the same analytic passive roll-out used in planPark, only
  // evaluated at this foot's actual proposed landing time.
  private plannedLoad(dt:number,p:Player,foot:Step,hip:Vector3){
    const coast=dt/Math.expm1(max(.001,dt)*groundDamping)*(1-Math.exp(-groundDamping*foot.parkSpan))
    const centre=this.brakeCentre.copy(p.position).addScaledVector(this.observed,coast)
    const floor=this.surface(centre,p),ground=this.surface(foot.parkTo,p)
    if(!Number.isFinite(floor+ground))return Infinity
    const at=this.brakeTest.copy(foot.parkTo).addScaledVector(this.observed,-coast)
    at.y=ground+ankleHeight*this.scale-(floor-p.position.y)
    return this.dropFor(at,hip)
  }

  // A pivot is a release, not an invitation to rotate a planted shoe:
  // evaluate both travel and pelvic frames. The chest is allowed to trail
  // the turn; an uncrossed pair of boots in one frame can cross in the
  // other. Return a margin in actor units; only the *swing* is projected.
  private turnMargin(at:Vector3,s:number,basis:Matrix4,pad:number,adjust:boolean){
    const m=basis.elements
    const x=m[0],z=m[2],r=1/Math.hypot(x,z)
    const margin=s*((at.x-m[12])*x+(at.z-m[14])*z)*r/this.scale-pad
    if(adjust&&margin<0){
      const shift=-s*margin*this.scale*r
      at.x+=x*shift;at.z+=z*shift
    }
    return margin
  }
  private lane(at:Vector3,s:number,pad:number,adjust=false){
    const {waist,base}=this.actor.parts
    return min(this.turnMargin(at,s,base.matrixWorld,pad,adjust),
      this.turnMargin(at,s,waist.matrixWorld,pad,adjust))
  }
  // Write ankle targets in each hip's unscaled local space. The entire
  // support chain shares a single, bounded correction to the pelvis.
  solve(dt:number,p:Player,stance:number,pivot:number,dash:number,maxDrop=.175,allowLanding=false){
    // A landing can be visible before regular ground cadence resumes.
    // Keep the whole sole protected, even on that first catch step.
    this.guardBoot=this.freeGround||allowLanding
    const {waist,legs,body,base}=this.actor.parts
    // Apply to the visual pelvis before solving both anchored legs, never
    // to the player, camera, floor, input velocity or collision capsule.
    body.position.y+=this.treadOffset
    waist.updateWorldMatrix(true,false)
    this.inverse.copy(waist.matrixWorld).invert()
    const {scale,moving,cycle,duty,direction,run,stepLength}=this
    const support=p.mode==='ground'&&dash<.11&&this.speed<18&&pivot<.03
    if(!support)this.braking=-1
    // In a mixed turn/stop the moving flag may drop while a swinging
    // leg is near extension. Don't lower the entire pelvis to its target
    // in one frame. Validate every new anchor against this tick's budget.
    const postureBudget=this.weightedGround?
      min(maxDrop,lerp(.042,.149,smoothstep(this.speed,2.36,5.25))):maxDrop
    const allowedDrop=this.exploration&&support?min(postureBudget,this.lag+dt*3.65):postureBudget
    // All ground poses share one contact clock, including combat and casts.
    // Keep ownership through dash/pivot: canPlant stays false there, so a
    // physics ripple interval cannot masquerade as a landing in the gap.
    this.contactAudio=p.mode==='ground'
    const stride=stepLength*duty, running=smoothstep(this.speed,1.3,6.5)
    let drop=0,catchSide=-1
    if(support&&this.exploration&&this.braking===0&&this.feet.every(f=>f.initialized)){
      // Stagger the landing under deceleration, even when the run was
      // between contacts. The nearer boot catches first, but does not
      // bear weight until the arc actually reaches the ground.
      let best=Infinity
      for(let i=0;i<2;i++){
        const f=this.feet[i],v=f.previousWorld
        if(f.bearing)continue
        const clearance=max(0,v.y-this.floor(v,p)-scale*ankleHeight)
        const score=clearance+.24*Math.hypot(v.x-p.position.x,v.z-p.position.z)
        if(score<best){best=score;catchSide=i}
      }
      if(this.freeGround){
        // A release during the running flight has no planted boot to
        // protect. The closest toe can be trailing *away* from the hip.
        // If it cannot reach its catch on the real incline, give the
        // other leg that beat. Do not move or extend either fixed plant.
        if(catchSide>=0&&!this.feet[0].bearing&&!this.feet[1].bearing&&this.brakeEntry>5.6&&this.brakeEntry<7.5
          &&this.pivotLoad<.05&&this.canTransferBrake(p)){
          const estimate=(i:number)=>{
            const {leg,s}=legs[i],f=this.feet[i]
            this.planPark(dt,p,f,leg.position.x*waist.scale.x,s,stance,true)
            return this.plannedLoad(dt,p,f,leg.position)
          }
          const usual=estimate(catchSide),alternate=estimate(1-catchSide)
          // Reserve a small margin for the waist rising as the stride
          // ends. Only trade a shortened trailing landing for a closer,
          // already reachable swing; a viable ordinary catch stays.
          if(this.feet[catchSide].shortCatch&&!this.feet[1-catchSide].shortCatch&&
            usual>.012&&alternate<.027&&usual-alternate>.012)catchSide=1-catchSide
        }
        // Schedule both boots before solving either one. Let a walking
        // catch settle before lifting its partner for the recovery.
        for(let i=0;i<2;i++){
          const {leg,s}=legs[i],f=this.feet[i]
          this.planPark(dt,p,f,leg.position.x*waist.scale.x,s,stance,i===catchSide)
        }
        if(catchSide>=0){
          const other=this.feet[1-catchSide]
          if(other.bearing)other.parkWait=max(other.parkWait,min(.154,this.feet[catchSide].parkSpan+dt))
        }else{
          // Double support: gather the foot furthest from rest first.
          // Releasing both at the same instant produces a visible hop.
          const [a,b]=this.feet
          const first=a.parkFrom.distanceToSquared(a.parkTo)>=b.parkFrom.distanceToSquared(b.parkTo)?a:b
          first.parkWait=.024
          const last=first===a?b:a
          last.parkWait=first.parkWait+first.parkSpan+dt
        }
      }
    }
    for(let i=0;i<2;i++){
      const {s,leg}=legs[i],foot=this.feet[i],wasBearing=foot.bearing
      const phase=(cycle+(i===0?.5:0))%1
      const swing=clamp((phase-duty)/(1-duty),0,1)
      const wave=sin(PI*swing)
      const contact=phase<duty
      const legacyArc=stride*(smoothstep(swing,0,1)-.5)-
        stepLength*(1-duty)*swing*(1-swing)*(1-2*swing)
      const smoothArc=stride*(smooth5(swing)-.5)-stepLength*(1-duty)*
        (edgeVelocity(swing,.42)-edgeVelocity(1-swing,.43))
      const returnArc=lerp(legacyArc,smoothArc,.19)
      const natural=this.exploration?this.forwardRun*(1-smoothstep(stance,.12,.57)):0
      const arc=contact?.5*stride-stepLength*phase:lerp(legacyArc,returnArc,natural)
      const sidestep=abs(direction.x)
      const hit=moving?max(.67,run):run
      const target=foot.local
      const offset=moving?arc*hit:0
      // Side runs open the stance. The trailing leg passes just behind
      // the leading one instead of intersecting it in the sagittal plane.
      const width=leg.position.x*waist.scale.x
      const stand=s*(.056+.102*stance)*(1-(moving?run:0))
      // Alternate open / gather. Approach the next mark with the same
      // world velocity as the support. Compared with a forward stride,
      // the swing has a shorter overrun and stays on its own side.
      const side=this.sideLoad
      let cross=width+s*(.024+.058*stance+.116*sidestep*run)+direction.x*offset*.82
      if(side>0){
        const shuffle=contact?arc:stride*(smooth5(swing)-.5)-stepLength*(1-duty)*
          (edgeVelocity(swing,.26)-edgeVelocity(1-swing,.26))
        const track=width+s*(.024+.058*stance+.133*sidestep*run)+direction.x*shuffle*hit
        cross=lerp(cross,track,side)
        cross=s*lerp(s*cross,clamp(s*cross,.032,.562),smoothstep(side,0,.28))
      }
      target.set(cross,ankleHeight,stand+direction.z*offset+s*.089*sidestep*run)
      const legacyLift=(.134+.20*running)*wave**1.26*(1+.18*cos(swing*PI))
      const runLift=(.293+.044*smoothstep(this.speed,6.75,10.5))*wave**1.22*(1+.14*cos(swing*PI))
      let raise=moving?hit*lerp(legacyLift,runLift,natural):0
      const fold=smoothstep(swing,0,.20)*(1-smoothstep(swing,.29,.67))
      const reach=smoothstep(swing,.39,.73)*(1-smoothstep(swing,.83,1))
      let toe=moving?hit*lerp(wave*(-.62+.95*swing),-.58*fold+.21*reach,natural):0
      if(support&&!contact&&natural>.01){
        const pitch=sin(toe)
        raise=max(raise,ankleHeight*(cos(toe)-1)+max(-toeReach*pitch,heelReach*pitch))
      }
      if(this.weightedGround&&moving){
        const step=swingKey(this.speed,swing,this.turning,this.sideLoad,this.backLoad)
        raise=hit*step.lift;toe=hit*step.pitch
        const pitch=sin(toe)
        raise=max(raise,ankleHeight*(cos(toe)-1)+max(-toeReach*pitch,heelReach*pitch))
      }else if(this.turning>.05)raise+=.067*wave*this.turning
      if(!moving&&support&&this.wasMoving&&foot.initialized){
        foot.stopping=foot.bearing?-.07:0
        foot.stopPosition.copy(foot.previous)
        foot.stopWorld.copy(foot.bearing?foot.anchor:foot.previousWorld)
      }
      // A deceleration finishes the last stride. In exploration, the
      // stationary heel waits at its last world position even as the
      // capsule finishes decelerating underneath; then it takes one
      // controlled recovery step. The combat-specific stop is unchanged.
      if(moving||!support)foot.stopping=-1
      if(!this.exploration&&foot.stopping>-.5){
        foot.stopping+=dt
        const q=clamp(foot.stopping/.16,0,1)
        const move=clamp(foot.stopPosition.distanceTo(target)*4,0,1)
        target.lerp(foot.stopPosition,1-smoothstep(q,0,1))
        raise+=.091*sin(PI*q)**2*move
        if(q>=1)foot.stopping=-1
      }
      target.applyMatrix4(base.matrixWorld)
      if(this.exploration&&foot.stopping>-.5){
        foot.stopping+=dt
        const q=clamp(foot.stopping/.149,0,1)
        const span=Math.hypot(target.x-foot.stopWorld.x,target.z-foot.stopWorld.z)
        const lift=.087*sin(PI*q)**2*clamp(span*3.4,0,1)
        const w=smooth5(q)
        target.x=lerp(foot.stopWorld.x,target.x,w)
        target.z=lerp(foot.stopWorld.z,target.z,w)
        raise=lift+max(0,(foot.stopWorld.y-this.floor(target,p))/scale-ankleHeight)*(1-w)
        if(q>=1)foot.stopping=-1
      }
      if(!contact)foot.extraSwing=0
      const settled=this.weightedGround&&!moving&&this.speed<.12&&this.turning<.088&&foot.stopping<-.5
      let canPlant=support&&(moving&&contact||settled)
      const roll=-s*.084+direction.x*run*-.16
      if(this.exploration&&support&&this.braking>=0&&foot.initialized){
        if(this.braking===0){
          foot.parkRetried=false
          if(!this.freeGround)this.planPark(dt,p,foot,width,s,stance,i===catchSide)
        }else if(this.weightedGround&&!foot.parkRetried&&
          (!foot.bearing||this.freeGround&&foot.shortCatch&&this.feet[1-i].bearing)&&
          this.speed<.11&&this.braking>.24&&this.braking-(this.freeGround?dt:0)>=foot.parkWait+foot.parkSpan){
          // A fall-arrest catch can finish well behind the settled hips.
          // After the other leg takes load, recover that boot just once.
          // Give the original arc a full tick to land before retrying it.
          this.planPark(dt,p,foot,width,s,stance,false)
          foot.parkWait=this.braking
          foot.parkRetried=true
        }
        const progress=clamp((this.braking-foot.parkWait)/foot.parkSpan,0,1)
        const before=foot.bearing&&(this.braking<=foot.parkWait||this.freeGround&&foot.parkHold)
        if(before&&this.dropFor(foot.anchor,leg.position)<allowedDrop-.006&&this.stillOnSurface(foot,p)){
          canPlant=true;raise=toe=0
          target.copy(foot.anchor)
          foot.velocity.set(0,0,0)
        }else{
          const u=smooth5(progress)
          // A supported short catch can move horizontally a little
          // earlier, while already airborne. End position and time,
          // sole height, ankle pitch and existing footsteps stay keyed.
          const advance=foot.armedStopCatch?.083*sin(PI*progress)**2:0
          target.copy(foot.parkFrom).lerp(foot.parkTo,advance>0?smooth5(progress+advance):u)
            .addScaledVector(foot.parkV,foot.parkSpan*edgeVelocity(progress,.28))
          const span=Math.hypot(foot.parkTo.x-foot.parkFrom.x,foot.parkTo.z-foot.parkFrom.z)/scale
          const arc=sin(PI*progress)
          if(this.freeGround){
            // Toe-down compensation is the heel's *contact* height, not
            // clearance. Lift above that envelope while the boot travels.
            const weight=smoothstep(span,.002,.076)
            toe=foot.parkToe*(1-smoothstep(progress,0,.62))-.113*arc*arc*weight
            raise=toeClearance(toe)+foot.parkClear*(1-u)+foot.parkLift*arc**1.48*weight
          }else{
            toe=foot.parkToe*(1-smoothstep(progress,0,.62))-.18*arc**2
            raise=max(foot.parkClear*(1-u)+foot.parkLift*arc**2*smoothstep(span,.018,.32),toeClearance(toe))
          }
          const ground=this.surface(target,p)
          target.y=(Number.isFinite(ground)?ground:p.position.y)+scale*(ankleHeight+raise)
          canPlant=progress>=1&&Number.isFinite(ground)&&this.dropFor(target,leg.position)<allowedDrop-.008
          if(canPlant&&!foot.bearing){
            foot.anchor.copy(target)
            foot.angle=p.yaw;foot.lockedRoll=roll
            if(this.contactAudio&&this.speed>.42)this.contacts|=1<<i
          }
          if(canPlant)target.copy(foot.anchor)
          foot.velocity.copy(target).sub(foot.previousWorld).setY(0).divideScalar(max(.001,dt))
        }
        foot.released=canPlant?0:1
      }else if(this.exploration&&support){
        // The actual two-link reach bounds the life of a contact. Once
        // the leg runs out of span, release it; never let IK pull the
        // claimed ground anchor along the paving.
        const parked=!moving&&foot.stopping>=-.16&&foot.stopping<=0
        // A reversal crosses zero speed for a substep. The pelvis is still
        // turning even when the walk clock pauses at that crossing.
        const pivoting=this.pivotLoad>0
        const loose=pivoting&&foot.bearing&&(
          this.lane(foot.anchor,s,.095*this.pivotLoad)<0||
          abs(wrapAngle(p.yaw-foot.angle))>1.03)
        const retention=!loose&&(canPlant||parked)&&foot.bearing
          &&this.dropFor(foot.anchor,leg.position)<allowedDrop-.006&&this.stillOnSurface(foot,p)
        if(retention){
          canPlant=true
          raise=toe=0
          target.copy(foot.anchor)
          foot.velocity.set(0,0,0)
        }else{
          if(foot.bearing){
            foot.push.copy(foot.anchor).sub(target).setY(0)
            foot.released=0
            // A support released early for reach must take a real
            // step before this duty window may ask for another plant.
            if(contact&&moving){foot.extraSwing=.115;canPlant=false}
          }
          if(foot.released<1){
            target.addScaledVector(foot.push,1-smooth5(foot.released))
            foot.released=min(1,foot.released+dt*10.5)
          }
          if(foot.extraSwing>0){
            const age=.115-foot.extraSwing
            foot.extraSwing=max(0,foot.extraSwing-dt)
            raise=max(raise,(this.weightedGround?.058:.093)*sin(PI*clamp((age+dt)/.115,0,1))**2)
            canPlant=false
          }

          if(pivoting)this.lane(target,s,.111*this.pivotLoad,true)
          const prevClear=foot.initialized?
            (foot.previousWorld.y-this.floor(foot.previousWorld,p))/scale-ankleHeight:0
          if(foot.initialized){
            // Start the usual swing braking before the first duty seam.
            const firstLanding=i===0&&this.launchCatch>0&&swing>.66
            const returnLanding=this.turnApproach(i,swing)
            this.steerSwing(foot,target,dt,this.speed*scale,canPlant||!moving||firstLanding||returnLanding)
            if(pivoting){
              // A world-space acceleration cap on a swinging boot must not
              // drag that boot through the opposite shin on a hard cut.
              const edge=this.lane(target,s,.075*this.pivotLoad,true)
              if(edge<0){
                raise=max(raise,.063*smoothstep(-edge,.002,.055))
                canPlant=false
              }
            }
            // Carry clearance into the new terrain sample. A sign flip
            // isn't permission to drop an airborne knee to a new anchor.
            const ascent=(2.9+.64*this.speed)*dt
            const descent=(2.6+.51*this.speed)*dt
            raise=clamp(raise,max(0,prevClear-descent),max(0,prevClear)+ascent)
            toe=lerp(foot.toe,toe,1-Math.exp(-dt*42))
          }
          const pitch=sin(toe)
          if(abs(toe)>.0001)raise=max(raise,ankleHeight*(cos(toe)-1)+max(-toeReach*pitch,heelReach*pitch))
          const ground=this.surface(target,p)
          target.y=(Number.isFinite(ground)?ground:p.position.y)+scale*(ankleHeight+raise)
          // Capture the spot the previous swing actually reached,
          // rather than snapping onto the unbounded phase target.
          canPlant=canPlant&&Number.isFinite(ground)&&raise<=.008&&(!foot.initialized||prevClear<.027)
            &&this.dropFor(target,leg.position)<allowedDrop-.010
          if(canPlant&&this.weightedGround&&foot.solvedBefore){
            const bump=Math.hypot(target.x-foot.previousWorld.x,target.z-foot.previousWorld.z)
            // Never declare a leg planted while the actual previous ankle
            // was still in the fast passing phase. A physical landing is
            // visible and audible only after deceleration near the spot.
            const tolerance=max(.009,dt*lerp(1.68,2.68,smoothstep(this.speed,2.25,8.6)))
            canPlant=bump<tolerance&&prevClear<max(.010,dt*1.83)
            // Finish toe-out before the next load. Otherwise a pivot can
            // lock in a large twist or spin the boot into place in one tick.
            if(canPlant&&pivoting)canPlant=abs(wrapAngle(roll-p.yaw-foot.lastHeading))<.32+pivotRate*dt
          }
          if(canPlant){
            target.y-=raise*scale
            foot.anchor.copy(target)
            foot.angle=p.yaw;foot.lockedRoll=roll
            raise=toe=0
            foot.velocity.set(0,0,0)
            if(this.contactAudio&&this.speed>.42)this.contacts|=1<<i
          }
        }
        if(canPlant)foot.released=0
        else if(foot.released>=1)foot.push.set(0,0,0)
      }else{
        if(canPlant&&!foot.bearing){
          foot.anchor.copy(target);foot.anchor.y=this.floor(foot.anchor,p)+ankleHeight*scale
          foot.angle=p.yaw
          foot.lockedRoll=roll
          if(this.contactAudio&&this.speed>.42)this.contacts|=1<<i
        }
        if(canPlant){
          target.copy(foot.anchor)
          foot.released=0
        }else{
          target.y=this.floor(target,p)+scale*(ankleHeight+raise)
          if(foot.bearing&&moving&&support){
            // Follow curved paths smoothly out of a locked contact. Keep
            // positional continuity without adding drift during the stance.
            foot.push.copy(foot.anchor).applyMatrix4(this.baseInverse)
              .sub(this.sample.copy(target).applyMatrix4(this.baseInverse))
            foot.push.y=0
            foot.push.clampLength(0,.24)
          }
          if(moving&&support&&foot.released<1){
            foot.released=min(1,foot.released+dt*14)
            target.applyMatrix4(this.baseInverse).addScaledVector(foot.push,1-smoothstep(foot.released,0,1)).applyMatrix4(base.matrixWorld)
          }else foot.released=1
        }
        foot.velocity.set(0,0,0)
      }
      foot.bearing=this.planted[i]=canPlant
      foot.lifted=raise;foot.toe=toe
      if(this.exploration){
        const yaw=p.yaw-foot.angle,lock=canPlant?1:1-smooth5(foot.released)
        foot.yaw=wrapAngle(yaw)*lock
        foot.roll=lerp(roll,foot.lockedRoll,lock)
      }else{
        foot.yaw=canPlant?p.yaw-foot.angle:0
        foot.roll=roll
      }
      if(this.pivotLoad&&foot.initialized&&(!canPlant||!wasBearing)){
        // Release around the shortest world-space arc. Splitting yaw into
        // capsule + toe-out + a decaying support angle otherwise produces
        // a second, much faster spin just as the boot clears the ground.
        const delta=wrapAngle(foot.roll+foot.yaw-p.yaw-foot.lastHeading)
        const limit=pivotRate*dt
        foot.roll+=clamp(delta,-limit,limit)-delta
        if(canPlant)foot.lockedRoll=foot.roll
      }
      foot.lastHeading=foot.roll+foot.yaw-p.yaw
      if(!canPlant||!this.exploration)foot.supportLift=0
      if(support&&this.exploration&&this.ground&&raise<.154){
        const facing=-p.yaw+foot.roll+foot.yaw, x=cos(facing),z=sin(facing)
        const sample=(dx:number,dz:number)=>this.ground!(target.x+dx*scale,target.z+dz*scale,p.position.y+.43)
        // Probe the ends in the boot's direction, not the moving gaze.
        // On a staircase lip/ledge, do not snap the entire shoe to a cliff.
        const front=sample(-z*.155,-x*.155),back=sample(z*.075,x*.075)
        const right=sample(x*.060,-z*.060),left=sample(-x*.060,z*.060)
        const center=this.surface(target,p)
        const align=1-smoothstep(raise,.038,.132)
        const slopeX=(right-left)/(.120*scale),slopeZ=(back-front)/(.230*scale)
        const steepness=slopeX*slopeX+slopeZ*slopeZ
        // Opposite terrain probes plus the real centre must agree on a
        // continuous patch. A discontinuity at the boot is not a slope.
        const planar=max(abs(front-center+slopeZ*.155*scale),abs(right-center-slopeX*.060*scale))
        const valid=Number.isFinite(center+steepness+planar)&&steepness<=(this.guardBoot?.64:.50)**2&&planar<.018*scale
        const k=canPlant?1:1-Math.exp(-dt*lerp(24,106,1-smoothstep(raise,.018,.069)))
        // Rx(pitch) Rz(roll) now matches (-slopeX,1,-slopeZ) exactly.
        // The older independent atan calls are only a small-angle approximation.
        foot.slopePitch=lerp(foot.slopePitch,valid?-Math.atan(slopeZ)*align:0,k)
        foot.slopeRoll=lerp(foot.slopeRoll,valid?Math.atan2(slopeX,sqrt(1+slopeZ*slopeZ))*align:0,k)
        if(canPlant&&!wasBearing){
          // A sole offset is measured along the surface normal, not world Y.
          // Store the height only on the initial plant so the ankle never drifts.
          foot.supportLift=valid?scale*ankleHeight*(sqrt(1+steepness)-1):0
          target.y+=foot.supportLift
          if(this.guardBoot){
            // Resolve the lip only at touchdown. Re-sampling with each
            // new body yaw would translate a boot already taking load.
            let lift=this.soleLift(target,p,center,facing,foot.slopePitch,foot.slopeRoll)
            // A diagonal heel can just graze an upper tread. If the sole
            // has already arrived flat on the lower one, keep it there
            // rather than mark a high, unsupported ankle as bearing.
            const prev=foot.previousWorld
            if(lift>.039&&foot.solvedBefore&&abs(prev.y-target.y)<.014*scale
              &&prev.distanceToSquared(target)<(.090*scale)**2&&this.dropFor(prev,leg.position)<allowedDrop-.008
              &&abs(this.surface(prev,p)-center)<.002){
              const retry=this.sample.copy(prev).setY(target.y)
              const nearby=this.soleLift(retry,p,center,facing,foot.slopePitch,foot.slopeRoll)
              if(nearby<.004){
                target.copy(retry);foot.anchor.copy(retry);lift=nearby
              }
            }
            target.y+=lift;foot.supportLift+=lift
          }
          foot.anchor.y=target.y
        }
      }else if(support&&this.exploration){
        const decay=Math.exp(-dt*27)
        foot.slopePitch*=decay;foot.slopeRoll*=decay
      }else foot.slopePitch=foot.slopeRoll=0
      foot.previous.copy(target).applyMatrix4(this.baseInverse)
      foot.previousWorld.copy(target)
      foot.initialized=true
      const v=foot.goal.copy(target).applyMatrix4(this.inverse).sub(leg.position)
      if(support){
        const span=sqrt(max(.08,legSpan*legSpan-v.x*v.x-v.z*v.z))
        if(canPlant||!moving)drop=max(drop,-v.y-span)
      }
    }
    this.lag=max(min(allowedDrop,drop),this.lag*Math.exp(-dt*18))
    if(this.lag>.0001){
      body.position.y-=this.lag
      for(const foot of this.feet)foot.goal.y+=this.lag
    }
  }
}
