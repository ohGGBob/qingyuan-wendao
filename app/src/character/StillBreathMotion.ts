import {Euler,MathUtils,Mesh,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'
import {SeatedBrocade} from './SeatedBrocade'

type Floor=(x:number,z:number,fromY:number)=>number
type Saved={node:Object3D;pos:Vector3;scale:Vector3;q:Quaternion}
export const STILL_BREATH={sit:.91,eyes:3.16,unfold:3.47,stand:4.42} as const
const SEATED_HOLD=1.70
export type StillBreathPhase='idle'|'lower'|'quiet'|'waking'|'rise'|'settled'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const up=V(0,1),down=V(0,-1),reverse=V(0,0,1)
const {sin,cos,PI,max,min,sqrt,abs}=Math
const {clamp,lerp:mix,smootherstep:ease}=MathUtils
const band=(t:number,a:number,b:number,c:number,d:number)=>ease(t,a,b)*(1-ease(t,c,d))

/** Stationary, unarmed breathing cycle. Skips player locomotion while active.
 * sit() once, update(dt,time) before ClothSim, afterCloth() following it.
 * The final standing pose stays latched until cancel() to avoid a replay
 * while the player is reading. No access to player state, camera or plot. */
export class StillBreathMotion{
  private readonly train?:SeatedBrocade
  private stage:StillBreathPhase='idle'
  private age=0
  private lids=0
  private folded=0
  private floorLift=0
  private sustainedBreath=0
  private palmReview=0
  private faceX=0
  private faceY=0
  private readonly saved:Saved[]=[]
  private readonly sheets:Mesh[]=[]
  private readonly charm=new LapCharm()
  private readonly flags:boolean[]=[]
  private readonly slope=new Quaternion()
  private readonly inv=new Quaternion()
  private readonly q=new Quaternion()
  private readonly turn=new Euler()
  private readonly tip=V()
  private readonly aim=V()
  private readonly pole=V()
  private readonly axis=V()
  private readonly joint=V()
  private readonly plane=V()
  private readonly palm=V()
  // Stationary local patch, including the full sweep of the train. A
  // triangle seam may sit above the plane fitted under the two boots.
  private readonly drapeFloor=new Float32Array(11*13)
  constructor(readonly actor:CharacterSculptor,private readonly ground?:Floor,private readonly paving=0,tailored=false){
    if(tailored)this.train=new SeatedBrocade()
    const {body,waist,chest,neck,head,pony,satchel,scabbard,legs,arms}=actor.parts
    for(const node of [body,waist,chest,neck,head,pony,satchel,scabbard,
      ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan]),
      ...arms.flatMap(a=>[a.arm,a.elbow,a.hand,a.fingers])]){
      this.saved.push({node,pos:V(),scale:V(),q:new Quaternion()})
    }
  }
  get phase(){return this.stage}
  get active(){return this.stage!=='idle'}
  get elapsed(){return this.age}
  get seatWeight(){return this.folded}
  get lidWeight(){return this.lids}
  sit(){
    if(this.active)return false
    const {base,sword,sky,hilt}=this.actor.parts
    if(!base.visible)this.actor.animateDetail(0,.07,0)
    this.flags.splice(0,3,sword.visible,sky.visible,hilt.visible)
    for(const b of this.saved){
      b.pos.copy(b.node.position);b.q.copy(b.node.quaternion);b.scale.copy(b.node.scale)
    }
    this.sheets.length=0
    for(const o of base.children)if(o instanceof Mesh&&o.name.startsWith('织物 · '))this.sheets.push(o)
    this.charm.bind(this.actor.parts.waist)
    this.sampleFloor()
    sword.visible=sky.visible=false;hilt.visible=true
    this.stage='lower'
    this.age=this.folded=this.lids=this.sustainedBreath=this.palmReview=0
    return true
  }
  cancel(){
    if(!this.active)return
    for(const b of this.saved){
      b.node.position.copy(b.pos);b.node.quaternion.copy(b.q);b.node.scale.copy(b.scale)
    }
    const {sword,sky,hilt}=this.actor.parts
    sword.visible=this.flags[0];sky.visible=this.flags[1];hilt.visible=this.flags[2]
    this.charm.release()
    this.train?.release()
    this.actor.setLidClosure();this.actor.setEyeLead(0,0)
    this.nape()
    this.stage='idle';this.age=this.folded=this.lids=this.sustainedBreath=this.palmReview=0
    this.sheets.length=0
  }
  private sampleFloor(){
    const {base}=this.actor.parts
    const y=base.getWorldPosition(this.tip).y,scale=base.getWorldScale(this.tip).y
    const level=(x:number,z:number)=>{
      if(!this.ground)return 0
      const p=base.localToWorld(this.tip.set(x,0,z))
      const h=this.ground(p.x,p.z,y+.22)
      return Number.isFinite(h)?clamp((h-y)/scale,-.11,.11):0
    }
    const a=.365
    const gx=(level(a,0)-level(-a,0))/(2*a),gz=(level(0,a)-level(0,-a))/(2*a)
    this.slope.setFromUnitVectors(up,this.plane.set(-gx,1,-gz).normalize())
    this.inv.copy(this.slope).invert()
    let contact=0
    for(const x of [-.486,0,.486])for(const z of [-.504,-.263,0,.226]){
      contact=max(contact,level(x,z)-gx*x-gz*z)
    }
    this.floorLift=this.paving/scale+min(.029,contact)
    for(let j=0;j<13;j++)for(let i=0;i<11;i++){
      this.drapeFloor[j*11+i]=level((i-5)*.12,(j-3)*.12)+this.paving/scale
    }
  }
  private drapeHeight(x:number,z:number){
    const u=clamp(5+x/.12,0,9.999),v=clamp(3+z/.12,0,11.999)
    const i=Math.floor(u),j=Math.floor(v),k=11*j+i,a=this.drapeFloor
    return mix(mix(a[k],a[k+1],u-i),mix(a[k+11],a[k+12],u-i),v-j)
  }
  update(dt:number,time:number,sustain=false,palmReview=0){
    if(!this.active||dt<=0||!Number.isFinite(dt+time))return
    // A long cut can hold the same seated pose without starting the rise.
    // Time in the sustained part does not accumulate as age to be skipped.
    const bound=sustain?max(this.age,SEATED_HOLD):STILL_BREATH.stand
    const a=this.age=min(bound,this.age+dt)
    this.stage=a>=STILL_BREATH.stand?'settled':a>=STILL_BREATH.unfold?'rise':
      a>=STILL_BREATH.eyes?'waking':a>=STILL_BREATH.sit?'quiet':'lower'
    this.sustainedBreath+=((sustain?1:0)-this.sustainedBreath)*(1-Math.exp(-5.2*dt))
    this.palmReview=Number.isFinite(palmReview)?clamp(palmReview,0,1):0
    this.pose(a,time)
  }
  private pose(a:number,clock:number){
    const {body,chest,head,neck,waist,pony,satchel,scabbard,legs,arms}=this.actor.parts
    const anchor=ease(a,0,.192)
    // The planted leg remains folded longer as the weight transfers. A
    // brief bow precedes each change in height; the hands open last.
    const tuck=band(a,.104,.882,3.562,4.346)
    const seat=this.folded=band(a,.293,.883,3.482,4.139)
    const bow=band(a,.032,.375,.418,.901)+band(a,3.359,3.753,3.859,4.326)
    const lean=band(a,.025,.28,.311,.692)-band(a,3.541,3.773,3.797,4.201)
    const breath=band(a,.835,1.868,1.944,3.166)
    const inhale=band(a,.705,1.71,1.813,3.016)
    const quietBreath=this.sustainedBreath*band(a,.85,1.48,2.83,3.26)*(.5+.5*sin(clock*1.89))
    const awaken=band(a,3.094,3.408,3.612,4.284)
    const idle=.0047*sin(clock*1.97)
    const h=mix(.935+idle,.155+.002*inhale+.0025*quietBreath,tuck)
    this.charm.fold(band(a,.31,.744,3.67,4.142))
    this.lids=band(a,.477,.859,STILL_BREATH.eyes,3.42)
    const review=this.palmReview*seat
    this.faceX=.034*sin(a*2.23)*tuck+.12*review
    this.faceY=-.124*bow+.083*awaken-.055*seat-.08*review
    body.position.set(-.024*lean,h,.058*bow-.021*seat)
      .applyQuaternion(this.slope)
    body.position.y+=this.floorLift
    body.quaternion.copy(this.slope)
    waist.rotation.set(0,0,0)
    chest.quaternion.copy(this.inv).multiply(this.q.setFromEuler(this.turn.set(
      -.025-.261*bow+.035*breath+.010*quietBreath-.008*seat+idle,.056*lean,.041*lean,'YXZ')))
    neck.rotation.set(-.047*seat+.074*bow+.044*awaken,-.028*lean,-.029*lean)
    head.rotation.set(-.082*seat+.056*bow+.071*awaken-.011*inhale+.093*review,-.024*lean+.19*review,-.016*lean+.050*review)
    pony.rotation.set(-.073-.13*bow-.021*sin(a*3.07),.016*sin(a*1.36),.079*lean)
    satchel.rotation.set(-1.22*seat,.03*seat,-.4*seat)
    scabbard.position.set(-.217,.395*(seat-1)+.053*seat,.19+.037*seat)
    scabbard.rotation.set(0,0,-.39-.366*seat)
    for(const {s,leg,knee,foot,fan} of legs){
      const ahead=s===1
      const cross=ahead?band(a,.121,.531,3.881,4.295):band(a,.524,.899,3.485,3.894)
      const fold=band(a,.188,.776,3.655,4.276)
      const pass=sin(PI*cross)
      const x=mix(s*.121,ahead?-.026:.044,cross)+s*.052*pass
      const y=.06765+.052*pass
      const z=mix(s*.038,ahead?-.468:-.266,cross)-.019*pass
      this.aim.set(x,y-h,z-.058*bow+.021*seat).sub(leg.position)
      // The tucked leg must carry the thick inner binding clear of the
      // paving. Raise that knee slightly without disturbing either sole.
      this.pole.set(s*(.155+.956*fold),(ahead?.226:.364)*fold,-1+.894*fold)
      this.solve(leg,knee,-knee.position.y,-foot.position.y)
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      foot.rotateY(s*mix(-.101,ahead?1.79:1.886,cross))
      foot.rotateX(-.084*pass)
      fan.quaternion.copy(leg.quaternion)
      fan.scale.set(1,1-.327*tuck,1-.445*tuck)
      fan.position.set(s*(.145+.024*tuck),-.03+.026*tuck,.012*tuck)
    }
    this.train?.fit(this.actor,tuck)
    // Bring both wrists above the knees before they unfold. The longer
    // front panels need the same room on the way back to standing.
    const dressed=!!this.train&&this.actor.travelStyle!=='travel'
    for(const {s,arm,elbow,hand,fingers} of arms){
      const top=s>0
      const hold=dressed
        ?band(a,top?.095:.111,top?.90:.857,top?3.61:3.598,4.33)
        :band(a,top?.257:.103,top?1.01:.857,top?3.401:3.515,top?4.106:4.258)
      const sweep=sin(hold*PI)
      const rest=this.palm.set(s*(dressed?.106:.078),-.586,-.079).add(arm.position)
      // Preserve space for the opposite thumb while the wrists rise.
      const height=dressed?(top?.221:.163):(top?.206:.173)
      const join=this.aim.set(s*(.094-.0014*inhale),
        height+.052*breath+.042*awaken,-.224-.026*inhale)
      chest.worldToLocal(body.localToWorld(join))
      this.aim.lerp(rest,1-hold)
      this.aim.x+=s*(.144*sweep+.023*bow)
      this.aim.y+=.168*sweep+.128*bow
      this.aim.z-=.162*sweep+.074*bow
      if(top)this.aim.add(this.joint.set(.122,.253,-.036).multiplyScalar(review))
      this.aim.sub(arm.position)
      this.pole.set(s*.98,-.63,.605)
      this.solve(arm,elbow,-elbow.position.y,-hand.position.y)
      // Opposing palms nest without closing into a fist. The fingers and
      // the thumbs settle a fraction after the wrists.
      hand.quaternion.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
        .multiply(this.q.setFromEuler(this.turn.set(.049*s,-.123*s,-s*1.554,'YXZ')))
        .slerp(this.q.identity(),1-hold)
      if(top)hand.rotateX(.42*review)
      fingers.rotation.z=-s*(.102+.131*sweep-.346*band(a,.643,1.087,3.442,3.854))*(1-.63*review)
    }
    if(anchor<1)for(const b of this.saved){
      b.node.position.lerp(b.pos,1-anchor)
      b.node.quaternion.slerp(b.q,1-anchor)
      b.node.scale.lerp(b.scale,1-anchor)
    }
    if(anchor<1)this.clearEntry()
    this.nape()
    this.actor.setEyeLead(this.faceX,this.faceY)
  }
  // The saved idle pose was sampled against the collision mesh, not the
  // raised paving. While the boot rolls into the new pose, lift the root
  // bone (not the player's transform) by the actual support-plane deficit.
  private clearEntry(){
    const {base,body,legs}=this.actor.parts
    let low=0
    for(const {foot} of legs)for(const x of [-.06,.06])for(const z of [-.184,.09]){
      const p=base.worldToLocal(foot.localToWorld(this.tip.set(x,-.067,z)))
      p.y-=this.floorLift
      low=min(low,p.applyQuaternion(this.inv).y)
    }
    if(low<0)body.position.y+=(.00024-low)/(2*this.slope.w*this.slope.w-1)
  }
  private nape(){
    const {head}=this.actor.parts
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  private solve(first:Object3D,second:Object3D,a:number,b:number){
    const {axis,plane,joint,q,aim,pole}=this
    const d=clamp(aim.length(),abs(a-b)+.001,a+b-.0001)
    axis.copy(aim).normalize()
    if(!axis.lengthSq())axis.copy(down)
    plane.copy(pole).addScaledVector(axis,-axis.dot(pole))
    if(plane.lengthSq()<.000001)plane.copy(reverse).cross(axis)
    const along=(a*a-b*b+d*d)/(2*d)
    joint.copy(axis).multiplyScalar(along).addScaledVector(plane.normalize(),sqrt(max(0,a*a-along*along)))
    plane.copy(axis).multiplyScalar(d).sub(joint).normalize()
    first.quaternion.setFromUnitVectors(down,joint.normalize())
    second.quaternion.setFromUnitVectors(down,plane).premultiply(q.copy(first.quaternion).invert())
  }
  /** ClothSim owns its integration history. Only sculpt the rendered panel,
   * never its previous positions, so unpausing cannot inject velocity. */
  afterCloth(){
    if(!this.active)return
    this.actor.setEyeLead(this.faceX,this.faceY)
    this.actor.setLidClosure(this.lids||undefined)
    this.train?.afterCloth()
    for(const sheet of this.sheets){
      const geo=sheet.geometry,att=geo.getAttribute('position'),uv=geo.getAttribute('uv')
      const belt=sheet.name.endsWith('belt'),trailing=sheet.name.endsWith('robe')
      let changed=false
      for(let i=0;i<att.count;i++){
        const p=this.tip.fromBufferAttribute(att,i)
        p.y-=this.floorLift;p.applyQuaternion(this.inv)
        const f=uv.getY(i),s=uv.getX(i)-.5
        // Curl the tail behind the hips as it meets the paving. Retain
        // the moving seam and the two different sash lengths. A monotone
        // ground path avoids folding the last rows back through themselves.
        const drape=this.folded*ease(f,trailing?.338:.115,trailing?.661:.582)
        if(drape>.0001&&(belt||trailing)){
          if(trailing){
            p.z=mix(p.z,.14+.47*f+.607*max(0,f-.454)+.023*cos(s*6+f),drape)
            p.x=mix(p.x,(.236+.18*f)*s+.013*sin(6.1*f),drape)
            p.y=mix(p.y,.009+.004*sin(8*s+3*f),drape*ease(f,.568,.762))
          }else{
            const outward=att.getX(0)<0?-1:1
            const len=max(0,(outward<0?.487:.637)*f-.076)
            p.x=mix(p.x,outward*(.158+len*(.34+.2*f)+.019*sin(f*6.7))+s*.032,drape)
            p.z=mix(p.z,.062+len*(.96-.09*f)-outward*s*.014,drape)
            p.y=mix(p.y,.009+.003*sin(7*f+s*2),drape*ease(f,.228,.432))
          }
        }else if(p.y>.1)continue
        p.y=max(p.y,.007)
        p.applyQuaternion(this.slope);p.y+=this.floorLift
        if(p.y<.14)p.y=max(p.y,.007+this.drapeHeight(p.x,p.z))
        att.setXYZ(i,p.x,p.y,p.z);changed=true
      }
      if(changed){att.needsUpdate=true;geo.computeVertexNormals()}
    }
  }
}

// The dress charm is a rigid jade drop attached to a leather lace. Because
// the lace was batched with the belt, bend only its lower vertices around
// the knot; neither the belt nor the saved mesh is permanently changed.
class LapCharm{
  private stone?:Mesh
  private strap?:Mesh
  private source?:Mesh['geometry']
  private strand:number[]=[]
  private readonly home=V()
  private readonly saved=new Quaternion()
  private readonly pivot=V(0,.012,-.135)
  private readonly axis=V(1)
  private readonly p=V()
  bind(waist:Object3D){
    for(const child of waist.children){
      if(!(child instanceof Mesh)||child.name)continue
      if(child.geometry.type==='OctahedronGeometry'&&child.position.y<-.142){
        this.stone=child
        this.home.copy(child.position)
        this.saved.copy(child.quaternion)
        continue
      }
      if(this.strap)continue
      const attr=child.geometry.getAttribute('position')
      for(let i=0;i<attr.count;i++)if(attr.getY(i)<-.041&&attr.getZ(i)<-.119)this.strand.push(i)
      if(this.strand.length){
        this.strap=child
        this.source=child.geometry;child.geometry=child.geometry.clone()
      }
    }
  }
  fold(w:number){
    const k=1.687*w
    if(this.stone){
      this.stone.position.copy(this.home).sub(this.pivot).applyAxisAngle(this.axis,k).add(this.pivot)
      this.stone.quaternion.copy(this.saved);this.stone.rotateX(k)
    }
    if(this.strap&&this.source){
      const input=this.source.getAttribute('position'),out=this.strap.geometry.getAttribute('position')
      for(const i of this.strand){
        this.p.fromBufferAttribute(input,i).sub(this.pivot)
        this.p.applyAxisAngle(this.axis,k*ease(-this.p.y,.038,.145)).add(this.pivot)
        out.setXYZ(i,this.p.x,this.p.y,this.p.z)
      }
      out.needsUpdate=true;this.strap.geometry.computeVertexNormals()
    }
  }
  release(){
    if(this.stone){this.stone.position.copy(this.home);this.stone.quaternion.copy(this.saved)}
    if(this.strap&&this.source){
      const copy=this.strap.geometry
      this.strap.geometry=this.source;copy.dispose()
    }
    this.source=this.strap=this.stone=undefined
    this.strand.length=0
  }
}

