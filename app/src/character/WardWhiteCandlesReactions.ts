import * as T from 'three'
import type {WardMourningCast} from './WardMourningCast'
import {WardPinGesture} from './WardPinGesture'
import type {VisitorRig} from './WardVisitorMotion'
import {whiteCandleCues,type CandleRole,type CandleStep} from '../story/WardWhiteCandlesRules'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,atan2,sqrt,max,min,abs,PI}=Math
const {clamp,smoothstep:fade,lerp:mix}=T.MathUtils
const up=v(0,1,0),down=v(0,-1,0)
const people=['yan','li','liu','wang'] as const
type Person=typeof people[number]
type ParleyBody='glances'|'quietReplies'
const role:Record<Person,CandleRole>={yan:'fourth',li:'second',liu:'third',wang:'fifth'}
const stages=new Map(whiteCandleCues.map((c,i)=>[c.step,i]))
const band=(x:number,a:number,b:number,c:number,d:number)=>fade(x,a,b)*(1-fade(x,c,d))
const delta=(y:number)=>atan2(sin(y),cos(y))
const emptyHands=[new T.Quaternion(),new T.Quaternion()]
type ReactionCast=NonNullable<WardMourningCast['cast']['actors']>

/** Layered on the existing four seated models, not a parallel cast.
 * Call in place of mourn.pose, with the current step and normalized cue
 * progress. This helper has no gameplay callbacks or object destruction.
 * The east aisle retreat is evaluated absolutely, including on re-entry. */
export class WardWhiteCandlesReactions{
 private readonly pin=new WardPinGesture()
 private readonly left=v()
 private readonly right=v()
 private readonly anchor=v()
 private readonly axis=v()
 private readonly knee=v()
 private readonly pole=v()
 private readonly sole=v()
 private readonly target=v()
 private readonly tip=v()
 private readonly dims=v()
 private readonly back=new T.Matrix4()
 private readonly stamp=new T.Matrix4()
 private readonly rotation=new T.Quaternion()
 private readonly tones=new Map<VisitorRig,T.Vector3>()
 private readonly contact?:T.InstancedMesh
 private refit?:()=>void
 private previous=0
 private time=0
 constructor(private readonly mourn:WardMourningCast){
  this.contact=mourn.cast.root.children.find((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh&&o.name==='漆地 · 足影')
 }
 /** A cold pair lends its original shapes before the first salon fitting.
  * On a later reborrow the owner can therefore restore the old, unfitted
  * proportions. Remember only the static tailoring of our first active
  * sitting; never retain rotations, materials, ledger or dialogue state. */
 private borrowFit(r:VisitorRig){
  const b=r.actor.parts
  if(this.refit){
   if(b.waist.scale.x===1&&r.actor.params.build!==0)this.refit()
   return
  }
  const sizing=[b.waist,b.chest,b.neck].map(node=>({node,scale:node.scale.clone()}))
  const arms=b.arms.map(({arm,fingers})=>({arm,x:arm.position.x,fingers,p:fingers.position.clone()}))
  const visibility=[b.pony,...b.legs.map(l=>l.fan)].map(node=>({node,visible:node.visible}))
  this.refit=()=>{
   for(const {node,scale} of sizing)node.scale.copy(scale)
   for(const {arm,x,fingers,p} of arms){arm.position.x=x;fingers.position.copy(p)}
   for(const {node,visible} of visibility)node.visible=visible
  }
 }
 /** The existing seat and foot positions are the source of truth. Both
  * heels carry the rise, then alternate support in three distinct steps.
  * All positions here are relative to the upper doorway, not world zero. */
 private retreat(r:VisitorRig,t:number){
  const b=r.actor.parts,scale=r.actor.root.scale.y,seat=this.mourn.cast.root
  const rise=fade(t,.012,.298)
  const step1=fade(t,.236,.453),step2=fade(t,.453,.727),step3=fade(t,.727,.976)
  const lift1=4*step1*(1-step1),lift2=4*step2*(1-step2),lift3=4*step3*(1-step3)
  const left=b.legs[0].foot.getWorldPosition(this.left).sub(seat.position)
  const right=b.legs[1].foot.getWorldPosition(this.right).sub(seat.position)
  const ankle=.067*scale,base=r.yaw
  left.lerp(this.target.set(2.365,ankle,-4.958),step1).lerp(this.target.set(2.833,ankle,-4.94),step3)
  right.lerp(this.target.set(2.614,ankle,-5.18),step2)
  left.y=ankle+.061*lift1+.049*lift3
  right.y=ankle+.066*lift2
  const centre=this.target.lerpVectors(left,right,.5);centre.y=0
  r.position.lerp(centre,rise)
  r.yaw=base+(-1.49-base)*fade(t,.19,.692)+.047*lift3
  r.frame.rotation.y=r.yaw
  r.seated=1-rise;r.stride=.75*lift1-.98*lift2+.54*lift3
  const travel=lift1+lift2+lift3
  let h=mix(.534,scale*(.936-.025*travel),rise)
  const inverse=this.rotation.setFromAxisAngle(up,PI-r.yaw)
  for(const [i,l] of b.legs.entries()){
   const f=i?right:left
   const d=this.axis.subVectors(f,r.position).applyQuaternion(inverse).divideScalar(scale).divide(b.waist.scale).sub(l.leg.position)
   const reach=sqrt(max(0,.88091**2-d.x*d.x-d.z*d.z))
   h=min(h,f.y+scale*b.waist.scale.y*(reach-l.leg.position.y))
  }
  r.height=h
  r.actor.root.position.set(0,h-scale*b.body.position.y,0)
  b.waist.updateWorldMatrix(true,false)
  this.back.copy(b.waist.matrixWorld).invert().multiply(seat.matrixWorld)
  for(const [i,l] of b.legs.entries()){
   const goal=this.axis.copy(i?right:left).applyMatrix4(this.back).sub(l.leg.position)
   const a=-l.knee.position.y,d=-l.foot.position.y,len=clamp(goal.length(),abs(a-d)+.001,a+d-.00001)
   const q=(len*len+a*a-d*d)/(2*len)
   goal.normalize()
   const pole=this.pole.set(.037*l.s,0,-1)
   pole.addScaledVector(goal,-pole.dot(goal)).normalize()
   const top=this.knee.copy(goal).multiplyScalar(q).addScaledVector(pole,sqrt(max(0,a*a-q*q)))
   const lower=this.sole.copy(goal).multiplyScalar(len).sub(top)
   l.leg.quaternion.setFromUnitVectors(down,top.normalize())
   const shin=this.rotation.setFromUnitVectors(down,lower.normalize())
   l.knee.quaternion.copy(l.leg.quaternion).invert().multiply(shin)
   const shoe=i?mix(base,-1.49,step2):mix(mix(base,-1.27,step1),-1.49,step3)
   l.foot.quaternion.copy(shin).invert();l.foot.rotateY(shoe-r.yaw)
  }
  r.hem.update(h,r.seated,r.stride,.48*travel)
  // Unfold the garment around the stool rim while the pelvis clears it.
  // WardHem regenerates its dynamic cloth from rest on the next pose.
  const cloth=r.hem.mesh.geometry
  if(t>.05&&t<.57){
   const centre=this.axis.subVectors(this.mourn.cast.stools.liu.position,r.position)
    .applyAxisAngle(up,-r.yaw)
   const p=cloth.getAttribute('position')
   let changed=false
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)-centre.x,z=p.getZ(i)-centre.z,y=p.getY(i)
    if(y>.60||x*x+z*z>.227*.227)continue
    const d=max(.001,sqrt(x*x+z*z))
    const reach=(.227-d)*(1-fade(y,.46,.60))*(1-fade(d,.199,.227))/d
    p.setXYZ(i,p.getX(i)+x*reach,y,p.getZ(i)+z*reach)
    changed=true
   }
   if(changed){p.needsUpdate=true;cloth.computeVertexNormals()}
  }
  cloth.computeBoundingBox()
 }
 private direct(group:ReactionCast,id:Person,step:CandleStep,q:number,speaker:CandleRole|undefined,away:number,t:number,body?:ParleyBody){
  const r=group[id],actor=r.actor,b=actor.parts,skin=actor.skin.uniforms
  if(!this.tones.has(r))this.tones.set(r,(skin.tone.value as T.Vector3).clone())
  const li=id==='li',third=id==='liu',fourth=id==='yan'
  const live=role[id]===speaker
  const pulse=band(q,0,.133,.82,1),line=live?pulse:0
  const glance=body==='glances'?band(q,.04+.045*people.indexOf(id),.36,.74,1):0
  const lowered=li&&body==='quietReplies'?band(q,.02,.38,.86,1):0
  const joined=id==='wang'&&body==='quietReplies'?band(q,.08,.51,.93,1):0
  const speak=step==='hesitate'?0:line
  const waver=li&&step==='hesitate'?bellLip(q):0
  const laugh=third&&step==='laugh'?band(q,.02,.4,.68,1):0
  const shiver=li&&step==='silence'?pulse*sin(q*63):0
  const alarm=third&&step==='retreat'?band(q,0,.23,.78,1):0
  const hush=fourth?(step==='interrupt'?fade(q,.04,.52):step==='local'?1-fade(q,.15,.88):0):0
  const hold=third?fade(away,.034,.455):0
  const pale=third?fade(away,.01,.26):step==='smile'?fade(q,.04,.56):step==='observed'?1:0
  const pause=li&&step==='recognised' ? .08*line:0
  const tone=skin.tone.value as T.Vector3
  tone.copy(this.tones.get(r)!)
  tone.x+=.014*pale;tone.y+=.071*pale;tone.z+=.085*pale
  const voice=.53+.29*sin(q*26.7+r.offset)+.16*sin(q*48.9+.3)
  skin.syllable.value=max(.094*waver,speak*(.24+.53*voice),.32*alarm)
  skin.smile.value=.52*laugh-.12*hold-.096*pale+(third&&body==='quietReplies'?.27*pulse:0)
  skin.focus.value=clamp(.22*line+.45*pale+.18*abs(shiver),0,1)
  // Keep the shoulders quiet before the pulse lands. A glance leads the
  // turn, then the visitor leans back, closes her eyes and answers.
  const eye=this.anchor
  const near=fourth&&step==='intervene'?pulse:glance*.67
  const other=li?group.yan:group.li
  const x=mix(eye.x,other.position.x,near),z=mix(eye.z,other.position.z,near)
  const bearing=delta(atan2(x-r.position.x,z-r.position.z)-r.yaw)
  const look=clamp(bearing,-1.36,1.36)*(1-fade(abs(bearing),2.56,PI))
  const breath=.008*sin(2.2*t+r.offset)
  const lean=-.036-.052*line-.19*laugh+.131*hush+pause-.19*bellRise(away)*Number(third)
  b.chest.rotation.set(lean+breath,.255*look,.012*shiver+.036*laugh+.025*alarm)
  b.head.rotation.set(.055-.12*laugh+.067*alarm+.025*line*cos(q*14)+.057*hush+.37*lowered,
   .555*look-.064*line,.028*sin(t*1.47+r.offset)+.051*waver-.092*hush)
  b.head.updateMatrix();skin.nape.value.setFromMatrix4(b.head.matrix).invert()
  actor.setEyeLead(-.144*look,-.047*line-.09*hold-.17*lowered)
  if(hush>.005)actor.followLid(hush)
  else if(laugh>.13)actor.followLid(laugh*.49)
  // The earlier scene's folio is absent. Rest both hands independently
  // instead of holding an invisible sheet throughout this conversation.
  const request=id==='wang'&&step==='request'?pulse:0
  const accuse=li&&step==='accuse'?pulse:0
  for(let i=0;i<2;i++){
   const side=i?-1:1,hand=r.hands[i],gesture=i===1?1:.18
   const lift=gesture*(.121*accuse+.083*near+.074*request+.035*waver+.106*laugh+.228*alarm)
   const x=side*(.102+.075*(1-r.seated)+.051*alarm-.063*joined)
   const y=r.height+.126*r.seated+(i?-.007:.017)+lift+.015*shiver
   const z=.181+.124*r.seated-.053*lift+.046*accuse+.011*r.stride*side+.019*joined
   r.local(hand,x,y,z)
   r.hold[i]=.38*joined
  }
  r.reach(emptyHands)
 }
 private shadows(group:ReactionCast){
  const mesh=this.contact
  if(!mesh)return
  const root=this.mourn.cast.root
  let count=Object.keys(this.mourn.cast.stools).length
  const shadow=(point:T.Vector3,w:number,d:number,yaw:number)=>{
   this.stamp.makeRotationY(yaw).scale(this.dims.set(w,1,d)).setPosition(point.x,.015,point.z)
   mesh.setMatrixAt(count++,this.stamp)
  }
  for(const id of people){
   const r=group[id]
   if(!r.frame.visible)continue
   shadow(r.local(this.tip,0,0,.263*r.seated),.78,.68+.27*r.seated,r.yaw)
   for(const l of r.actor.parts.legs){
    const p=this.tip.set(0,-.067,-.052).applyMatrix4(l.foot.matrixWorld).sub(root.position)
    const s=1-.53*fade(p.y,.011,.074)
    shadow(p,.238*s,.478*s,r.yaw)
   }
  }
  mesh.count=count;mesh.instanceMatrix.needsUpdate=true
 }
 pose(time:number,step:CandleStep,progress:number,subject?:T.Vector3,parley?:{speaker:CandleRole|null;pin:number;body?:ParleyBody}){
  const i=stages.get(step)
  if(i===undefined||!Number.isFinite(time)||!Number.isFinite(progress))return
  this.time=time
  this.mourn.pose(time)
  const c=this.mourn.cast,a=c.actors
  if(!a)return
  this.borrowFit(a.yan)
  const q=clamp(progress,0,1),damaged=c.room.sideTable.box.min.y>c.room.floor+2
  const away=!damaged?0:step==='retreat'?q:(i>stages.get('retreat')! ? 1:0)
  if(away>0)this.retreat(a.liu,away)
  else if(this.previous>0)a.liu.hem.mesh.geometry.computeBoundingBox()
  this.previous=away
  if(step==='toSeat')this.anchor.set(0,0,.65)
  else if(step==='sit')this.anchor.set(mix(.02,-.693,q),0,mix(-3.3,-2.691,q))
  else if(i>=stages.get('pair')!)this.anchor.set(-2.87,0,-7)
  else this.anchor.set(-.693,0,-2.691)
  if((parley||step==='toSeat'||step==='search')&&subject&&Number.isFinite(subject.x+subject.z)){
   this.anchor.subVectors(subject,c.root.position)
  }
  for(const id of people)this.direct(a,id,step,q,parley?parley.speaker??undefined:whiteCandleCues[i].speaker,away,time,parley?.body)
  // updateWorldMatrix alone does not refresh SkinnedMesh.bindMatrixInverse.
  // The frame is authoritative even before a renderer has seen this room.
  if(parley?.pin)this.pin.apply(a.yan,parley.pin)
  c.root.updateMatrixWorld(true)
  this.shadows(a)
 }
 /** Keep ownership with the host. Use park() on the cast when releasing it. */
 cancel(){
  const c=this.mourn.cast
  for(const [r,tone] of this.tones)(r.actor.skin.uniforms.tone.value as T.Vector3).copy(tone)
  this.tones.clear()
  if(this.mourn.visible){
   this.mourn.pose(this.time)
   c.actors?.liu.hem.mesh.geometry.computeBoundingBox()
   c.root.updateMatrixWorld(true)
   if(c.actors)this.shadows(c.actors)
  }
  this.previous=0
 }
}

const bellLip=(x:number)=>band(x,.06,.23,.33,.54)+.78*band(x,.57,.65,.71,.86)
const bellRise=(x:number)=>band(x,.012,.115,.14,.327)
