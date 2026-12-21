import { MathUtils, Quaternion, Vector3, type Bone } from 'three'
import type { CharacterSculptor } from './CharacterSculptor'
import type { Footwork } from './Footwork'

type IK = (root:Bone,mid:Bone,target:Vector3,pole:Vector3,a:number,b:number)=>void
const down=new Vector3(0,-1,0)
const inverse=new Quaternion(),toeOff=new Vector3()

// Save the original hand / foot and endpoint orientation, not a proxy on the
// actor root. A little hip motion must not move a planted boot or a hand prop.
class Endpoint {
  point=new Vector3()
  private pole=new Vector3()
  private frame=new Quaternion()
  private goal=new Vector3()
  constructor(private first:Bone,private second:Bone,private end:Bone,private a:number,private b:number){}
  capture(){
    this.frame.copy(this.first.quaternion).multiply(this.second.quaternion)
    this.pole.copy(down).applyQuaternion(this.first.quaternion)
    this.point.copy(down).applyQuaternion(this.frame).multiplyScalar(this.b).addScaledVector(this.pole,this.a)
    this.pole.addScaledVector(this.point,-this.pole.dot(this.point)/Math.max(1e-8,this.point.lengthSq()))
    this.frame.multiply(this.end.quaternion)
  }
  private relative(offset:Vector3){
    const p=this.first.parent!
    return this.goal.copy(offset).applyQuaternion(inverse.copy(p.quaternion).invert()).divide(p.scale).negate().add(this.point)
  }
  // Closest feasible pelvis correction in this limb's local frame. Do not
  // lengthen a bone, translate the capsule, or shift the foot anchor.
  bound(offset:Vector3){
    const delta=this.relative(offset),span=this.a+this.b-.0006
    if(delta.lengthSq()<=span*span)return
    const p=this.first.parent!
    offset.copy(this.point).sub(delta.setLength(span)).multiply(p.scale).applyQuaternion(p.quaternion)
  }
  apply(offset:Vector3,solve:IK){
    solve(this.first,this.second,this.relative(offset),this.pole,this.a,this.b)
    this.end.quaternion.copy(this.first.quaternion).multiply(this.second.quaternion).invert().multiply(this.frame)
  }
}

// The last support in a quick turn can use up the leg's remaining reach in
// two ticks. Load the knee over the approach, then let the pelvis follow the
// trailing ankle slightly. The nominal gait and its anchors stay untouched.
export class TurnWeight {
  private limbs:Endpoint[]
  private offset=new Vector3()
  private load=0
  private side=new Vector3()
  private remaining=0
  private overshoot=[0,0]
  private reach=[0,0]
  readonly nominal=new Vector3()
  constructor(private actor:CharacterSculptor){
    const {arms,legs}=actor.parts
    this.limbs=[
      ...legs.map(({leg,knee,foot})=>new Endpoint(leg,knee,foot,.448,.433)),
      ...arms.map(({arm,elbow,hand})=>new Endpoint(arm,elbow,hand,.320,.305))
    ]
  }
  reset(){this.load=this.remaining=0;this.side.setScalar(0);this.overshoot.fill(0);this.reach.fill(0)}
  update(dt:number,gait:Footwork,release:boolean,clear:boolean,solve:IK){
    const {body,waist,legs}=this.actor.parts
    this.nominal.copy(body.position)
    if(clear){if(this.remaining>0)this.reset();return}
    if(release&&Math.abs(gait.turn)>.08&&gait.travelSpeed>.4)this.remaining=.38
    else this.remaining-=dt
    if(this.remaining<=0){this.reset();return}
    const fall=Math.exp(-dt*11),previous=this.load
    this.load*=fall;this.side.multiplyScalar(fall)
    for(const limb of this.limbs)limb.capture()
    for(let j=0;j<2;j++){
      const f=gait.feet[j],end=this.limbs[j].point
      if(!f.bearing){
        this.reach[j]=0
        // Swing toes and heels can dip just below the support plane during
        // roll-off. Correct only the negative part, never the planted boot.
        const s=Math.sin(f.toe)
        const clearance=.067*(Math.cos(f.toe)-1)+Math.max(-.184*s,.09*s)
        end.y=Math.max(end.y,f.goal.y-f.lifted+clearance)
        continue
      }
      this.overshoot[j]=MathUtils.smoothstep(end.distanceTo(f.goal),.024,.078)
      end.copy(f.goal)
      if(!release)continue
      const reach=Math.hypot(end.x,end.z),last=this.reach[j]
      this.reach[j]=reach
      // A foot can land wide on either side of a turn. Load only when
      // separating from that contact, never on the touchdown itself.
      if(reach<.2||!last||reach<last)continue
      // When a wide starting stance is already folding into the first
      // stride, keep its natural knee bend. Ramp the extra compression
      // only as this rig builds running speed; hard reach is still solved.
      const running=MathUtils.smoothstep(gait.travelSpeed/this.actor.root.scale.y,4.0,5.8)
      const allowance=running*Math.min(2.2*dt,.34*(reach-last)+.15*dt)
      const demand=.130*MathUtils.smoothstep(reach,.20,.83)
      this.load=Math.max(this.load,Math.min(demand,previous+allowance))
      const height=end.y+this.load-gait.reachDrop
      const span=Math.sqrt(Math.max(.08,.873**2-height*height))
      const slide=Math.max(reach-span,.151*MathUtils.smoothstep(reach,.425,.855))
      if(slide>this.side.length()){
        this.side.copy(end).setY(0).setLength(slide).multiply(waist.scale).applyQuaternion(waist.quaternion)
      }
    }
    const delta=this.offset.copy(this.side).setY(gait.reachDrop-this.load)
    for(let k=0;k<3;k++){
      for(let i=3;i>=0;--i)this.limbs[i].bound(delta)
    }
    // When a short stride used to exceed the rig's reach, the uncorrected
    // next swing would already be a handspan away. Let just those toes roll
    // off their fixed point; do not pull the pelvis or a gripping hand along.
    for(let j=0;j<2;j++){
      const f=gait.feet[j]
      if(!this.overshoot[j]||f.bearing||f.released>=1)continue
      const end=this.limbs[j].point
      const v=waist.worldToLocal(toeOff.copy(f.anchor)).sub(legs[j].leg.position).sub(end)
      end.addScaledVector(v.setY(0).clampLength(0,.096),this.overshoot[j]*(1-MathUtils.smoothstep(f.released,0,1)))
    }
    for(const limb of this.limbs)limb.apply(delta,solve)
    body.position.add(delta.applyQuaternion(body.quaternion))
  }
}
