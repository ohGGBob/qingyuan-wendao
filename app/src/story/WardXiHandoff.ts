import {Group,LatheGeometry,MathUtils,Mesh,MeshStandardMaterial,SphereGeometry,Vector2,Vector3} from 'three'
import type {CharacterSculptor} from '../character/CharacterSculptor'
import {WardInnBellReach} from '../character/WardInnBellReach'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'
import type {XiQuestion} from './WardXiRules'
import type {WardXiCast} from './WardXiCast'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const ease=MathUtils.smootherstep
const profile=(r:number[][])=>new LatheGeometry(r.map(([x,y])=>new Vector2(x,y)),18)

/** Shared prop: the same small bottle must reach TWO moving hands.
 * The inventory, outfit rig and environment colliders are not touched. */
export class WardXiHandoff {
 readonly bottle=new Group()
 readonly grain:Mesh
 private readonly stopper:Mesh
 private readonly giver:WardInnBellReach
 private readonly taker:WardInnBellReach
 private readonly free:WardInnBellReach
 private readonly a
 private readonly b
 private readonly drawer=v()
 private readonly path=v()
 private readonly across=v()
 private readonly source=v()
 private readonly aim=v()
 private readonly target=v()
 private readonly passing=v()
 private readonly face=v()
 private readonly hand=v()
 private readonly side=v()
 readonly gauge={leftGap:Infinity,rightGap:Infinity,lipGap:Infinity,held:false,eaten:false}
 constructor(readonly hero:CharacterSculptor,readonly cast:WardXiCast,readonly room:WardInnRoom){
  this.giver=new WardInnBellReach(hero,1)
  const sun=cast.sun.model
  this.taker=new WardInnBellReach(sun,-1)
  this.free=new WardInnBellReach(sun,1)
  this.a=hero.parts.arms.find(a=>a.s===1)!.arm
  this.b=sun.parts.arms.find(a=>a.s===-1)!.arm
  const jade=new MeshStandardMaterial({color:0xc3d6bc,roughness:.27,metalness:.05})
  const cord=new MeshStandardMaterial({color:0x6a3a25,roughness:.84})
  const brass=new MeshStandardMaterial({color:0xeac785,roughness:.37,metalness:.31})
  this.bottle.name='给孙二狗的白瓷小瓶'
  this.stopper=new Mesh(profile([[0,.073],[.019,.073],[.022,.086],[.018,.093],[0,.093]]),cord)
  const belly=new Mesh(profile([[0,-.039],[.029,-.039],[.035,-.036],[.041,-.008],[.04,.022],[.034,.034],[.018,.052],[.017,.068],[.020,.070],[.020,.076],[0,.076]]),jade)
  const band=new Mesh(profile([[.018,.060],[.0195,.064],[.018,.068]]),brass)
  const foot=new Mesh(profile([[.033,-.037],[.034,-.036],[.035,-.033]]),brass)
  this.bottle.add(belly,band,foot,this.stopper)
  this.grain=new Mesh(new SphereGeometry(.010,9,7),new MeshStandardMaterial({color:0xd1a168,roughness:.69}))
  this.grain.name='他接下的解毒丹'
  this.bottle.visible=this.grain.visible=false
  room.group.add(this.bottle,this.grain)
 }
 clear(){
  this.giver.release();this.taker.release();this.free.release()
  this.bottle.visible=this.grain.visible=false
 }
 private reset(){
  this.gauge.leftGap=this.gauge.rightGap=this.gauge.lipGap=Infinity
  this.gauge.held=this.gauge.eaten=false
 }
 apply(q:XiQuestion|undefined){
  this.reset()
  if(q?.part!==108)return
  const step=q.page,t=q.elapsed,sun=this.cast.sun.model
  if(step!=='proffer'&&step!=='receive'&&step!=='swallow'&&step!=='reflection')return
  // The cup is centred between the actors' real shoulders. Solve in world
  // coordinates, including actor height, yaw and any translated inn parcel.
  this.a.getWorldPosition(this.source);this.b.getWorldPosition(this.target)
  this.across.subVectors(this.target,this.source).setY(0).normalize()
  this.side.set(-this.across.z,0,this.across.x)
  this.passing.copy(this.source).lerp(this.target,.5)
  this.passing.y-=.12
  const outward=this.path.copy(this.across).negate()
  const offered=step==='proffer'?ease(t,.09,.81):1
  const taken=step==='proffer'?0:step==='receive'?ease(t,.1,.81):1
  const pocket=step==='reflection'?ease(t,.04,.77):0
  const left=this.drawer.copy(this.passing).addScaledVector(this.across,-.050)
  left.lerp(this.aim.copy(this.source).addScaledVector(this.across,.213).add(v(0,-.33,0)),1-offered)
  const lh=this.giver.aim(left,outward,'palm',ease(offered,0,.31)*(1-ease(taken,0,.72)))
  if(lh)this.gauge.leftGap=lh.distanceTo(left)
  const right=this.aim.copy(this.passing).addScaledVector(this.across,.050);right.y-=.042
  right.lerp(this.hand.copy(this.target).addScaledVector(this.across,-.26).add(v(0,-.24-.18*pocket,0)),taken)
  const rh=this.taker.aim(right,this.across,'palm',ease(offered,.34,.93)*(1-ease(pocket,.65,1)))
  if(rh)this.gauge.rightGap=rh.distanceTo(right)
  const both=this.gauge.leftGap<.013&&this.gauge.rightGap<.013
  this.gauge.held=both&&offered>.999
  if(this.gauge.held)q.witness('shared')
  const pos=this.face.copy(lh??this.giver.sample('palm')).addScaledVector(this.across,.05)
  if(rh){
   this.hand.copy(rh).addScaledVector(this.across,-.05);this.hand.y+=.042
   pos.lerp(this.hand,taken>0?1:ease(offered,.96,1))
  }
  this.bottle.visible=offered>.22&&pocket<.89
  this.bottle.position.copy(this.room.group.worldToLocal(pos.clone()))
  this.bottle.rotation.z=-.048*Math.sin(Math.PI*offered)+.093*Math.sin(Math.PI*taken)
  this.stopper.visible=step!=='swallow'||t<.15
  if(step==='swallow'){
   const pick=ease(t,.03,.36),raise=ease(t,.36,.91),drop=ease(t,1.22,1.69)
   const mouth=sun.parts.head.localToWorld(this.face.set(0,-.064,-.135))
   const pad=this.drawer.copy(rh??this.taker.sample('palm')).addScaledVector(this.side,-.077)
   pad.y+=.118
   pad.lerp(mouth,raise)
   const got=this.free.aim(pad,this.across,'palm',pick*(1-drop))
   if(got){
    this.grain.visible=t>.29&&t<.84
    this.grain.position.copy(this.room.group.worldToLocal(got.clone()))
    this.gauge.lipGap=got.distanceTo(mouth)
    this.gauge.eaten=this.gauge.lipGap<.017&&raise>.999&&drop<.02
    if(this.gauge.eaten)q.witness('taken')
   }
  }
 }
}
