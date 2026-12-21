import {MathUtils,Scene,Vector3} from 'three'
import {CharacterSculptor} from '../character/CharacterSculptor'
import {SkeletonAnimator} from '../character/SkeletonAnimator'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'
import type {Player} from '../types'
import {WardXiExit} from './WardXiExit'
import type {XiQuestion} from './WardXiRules'

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const turn=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
const ease=MathUtils.smoothstep
const role={
 sun:{name:'孙二狗',look:'dockBroker',start:[-1.73,.98],end:[.20,-3.37]},
 xi:{name:'席铁牛',look:'dockStrongman',start:[1.51,.86],end:[1.10,-5.24]},
 qu:{name:'曲魂',look:'broad',start:[2.43,1.64],end:[-1.81,-2.24]}
} as const
type Role=keyof typeof role
function visitor(id:Role,scene:Scene,room:WardInnRoom,inside:boolean){
 const r=role[id],model=new CharacterSculptor(r.look)
 model.root.name='客栈候客 · '+r.name
 const b=model.parts
 b.sword.visible=b.sky.visible=b.scabbard.visible=b.satchel.visible=false
 const local=(x:number,z:number)=>room.group.localToWorld(v(x,0,z))
 const lane=id==='xi'?.17:id==='sun'?-.12:0
 // The grille leaves open a .59 m safe half-width down to local z=-1.35.
 // Do not cut diagonally through the lintel or the projecting jambs.
 const path=[local(r.start[0],r.start[1]),local(lane,.87),local(lane,-1.56),local(id==='xi'?1.10:id==='sun'?.20:-1.05,-2.24),local(r.end[0],r.end[1])]
 const at=inside?path.length:1
 const p:Player={position:path[at-1].clone(),velocity:v(),mode:'ground',yaw:room.heading,
  health:100,maxHealth:100,qi:0,maxQi:0,stamina:100,maxStamina:100,invulnerable:0,herbs:0,stones:0,pearls:0}
 model.root.position.copy(p.position);scene.add(model.root)
 const animator=new SkeletonAnimator(model,()=>room.threshold.y)
 return {id,path,p,at,model,animator}
}
type Actor=ReturnType<typeof visitor>
export class WardXiCast {
 readonly sun:Actor
 readonly xi:Actor
 readonly qu:Actor
 readonly actors:Actor[]
 private readonly delta=v()
 private readonly spot=v()
 private readonly target=v()
 private readonly through=v()
 private follow=false
 readonly exit:WardXiExit
 private gone=false
 private readonly stand
 private readonly meet
 private readonly lens={eye:v(),focus:v(),fov:47,blend:1,shot:'inn-wait',allowReduced:true}
 constructor(scene:Scene,readonly room:WardInnRoom,inside:boolean){
  this.sun=visitor('sun',scene,room,inside)
  this.xi=visitor('xi',scene,room,inside)
  this.qu=visitor('qu',scene,room,inside)
  this.actors=[this.xi,this.sun,this.qu]
  this.exit=new WardXiExit(this.actors)
  this.stand=room.group.localToWorld(v(-1.46,1.43,-5.16))
  // Leave room for the short, narrow travel rig as well as the default.
  // Centre the exchange over the open strip in front of the mattress.
  this.meet=room.group.localToWorld(v(-.555,0,-4.555))
  this.follow=inside
 }
 finish(){
  this.gone=true
  for(const a of this.actors){a.model.root.visible=false;a.model.root.removeFromParent()}
 }
 get settled(){
  return this.ready&&this.exit.home&&!this.gone&&this.sun.p.position.distanceToSquared(this.sun.path[this.sun.path.length-1])<.008**2
 }
 get ready(){return this.actors.every(a=>a.at===a.path.length)}
 private move(a:Actor,i:number,h:number,p:Player,alongExit:boolean,ask?:XiQuestion){
  const pos=a.p.position,goal=a.path[a.at],lead=this.actors[i-1]
  const free=this.follow&&goal&&(!lead||lead.at>=3)
  let speed=0
  if(alongExit){
   const point=this.exit.position(a.id,this.spot)
   this.delta.subVectors(point,pos)
   speed=h>0?this.delta.length()/h:0
   if(speed>0)this.delta.normalize()
   pos.copy(point)
  }else if(!goal&&a.id==='sun'&&h>0){
   // Actual steps between the wall-side mark and the seated host. Undo on
   // cancellation by walking back instead of teleporting the visitor.
   const end=ask?.invitedCloser?this.meet:a.path[a.path.length-1]
   this.delta.subVectors(end,pos).setY(0)
   const d=this.delta.length()
   if(d>.001){
    this.delta.normalize();const stride=Math.min(h*1.46,d)
    pos.addScaledVector(this.delta,stride)
    speed=stride/h
   }
   if(end===this.meet&&d<.009)ask?.witness('near')
  }else if(free&&h>0){
   this.delta.subVectors(goal,pos).setY(0)
   const range=this.delta.length()
   const step=Math.min(range,h*(i===2?1.70:2.13))
   this.delta.normalize()
   this.spot.copy(pos).addScaledVector(this.delta,step)
   const clear=(s:Vector3,r:number)=>this.spot.distanceToSquared(s)>r*r||this.spot.distanceToSquared(s)>pos.distanceToSquared(s)
   if(clear(p.position,.655)&&this.actors.every(other=>other===a||clear(other.p.position,.64))){
    pos.copy(this.spot);speed=step/h
    if(range-step<.001)a.at++
   }
  }
  if(speed>0)a.p.velocity.copy(this.delta).multiplyScalar(speed)
  else a.p.velocity.set(0,0,0)
  this.target.copy(ask?this.stand:p.position).sub(pos)
  const d=speed>.08?this.delta:this.target
  const yaw=Math.atan2(d.x,-d.z)
  a.p.yaw+=turn(yaw-a.p.yaw)*(1-Math.exp(-h*12))
  a.model.root.position.copy(pos)
  a.model.root.rotation.y=Math.PI-a.p.yaw
 }
 update(p:Player,dt:number,clock:number,inRoom:boolean,ask:XiQuestion|undefined,nod:number){
  if(this.gone)return
  const h=MathUtils.clamp(dt,0,.08)
  const alongExit=ask?.dismissing||!this.exit.home
  if(alongExit)this.exit.advance(h,!!ask?.dismissing)
  if(inRoom&&this.room.group.worldToLocal(this.through.copy(p.position)).z< -1.84)this.follow=true
  const page=ask?.page,age=ask?.elapsed??0
  for(const [i,a] of this.actors.entries()){
   this.move(a,i,h,p,alongExit,ask)
   const actor=a.model
   actor.root.visible=page!=='still'
   if(!actor.root.visible)continue
   const speaking=ask?.line.who===role[a.id].name&&page!=='swallow'||page==='voices'&&a.id!=='qu'
   const tense=a.id==='sun'&&(page==='wary'||page==='caution'||page==='promise'||page==='duty'||page==='obey'||page==='warning')
   actor.setExpression(speaking?'speak':tense?'tense':'listen',page??'welcome')
   a.animator.update(h,a.p,null,clock+i*.18,false,true)
   actor.animateDetail(clock+i*.173,.027,a.p.position.distanceTo(p.position))
   const b=actor.parts
   b.sword.visible=b.sky.visible=b.scabbard.visible=b.satchel.visible=false
   actor.setVocalPose(speaking?(.12+.32*Math.sin(29*age)**2)*(1-ease(age,.66,1.16)):0)
   if(a.id!=='qu'){actor.setEyeLead(0,0);actor.setLidClosure(0)}
   if(page==='dismiss'&&a.id!=='qu'){
    const bow=ease(age,.06,.42)*(1-ease(age,.65,1.06))
    b.chest.rotation.x+=.24*bow;b.head.rotation.x+=.085*bow
   }else if(page==='voices'&&a.id!=='qu'){
    const lean=ease(age,0,.22)*(1-ease(age,.50,1.05))
    b.chest.rotation.x+=.095*lean;b.head.rotation.x-=.075*lean
   }else if(page==='recall'&&a.id==='xi'){
    const lower=ease(age,0,.53)*(1-ease(age,1.1,1.55))
    b.head.rotation.x+=.22*lower;b.head.rotation.y+=.16*lower
    actor.setEyeLead(-.11*lower,-.18*lower)
   }else if(page==='valley'&&a.id==='xi'){
    const lift=ease(age,.04,.35)*(1-ease(age,.57,.98))
    b.chest.rotation.x-=.072*lift;b.head.rotation.x-=.12*lift
   }else if(a.id==='sun'){
    const duck=nod+.79*Number(page==='promise'||page==='obey'||page==='consent')*ease(age,.02,.36)*(1-ease(age,.54,.98))
    b.chest.rotation.x+=.14*duck;b.head.rotation.x+=.13*duck
    if(page==='swallow'){
     const tip=ease(age,.80,1.01)*(1-ease(age,1.15,1.54))
     b.head.rotation.x-=.115*tip;actor.setLidClosure(.58*tip);actor.setVocalPose(.18*tip)
    }
    if(page==='wary'||page==='offer'||page==='duty'){
     const t=ease(age,.1,.45)
     b.head.rotation.y+=.32*t;actor.setEyeLead(.17*t,-.09*t)
    }
   }else if(a.id==='xi'&&page==='eager'){
    const lift=ease(age,0,.28)*(1-ease(age,.56,1.08))
    const arm=b.arms[0]
    arm.arm.rotateX(.54*lift);arm.elbow.rotateX(.61*lift);arm.arm.rotateZ(.21*arm.s*lift)
    b.chest.rotation.z+=.04*lift
   }else if(a.id==='qu'){actor.setEyeLead(0,-.06);actor.setVocalPose(0)}
   b.head.updateMatrix();actor.skin.uniforms.nape.value.setFromMatrix4(b.head.matrix).invert()
   actor.root.updateMatrixWorld(true)
  }
  if(page==='withdraw'&&this.exit.out&&this.actors.every(a=>this.room.group.worldToLocal(this.through.copy(a.p.position)).z>.71))ask?.witness('outside')
 }
 camera(ask:XiQuestion|undefined,opening:boolean,steady:boolean){
  const k=steady&&!opening?'pair':ask?.line.focus??(opening?'hall':'pair')
  const s=this.lens,tall=innerWidth/Math.max(1,innerHeight)<.84
  const put=(p:Vector3,x:number,y:number,z:number)=>this.room.group.localToWorld(p.set(x,y,z))
  s.shot='xi-'+k;s.fov=tall?59:44
  switch(k){
   case 'hall':
    put(s.eye,-2.74,1.84,3.36);put(s.focus,.01,tall?.98:1.17,.59);s.fov=tall?81:51;break
   case 'quHun':
    put(s.eye,.05,1.68,-3.51);this.qu.model.headPoint(s.focus);s.focus.y-=tall?.34:.22;s.fov=tall?58:37;break
   case 'retreat':
    put(s.eye,-2.27,1.97,-5.77);put(s.focus,.04,tall?.92:1.13,-1.75);s.fov=tall?69:48;break
   case 'alone':
    put(s.eye,1.69,1.68,-3.03);put(s.focus,-1.24,tall?1.00:1.16,-5.19);s.fov=tall?57:39;break
   case 'passing':
    put(s.eye,-1.73,1.59,-3.57);put(s.focus,-1.052,tall?1.05:1.19,-4.71);s.fov=tall?56:38;break
   case 'guest':
    put(s.eye,-1.66,1.54,-3.74);this.sun.model.headPoint(s.focus);s.focus.y-=tall?.34:.24;s.fov=tall?59:46;break
   case 'sun':
    put(s.eye,-.75,1.58,-4.61);this.sun.model.headPoint(s.focus);s.focus.y-=tall?.26:.17;break
   case 'xi':
    put(s.eye,-.28,1.53,-4.87);this.xi.model.headPoint(s.focus);s.focus.y-=tall?.26:.17;break
   case 'hero':
    if(ask?.invitedCloser)put(s.eye,-.34,1.37,-5.87)
    else put(s.eye,.33,1.38,-4.45)
    s.focus.copy(this.stand);s.focus.y-=tall?.26:.12;break
   case 'silent':
    put(s.eye,1.81,1.83,-2.15);put(s.focus,-.61,tall?1.02:1.28,-4.98);s.fov=tall?71:51;break
   default:
    put(s.eye,-2.38,1.96,-2.70);put(s.focus,.05,tall?.90:1.18,-4.98);s.fov=tall?80:56
  }
  return s
 }
}
