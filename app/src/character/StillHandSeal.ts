import {MathUtils,Quaternion,Vector3,Euler,Object3D,SkinnedMesh,type BufferGeometry} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

const v=()=>new Vector3(),q=()=>new Quaternion()
const down=new Vector3(0,-1,0)
const saturate=(x:number)=>MathUtils.clamp(Number.isFinite(x)?x:0,0,1)
const {smoothstep,lerp}=MathUtils
const {abs,max,sqrt,sin,PI}=Math

/** A film pose layered on the local rig. The floor, avatar root, collision
 * capsule, gait timer and save state never move. Call after the animator,
 * then afterCloth() once the detail pass has computed its natural blink. */
export class StillHandSeal{
  private readonly undo
  private readonly cloaks=new Map<SkinnedMesh,{normal:BufferGeometry;seated:BufferGeometry;last:number}>()
  private active=false
  private weapon=false
  private board=false
  private close=0
  private readonly turn=q()
  private readonly angles=new Euler()
  private readonly target=v()
  private readonly upJoint=v()
  private readonly bottomJoint=v()
  private readonly barrier=v()
  private readonly axis=v()
  private readonly current=q()
  private readonly rest=q()
  private readonly ref=q()
  private readonly facing=q()
  private readonly end=v()
  private readonly feet=[v(),v()]
  private readonly boot=[q(),q()]
  private readonly aim=v()
  private readonly inverse=q()
  constructor(readonly hero:CharacterSculptor){
    const b=hero.parts
    this.undo=[b.body,b.waist,b.chest,b.neck,b.head,b.scabbard,b.satchel,
      ...b.legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan]),
      ...b.arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])
    ].map(node=>({node,arm:b.arms.some(a=>node===a.arm||node===a.elbow||node===a.hand),position:v(),rotation:q(),afterP:v(),afterQ:q()}))
  }
  private restore(){
    // If gameplay has already written a fresh transform leave that alone.
    // In a held shot the animator may not tick at all, so never integrate
    // the last layer a second time.
    if(!this.active)return
    for(const a of this.undo){
      if(a.node.position.equals(a.afterP))a.node.position.copy(a.position)
      if(a.node.quaternion.equals(a.afterQ))a.node.quaternion.copy(a.rotation)
    }
  }
  reset(){
    if(!this.active)return
    this.restore()
    const b=this.hero.parts
    if(!b.sword.visible)b.sword.visible=this.weapon
    if(!b.sky.visible)b.sky.visible=this.board
    this.hero.setLidClosure();this.hero.syncPortrait()
    for(const [m,item] of this.cloaks){
      if(m.geometry===item.seated)m.geometry=item.normal
      item.seated.dispose()
    }
    this.cloaks.clear()
    this.active=false;this.close=0
    this.hero.root.updateMatrixWorld(true)
  }
  private spreadHem(w:number){
    // Walking cloaks are weighted partly to the waist. In a seated shot
    // the lower part must pool *behind* the actor instead of crossing the
    // floor. Use a reversible instance, never mutate the costume pattern.
    const b=this.hero.parts
    for(const m of b.waist.children){
      if(!(m instanceof SkinnedMesh)||!m.visible||!m.skeleton.bones.includes(b.legs[0].fan))continue
      let item=this.cloaks.get(m)
      if(!item){
        item={normal:m.geometry,seated:m.geometry.clone(),last:-1}
        this.cloaks.set(m,item);m.geometry=item.seated
      }
      if(item.last===w)continue
      item.last=w
      const rest=item.normal.getAttribute('position'),pos=item.seated.getAttribute('position')
      for(let i=0;i<rest.count;i++){
        const y=rest.getY(i),slack=max(0,-y-.128)*w
        if(y<-.128)pos.setXYZ(i,rest.getX(i),y+.981*slack,rest.getZ(i)+slack*.78)
      }
      pos.needsUpdate=true
      item.seated.computeVertexNormals()
    }
  }
  private tilt(node:Object3D,weight:number,x:number,y=0,z=0){
    node.quaternion.slerp(this.turn.setFromEuler(this.angles.set(x,y,z,'XYZ')),weight)
  }
  // Two segments solve independently in shoulder / pelvis space. No scale
  // inflation, no flipping either knee as the ankles change sides.
  private reach(a:Object3D,b:Object3D,c:Object3D,pole:Vector3){
    const len=-b.position.y,fore=-c.position.y
    const d=MathUtils.clamp(this.end.length(),abs(len-fore)+.0001,len+fore-.0001)
    this.axis.copy(this.end).normalize()
    pole.addScaledVector(this.axis,-pole.dot(this.axis)).normalize()
    const split=(len*len-fore*fore+d*d)/(2*d)
    this.upJoint.copy(this.axis).multiplyScalar(split).addScaledVector(pole,sqrt(max(0,len*len-split*split)))
    this.bottomJoint.copy(this.axis).multiplyScalar(d).sub(this.upJoint)
    a.quaternion.setFromUnitVectors(down,this.upJoint.normalize())
    b.quaternion.setFromUnitVectors(down,this.bottomJoint.normalize()).premultiply(this.inverse.copy(a.quaternion).invert())
  }
  pose(weight:number,timeSeconds:number,release=0){
    const w=smoothstep(saturate(weight),0,1),rest=smoothstep(saturate(release),0,1)
    if(w<=0){this.reset();return}
    this.restore()
    const b=this.hero.parts
    if(!this.active){this.weapon=b.sword.visible;this.board=b.sky.visible}
    this.active=true
    for(const a of this.undo){a.position.copy(a.node.position);a.rotation.copy(a.node.quaternion)}
    b.sword.visible=b.sky.visible=false
    b.base.getWorldQuaternion(this.facing)
    for(let i=0;i<2;i++){
      const {foot}=b.legs[i]
      foot.getWorldQuaternion(this.boot[i]);b.base.worldToLocal(foot.getWorldPosition(this.feet[i]))
    }
    const breath=sin(timeSeconds*1.62),lift=sin(PI*w)
    // Sink before crossing; the near ankle describes the wider arc.
    b.body.position.lerp(this.target.set(0,.199,.01),w)
    b.body.position.z+=.058*lift
    // The normal gait writes only yaw to the waist. Put forward lean in
    // the torso; a retained local pitch would otherwise sink one ankle on exit.
    this.tilt(b.body,w,.026*w)
    this.tilt(b.waist,w,0)
    this.spreadHem(w)
    this.tilt(b.chest,w,-.048+.01*breath+.033*rest-.026*w-.216*lift)
    this.tilt(b.neck,w,-.058+.047*rest)
    this.tilt(b.head,w,-.089-.005*breath+.11*rest)
    // Lower the worn sheath across the back rather than driving the
    // lower end through the floor. Keep the sheath and guard together.
    b.scabbard.position.lerp(this.target.set(-.392,-.088,.20),w)
    this.tilt(b.scabbard,w,0,0,-1.035)
    b.satchel.position.lerp(this.target.set(-.181,.006,.093),w)
    this.tilt(b.satchel,w,-.81,0,-.16)
    for(let i=0;i<2;i++){
      const {s,leg,knee,foot,fan}=b.legs[i],front=s<0
      const fold=smoothstep(w,front?.13:.04,front?.96:.88)
      const cross=smoothstep(w,front?.45:.34,front?1:.93)
      this.end.copy(this.feet[i])
      this.end.z=lerp(this.end.z,front?-.441:-.288,fold)
      this.end.x=lerp(this.end.x,-s*.036,cross)+s*.092*lift
      this.end.y=lerp(this.end.y,.094,w)+.026*sin(PI*cross)+.018*lift
      b.waist.worldToLocal(b.base.localToWorld(this.end)).sub(leg.position)
      this.barrier.set(s*(.123+.88*fold),.272*fold,-.98+.85*fold)
      this.reach(leg,knee,foot,this.barrier)
      this.rest.copy(this.facing).multiply(this.turn.setFromEuler(this.angles.set(.046,s*1.62,-.036*s,'YXZ')))
      foot.quaternion.copy(knee.getWorldQuaternion(this.inverse)).invert().multiply(this.boot[i].slerp(this.rest,fold))
      this.tilt(fan,w,.021,.077*s,1.463*s)
    }
    // Each cut has different knee coverage: riding gusset, raised court
    // guard, or twin folds. Target about a finger of air above that surface.
    const court=this.hero.travelStyle==='peak'
    const reserve=court?.250:this.hero.travelStyle==='travel'?.161:.213
    const rise=smoothstep(w,0,.38)
    const gather=lerp(smoothstep(w,.16,.94),smoothstep(w,.68,.992),rest)
    const roll=smoothstep(w,0,.72)
    // Roll the elbows out while the hands rise together, then leave
    // both palms open above the knees when the breath is released.
    for(let i=0;i<2;i++){
      const {s,arm,elbow,hand,fingers}=b.arms[i]
      this.current.copy(arm.quaternion).multiply(elbow.quaternion).multiply(hand.quaternion)
      this.end.copy(hand.position).applyQuaternion(elbow.quaternion).add(elbow.position).applyQuaternion(arm.quaternion)
      this.target.set(s*.101,.191+.006*breath,-.28)
      if(rest>0){
        b.chest.worldToLocal(b.legs[i].knee.getWorldPosition(this.aim))
        this.aim.x-=s*.031;this.aim.y+=reserve;this.aim.z+=.082
        this.target.lerp(this.aim,rest)
        this.target.y+=.078*sin(PI*rest)
      }
      // Start the hands before the knees fold. On rising, uncouple the
      // palms from the moving knees before easing the hands to the sides.
      this.target.lerp(this.aim.set(s*.372,court?.284:.244,-.278),1-gather)
      this.end.lerp(this.target.sub(arm.position),rise)
      this.end.x+=s*.048*sin(PI*rise)
      if(court&&s<0)this.end.x-=.030*smoothstep(weight,0,.032)*(1-rise)
      this.barrier.set(s*(.29+.21*w),-.79,.89-.74*w)
      this.reach(arm,elbow,hand,this.barrier)
      this.rest.setFromEuler(this.angles.set(-.21,s*-.52,-s*PI/2,'YXZ'))
      this.ref.setFromEuler(this.angles.set(1.454,s*1.31,.049*s,'XYZ'))
      this.rest.slerp(this.ref,rest)
      hand.quaternion.copy(arm.quaternion).multiply(elbow.quaternion).invert().multiply(this.current.slerp(this.rest,roll))
      // Share pronation down the sleeve instead of twisting one wrist seam.
      this.turn.set(0,hand.quaternion.y,0,hand.quaternion.w).normalize()
      this.ref.identity().slerp(this.turn,.66*roll)
      elbow.quaternion.multiply(this.ref)
      hand.quaternion.premultiply(this.ref.invert())
      this.tilt(fingers,w,0,-s*.013,-s*(.255-.165*rest))
    }
    // Even with an unchanged wrist endpoint, an IK pole can pop the
    // sleeve to the opposite side on the first frame. Ease the source
    // rotations across the last few percent at each standing seam.
    if(w<.075){
      const remain=1-smoothstep(w,0,.075)
      for(const a of this.undo)if(a.arm)a.node.quaternion.slerp(a.rotation,remain)
    }
    this.close=smoothstep(w,.45,.91)*(1-smoothstep(rest,.16,.74))
    for(const a of this.undo){a.afterP.copy(a.node.position);a.afterQ.copy(a.node.quaternion)}
    this.hero.root.updateMatrixWorld(true)
    this.afterCloth()
  }
  afterCloth(){
    if(!this.active)return
    this.hero.followLid(this.close)
    this.hero.syncPortrait()
  }
  /** World anchor just above the cup; leave any flame lifespan to the shot. */
  palm(out:Vector3){
    const [l,r]=this.hero.parts.arms
    l.hand.localToWorld(out.set(.044,-.092,0))
    r.hand.localToWorld(this.aim.set(-.044,-.092,0))
    return out.lerp(this.aim,.5)
  }
  /** Centre of the sealed lip, with a small clearance ahead of the skin. */
  mouth(out:Vector3){
    // The GLB and the native sculpt use different lip heights. Keep one
    // anchor per rig about 1.8 mm ahead of the closed seam.
    if(this.hero.portrait?.model.visible)out.set(0,-.075366,-.09575)
    else out.set(0,-.06062,-.09252)
    return this.hero.parts.head.localToWorld(out)
  }
}
