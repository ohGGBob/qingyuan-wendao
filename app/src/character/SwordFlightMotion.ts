import {MathUtils,Matrix4,Vector3,type Bone} from 'three'
import type {Player} from '../types'
import type {CharacterSculptor} from './CharacterSculptor'

export type SwordFlightRevision='legacy'|'balanced-sword-r1'
type Ground=(x:number,z:number,fromY:number)=>number
type Stage='idle'|'ride'|'dismount'|'catch'
const {clamp,lerp,smoothstep:step}=MathUtils
const {sin,cos,PI,max,min,abs}=Math
const sole=.067 // boot mesh below its ankle; the body capsule stays untouched
const p3=()=>new Vector3()

/**
 * Render-only pose layer for normal sword riding. Physics owns the first
 * rising step, horizontal/vertical travel and the exact collision contact.
 * Neither this layer nor the visible blade extends colliders or air time.
 */
export class SwordFlightMotion {
  private stage:Stage='idle'
  private age=0
  private seen=false
  private oldMode:Player['mode']|null=null
  private oldY=0
  private readonly previous=p3()
  private readonly inverse=new Matrix4()
  private readonly baseInverse=new Matrix4()
  private readonly work=p3()
  private readonly probe=p3()
  private readonly mountFeet=[p3(),p3()]
  private readonly catchFeet=[p3(),p3()]
  private readonly nominalScale=p3()
  private readonly nominalPosition=p3()
  private meet=0
  private riseLoad=0
  private handBlend=0
  private carry=0
  private flex=0
  private severity=0
  private incomingHip=0
  private height=0
  private flightScale=1
  private openFrom=.27
  private retractFrom=1
  private preparedLanding=false
  private alertWeight=0
  private groundSpeed=0
  private modified=false
  constructor(private actor:CharacterSculptor,private floor?:Ground){
    const {sky}=actor.parts
    this.nominalScale.copy(sky.scale);this.nominalPosition.copy(sky.position)
  }
  get rides(){return this.stage==='ride'}
  reset(){
    this.stage='idle';this.seen=false;this.oldMode=null;this.oldY=0;this.alertWeight=0
    this.restore()
  }
  private restore(){
    if(!this.modified)return
    const {sky}=this.actor.parts
    sky.scale.copy(this.nominalScale);sky.position.copy(this.nominalPosition)
    this.modified=false
  }
  private stash(out:Vector3[]){
    const {base,legs}=this.actor.parts
    base.updateWorldMatrix(true,false);this.baseInverse.copy(base.matrixWorld).invert()
    for(const [i,part] of legs.entries())part.foot.getWorldPosition(out[i]).applyMatrix4(this.baseInverse)
  }
  advance(dt:number,p:Player,eligible:boolean,combatStance:boolean){
    const mode=p.mode,y=p.position.y,{x,y:vy,z}=p.velocity
    const moved=this.seen?p.position.distanceToSquared(this.previous):0
    this.groundSpeed=Math.hypot(x,z)
    this.alertWeight=lerp(this.alertWeight,combatStance?1:0,1-Math.exp(-20*dt))
    // Leave interrupted takeoffs, teleports, drags up walls and plunges to
    // their original owners. No stale pose is restarted halfway through.
    if(!eligible||moved>(2.8+dt*p.velocity.length())**2)this.stage='idle'
    else if(mode==='fly'&&this.seen&&(this.oldMode==='ground'||this.oldMode==='air')){
      this.stash(this.mountFeet)
      this.openFrom=this.modified&&this.actor.parts.sky.visible?Math.max(.27,this.flightScale):.27
      this.stage='ride';this.age=0
    }else if(this.stage==='ride'&&mode==='air'){
      this.retractFrom=this.flightScale
      // An interrupted mount/unpowered drop is not a rehearsed dismount.
      // Collapse the visible sword, but hand its actual fall to stock IK.
      this.preparedLanding=this.age>=.256
      this.stage='dismount';this.age=0
    }else if(this.stage==='dismount'&&this.preparedLanding&&mode==='ground'){
      this.stash(this.catchFeet)
      this.incomingHip=this.actor.parts.body.position.y
      this.severity=clamp(-this.oldY/13,.32,1)
      this.stage='catch';this.age=0
    }else if(!(this.stage==='ride'&&mode==='fly'||this.stage==='dismount'&&mode==='air'||this.stage==='catch'&&mode==='ground'))this.stage='idle'
    else if(this.stage==='catch'&&(this.age>=.32||this.groundSpeed>6.8))this.stage='idle'
    if(this.stage==='idle')this.restore()
    else this.age+=dt
    this.seen=eligible
    this.previous.copy(p.position);this.oldMode=mode;this.oldY=vy
    this.meet=this.riseLoad=this.handBlend=this.carry=this.flex=0
    if(this.stage==='ride'){
      this.riseLoad=step(this.age,0,.066)*(1-step(this.age,.10,.25))
      this.handBlend=step(this.age,.009,.21)
    }
    if(this.stage==='dismount'&&this.preparedLanding&&vy<-.45&&this.floor){
      const {x,z}=p.position
      // Prioritize the plane at the player's height; don't reach toward a
      // distant floor through a hole, or a ledge on the far side of a wall.
      const h=this.floor(x,z,y+.12)
      const rx=cos(p.yaw)*.16,rz=-sin(p.yaw)*.16
      const fx=sin(p.yaw)*.13,fz=-cos(p.yaw)*.13
      const side=this.floor(x+rx,z+rz,y+.12),fore=this.floor(x+fx,z+fz,y+.12)
      this.height=y-h
      if(Number.isFinite(h+side+fore)&&this.height>=-.013&&abs(h-side)<.07&&abs(h-fore)<.07)
        this.meet=(1-step(this.height,.055,.47))*step(this.age,.016,.109)
    }
    if(this.stage==='catch'){
      this.carry=(1-step(this.age,0,.10))*(1-step(this.groundSpeed,1.7,6.35))
      this.flex=step(this.age,.009,.089)*(1-step(this.age,.103,.295))*this.severity*(1-step(this.groundSpeed,2.7,6.5))
    }
  }
  blade(sky:Bone,flying:boolean){
    if(!this.rides&&this.stage!=='dismount'){this.restore();return}
    const out=this.stage==='dismount'
    const closing=out?step(this.age,0,.148):0
    this.flightScale=out?this.retractFrom*(1-.82*closing):lerp(this.openFrom,1,step(this.age,0,.201))
    sky.visible=out?closing<1&&this.meet<.18:flying
    // Longitudinal opening collapses towards the actual support point,
    // not a blade point metres ahead or behind. No extra mesh/light.
    sky.scale.set(this.nominalScale.x*lerp(.67,1,this.flightScale),
      this.nominalScale.y*this.flightScale,this.nominalScale.z*lerp(.70,1,this.flightScale))
    sky.position.set(this.nominalPosition.x,this.nominalPosition.y-(out?.057:.043)*(1-this.flightScale),
      this.nominalPosition.z*this.flightScale)
    sky.updateMatrix();this.modified=true
  }
  torso(body:Bone,waist:Bone,chest:Bone,impact:number){
    if(this.rides){
      body.position.x-=.027*this.riseLoad
      body.position.y-=.064*this.riseLoad
      body.position.z-=.035*this.riseLoad
      chest.rotation.x-=.102*this.riseLoad
      chest.rotation.y-=.090*this.riseLoad
    }else if(this.stage==='dismount'){
      body.position.y-=.044*this.meet
      body.position.z-=.025*this.meet
      chest.rotation.x-=.096*this.meet
    }else if(this.stage==='catch'){
      const controlled=Math.max(this.carry,this.flex)
      const received=this.incomingHip-.019*this.severity*step(this.age,0,.068)
      body.position.y=lerp(body.position.y+.126*impact*controlled,received,max(.97*this.carry,.74*this.flex))
      body.position.x+=.022*this.flex
      body.position.z+=.044*impact*controlled-.034*this.flex
      waist.rotation.y+=.044*this.flex
      chest.rotation.x+=.21*impact*controlled-.112*this.flex
      chest.rotation.z+=.042*this.flex
    }
  }
  // Applies after the ordinary gait targets are resolved. A real bearing
  // boot is never moved by this layer, including the first grounded frame.
  boot(goal:Vector3,s:number,leg:Bone,bearing:boolean,legacyPitch:number){
    const {sky,base,waist}=this.actor.parts,i=(s+1)/2
    if(this.rides){
      const loaded=step(this.age,s<0?.014:.067,s<0?.163:.251)
      // The local Z is the top of the old blade's cross section here
      // (its nose is local +Y). Convert through the blade AND character
      // frames, so length deployment and banking carry the contact.
      this.work.set(s*.0025,s<0?.515:.335,s<0?.014:.015).applyMatrix4(sky.matrix)
      this.work.y+=sole
      this.work.lerp(this.mountFeet[i],1-loaded)
      this.work.y+=(s<0?.053:.090)*sin(PI*loaded)
      this.toLeg(goal,base,waist,leg,this.work)
      return {pitch:lerp(0,s<0?.08:-.23,sin(PI*loaded)),yaw:lerp(0,s<0?.113:-.138,loaded),clear:0}
    }
    if(this.stage==='dismount'&&this.meet>0&&this.floor){
      // The armed gait opens the feet and puts the catching boot ahead
      // of the calm stance. Align with that seam, without deciding the
      // physical support foot or snapping to a proximity flag.
      const x=s*lerp(.123,.157,this.alertWeight)
      const z=s<0?lerp(.086,.139,this.alertWeight):lerp(.024,-.069,this.alertWeight)
      this.probe.set(x,0,z).applyMatrix4(base.matrixWorld)
      const floor=this.floor(this.probe.x,this.probe.z,this.actor.root.position.y+.12)
      // Slight roll-through before touch: lead sole close to the surface,
      // trail ankle still above it. No fictitious impact or floor lock.
      const h=this.actor.root.position.y-floor
      if(Number.isFinite(h)&&abs(h-this.height)<.12){
        const rootScale=this.actor.root.scale.y
        const pitch=lerp(legacyPitch,s<0?-.109:.028,this.meet)
        const tilt=sin(pitch),heelToe=max(-.184*tilt,.09*tilt)
        const raise=s<0?max(.030,this.height*.32):max(.006,this.height*.18)
        this.toLeg(this.work,base,waist,leg,this.work.set(x,sole+heelToe+(raise-h)/rootScale,z))
        goal.lerp(this.work,this.meet)
        return {pitch,yaw:0,clear:this.meet}
      }
    }
    if(this.stage==='catch'&&!bearing&&this.carry>0){
      const w=this.carry*(s<0?.67:.34)
      this.toLeg(this.work,base,waist,leg,this.work.copy(this.catchFeet[i]))
      goal.x=lerp(goal.x,this.work.x,w)
      goal.z=lerp(goal.z,this.work.z,w)
      goal.y=max(goal.y,lerp(goal.y,this.work.y,w))
      return {pitch:lerp(legacyPitch,s<0?-.094:.024,this.carry),yaw:0,clear:this.carry}
    }
    return null
  }
  hand(goal:Vector3,s:number){
    if(!this.rides&&this.meet===0&&this.carry===0)return
    if(this.rides){
      // Close, asymmetric counterbalance rather than flinging both arms.
      const w=this.handBlend
      goal.set(lerp(goal.x,s*(.107+.107*this.riseLoad),w),
        lerp(goal.y,s<0?-.423:-.368,w),lerp(goal.z,s<0?-.148:.121,w))
    }else{
      const w=max(this.meet*.78,this.carry*.47)
      goal.set(lerp(goal.x,s*.185,w),lerp(goal.y,s<0?-.417:-.455,w),
        lerp(goal.z,s<0?-.113:.019,w))
    }
  }
  private toLeg(out:Vector3,base:Bone,waist:Bone,leg:Bone,v:Vector3){
    this.inverse.copy(waist.matrixWorld).invert()
    out.copy(v).applyMatrix4(base.matrixWorld).applyMatrix4(this.inverse).sub(leg.position)
  }
}
