import * as T from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import type {WardHorse} from './WardHorse'

type Side=-1|1
type Floor=(x:number,z:number,fromY:number)=>number
type Joint={node:T.Object3D; lead:boolean; mounted:T.Quaternion; floor:T.Quaternion}
export type DismountPhase='idle'|'reach'|'held'|'vault'|'landing'|'standing'
export type DismountEvent={kind:'brim'|'brace'|'touch'|'stand';time:number;position:T.Vector3}
export const DISMOUNT_TIMING={brim:.28,brace:.162,touch:.792,trail:.836,stand:1.21} as const
const {lerp:mix,smoothstep:ease,clamp}=T.MathUtils
const {max,min,abs,sqrt,PI}=Math
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const down=V(0,-1),up=V(0,1)
const bell=(x:number,a:number,b:number,c:number,d:number)=>ease(x,a,b)*(1-ease(x,c,d))

// Piecewise cubic tracks with clamped local tangents. Irregular times allow
// a quick gliding weight shift but a much slower redistribution on landing.
function at(t:number,k:number[]){
  if(t<=k[0])return k[1]
  const last=k.length-2
  for(let i=0;i<last;i+=2){
    if(t>k[i+2])continue
    const span=k[i+2]-k[i],u=(t-k[i])/span
    const a=k[i+1],b=k[i+3],s=(b-a)/span
    const p=i?(a-k[i-1])/(k[i]-k[i-2]):0
    const n=i+2===last?0:(k[i+5]-b)/(k[i+4]-k[i+2])
    const m0=s*p>0?2*s*p/(s+p):0,m1=s*n>0?2*s*n/(s+n):0
    return mix(a,b,u*u*(3-2*u))+span*u*(1-u)*((1-u)*m0-u*m1)
  }
  return k[last+1]
}
const path={
  x:[0,0,.08,-.012,.15,.016,.23,.087,.32,.211,.423,.383,.55,.618,.684,.859,.79,.99,.866,1.033,.99,1.025,1.14,1.02],
  z:[0,-.06,.11,-.042,.274,-.075,.413,-.122,.539,-.093,.727,.027,.826,.083,.927,.086,1.068,.08],
  yaw:[0,0,.1,.013,.243,.161,.382,.487,.599,.989,.774,1.179,.89,1.228,1.136,1.16],
  lift:[0,0,.083,-.011,.162,.053,.247,.195,.316,.284,.378,.314,.456,.289,.52,.22,.641,.079,.756,-.021,.814,0],
  drop:[0,0,.373,0,.49,.055,.596,.277,.707,.654,.773,.965,.823,1.099,.865,1.154,.905,1.146,.99,1.065,1.094,1.004,1.202,1],
  leadX:[0,.35,.147,.405,.289,.538,.42,.647,.56,.804,.714,.97,.792,1.053],
  leadY:[0,.935,.089,.938,.249,1.075,.387,1.126,.497,1.032,.586,.876,.683,.562,.722,.385,.752,.242,.772,.146,.792,.064],
  leadZ:[0,.078,.17,.159,.338,.255,.523,.243,.68,.209,.792,.156],
  farX:[0,-.35,.12,-.385,.212,-.47,.277,-.45,.356,-.268,.437,.001,.514,.269,.611,.487,.726,.742,.836,.987],
  farY:[0,.935,.102,.97,.19,1.15,.275,1.411,.358,1.617,.441,1.684,.511,1.565,.606,1.207,.695,.714,.782,.267,.836,.064],
  farZ:[0,.078,.12,.021,.191,-.133,.282,-.364,.363,-.516,.45,-.582,.537,-.514,.633,-.361,.727,-.143,.836,.004]
}

/** Actor-only, silent traversal. +1 is the horse's local +X. Call after
 * horse.update(dt, 0). While active this track owns the pose and near LOD.
 * reach() is optional. The owner changes the hood only if and when intended;
 * the reach holds indefinitely. No plot, save, sound, or camera is accessed. */
export class WardDismountMotion{
  private state:DismountPhase='idle'
  private time=0
  private side:Side=1
  private fromReach=false
  private observed=0
  private clock=0
  private seatY=1.533
  private size=1
  private standing=.94824
  private startHeight=.939
  private readonly entryQ=new T.Quaternion()
  private readonly entryPos=V()
  private readonly stop=V()
  private readonly bond=V()
  private readonly feet=[V(),V()]
  private readonly sole=[V(),V()]
  private readonly ankle=[V(),V()]
  private readonly joints:Joint[]=[]
  private readonly palmA=new T.Quaternion()
  private readonly palmB=new T.Quaternion()
  private readonly palmC=new T.Quaternion()
  private readonly q=new T.Quaternion()
  private readonly pole=V()
  private readonly axis=V()
  private readonly bend=V()
  private readonly joint=V()
  private readonly aim=V()
  private readonly target=V()
  private readonly delta=V()
  private readonly events:DismountEvent[]=[]
  private readonly drape=new SaddleDrape()
  constructor(readonly actor:CharacterSculptor,readonly horse:WardHorse,private readonly ground:Floor){
    const {chest,neck,head,waist,pony,arms,legs,satchel}=actor.parts
    for(const node of [waist,chest,neck,head,pony,satchel,
      ...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers]),
      ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan])]){
      const a=arms[0],lead=node===a.arm||node===a.elbow||node===a.hand||node===a.fingers
      this.joints.push({node,lead,mounted:new T.Quaternion(),floor:new T.Quaternion()})
    }
  }
  get active(){return this.state!=='idle'&&this.state!=='standing'}
  get phase(){return this.state}
  get ready(){return this.state==='held'}
  get elapsed(){return this.time}
  get landed(){return this.state==='standing'||this.state==='landing'}
  drainEvents(){return this.events.splice(0)}
  palmPoint(out:T.Vector3,side:Side=1){
    return this.actor.parts.arms[side===1?1:0].hand.localToWorld(out.set(0,-.074,0))
  }
  landingPoint(out:T.Vector3){return out.copy(this.stop)}
  private mounted(){return this.actor.root.parent===this.horse.saddle}
  private prepare(){
    if(!this.actor.parts.base.visible)this.actor.animateDetail(0,.05,0)
    this.horse.poseRider(this.actor)
    this.drape.bind(this.actor)
  }
  reach(){
    if(this.active||!this.mounted())return false
    this.events.length=0
    this.state='reach';this.time=this.observed=0;this.prepare()
    this.drape.fit(this.horse)
    return true
  }
  private destinations(side:Side){
    const {root}=this.horse,{waist,legs}=this.actor.parts
    const y=root.getWorldPosition(this.delta).y
    root.localToWorld(this.stop.set(side*1.02,0,.08))
    const h=this.ground(this.stop.x,this.stop.z,y+.24)
    if(!Number.isFinite(h)||abs(h-y)>.32)return false
    this.stop.y=h
    this.size=this.actor.root.scale.y
    this.standing=.94824
    for(const [i,l] of legs.entries()){
      // Horizontal positions exactly match a restored neutral standing rig.
      const p=this.feet[i].set(-l.leg.position.x*waist.scale.x*this.size,0,0)
        .applyAxisAngle(up,-1.16*side).add(this.target.set(side*1.02,0,.08))
      const w=root.localToWorld(this.target.copy(p))
      const footY=this.ground(w.x,w.z,y+.24)
      if(!Number.isFinite(footY)||abs(footY-h)>.115)return false
      // Measure a sole-sized footprint rather than a single pin under
      // the ankle. Transform the plane normal with the transpose of the
      // final waist transform: the rider's hip mesh is not uniformly scaled.
      const span=.119
      const rear=this.ground(w.x,w.z-span,y+.24),front=this.ground(w.x,w.z+span,y+.24)
      const left=this.ground(w.x-span,w.z,y+.24),right=this.ground(w.x+span,w.z,y+.24)
      if(![rear,front,left,right].every(a=>Number.isFinite(a)&&abs(a-footY)<.065))return false
      this.sole[i].set(left-right,2*span,rear-front)
        .applyQuaternion(root.getWorldQuaternion(this.q).invert())
      const normal=this.axis.copy(this.sole[i]).applyAxisAngle(up,side*1.16+PI).multiply(waist.scale).normalize()
      p.y=footY-y+.0674*this.size/normal.y
      this.standing=min(this.standing,.94824+(footY-h)/this.size)
    }
    return true
  }
  start(side:Side=1){
    if(!this.mounted()||(side!==-1&&side!==1))return false
    if(!this.actor.parts.base.visible)this.actor.animateDetail(0,.07,0)
    if(!this.destinations(side))return false
    const {actor,horse}=this
    this.fromReach=this.state==='held'||this.state==='reach'
    if(!this.fromReach){this.events.length=0;this.prepare()}
    this.startHeight=actor.parts.body.position.y
    this.side=side;this.time=0
    this.entryQ.copy(actor.root.quaternion)
    this.entryPos.copy(actor.root.position)
    for(const j of this.joints)j.mounted.copy(j.node.quaternion)
    for(const [i,leg] of actor.parts.legs.entries())
      horse.root.worldToLocal(leg.foot.getWorldPosition(this.ankle[i]))
    this.seatY=horse.root.worldToLocal(actor.parts.body.getWorldPosition(this.target)).y
    horse.body.worldToLocal(this.palmPoint(this.bond,-1));horse.dismount(actor)
    for(const j of this.joints){
      j.floor.copy(j.node.quaternion)
      j.node.quaternion.copy(j.mounted)
    }
    this.state='vault'
    this.drape.fit(horse)
    return true
  }
  cancel(){
    if(!this.active)return
    this.drape.free()
    if(this.state==='landing'||this.state==='vault'){
      for(const j of this.joints)j.node.quaternion.copy(j.floor)
      this.actor.parts.body.position.y=this.startHeight
      this.horse.mount(this.actor)
      this.actor.root.position.copy(this.entryPos)
      this.actor.root.quaternion.copy(this.entryQ)
    }
    this.actor.animateDetail(this.clock,.08,0)
    this.horse.poseRider(this.actor)
    this.events.length=0;this.state='idle';this.time=0
  }
  update(dt:number,t:number){
    if(!this.active||!(dt>0)||!Number.isFinite(dt))return
    const {actor,horse}=this
    this.clock=t
    if(this.state==='reach'||this.state==='held'){
      const fire=this.state==='reach'&&this.time+dt+1e-8>=DISMOUNT_TIMING.brim
      this.time+=dt
      actor.animateDetail(t,.09,0);horse.poseRider(actor)
      const reach=ease(this.time,.008,DISMOUNT_TIMING.brim)
      actor.parts.head.rotation.x-=.055*reach
      actor.parts.head.rotation.y-=.076*reach
      // The costume owns visibility. Only after its external change can
      // the fingertips follow through towards the temple, not across the eye.
      if(this.ready&&actor.parts.pony.visible)this.observed=min(.24,this.observed+dt)
      else this.observed=0
      this.brim(reach,ease(this.observed,0,.24))
      actor.setEyeLead(-.081*reach,-.078*reach)
      this.drawSlack(reach)
      this.drape.fit(horse)
      if(fire){
        this.state='held'
        this.events.push({kind:'brim',time:DISMOUNT_TIMING.brim,position:this.palmPoint(V())})
      }
      return
    }
    const until=min(this.time+dt,DISMOUNT_TIMING.stand)
    // Sample the exact contact poses even when one desktop frame straddles
    // several cues. The observer never has to estimate contact by a timeout.
    for(const kind of ['brace','touch','stand'] as const){
      const when=DISMOUNT_TIMING[kind]
      if(!(this.time<when&&when<=until+1e-8))continue
      this.time=when
      this.pose(when,t-(until-when))
      const point=kind==='brace'?this.palmPoint(V(),-1):kind==='touch'?
        actor.parts.legs[this.side===1?0:1].foot.localToWorld(V(0,-.067,0)):this.stop.clone()
      this.events.push({kind,time:when,position:point})
      if(kind==='touch')this.state='landing'
      if(kind==='stand'){
        this.drape.free()
        this.state='standing'
        return
      }
    }
    if(until>this.time){this.time=until;this.pose(until,t)}
    if(this.time<.75)this.drape.fit(horse)
    else this.drape.free()
  }
  /** Optional: correct only the render-side simulated ribbons after an
   * externally owned ClothSim step, without disturbing its integration. */
  afterCloth(){
    if(this.active&&this.state!=='landing')this.drape.sheets(this.actor,this.horse)
  }
  private pose(t:number,clock:number){
    const {actor,horse,side}=this
    const {body,waist,chest,head,neck,pony,satchel,legs,arms}=actor.parts
    const x=side*at(t,path.x),z=at(t,path.z),yaw=-side*at(t,path.yaw)
    const floor=horse.root.worldToLocal(this.target.copy(this.stop)).y
    const y=mix(this.seatY,floor+this.size*this.standing,at(t,path.drop))+at(t,path.lift)
    const localY=max(floor,y-this.startHeight*this.size)
    const ground=ease(t,.69,.792),end=ease(t,.926,1.21)
    const root=actor.root
    body.position.y=(y-mix(localY,floor,ground))/this.size
    root.position.set(x,mix(localY,floor,ground),z)
    horse.root.localToWorld(root.position)
    if(root.parent)root.parent.worldToLocal(root.position)
    root.quaternion.copy(horse.root.quaternion).multiply(this.q.setFromAxisAngle(up,yaw))
    actor.animateDetail(clock,.07,0)
    const launch=bell(t,.01,.171,.238,.489)
    const air=bell(t,.166,.382,.532,.783)
    const catchWeight=bell(t,.718,.858,.889,1.147)
    const glance=bell(t,.019,.251,.678,1.174)
    const release=bell(t,.051,.337,.612,.886)
    chest.rotation.x-=.05*(1-end)+.264*launch+.104*air+.181*catchWeight
    chest.rotation.z+=side*(.178*launch-.096*air-.041*catchWeight)
    chest.rotation.y+=side*(.105*launch-.207*air+.105*catchWeight)
    neck.rotation.set(.015*glance,-side*.12*glance,0)
    head.rotation.y-=side*(.243*glance+.049*catchWeight)
    head.rotation.x+=.101*launch-.083*glance+.031*catchWeight
    head.rotation.z-=side*.12*launch
    pony.rotation.set(-.2*launch+.315*air-.138*catchWeight,.083*release,side*(-.34*air+.117*catchWeight))
    satchel.rotation.set(.354*(1-end),.041*release,-.34*(1-end))
    for(const [i,l] of legs.entries()){
      const {leg,knee,foot,fan,s}=l
      const near=s===-side
      const trackX=near?path.leadX:path.farX,trackY=near?path.leadY:path.farY,trackZ=near?path.leadZ:path.farZ
      const contact=near?DISMOUNT_TIMING.touch:DISMOUNT_TIMING.trail
      const hold=1-ease(t,0,.204),lock=ease(t,.562,contact)
      const rest=this.feet[i],entry=this.ankle[i]
      const pos=this.aim
      if(t>=contact)pos.copy(rest)
      else{
        pos.set(side*at(t,trackX),at(t,trackY),at(t,trackZ))
        pos.x+=(entry.x-side*trackX[1])*hold+(rest.x-side*trackX[trackX.length-1])*lock
        pos.y+=(entry.y-trackY[1])*hold+(rest.y-trackY[trackY.length-1])*lock
        pos.z+=(entry.z-trackZ[1])*hold+(rest.z-trackZ[trackZ.length-1])*lock
      }
      waist.worldToLocal(horse.root.localToWorld(pos)).sub(leg.position)
      const arc=bell(t,.185,.347,.493,.675),pass=ease(t,.258,.554)
      if(near)this.pole.set(s*(.68-.53*pass),.031,-.87-.13*pass)
      else this.pole.set(s*(.89-.76*pass),.52*arc,-.71-.29*pass)
      this.pole.lerp(this.target.set(s*.13,0,-1),ease(t,.615,.807))
      this.solve(leg,knee,-knee.position.y,-foot.position.y,.042*bell(t,.06,.15,.539,.731))
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      if(t>.632){
        const normal=this.axis.copy(this.sole[i]).applyAxisAngle(up,PI-yaw).multiply(waist.scale).normalize()
        this.q.setFromUnitVectors(up,normal)
        foot.quaternion.multiply(this.palmA.identity().slerp(this.q,ease(t,.632,contact)))
      }
      // Let the hips settle past a planted boot without dragging its toe.
      foot.rotateY((-1.16*side-yaw)*lock+side*(near?.148:-.287)*air)
      foot.rotateX((near?-.25:-.359)*air-.12*launch)
      const fold=1-ease(t,near?.239:.403,.889)
      fan.rotation.set((near?.923:.87)*fold+.097*catchWeight,0,s*((near?.71:.62)*fold+.038*catchWeight))
    }
    const press=bell(t,0,.046,.202,.413)
    const lift=1-ease(t,.049,.326)
    for(const {arm,elbow,hand,fingers,s} of arms){
      const balance=release*(s===side?.84:1)
      hand.quaternion.identity()
      arm.rotation.z+=s*(.087*(1-end)+.895*balance+.216*catchWeight)
      arm.rotation.x+=.426*launch-.234*air+.265*catchWeight
      arm.rotation.y+=s*.117*release
      elbow.rotation.x+=.282*release+.056*launch+.14*catchWeight
      fingers.rotation.z-=s*(.112*glance+.114*catchWeight)
    }
    // Hand contact is solved in saddle space. Blending the shoulder a
    // second time here puts the fingers through the seat as weight shifts.
    if(t<.24)for(const j of this.joints)if(j.lead)j.node.quaternion.slerp(j.mounted,1-ease(t,.201,.24))
    if(press>0){
      const seat=horse.body.localToWorld(this.target.set(.118,1.587,.126).lerp(this.bond,1-ease(t,.013,.147)))
      this.placePalm(0,seat,this.delta.set(.058,-.174,-.973),press,.107)
    }
    if(this.fromReach&&lift>0)this.brim(lift,max(ease(this.observed,0,.24),ease(t,.021,.227)))
    actor.setEyeLead(-side*glance*.087,-.138*glance)
    const blend=ease(t,0,.141)
    if(blend<1)for(const j of this.joints)if(!j.lead)j.node.quaternion.slerp(j.mounted,1-blend)
    if(end>0){
      // Preserve the foot solution on a sloped verge; the idle face and
      // upper body are already the current spoken/quiet performance.
      for(const j of this.joints){
        if(j.node===neck||j.node===pony||j.node===satchel||legs.some(l=>l.fan===j.node))
          j.node.quaternion.slerp(j.floor,end)
      }
    }
    this.nape()
  }
  private nape(){
    const {head}=this.actor.parts
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  private brim(k:number,open:number){
    const {head}=this.actor.parts
    const aim=head.localToWorld(this.target.set(.073+.073*open,.005+.149*open,-.181+.136*open))
    this.placePalm(1,aim,this.delta.set(-.637,.695,.247),k,.23)
    this.nape()
  }
  private placePalm(i:number,target:T.Vector3,axis:T.Vector3,w:number,curl:number){
    const {arm,elbow,hand,fingers,s}=this.actor.parts.arms[i]
    const {chest}=this.actor.parts
    axis.normalize()
    this.aim.copy(target);chest.worldToLocal(this.aim).sub(arm.position).addScaledVector(axis,-.074)
    this.pole.set(s*.956,-.463,-.348)
    const a=this.palmA.copy(arm.quaternion),b=this.palmB.copy(elbow.quaternion),c=this.palmC.copy(hand.quaternion)
    this.solve(arm,elbow,-elbow.position.y,-hand.position.y)
    hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert()
      .multiply(this.q.setFromUnitVectors(down,axis))
    if(i===0)hand.rotateY(-1.57)
    arm.quaternion.slerp(a,1-w);elbow.quaternion.slerp(b,1-w);hand.quaternion.slerp(c,1-w)
    fingers.rotation.z=mix(fingers.rotation.z,-s*curl,w)
  }
  private solve(first:T.Object3D,second:T.Object3D,a:number,b:number,space=.035){
    const {axis,bend,joint,q,aim,pole}=this
    const limit=a+b-.00005,reach=max(aim.length(),abs(a-b)+.001)
    // Yield just before the hinge straightens. A hard clamp flips a bent
    // knee one frame before the boot reaches its full extension.
    const d=space>0&&reach>limit-space?limit-space*space/(reach-limit+space*2):min(limit,reach)
    axis.copy(aim).normalize()
    if(!axis.lengthSq())axis.copy(down)
    bend.copy(pole).addScaledVector(axis,-axis.dot(pole))
    if(bend.lengthSq()<.000001)bend.set(1,0,0).cross(axis)
    const along=(a*a-b*b+d*d)/(2*d)
    joint.copy(axis).multiplyScalar(along).addScaledVector(bend.normalize(),sqrt(max(0,a*a-along*along)))
    bend.copy(axis).multiplyScalar(d).sub(joint).normalize()
    first.quaternion.setFromUnitVectors(down,joint.normalize())
    second.quaternion.setFromUnitVectors(down,bend).premultiply(q.copy(first.quaternion).invert())
  }
  // Mounted geometry is rebuilt by WardHorse each frame. Lay the free rein
  // against the resting wrist rather than dragging a strap through the face.
  private drawSlack(weight:number){
    const lines=this.horse.root.getObjectByName('双缰') as T.Mesh|undefined
    if(!lines||weight<=0)return
    const a=lines.geometry.getAttribute('position')
    const count=a.count/16
    if(!Number.isInteger(count)||count<3)return
    this.target.set(0,0,0)
    for(let i=0;i<4;i++)this.target.add(this.delta.fromBufferAttribute(a,count*4+i))
    this.target.multiplyScalar(-.25)
    const grip=this.palmPoint(this.aim,-1)
    this.target.add(this.horse.root.worldToLocal(grip))
    for(let j=0;j<count;j++){
      const w=weight*(1-ease(j/(count-1),0,.94))
      for(let i=j*4;i<j*4+4;i++){
        const v=this.delta.fromBufferAttribute(a,count*4+i).addScaledVector(this.target,w)
        a.setXYZ(count*4+i,v.x,v.y,v.z)
      }
    }
    a.needsUpdate=true
  }
}

type Fabric={mesh:T.Mesh;source:T.BufferGeometry;copy:T.BufferGeometry;dirty:boolean}

/** Small render-only collision projection. Rest buffers are kept immutable.
 * The jacket is rigid but the split skirt has two bone weights per vertex;
 * evaluate that same blend in saddle space before correcting it. */
class SaddleDrape{
  private readonly pieces:Fabric[]=[]
  private readonly left=new T.Matrix4()
  private readonly right=new T.Matrix4()
  private readonly local=new T.Matrix4()
  private readonly inverse=new T.Matrix4()
  private readonly back=new T.Matrix4()
  private readonly point=V()
  bind(actor:CharacterSculptor){
    if(this.pieces.length)return
    const {legs,satchel,chest,waist}=actor.parts
    const attach=(node:T.Object3D)=>{
      if(!(node instanceof T.Mesh)||node.geometry.attributes.position===undefined)return
      const source=node.geometry,copy=source.clone()
      copy.attributes.position.setUsage(T.DynamicDrawUsage)
      node.geometry=copy
      this.pieces.push({mesh:node,source,copy,dirty:false})
    }
    for(const o of waist.children){
      if(o instanceof T.Mesh)attach(o)
      else if(o instanceof T.Group)o.traverse(attach)
    }
    for(const {fan} of legs)fan.traverse(attach)
    satchel.traverse(attach)
    chest.getObjectByName('缃边紫氅 · 双绦')?.traverse(attach)
  }
  fit(horse:WardHorse){
    horse.body.updateWorldMatrix(true,false)
    this.inverse.copy(horse.body.matrixWorld).invert()
    for(const {mesh} of this.pieces)mesh.updateWorldMatrix(true,false)
    for(const f of this.pieces){
      const {mesh,source,copy}=f
      const raw=source.getAttribute('position'),p=copy.getAttribute('position')
      const weights=source.getAttribute('skinWeight')
      if(mesh instanceof T.SkinnedMesh){
        const {bones,boneInverses}=mesh.skeleton
        bones[0].updateWorldMatrix(true,false);bones[1].updateWorldMatrix(true,false)
        this.left.multiplyMatrices(this.inverse,bones[0].matrixWorld).multiply(boneInverses[0]).multiply(mesh.bindMatrix)
        this.right.multiplyMatrices(this.inverse,bones[1].matrixWorld).multiply(boneInverses[1]).multiply(mesh.bindMatrix)
      }else this.local.multiplyMatrices(this.inverse,mesh.matrixWorld)
      let dirty=false
      for(let i=0;i<raw.count;i++){
        if(weights){
          const w=weights.getX(i)
          for(let n=0;n<16;n++)this.local.elements[n]=mix(this.right.elements[n],this.left.elements[n],w)
        }
        this.point.fromBufferAttribute(raw,i).applyMatrix4(this.local)
        if(this.project(false)){
          const v=this.point.applyMatrix4(this.back.copy(this.local).invert())
          p.setXYZ(i,v.x,v.y,v.z);dirty=true
        }else if(f.dirty)p.setXYZ(i,raw.getX(i),raw.getY(i),raw.getZ(i))
      }
      if(dirty||f.dirty){p.needsUpdate=true;copy.computeVertexNormals()}
      f.dirty=dirty
    }
  }
  sheets(actor:CharacterSculptor,horse:WardHorse){
    const {base}=actor.parts
    horse.body.updateWorldMatrix(true,false)
    this.inverse.copy(horse.body.matrixWorld).invert()
    for(const o of base.children){
      if(!(o instanceof T.Mesh)||!o.name.startsWith('织物 · '))continue
      o.updateWorldMatrix(true,false)
      this.local.multiplyMatrices(this.inverse,o.matrixWorld)
      this.back.copy(this.local).invert()
      const a=o.geometry.getAttribute('position')
      let changed=false
      for(let i=0;i<a.count;i++){
        this.point.fromBufferAttribute(a,i).applyMatrix4(this.local)
        if(!this.project(true))continue
        const v=this.point.applyMatrix4(this.back)
        a.setXYZ(i,v.x,v.y,v.z);changed=true
      }
      if(changed){a.needsUpdate=true;o.geometry.computeVertexNormals()}
    }
  }
  private project(sheet:boolean){
    const p=this.point,x=abs(p.x),z=abs(p.z+.061)
    if(x>.341||z>.416||p.y>1.642)return false
    const y=p.y,tx=p.x,tz=p.z,sign=p.x<0?-1:1
    if(sheet&&y<1.515){
      const w=1-ease(y,1.306,1.515)
      if(p.z<-.099)p.z-=max(0,p.z+.432)*w
      else p.x+=sign*max(0,.351-x)*w
    }
    if(x>.083&&y<1.483){
      const peel=ease(x,.083,.205)*(1-ease(y,1.241,1.483))
      p.x+=sign*max(0,.347-abs(p.x))*peel
    }
    const sx=abs(p.x),t=clamp(abs(p.z+.061)/.27,0,1)
    const r=.196-.043*Math.cos(t*PI*.5)
    const soft=(1-ease(sx,r+.022,.311))*(1-ease(abs(p.z+.061),.292,.412))
    const top=1.5545+.076*t*t-.101*min(1,sx/r)**2
    if(p.y<top)p.y+=(top-p.y)*soft
    return p.y!==y||p.x!==tx||p.z!==tz
  }
  free(){
    for(const {mesh,source,copy} of this.pieces){
      if(mesh.geometry===copy)mesh.geometry=source
      copy.dispose()
    }
    this.pieces.length=0
  }
}
