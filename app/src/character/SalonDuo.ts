import * as T from 'three'
import {CharacterSculptor} from './CharacterSculptor'
import {faceRigs} from './FaceIdentity'
import {salonChair,sealProp,HandLetter,PleatedSkirt} from './SalonProps'

export type SalonPhase='idle'|'inspect'|'match'|'letter'
const {sin,cos,PI,acos,max}=Math
const tau=2*PI
const {clamp,smoothstep:smooth}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const down=V(0,-1,0)
type Rig=CharacterSculptor['parts']
type Arm=Rig['arms'][number]
const durations:Record<SalonPhase,number>={idle:1,inspect:2.3,match:2.24,letter:2.45}

/** Two-link arm in the local, unscaled chest frame. Solve for the palm,
 * not for the wrist, so an actor with distinct shoulder width and stature
 * reaches the same prop. An outward pole keeps sleeves away from the ribs. */
class Reach{
  private toChest=new T.Matrix4()
  private hand=V()
  private axis=V()
  private pole=V()
  private joint=V()
  private unit=V()
  private q=new T.Quaternion()
  private orient=new T.Quaternion()
  private palmAxes=new T.Matrix4()
  private pinch=new T.Quaternion()
  bind(root:T.Object3D,rig:Rig){
    rig.chest.updateWorldMatrix(true,false)
    this.toChest.copy(rig.chest.matrixWorld).invert().multiply(root.matrixWorld)
  }
  solve(limb:Arm,grip:T.Vector3,dx:number,dy:number,dz:number,roll:number,curl:number,pinching=0){
    const {arm,elbow,hand,fingers,s}=limb
    const dir=this.unit.set(dx,dy,dz).transformDirection(this.toChest)
    // Grip is just inside the second phalanx. Roll around the contact axis.
    const end=this.hand.copy(grip).applyMatrix4(this.toChest).addScaledVector(dir,-.06).sub(arm.position)
    const a=-elbow.position.y,b=-hand.position.y,d=clamp(end.length(),.04,a+b-.0001)
    const u=this.axis.copy(end).normalize()
    const k=(d*d+a*a-b*b)/(2*d)
    const h=Math.sqrt(max(0,a*a-k*k))
    const pole=this.pole.set(s*.461,-.681,.511)
    pole.addScaledVector(u,-pole.dot(u)).normalize()
    const hinge=this.joint.copy(u).multiplyScalar(k).addScaledVector(pole,h)
    const fore=this.hand.copy(u).multiplyScalar(d).sub(hinge).normalize()
    arm.quaternion.setFromUnitVectors(down,hinge.normalize())
    this.q.setFromUnitVectors(down,fore)
    elbow.quaternion.copy(arm.quaternion).invert().multiply(this.q)
    this.orient.setFromUnitVectors(down,dir)
    this.orient.multiply(this.pinch.setFromAxisAngle(T.Object3D.DEFAULT_UP,roll))
    if(pinching){
      // As the seals meet, align the index fingers vertically at the
      // inside of each hand; leave the other fingers outside, not woven.
      const outside=pole.set(-s,0,0).transformDirection(this.toChest)
      const y=u.copy(dir).negate()
      const x=hinge.crossVectors(y,outside).normalize()
      const z=outside.crossVectors(x,y)
      this.palmAxes.makeBasis(x,y,z)
      this.orient.slerp(this.pinch.setFromRotationMatrix(this.palmAxes),pinching)
    }
    hand.quaternion.copy(this.q).invert().multiply(this.orient)
    fingers.rotation.z=-s*curl
  }
}
function look(actor:CharacterSculptor,pitch:number,yaw:number,roll:number){
  const {head}=actor.parts
  head.rotation.x+=pitch
  head.rotation.y+=yaw
  head.rotation.z+=roll
  head.updateMatrix()
  actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
}

/** A locally choreographed pair. Origin is the floor at the centre of a
 * 59 cm chair, facing +Z. No plot changes, player movement or asset fetches.
 * Use explicit, normalised progress for deterministic skip/replay. */
export class SalonDuo{
  readonly root=new T.Group()
  readonly mother=new CharacterSculptor('houseLady')
  readonly daughter=new CharacterSculptor('youngMiss')
  readonly chair=salonChair()
  readonly ringAnchor=sealProp(-1)
  readonly leftRing=sealProp(1)
  readonly letter=new HandLetter()
  readonly letterAnchor=this.letter.root
  private seats=new PleatedSkirt(true)
  private walking=new PleatedSkirt(false)
  private ik=new Reach()
  private left=V()
  private right=V()
  private childLeft=V()
  private childRight=V()
  private lastPhase:SalonPhase='idle'
  private elapsed=0
  private fitted=false
  private tails?:T.Object3D

  constructor(){
    this.mother.setCranialRig(faceRigs.yan,false)
    this.daughter.setCranialRig(faceRigs.caihuan,false)
    this.root.name='灯下 · 问客'
    this.root.add(this.chair,this.mother.root,this.daughter.root,this.ringAnchor,
      this.leftRing,this.letterAnchor,this.walking.root,this.seats.root)
    this.ringAnchor.position.set(1.84,.023,2.36)
    this.letterAnchor.position.set(0,1.045,.592)
    this.ringAnchor.visible=this.letterAnchor.visible=this.leftRing.visible=false
    this.root.visible=false
  }
  private tailor(){
    for(const actor of [this.mother,this.daughter]){
      const rig=actor.parts
      // Bind the reusable clothes in neutral pose, then replace only the
      // split riding hem by a longer pleated one. Keep cuffs and upper robe.
      for(const part of rig.waist.children)if(part.name==='骑襟'||part.name==='压襟')part.visible=false
      for(const leg of rig.legs){
        leg.fan.visible=false
        for(const m of leg.leg.children)if(m instanceof T.Mesh)m.visible=false
        for(const m of leg.knee.children)if(m instanceof T.Mesh)m.visible=false
      }
      rig.satchel.visible=false
    }
    this.tails=this.daughter.root.getObjectByName('簪下发绦')
    this.fitted=true
  }

  update(dt:number,time:number,phase:SalonPhase='idle',distance=0,progress?:number){
    const changed=phase!==this.lastPhase
    this.lastPhase=phase
    this.elapsed=changed?0:this.elapsed+max(0,dt)
    const t=clamp(progress??this.elapsed/durations[phase],0,1)
    // The room is enclosed. Cull it as a whole outside the doorway;
    // neither the standing street proxy nor floating props should leak out.
    this.root.visible=distance<32
    if(!this.root.visible)return
    this.root.updateWorldMatrix(true,false)
    const examine=phase==='inspect',test=phase==='match',read=phase==='letter'
    const inspect=examine?t:phase==='idle'?0:1
    const clasp=test?t:read?1:0
    const letter=read?t:0
    const raise=smooth(clasp,.06,.45)*(1-smooth(letter,.0,.34))
    const together=smooth(clasp,.31,.7)*(1-smooth(letter,.0,.26))
    const smile=smooth(clasp,.68,.893)*(1-smooth(letter,.44,.83))
    const present=smooth(letter,.14,.58)
    const draw=smooth(letter,.58,.938)
    const unfold=smooth(letter,.643,.946)
    const transfer=smooth(inspect,.805,.851)
    const take=smooth(inspect,.627,.803)*(1-smooth(inspect,.864,1))
    const lamp=sin(time*1.74)
    const a=this.mother,b=this.daughter,m=a.parts,d=b.parts
    a.setExpression(test&&t>.73?'speak':examine&&t<.40?'speak':read&&t>.56?'listen':'rest',phase)
    b.setExpression(examine&&t>.61&&t<.873?'speak':test&&t>.36?'listen':examine&&t<.54?'tense':'rest',phase)
    a.animateDetail(time,.04,1)
    b.animateDetail(time,.066,1)
    if(!this.fitted)this.tailor()
    a.skin.uniforms.smile.value=.048+.64*smile
    b.skin.uniforms.smile.value=.552+.167*sin(2.36*time)+.127*cos(1.37*time)-.34*take

    const hip=.534
    const k=a.root.scale.y
    a.root.position.set(0,hip-k*m.body.position.y,.013)
    const fold=acos((hip/k-.067-.433*cos(.057))/.448)
    for(const {s,leg,knee,foot} of m.legs){
      leg.rotation.set(fold,0,.021*s)
      knee.rotation.set(-fold-.057,0,0)
      foot.rotation.set(.057,.071*s,0)
    }
    this.seats.update(hip)
    m.chest.rotation.set(-.04-.126*present+.108*draw-.07*take+.008*lamp,.021+.25*take,.026*take)
    const toward=smooth(inspect,.76,.9)*(1-smooth(clasp,.0,.21))
    const glance=.217*raise+.13*toward+.226*draw
    look(a,-glance+.047*smile,.119*toward+.32*take-.046*draw,.033*toward+.023*smile)
    a.setEyeLead(.113*toward+.192*take-.094*raise+.09*draw*cos(time*3.36),-glance*.92+.071*smile)
    const held=smooth(inspect,.846,.984)
    const arrival=V(.153,.847,.333)
    const left=this.left.set(.123,.68+.004*lamp,.317).lerp(V(.114,1.039,.356),raise)
    const right=this.right.set(-.109,.677+.003*lamp,.293)
    right.lerp(arrival,take)
    right.lerp(V(-.062,.837+.003*lamp,.336),held)
    right.lerp(V(-.038,.885,.353),raise)
    const tilt=.069+.127*raise+.023*sin(time*2)
    if(together>0){
      left.x-=.055*together
      right.lerp(V(left.x-.032*cos(tilt),left.y-.032*sin(tilt),left.z),together)
    }
    this.letterAnchor.position.set(0,1.045-.101*draw,.592-.255*draw)
    const turn=smooth(letter,.59,.91)
    this.letterAnchor.rotation.set(-PI*.5+(PI*.5-.678)*turn,.08-.057*turn,
      .5*PI*(1-turn)+.034*sin(time*.89)*turn,'YXZ')
    this.letterAnchor.visible=read&&letter>=.58
    this.letter.open(unfold)
    if(present){
      const width=.059+.057*unfold
      const p=this.letterAnchor.position
      left.lerp(V(width,p.y+.008-.024*turn,p.z-.04+.014*turn),present)
      right.lerp(V(-width,p.y+.008-.031*turn,p.z-.04+.014*turn),present)
    }
    const pinch=.037*together
    left.x+=pinch
    right.x-=pinch
    this.ik.bind(this.root,m)
    this.ik.solve(m.arms[0],left,-.513+.336*present+.284*together,.084+.849*raise+.143*present,.781-.593*together,-.37,.51-.43*together,together)
    this.ik.solve(m.arms[1],right,.56+.133*take-.331*together,.13+.849*raise+.12*present,.83-.642*together,-.23,.583-.51*together,together)

    this.leftRing.position.copy(left)
    this.leftRing.rotation.set(-.47+.37*raise,.28-.2*raise,tilt)
    this.leftRing.visible=true
    // A narrow support finger is under the band, so the fitted seam is
    // readable rather than buried in two intersecting palms.
    this.leftRing.position.x-=pinch
    this.leftRing.position.z+=.016+.015*together
    this.leftRing.position.y+=.013+.026*together

    // The first approach is outside the sightline of the doorway. A short
    // step, knee bend and reach produce one continuous pickup and return.
    const out=smooth(inspect,.024,.45)
    const back=smooth(inspect,.58,.803)
    const home=smooth(inspect,.866,1)
    const kneel=smooth(inspect,.316,.576)*(1-smooth(inspect,.59,.695))
    const pass=smooth(inspect,.686,.836)*(1-smooth(inspect,.854,.935))
    const travelling=out-back+pass
    const stride=sin((out*2.15+back*1.86+home)*tau)*sin(PI*(out+back+home))
    const yaw=-.239+.618*out-2.016*back+1.411*home
    const xx=.88+.969*out-1.234*back+.265*home
    const zz=-.82+2.60*out-1.408*back-1.192*home
    const ks=b.root.scale.y
    const front=.157*stride*(1-kneel)+1.298*kneel,lower=-.158*stride*(1-kneel)-1.193*kneel
    const floor=ks*(.448*cos(front)+.433*cos(lower)+.067)
    b.root.position.set(xx,floor-ks*d.body.position.y,zz)
    b.root.rotation.y=yaw
    for(const {s,leg,knee,foot} of d.legs){
      const u=front*s*(1-kneel)+front*kneel
      const v=lower*s*(1-kneel)+lower*kneel
      leg.rotation.set(u,0,s*.035)
      knee.rotation.set(v-u,0,0)
      foot.rotation.set(-v,0,0)
    }
    this.walking.root.position.set(xx,0,zz)
    this.walking.root.rotation.y=yaw
    this.walking.update(floor,kneel,stride)
    d.chest.rotation.set(-.054-1.068*kneel-.362*pass+.012*cos(time*2.36),.023*sin(time*2.41),.027*pass-.11*kneel)
    if(this.tails)this.tails.rotation.x=.787*kneel+.264*pass+.119*raise+.011*sin(time*2.417)
    look(b,.137*kneel-.038*pass-.157*raise,-.008-.054*sin(time*1.67)-.214*raise,
      -.039-.034*cos(time*1.28)-.083*raise)
    b.setEyeLead(.083*cos(time*2.69)-.114*raise,-.163*raise-.068*pass)
    const shoulder=V(xx,floor,zz)
    const pivot=(x:number,y:number,z:number)=>V(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)).add(shoulder)
    this.childLeft.copy(pivot(.074+.096*kneel,.014+.045*kneel,.213+.164*kneel))
    this.childRight.copy(pivot(-.042,.035+.043*pass,.228))
    const landing=V(1.84,.023,2.36)
    this.childRight.lerp(landing,kneel).lerp(arrival,pass)
    this.childRight.x+=.037*pass
    this.childRight.y+=.031*pass
    this.ik.bind(this.root,d)
    this.ik.solve(d.arms[0],this.childLeft,-.353*cos(yaw)+sin(yaw),-.21-.17*kneel,.791*cos(yaw)+sin(yaw)*.36,.23,.308)
    this.ik.solve(d.arms[1],this.childRight,.351*cos(yaw)+sin(yaw),-.143-.754*kneel,.808*cos(yaw)-sin(yaw)*.32,-.34,.39+.45*travelling)

    this.ringAnchor.visible=inspect>=.58&&letter<.345
    const grip=this.ringAnchor.position.set(0,-.06,0)
    if(transfer<1)this.root.worldToLocal(d.arms[1].hand.localToWorld(grip))
    grip.lerp(right,transfer)
    grip.x+=pinch
    const picked=smooth(inspect,.58,.648)
    grip.z+=.016*picked+.015*together
    grip.y+=.013*picked+.026*together
    this.ringAnchor.rotation.set(-.34+.24*together,.061+.019*together,tilt+.537*(1-together))
    if(inspect<.58)this.ringAnchor.position.copy(landing)
  }
}
