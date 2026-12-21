import {Euler,MathUtils,Matrix3,Matrix4,Mesh,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom'
import {audienceDurations,type AudienceStep} from '../story/WardAudienceRules'

export type WardTokenStage=keyof typeof audienceDurations
type Marks=Pick<WardAudienceRoom['markers'],'pierce'|'knock'|'ringPair'|'letter'>
type Arm=CharacterSculptor['parts']['arms'][number]
type Saved={bone:Object3D;q:Quaternion;order:Euler['order']}
const {sin,cos,abs,min,max,atan2,asin,PI,sqrt}=Math
const {lerp:mix,clamp,smootherstep:ease}=MathUtils
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1),down=V(0,-1),X=V(1),Z=V(0,0,1)
const out=V(0,0,-1),reachBasis=new Quaternion().setFromAxisAngle(X,PI/2)
const band=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)*(1-ease(t,c,d))
const knuckle=V(0,-.083,-.023),ringPad=V(-.009,-.131,-.016)
const palm=[V(.0194,-.049,.0138),V(-.0194,-.049,.0138)]
const letterAngle=.08
const handAxis=V(cos(letterAngle),0,-sin(letterAngle))
const readyRing=.12

/** A motion layer, not an interaction clock. Pass elapsed seconds since
 * the ready pose. The returned point is the actual ring socket, knuckle or
 * centre of the supported letter in world space. Copy it before the next
 * sample. Update before cloth, afterCloth after cloth, cancel on any cut.
 * No root displacement, item duplication, sound or narrative decisions. */
export class WardTokenMotion{
  private playing?:WardTokenStage
  private rest:Saved[]=[]
  private flags:boolean[]=[]
  private readonly right:Arm
  private readonly left:Arm
  private readonly center=V()
  private readonly forward=V()
  private readonly side=V()
  private readonly shoulder=V()
  private readonly goal=V()
  private readonly contact=V()
  private readonly r=V()
  private readonly u=V()
  private readonly z=V()
  private readonly ikAxis=V()
  private readonly ikPole=V()
  private readonly ikElbow=V()
  private readonly fore=V()
  private readonly q=new Quaternion()
  private readonly tmp=new Quaternion()
  private readonly orientation=new Quaternion()
  private readonly mount=new Quaternion()
  private readonly rotation=new Euler()
  private readonly basis=new Matrix4()
  private readonly transpose=new Matrix3()
  private readonly inverse=new Matrix4()
  private depth=0
  private pitch=0
  private lookX=0
  private lookY=0
  constructor(readonly actor:CharacterSculptor,private readonly marks:Marks){
    const {body,chest,head,neck,pony,arms}=actor.parts
    this.right=arms.find(a=>a.s>0)!
    this.left=arms.find(a=>a.s<0)!
    for(const bone of [actor.root,body,chest,head,neck,pony,...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])]){
      this.rest.push({bone,q:new Quaternion(),order:bone.rotation.order})
    }
  }
  get active(){return !!this.playing}
  get phase(){return this.playing}
  private restore(){
    for(const s of this.rest){s.bone.rotation.order=s.order;s.bone.quaternion.copy(s.q)}
  }
  cancel(){
    if(!this.playing)return
    this.restore()
    const {sword,hilt,sky,head}=this.actor.parts
    sword.visible=this.flags[0];hilt.visible=this.flags[1];sky.visible=this.flags[2]
    this.lookX=this.lookY=0
    this.actor.setEyeLead(0,0)
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
    this.actor.root.updateMatrixWorld(true)
    this.playing=undefined
  }
  private begin(step:WardTokenStage){
    this.cancel()
    const {base,sword,hilt,sky}=this.actor.parts
    if(!base.visible)this.actor.animateDetail(0,0,0)
    this.flags.splice(0,3,sword.visible,hilt.visible,sky.visible)
    for(const s of this.rest){s.order=s.bone.rotation.order;s.q.copy(s.bone.quaternion)}
    this.playing=step
    const at=step==='answering'?this.marks.knock:step==='ring-travel'?this.marks.pierce:
      step==='handover'?this.marks.letter:this.marks.ringPair
    const f=this.forward.copy(at).sub(this.actor.root.position)
    f.y=0
    this.depth=f.length()
    let a=atan2(f.x,-f.z)
    // Stand just left of the knock point, so the right shoulder, not the
    // nose, faces it. Recompute from the actual footprint and shoulder span.
    if(step==='answering'){
      const span=this.right.arm.position.x*this.actor.parts.chest.scale.x*this.actor.root.scale.x
      // Near the panel keep both shoulders behind the writing hand;
      // the most oblique footprints cannot use the centre's yaw.
      const front=this.actor.root.position.z-this.marks.knock.z
      a-=asin(clamp(span/max(this.depth,.01),-.74,.74))*ease(front,.512,.692)
      a=min(a+.236*(1-ease(front,.396,.621)),.474)
    }else if(step==='ring-travel'){
      const limit=clamp((this.actor.root.position.z-this.marks.pierce.z-.214)*1.38,0,.414)
      a=clamp(a,-.59*limit,limit)
    }
    this.forward.set(sin(a),0,-cos(a))
    this.side.set(cos(a),0,sin(a))
    this.face()
    this.pitch=step==='answering'||step==='handover'?this.fit(step):0
  }
  private face(){
    const {sword,sky,hilt}=this.actor.parts
    this.actor.root.rotation.set(0,atan2(this.forward.x,this.forward.z),0)
    sword.visible=sky.visible=false;hilt.visible=true
  }
  update(step:AudienceStep,seconds:number):Vector3|null{
    if(step!=='ring-travel'&&step!=='answering'&&step!=='compare-rings'&&step!=='handover'){
      this.cancel();return null
    }
    if(this.playing!==step)this.begin(step)
    this.restore();this.face()
    const t=clamp(Number.isFinite(seconds)?seconds:0,0,audienceDurations[step])
    if(step==='ring-travel')this.signal(t)
    else if(step==='answering')this.knock(t)
    else if(step==='compare-rings')this.bow(t)
    else this.offer(t)
    return this.center
  }
  afterCloth(){
    if(!this.playing)return
    this.actor.setEyeLead(this.lookX,this.lookY)
    if(this.playing!=='answering'&&this.playing!=='ring-travel')return
    const wall=this.playing==='answering'?this.marks.knock.z:this.marks.pierce.z
    // The secondary silk sheet can overshoot a hard stop. Project
    // only its rendered vertices along the world wall normal; leave
    // ClothSim's integration history and the weighted sleeve untouched.
    for(const item of this.actor.parts.base.children){
      if(!(item instanceof Mesh)||!item.name.endsWith('sleeve'))continue
      item.updateWorldMatrix(true,false)
      const attr=item.geometry.getAttribute('position')
      const e=item.matrixWorld.elements
      const scale=e[2]*e[2]+e[6]*e[6]+e[10]*e[10]
      if(scale<1e-10)continue
      let changed=false
      for(let i=0;i<attr.count;i++){
        const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
        const gap=e[2]*x+e[6]*y+e[10]*z+e[14]-wall
        if(gap<.016){
          const push=(.016-gap)/scale
          attr.setXYZ(i,x+e[2]*push,y+e[6]*push,z+e[10]*push)
          changed=true
        }
      }
      if(changed){attr.needsUpdate=true;item.geometry.computeVertexNormals()}
    }
  }
  private spine(pitch:number,twist:number,roll:number,look:number,gazeX:number,gazeY:number){
    const {chest,neck,head,pony}=this.actor.parts
    chest.rotation.set(-pitch,twist,roll,'YXZ')
    neck.rotation.set(.39*pitch+.31*look,-.44*twist+.18*gazeX,-.44*roll,'YXZ')
    head.rotation.set(.47*pitch+.69*look,-.38*twist+.29*gazeX,-.34*roll,'YXZ')
    pony.rotation.set(-.075-.35*look-.071*pitch,.078*twist,-.26*roll)
    this.lookX=gazeX;this.lookY=gazeY
  }
  // A shoulder-space two-link solve maintains both bone lengths. The plane
  // of the wrist is constructed in the chest metric, not just its rotation:
  // avatar shoulder/build sliders introduce non-uniform scale.
  private plane(door:boolean){
    const {chest}=this.actor.parts
    chest.updateWorldMatrix(true,false)
    this.inverse.copy(chest.matrixWorld).invert()
    this.transpose.setFromMatrix4(chest.matrixWorld).transpose()
    if(door){
      this.z.copy(Z).applyMatrix3(this.transpose).normalize()
      this.u.copy(up).transformDirection(this.inverse)
      this.r.crossVectors(this.u,this.z).normalize()
    }else{
      this.u.copy(up).applyMatrix3(this.transpose).normalize()
      this.r.copy(handAxis).transformDirection(this.inverse)
      this.z.crossVectors(this.r,this.u).normalize()
    }
    this.mount.setFromRotationMatrix(this.basis.makeBasis(this.r,this.u,this.z))
  }
  private wrist(a:Arm,target:Vector3,socket:Vector3,orientation:Quaternion){
    this.shoulder.copy(target).applyMatrix4(this.inverse).sub(a.arm.position)
      .sub(this.contact.copy(socket).applyQuaternion(orientation))
    return this.shoulder.length()
  }
  private palmGoal(a:Arm,letter:Vector3,part:number){
    const s=a.s,offset=palm[s>0?1:0]
    this.goal.copy(letter).addScaledVector(handAxis,s*(.038+part*.081))
    this.goal.y-=.0045
    this.orientation.copy(this.mount)
      .multiply(this.q.setFromAxisAngle(Z,-s*(PI*.5+.316+.22*part)))
      .multiply(this.q.setFromAxisAngle(X,PI*.5-.225*part))
    return this.wrist(a,this.goal,offset,this.orientation)
  }
  /** Lean from the hips only as far as this avatar needs to reach.
   * The smallest viable tilt leaves elbow slack for the rebound. */
  private fit(step:'answering'|'handover'){
    const knock=step==='answering'
    const {chest}=this.actor.parts
    const reach=-this.right.elbow.position.y-this.right.hand.position.y
    const need=(p:number)=>{
      chest.rotation.set(-p,knock?.15:0,0,'YXZ')
      this.plane(knock)
      if(knock){
        this.orientation.copy(this.mount).multiply(this.q.setFromAxisAngle(X,PI*.5))
        return this.wrist(this.right,this.marks.knock,knuckle,this.orientation)
      }
      return max(this.palmGoal(this.left,this.marks.letter,0),this.palmGoal(this.right,this.marks.letter,0))
    }
    // Near the door, ease back from the hips to avoid pinching the
    // elbow between the chest and the wood on a short, broad avatar.
    const clearance=knock?this.actor.root.position.z-this.marks.knock.z:0
    let lo=knock?.048-.218*ease(.69-clearance,0,.264):.188,hi=knock?.76:1.04
    if(need(lo)<reach-.022)return lo
    for(let i=0;i<10;i++){
      const p=(lo+hi)*.5
      if(need(p)>reach-.022)lo=p
      else hi=p
    }
    return hi
  }
  private bend(a:Arm,poleX:number,poleY:number,poleZ:number,curl:number,weight=1,retract=-1){
    if(weight<=0)return
    const {arm,elbow,hand,fingers}=a
    const upper=-elbow.position.y,lower=-hand.position.y
    const d=clamp(this.shoulder.length(),abs(upper-lower)+.001,upper+lower-.0001)
    const axis=this.ikAxis.copy(this.shoulder).normalize()
    if(!axis.lengthSq())axis.copy(down)
    const pole=this.ikPole.set(poleX,poleY,poleZ)
    pole.addScaledVector(axis,-pole.dot(axis))
    if(pole.lengthSq()<.000001)pole.copy(Z).cross(axis)
    const k=(upper*upper-lower*lower+d*d)/(2*d)
    const joint=this.ikElbow.copy(axis).multiplyScalar(k).addScaledVector(pole.normalize(),sqrt(max(0,upper*upper-k*k)))
    this.fore.copy(axis).multiplyScalar(d).sub(joint).normalize()
    joint.normalize()
    // On retreat the elbow leads the wrist, then both settle at the
    // waist. Directly blending a shifting IK solution through the
    // antipode of the resting hand caused a one-frame wrist flip.
    if(retract>.397){
      const a=ease(retract,.397,.821),b=ease(retract,.458,.856),c=ease(retract,.732,1.025)
      joint.lerp(this.u.set(.356,-.467,.809),a).normalize()
      this.fore.lerp(this.u.set(-.318+.103*ease(.224-this.right.arm.position.x,0,.049),.348,-.882),b).normalize()
      this.fore.lerp(this.u.set(-.141,-.79,-.587),c).normalize()
      this.orientation.slerp(this.tmp.setFromEuler(this.rotation.set(.574,.089,-.194,'YXZ')),ease(retract,.587,1.004))
    }
    this.q.setFromUnitVectors(down,joint)
    arm.quaternion.slerp(this.q,weight)
    // The tapping forearm can pass almost straight up, so reference
    // forward, never down, for its twist. The grip is unchanged.
    if(retract>=0)this.tmp.setFromUnitVectors(out,this.fore).multiply(reachBasis)
    else this.tmp.setFromUnitVectors(down,this.fore)
    elbow.quaternion.slerp(this.q.invert().multiply(this.tmp),weight)
    hand.quaternion.slerp(this.tmp.invert().multiply(this.orientation),weight)
    fingers.rotation.z=mix(fingers.rotation.z,curl,weight)
  }
  private freeArm(weight:number){
    // Keep the spare sleeve at the belt, not out through a nearby wall.
    this.shoulder.set(.032,-.51,-.091)
    this.orientation.setFromEuler(this.rotation.set(.31,-.055,.267,'YXZ'))
    this.bend(this.left,-.616,-.181,.73,.161,weight)
  }
  private signal(t:number){
    // The ring has no fixed hand-side target. Give the elbow an authored
    // rolling path instead of aiming at a point that passes the shoulder
    // (where a two-bone solve has no preferred elbow direction).
    const hold=1-ease(t,.414,.842)
    const flick=ease(t,.012,.161)
    const lift=band(t,0,.158,.186,.517)
    const draw=1-ease(t,.01,.124)
    const rest=1-ease(t,.339,.931)
    const home=ease(t,.207,.563)
    const clearance=this.actor.root.position.z-this.marks.pierce.z
    const lateral=min(0,this.side.z)*.43*this.actor.root.scale.x
    const extent=this.actor.root.scale.z*this.actor.parts.chest.scale.z
    const space=clamp(((clearance+lateral)/extent-.272)*1.812,0,.865)
    this.spine(.013+.028*lift,(.107*flick-.051*draw)*hold,-.036*hold,.15*rest,.047*rest,.139*rest)
    const {arm,elbow,hand,fingers}=this.right
    const swing=sin(PI*home)
    const z=-space*(.45+.55*lift)*(1-home)+(.34+.433*(1-space))*swing
    const x=(.377-.116*lift+.075*home)*sqrt(1-z*z)
    this.ikElbow.set(x,-sqrt(max(0,1-z*z-x*x)),z)
    this.fore.set(-.258-.105*flick+.339*home,.767-1.442*home,-.097-space*(.407+.115*flick)-.297*swing).normalize()
    this.q.setFromUnitVectors(down,this.ikElbow)
    this.tmp.setFromUnitVectors(down,this.fore)
    arm.quaternion.slerp(this.q,hold)
    elbow.quaternion.slerp(this.q.invert().multiply(this.tmp),hold)
    this.orientation.setFromEuler(this.rotation.set(1.23+.595*flick,.277-.176*flick,-1.01+.34*flick,'YZX'))
      .slerp(this.q.setFromEuler(this.rotation.set(.671,.042,-.32)),home)
    hand.quaternion.slerp(this.tmp.invert().multiply(this.orientation),hold)
    fingers.rotation.z=mix(fingers.rotation.z,-.68+.892*ease(t,.046,readyRing+.02),hold)
    this.freeArm(hold)
    hand.localToWorld(this.center.copy(ringPad))
    // Before release the ring's rim rides along the index finger as
    // the hand opens. Transition to the calibrated launch socket
    // without changing either the authored path or release instant.
    if(t<readyRing){
      const arc=ease(t,.044,.113)
      fingers.localToWorld(this.contact.set(-.004-.010*arc,-.044-.011*arc,-.034-.002*arc))
      const angle=.349-.882*arc
      this.contact.x-=.025*cos(angle)
      this.contact.y+=.025*sin(angle)
      // Follow the rounded distal pad, then let it clear the rim before
      // the launch socket takes over. This offset is zero at both ends.
      const pad=.00175*arc*arc*(1-ease(t,.105,.114))
      this.contact.z-=.00483+.00108*sin(PI*arc)+pad
      this.center.lerp(this.contact,1-ease(t,.102,readyRing))
    }
  }
  private knock(t:number){
    const pulse=band(t,.036,.1,.106,.184)+band(t,.219,.295,.301,.396)
    const hold=1-ease(t,.878,1.216),tilt=1-ease(t,.458,.892)
    const listen=band(t,.511,.948,1.42,2.19)
    // Compute the grip in the fixed ready frame, then unwind the
    // chest under it instead of forcing the hand to chase a moving IK.
    this.spine(this.pitch,.15,0,-.026,.112,-.115)
    this.plane(true)
    this.goal.copy(this.marks.knock)
    this.goal.x+=.012*(1-pulse)
    this.goal.y+=.021*(1-pulse)
    this.goal.z+=.082*(1-pulse)
    this.orientation.copy(this.mount)
      .multiply(this.q.setFromAxisAngle(X,PI*.5+.15*(1-pulse)))
    this.wrist(this.right,this.goal,knuckle,this.orientation)
    this.bend(this.right,1,-1.02,.694,-1.31,hold,t)
    this.freeArm(hold)
    if(tilt<1)this.spine(.009+(this.pitch-.009)*tilt,.15*tilt-.017*listen,-.014*listen,
      -.026*tilt+.015*listen,.112*tilt-.105*listen,-.115*tilt+.038*listen)
    this.right.hand.localToWorld(this.center.copy(knuckle))
  }
  private bow(t:number){
    const bow=band(t,.121,.502,.668,1.108)
    const hold=band(t,0,.338,.726,1.19)
    const observe=ease(t,.649,1.196)
    this.spine(.018+.225*bow,-.029*observe,-.019*bow,-.092*hold-.193*bow,-.045*observe,-.13*hold)
    for(const a of this.actor.parts.arms){
      const s=a.s,right=s>0
      this.shoulder.set(s*(.051-abs(a.arm.position.x)),right?-.055:-.022,-.336-.037*bow+(right?.016:-.033))
      this.orientation.setFromEuler(this.rotation.set(.41,s*.233,-s*1.34,'XZY'))
      this.bend(a,s*.96,-.844,.083,right?-1.036:.188,hold)
    }
    this.right.hand.localToWorld(this.center.set(0,-.048,0))
  }
  private offer(t:number){
    const offer=ease(t,.12,.773)
    const withdrawn=ease(t,.847,1.212)
    const part=band(t,.859,1.058,1.12,1.389)
    const weight=1-ease(t,.984,1.377)
    const lower=band(t,.032,.787,.955,1.398)
    const dist=min(.236,.62*this.depth)
    this.spine(.094*(1-offer)+(this.pitch*offer)*(1-withdrawn),0,0,
      -.106-.137*lower,-.017*offer,-.113*lower)
    this.plane(false)
    this.center.copy(this.actor.root.position).addScaledVector(this.forward,dist)
    this.center.y+=.929
    this.center.lerp(this.marks.letter,offer*(1-withdrawn))
    this.center.y+=.084*sin(PI*offer)-.125*withdrawn
    for(const a of this.actor.parts.arms){
      this.palmGoal(a,this.center,part)
      this.bend(a,.592*a.s,-.9,.433,a.s*(.526-.214*part),weight)
    }
    this.left.hand.localToWorld(this.center.copy(palm[0]))
    this.right.hand.localToWorld(this.contact.copy(palm[1]))
    this.center.lerp(this.contact,.5);this.center.y+=.0045
  }
}
