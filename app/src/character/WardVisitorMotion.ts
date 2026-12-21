import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {WardHem,type WardRole} from './WardVisitorTailoring'
import type {HouseholdSpot,WardHouseholdBlocking} from '../story/WardHouseholdBlocking'
import {householdCues,type HouseholdStep} from '../story/WardHouseholdRules'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,sqrt,max,min,PI,atan2,hypot}=Math
const {lerp,smoothstep:smooth,clamp}=T.MathUtils
const down=V(0,-1,0),up=V(0,1,0)
export const difference=(from:number,to:number)=>atan2(sin(to-from),cos(to-from))
export const turn=(a:number,b:number,u:number)=>a+difference(a,b)*u
export const atRest={x:1.50,z:-6.225,yaw:PI-.12}
type Place={spot:HouseholdSpot;visible:boolean;seated:number}
type Arm=CharacterSculptor['parts']['arms'][number]

/** Immutable root track. Actual travelled metres (rather than elapsed time)
 * set the heel sequence. Wrapped turn angles and stop sections are evaluated
 * by progress, so pausing/replaying cannot move a foot to a previous cue. */
export function visitorPlace(stage:WardHouseholdBlocking,id:WardRole,step:HouseholdStep,p:number):Place{
  if(id!=='yan'){
    const pose=stage.pose(id,step,p)
    if(step!=='readWang'||(id!=='liu'&&id!=='wang'))return pose
    // A seated reach would be almost 2m long, so each reader shifts her
    // weight onto the forward foot during the hand-to-hand transfer.
    const A=pose.spot,B=stage.pose(id==='liu'?'wang':'liu',step,p).spot
    const dx=B.x-A.x,dz=B.z-A.z,d=hypot(dx,dz)
    const l=smooth(p,.012,.293)*(1-smooth(p,.43,.715))
    const f=(id==='liu'?.276:.257)*l/d
    return {visible:true,seated:1-.64*l,
      spot:{x:A.x+dx*f,z:A.z+dz*f,yaw:turn(A.yaw,atan2(-dx,-dz),l*.79)}}
  }
  const home=stage.pose('li','beforeLi',0).spot
  if(step==='seats'){
    // Clear the horseshoe chair to the front before crossing its armrest.
    const up=smooth(p,0,.168),right=smooth(p,.147,.393),back=smooth(p,.426,.626)
    return {spot:{x:lerp(home.x,atRest.x,right),
      z:lerp(home.z+.625*up,atRest.z,back),
      yaw:PI+1.04*smooth(p,.125,.239)*(1-smooth(p,.281,.446))-.12*back},
      visible:true,seated:1-up+smooth(p,.41,.61)}
  }
  return {spot:stage.pose('li',step,p).seated===1?atRest:home,visible:true,seated:1}
}
const divisions=144
class Yardstick{
  private readonly arc=new Float32Array(divisions+1)
  constructor(private readonly path:(p:number)=>Place,private readonly duration:number){
    let old=path(0).spot
    for(let i=1;i<=divisions;++i){
      const q=path(i/divisions).spot
      this.arc[i]=this.arc[i-1]+hypot(q.x-old.x,q.z-old.z);old=q
    }
  }
  sample(p:number,metres:number){
    const a=p*divisions,i=min(divisions-1,Math.floor(a))
    const d=lerp(this.arc[i],this.arc[i+1],a-i)
    const lo=max(p-.052/this.duration,0),hi=min(p+.052/this.duration,1)
    const u=this.path(lo).spot,v=this.path(hi).spot
    const dx=v.x-u.x,dz=v.z-u.z,speed=hypot(dx,dz)/(hi-lo)/this.duration
    return {phase:d/metres,heading:atan2(dx,dz),speed}
  }
}

// The wrist basis was fitted in opened-leaf space against the thumb web,
// the nail side and the four flexed fingers. Mirror locally, not by applying
// a negative scale to the hand or changing the actor's shared skeleton.
function folioGrip(q:number){
  const basis=new T.Matrix4().set(
    -.37116765,   .89814748*q, .23572375*q, 0,
    -.21973363*q, .16169281,  -.96206682,   0,
    -.90219272*q,-.40888451,   .13733806,   0,
    0,0,0,1)
  return new T.Quaternion().setFromRotationMatrix(basis).normalize()
}
const grips=[folioGrip(1),folioGrip(-1)]
class GestureIK{
  private map=new T.Matrix4()
  private end=V()
  private axis=V()
  private elbow=V()
  private finger=V()
  private turn=new T.Quaternion()
  private bend=new T.Quaternion()
  private wrist=new T.Quaternion()
  private lateral=V()
  private half=new T.Matrix4()
  private support=new T.Matrix3()
  private leafPose=new T.Quaternion()
  private right=V()
  private normal=V()
  private vertical=V()
  private contact=V()
  bind(frame:T.Group,body:CharacterSculptor){
    const chest=body.parts.chest
    chest.updateWorldMatrix(true,false)
    this.map.copy(chest.matrixWorld).invert().multiply(frame.matrixWorld)
  }
  /** Target the base of the fingers, not the wrist. The pole is projected
   * onto the elbow plane to avoid the forearm turning through the torso. */
  reach(a:Arm,point:T.Vector3,grasp:number,roll:number,curl:number,leaf:T.Quaternion,seal:number){
    const {arm,elbow,hand,fingers,s}=a
    const end=this.end.copy(point).applyMatrix4(this.map).sub(arm.position)
    const dir=this.finger.set(-s*(.86-.44*grasp),grasp*.48-.28,-.58-.27*grasp).normalize()
    const aim=this.axis.copy(end).normalize()
    dir.lerp(aim,smooth(end.length(),.43,.676)).normalize()
    this.wrist.setFromUnitVectors(down,dir).multiply(this.bend.setFromAxisAngle(up,roll))
    this.contact.set(0,-.06,0)
    if(seal>0){
      // A nonuniform torso scale changes the normal differently from the
      // tangent. Re-orthogonalize in chest space before bending the arm.
      this.half.makeRotationFromQuaternion(leaf).premultiply(this.map)
      this.vertical.set(0,1,0).transformDirection(this.half)
      this.normal.set(0,0,1).applyMatrix3(this.support.getNormalMatrix(this.half)).normalize()
      this.right.crossVectors(this.vertical,this.normal).normalize()
      this.half.makeBasis(this.right,this.vertical,this.normal)
      this.leafPose.setFromRotationMatrix(this.half).multiply(grips[s<0?0:1])
      this.wrist.slerp(this.leafPose,seal)
      // Pin the inside of the thumb web to the leaf edge, not the wrist.
      this.contact.set(-s*.01847020*seal,-.06-.01101833*seal,-.00607038*seal)
      curl=lerp(curl,.22597405,seal)
    }
    end.sub(this.contact.applyQuaternion(this.wrist))
    const l=-elbow.position.y,r=-hand.position.y,d=clamp(end.length(),.095,l+r-.00002)
    const k=(d*d+l*l-r*r)/(2*d)
    aim.copy(end).normalize()
    const pole=this.lateral.set((.236+.325*grasp)*s,-.883+.214*grasp,.258+.156*grasp)
    pole.addScaledVector(aim,-pole.dot(aim)).normalize()
    const arc=sqrt(max(0,l*l-k*k))
    // If a reach would fold the wrist backwards, let the elbow open
    // towards the free side of the hand without changing the contact.
    if(seal>0){
      dir.copy(down).applyQuaternion(this.wrist)
      const forward=dir.dot(aim),bend=((d-k)*forward-arc*pole.dot(dir))/r
      if(bend<.295){
        dir.addScaledVector(aim,-forward)
        pole.addScaledVector(dir,-min(.67,1.7*seal*(.295-bend))).normalize()
      }
    }
    const hinge=this.elbow.copy(aim).multiplyScalar(k).addScaledVector(pole,arc)
    const fore=this.end.copy(aim).multiplyScalar(d).sub(hinge).normalize()
    arm.quaternion.setFromUnitVectors(down,hinge.normalize())
    const q=this.turn.setFromUnitVectors(down,fore)
    elbow.quaternion.copy(arm.quaternion).invert().multiply(q)
    hand.quaternion.copy(q).invert().multiply(this.wrist)
    fingers.rotation.z=-s*curl
  }
}

export class VisitorRig{
  readonly frame=new T.Group()
  readonly hem:WardHem
  readonly look=V()
  readonly hands=[V(),V()]
  readonly hold=[0,0]
  readonly offset:number
  private readonly route=new Map<HouseholdStep,Yardstick>()
  private ik=new GestureIK()
  private pole=V()
  private goal=V()
  private knee=V()
  private shin=V()
  private ankle=new T.Quaternion()
  height=0
  seated=0
  stride=0
  yaw=0
  get position(){return this.frame.position}
  constructor(readonly stage:WardHouseholdBlocking,readonly id:WardRole,readonly actor:CharacterSculptor){
    this.frame.name='花厅 · '+id
    this.hem=new WardHem(id,actor.root.scale.y*(1+actor.params.build*.121))
    this.frame.add(this.hem.mesh)
    this.offset=({li:.08,liu:1.88,wang:3.43,yan:.0,caihuan:.64})[id]
    for(const cue of householdCues)if(cue.seconds>0&&
        ['enter','seats','shut','warning','leaving','readWang'].includes(cue.step)){
      const path=(p:number)=>visitorPlace(this.stage,id,cue.step,p)
      this.route.set(cue.step,new Yardstick(path,cue.seconds))
    }
  }
  /** A transform in the stage, in metres: +Z points out of the robe. */
  local(out:T.Vector3,x:number,y:number,z:number,angle=this.yaw){
    return out.set(x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)).add(this.frame.position)
  }
  place(step:HouseholdStep,p:number,t:number){
    const {id,actor}=this
    const mark=visitorPlace(this.stage,id,step,p)
    this.frame.visible=mark.visible
    if(!mark.visible)return
    const {spot,seated}=mark
    const k=actor.root.scale.y
    this.seated=seated
    this.frame.position.set(spot.x,0,spot.z)
    const move=this.route.get(step)?.sample(p,1.035*k)
    const travel=smooth(move?.speed??0,.05,1.12)*(1-seated)
    this.yaw=spot.yaw-PI
    if(step==='seats'&&id!=='yan'&&id!=='caihuan'){
      const from=this.stage.pose(id,'seats',0).spot,to=this.stage.pose(id,'seats',1).spot
      const face=atan2(to.x-from.x,to.z-from.z)
      if(id==='wang'){
        // Approach from the rear, let the body follow the eastern arc,
        // then set the shoulders toward the readers before lowering.
        const arc=move&&p>.194&&p<.637?move.heading:face
        this.yaw=turn(turn(from.yaw-PI,arc,smooth(p,.20,.419)),to.yaw-PI,smooth(p,.49,.635))
      }else this.yaw=turn(turn(from.yaw-PI,face,smooth(p,.02,.252)),to.yaw-PI,smooth(p,.373,.651))
    }else if(step==='enter'&&move&&id!=='yan'){
      const m=this.stage.pose(id,'enter',1).spot
      const begin=atan2(m.x,-m.z-1.58),straight=PI
      const tight=id==='caihuan'
      const u=(p-.135-.174*({li:0,liu:1,wang:2,caihuan:3})[id])/.342
      this.yaw=turn(turn(straight,PI-begin,tight?smooth(u,.274,.656):smooth(u,.405,.57)),m.yaw-PI,smooth(u,.659,.986))
      if(tight)this.yaw=turn(this.yaw,m.yaw-PI,smooth(u,.68,.9))
    }
    this.frame.rotation.y=this.yaw
    const gait=((move?.phase??0)+this.offset*.308)%1
    this.stride=sin(gait*2*PI)*travel
    const hip=k*(.945-.051*travel+.008*travel*cos(gait*4*PI))
    this.height=lerp(hip,.534,seated)
    const body=actor.parts
    actor.root.position.set(0,this.height-k*body.body.position.y,0)
    actor.root.rotation.set(0,0,0)
    body.body.rotation.set(0,0,.012*this.stride)
    const lateral=difference(this.yaw,move?.heading??this.yaw)
    for(const leg of body.legs){
      const cycle=(gait+(leg.s<0?.5:0))%1
      // World-locked support: derivative of offset is -1 throughout
      // stance. The return rises only during the second half of a step.
      const push=cycle<.5?0:smooth(cycle,.5,1)
      const toe=(.25-cycle+push)*1.035*travel*(step==='seats'&&id==='yan'?1-smooth(p,.375,.47):1)
      const lift=cycle<=.5?0:.079*travel*sin(2*PI*(cycle-.5))**2
      const target=this.goal.set(-toe*sin(lateral)+leg.s*.012,
        .067+lift-this.height/k,-toe*cos(lateral)-seated*.454)
      const d=clamp(target.length(),.07,.88098)
      const axis=target.normalize(),q=(d*d+.448**2-.433**2)/(2*d)
      const pole=this.pole.set(.037*leg.s,0,-1)
      pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      const top=this.knee.copy(axis).multiplyScalar(q).addScaledVector(pole,sqrt(max(0,.448**2-q*q)))
      const low=this.shin.copy(axis).multiplyScalar(d).sub(top).normalize()
      leg.leg.quaternion.setFromUnitVectors(down,top.normalize())
      this.ankle.setFromUnitVectors(down,low)
      leg.knee.quaternion.copy(leg.leg.quaternion).invert().multiply(this.ankle)
      leg.foot.quaternion.copy(this.ankle).invert()
    }
    this.hem.update(this.height,seated,this.stride,travel)
    const speak=(id==='li'&&step==='bowLi')||(id==='yan'&&(step==='dismiss'||step==='warning'))||
      (id==='liu'&&step==='daze')||(id==='caihuan'&&step==='atDoor')
    const severe=id==='wang'&&step==='lookPast'||id==='liu'&&step==='readWang'
    actor.setExpression(speak?'speak':severe?'tense':seated>.8?'listen':'rest',step)
    actor.animateDetail(t+this.offset,.034+.074*travel,1)
    this.hold.fill(0)
  }
  poseFaces(t:number,target:number,offer:number,read:number,tilt:number,step:HouseholdStep){
    const {actor,id}=this,rig=actor.parts
    // Once the subject passes behind the shoulders, glance down instead
    // of whipping from one neck limit to the other across the PI seam.
    const delta=difference(this.yaw,target)
    const a=delta*(1-smooth(Math.abs(delta),1.64,PI))
    const bend=.18*sin(PI*this.seated)+(step==='readLiu'?.33:.173)*offer
    const chest=clamp(a,-1.36,1.36)*(.28+(step==='readLiu'?.04:.52)*offer)
    const head=clamp(a-chest,-.77,.77)
    const angle=t+this.offset
    rig.chest.rotation.x+=-.043*read-bend+.011*cos(angle*1.7)
    rig.chest.rotation.y=chest+.033*this.stride
    rig.chest.rotation.z+=.021*tilt
    rig.head.rotation.x+=-.381*read-.081*offer-.092*tilt
    rig.head.rotation.y+=head
    rig.head.rotation.z+=.018*tilt+(id==='liu'?.032:0)
    rig.head.updateMatrix();actor.skin.uniforms.nape.value.setFromMatrix4(rig.head.matrix).invert()
    const calm=id==='li'?.23:id==='liu'?.47:id==='caihuan'?.17:.014
    actor.skin.uniforms.smile.value=calm*(1-read)*(step==='dismiss'||step==='readWang'||step==='warning'?.039:1)
    actor.setEyeLead(-.134*clamp(a,-1,1),-.173*read-.09*tilt)
  }
  reach(leaves:T.Quaternion[]){
    this.ik.bind(this.frame.parent as T.Group,this.actor)
    for(const [i,arm] of this.actor.parts.arms.entries()){
      const h=this.hold[i]
      this.ik.reach(arm,this.hands[i],h,arm.s*(.63*h-.223),.414-.242*h,leaves[i],smooth(h,.32,.882))
    }
  }
}
