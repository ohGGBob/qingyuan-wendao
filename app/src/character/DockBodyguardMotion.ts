import {MathUtils,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

// Original pantomime for a broad, unarmed companion. This track only poses
// bones: the caller owns blocking, camera, effects, NPCs and all story flags.
export const DOCK_BODYGUARD_TIMING={
  brace:{anticipation:0,contact:.31,recovery:.48,duration:.86},
  wheel:{anticipation:0,contact:.55,recovery:.78,duration:1.25}
} as const
export type DockBodyguardMove=keyof typeof DOCK_BODYGUARD_TIMING
export type DockBodyguardEvent={
  move:DockBodyguardMove
  kind:'anticipation'|'contact'|'recovery'
  time:number
  position:Vector3
  direction:Vector3
}
type Floor=(x:number,z:number,fromY:number)=>number
const {sin,cos,PI,sqrt,max,min}=Math
const {clamp,lerp,smoothstep}=MathUtils
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
const pulse=(t:number,a:number,b:number,c:number,d:number)=>smoothstep(t,a,b)*(1-smoothstep(t,c,d))
const marks=['anticipation','contact','recovery'] as const
const V=()=>new Vector3()

/** Pause locomotion while active. Call after positioning the root (forward
 * is local +Z); on completion/cancel its entry pose is restored exactly.
 * Update and drain also work on coarse frames crossing several cues. */
export class DockBodyguardMotion{
  private clip:DockBodyguardMove|null=null
  private age=0
  private events:DockBodyguardEvent[]=[]
  private readonly bones:{node:Object3D;q:Quaternion}[]=[]
  private readonly body0=V()
  private readonly feet=[V(),V()]
  private readonly soles=[V(),V()]
  private readonly aim=V()
  private readonly pole=V()
  private readonly plane=V()
  private readonly axis=V()
  private readonly joint=V()
  private readonly q=new Quaternion()
  constructor(readonly actor:CharacterSculptor,private readonly floor?:Floor){
    const {body,waist,chest,head,neck,pony,arms,legs}=actor.parts
    for(const node of [body,waist,chest,head,neck,pony,
      ...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers]),
      ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan])]){
      this.bones.push({node,q:new Quaternion()})
    }
  }
  get active(){return this.clip!==null}
  get move(){return this.clip}
  get elapsed(){return this.age}
  get duration(){return this.clip?DOCK_BODYGUARD_TIMING[this.clip].duration:0}
  drainEvents(){return this.events.splice(0)}
  start(move:DockBodyguardMove){
    if(this.clip||!Object.hasOwn(DOCK_BODYGUARD_TIMING,move))return false
    const {base,body,legs}=this.actor.parts
    // Distant extras dress lazily. Establish the full rig before sampling.
    if(!base.visible){
      this.actor.animateDetail(0,.06,0)
      if(body.position.y===.939)body.position.y=.949
    }
    this.body0.copy(body.position)
    for(const b of this.bones)b.q.copy(b.node.quaternion)
    for(const [i,{foot}] of legs.entries())base.worldToLocal(foot.getWorldPosition(this.feet[i]))
    this.clip=move;this.age=0
    this.emit(move,'anticipation')
    return true
  }
  cancel(){
    if(this.clip)this.restore()
    this.events.length=0
  }
  private restore(){
    for(const b of this.bones)b.node.quaternion.copy(b.q)
    this.actor.parts.body.position.copy(this.body0)
    this.nape()
    this.clip=null
  }
  private nape(){
    const head=this.actor.parts.head
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  private emit(move:DockBodyguardMove,kind:DockBodyguardEvent['kind']){
    const {arms,legs}=this.actor.parts
    const position=move==='brace'?arms[1].hand.localToWorld(new Vector3(-.031,-.073,0)):
      legs[1].foot.localToWorld(new Vector3(0,-.052,-.157))
    this.events.push({move,kind,time:DOCK_BODYGUARD_TIMING[move][kind],
      position,direction:this.actor.root.getWorldDirection(V())})
  }
  update(dt:number,time:number){
    const move=this.clip
    if(!move||!Number.isFinite(dt)||dt<=0)return
    const timing=DOCK_BODYGUARD_TIMING[move],previous=this.age
    this.age=min(timing.duration,previous+dt)
    const clock=Number.isFinite(time)?time:this.age
    this.actor.animateDetail(clock,.113,0)
    let sampled=-1
    // Sample the real animated contact even when a long frame steps past it.
    for(const k of marks){
      const t=timing[k]
      if(previous<t&&t<=this.age+1e-10){
        this.age=max(this.age,t)
        this.pose(move,t);sampled=t;this.emit(move,k)
      }
    }
    if(this.age>=timing.duration-1e-10){this.age=timing.duration;this.restore()}
    else if(sampled!==this.age)this.pose(move,this.age)
  }
  // The bend plane tracks the gesture, independent of camera orientation.
  private chain(first:Object3D,second:Object3D,a:number,b:number){
    const {axis,plane,joint,q,aim,pole}=this
    const d=clamp(aim.length(),Math.abs(a-b)+.0001,a+b-.00025)
    axis.copy(aim).normalize()
    if(axis.lengthSq()<.001)axis.copy(down)
    plane.copy(pole).addScaledVector(axis,-axis.dot(pole))
    if(plane.lengthSq()<.000001)plane.set(1,0,0).cross(axis)
    const along=(a*a-b*b+d*d)/(2*d)
    joint.copy(axis).multiplyScalar(along).addScaledVector(plane.normalize(),sqrt(max(0,a*a-along*along)))
    plane.copy(axis).multiplyScalar(d).sub(joint).normalize()
    first.quaternion.setFromUnitVectors(down,joint.normalize())
    second.quaternion.setFromUnitVectors(down,plane).premultiply(q.copy(first.quaternion).invert())
  }
  private pose(move:DockBodyguardMove,t:number){
    const {body,waist,chest,neck,head,arms,legs,pony,base}=this.actor.parts
    const wheel=move==='wheel'
    const blend=wheel?pulse(t,0,.175,.956,1.25):pulse(t,0,.138,.609,.86)
    const gather=wheel?pulse(t,.014,.198,.205,.435):pulse(t,.012,.162,.173,.302)
    const reach=wheel?pulse(t,.362,.55,.579,.778):pulse(t,.17,.31,.354,.535)
    const follow=wheel?pulse(t,.557,.74,.776,1.008):pulse(t,.333,.446,.487,.706)
    const load=wheel?pulse(t,.733,.873,.881,1.091):pulse(t,.242,.331,.379,.532)
    const lift=wheel?pulse(t,.132,.345,.682,.907):0
    const spin=wheel?-PI*(1.5*smoothstep(t,.179,.555)+.5*smoothstep(t,.564,.889)):0
    const striding=wheel?0:pulse(t,.068,.246,.49,.727)
    const stepUp=wheel?0:.109*pulse(t,.068,.141,.166,.246)+.073*pulse(t,.49,.581,.612,.727)
    const hipX=wheel?this.feet[0].x+.116*cos(spin)-.058*reach:-.067*striding
    const hipZ=wheel?this.feet[0].z-.116*sin(spin)-.095*lift:-.154*striding-.091*reach+.063*gather
    const hipY=.897-.108*gather-.117*load-.036*follow-.019*lift
    body.position.set(hipX,hipY,hipZ).lerp(this.body0,1-blend)
    body.rotation.set(0,spin,0)
    waist.rotation.set(0,wheel?0:-.169*gather+.177*reach+.106*follow,0)
    chest.rotation.set(-.037-.183*gather-(wheel?.102:.298)*reach-.073*follow,
      wheel?.4*gather-.392*lift+.378*follow:-.524*gather+.4*reach+.633*follow,
      wheel?.148*gather+.404*reach-.216*follow:.072*gather-.163*reach-.111*follow,'YXZ')
    // The gaze finds the partner before the robe catches up. Distribute the
    // turn across the neck and head rather than aiming at the fixed camera.
    const glance=wheel?pulse(t,.339,.528,.604,.795):0
    neck.rotation.set(-.38*chest.rotation.x-.244*glance,-.35*chest.rotation.y-.472*glance,-.36*chest.rotation.z)
    head.rotation.set(-.46*chest.rotation.x-.387*glance,-.53*chest.rotation.y-.729*glance-(wheel?.427*lift:0),-.29*chest.rotation.z)
    head.rotateX(-.214*glance)
    pony.rotation.set(-.092-.24*gather-.346*follow,.33*reach,.42*lift-.231*follow)
    // Plan ankle positions in the unmoving base frame. A pivot is not a
    // translation: the supported ankle stays fixed under the turning robe.
    const feet=this.soles
    for(const [i,{s}] of legs.entries()){
      const start=this.feet[i],v=feet[i].copy(start)
      if(!wheel&&s<0){v.x-=.103*striding;v.z-=.406*striding}
      if(wheel&&s>0){
        const x=.321+.501*reach,z=-.169+.324*reach+.067*follow
        v.x=lerp(start.x,body.position.x+x*cos(spin)+z*sin(spin),lift)
        v.z=lerp(start.z,body.position.z-x*sin(spin)+z*cos(spin),lift)
      }
      const f=base.localToWorld(this.aim.copy(v).setY(0))
      const height=this.floor?.(f.x,f.z,f.y+.32)
      if(height!==undefined&&Number.isFinite(height))f.y=height
      const road=base.worldToLocal(f).y
      const rise=s<0?stepUp:wheel?.393*lift+.445*reach:0
      v.y=road+.0675+rise
      // Keep each planted leg within its exact reach even on a low board.
      if(rise<.05){
        const {leg,knee,foot}=legs[i]
        const local=waist.worldToLocal(base.localToWorld(this.aim.copy(v))).sub(leg.position)
        const r=-knee.position.y-foot.position.y-.0004
        body.position.y=min(body.position.y,v.y+sqrt(max(.045,r*r-local.x*local.x-local.z*local.z)))
      }
    }
    for(const [i,{s,leg,knee,foot,fan}] of legs.entries()){
      waist.worldToLocal(base.localToWorld(this.aim.copy(feet[i]))).sub(leg.position)
      this.pole.set(s*(.18+.27*lift),-.019,-1)
      this.chain(leg,knee,-knee.position.y,-foot.position.y)
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      foot.rotateY(-waist.rotation.y-.109*s+(wheel&&s>0?-1.465*reach:0))
      if(wheel&&s>0)foot.rotateX(-.348*lift+.371*reach)
      fan.rotation.set(-.114-.274*lift-.284*reach+.044*s*follow,.063*s+.28*lift,s*(.176+.456*lift+.185*striding))
    }
    for(const {s,arm,elbow,hand,fingers} of arms){
      const a=this.aim
      if(wheel){
        a.set(s*(.118+.272*lift-.177*reach),-.496+.306*gather+.349*lift,
          -.149-.145*gather+s*(.102*lift+.085*reach))
      }else if(s>0){
        a.set(.133-.093*gather-.031*reach-.301*follow,
          -.482+.175*gather+.479*reach+.183*follow,
          -.16+.05*gather-.416*reach-.174*follow)
      }else{
        a.set(-.089+.327*gather-.224*reach,-.448+.263*gather+.208*reach,
          -.216-.188*gather+.257*reach-.153*follow)
      }
      this.pole.set(s*.618,-.275,.855)
      this.chain(arm,elbow,-elbow.position.y,-hand.position.y)
      hand.rotation.set(-.077-.212*reach,-s*.132,-s*.087)
      fingers.rotation.z=-s*(.172+.477*gather+.649*reach+.351*lift)
    }
    if(blend<1)for(const b of this.bones){
      // Feet have already been solved against the floor. Blending them a
      // second time would drag the planted sole through it.
      if(b.node===body||b.node===waist||legs.some(l=>l.leg===b.node||l.knee===b.node||l.foot===b.node))continue
      b.node.quaternion.slerp(b.q,1-blend)
    }
    this.nape()
  }
}
