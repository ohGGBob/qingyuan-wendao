import {Euler,MathUtils,Mesh,Quaternion,Vector3,type Object3D} from 'three'
import type {CharacterSculptor} from './CharacterSculptor'

// A seated, silent gesture track. The actor's root is at the floor beneath
// the stool, with local +Z facing the table. Dimensions are metres above
// that floor, independent of avatar proportions or city origin.
export type WindowSeat={
  seatHeight?:number; seatDepth?:number; seatWidth?:number
  tableHeight?:number; tableNear?:number
}
export type WindowListenEvent={
  kind:'hear';time:number;position:Vector3;source:Vector3
}
export type WindowPhase='idle'|'seated'|'preparing'|'turning'|'tracking'|'rising'
export const WINDOW_SEAT={seatHeight:.45,seatDepth:.48,seatWidth:.48,tableHeight:.76,tableNear:.32}
export const WINDOW_TIMING={prepare:.46,eye:.025,head:.094,return:.21,seated:.83,stand:.94}
const {clamp,lerp,smoothstep}=MathUtils
const {sin,PI,max,min,abs,sqrt}=Math
const V=()=>new Vector3(),down=new Vector3(0,-1,0),right=new Vector3(1,0,0)
const band=(x:number,a:number,b:number,c:number,d:number)=>smoothstep(x,a,b)*(1-smoothstep(x,c,d))
type Saved={node:Object3D,pos:Vector3,scale:Vector3,q:Quaternion}

/** The owner controls all story/sound cues. Typical order:
 * sit() → prepare() → hear(worldPosition) → stand() or cancel().
 * Skip locomotion while active. Call update before ClothSim.update, then
 * afterCloth for the eye lead and chair-aware drape. No timer advances plot.
 */
export class WindowListenerMotion{
  private state:WindowPhase='idle'
  private config={...WINDOW_SEAT}
  private age=0
  private paying=-1
  private heard=-1
  private rising=-1
  private target=V()
  private yaw=0
  private pitch=0
  private eyeX=0
  private eyeY=0
  private weight=0
  private readonly saved:Saved[]=[]
  private readonly strips:Mesh[]=[]
  private readonly hand=V()
  private readonly pole=V()
  private readonly aim=V()
  private readonly axis=V()
  private readonly plane=V()
  private readonly joint=V()
  private readonly q=new Quaternion()
  private readonly turn=new Euler()
  constructor(readonly actor:CharacterSculptor){
    const {body,waist,chest,head,neck,pony,satchel,arms,legs}=actor.parts
    for(const node of [body,waist,chest,head,neck,pony,satchel,
      ...arms.flatMap(l=>[l.arm,l.elbow,l.hand,l.fingers]),
      ...legs.flatMap(l=>[l.leg,l.knee,l.foot,l.fan])]){
      this.saved.push({node,pos:V(),scale:V(),q:new Quaternion()})
    }
  }
  get active(){return this.state!=='idle'}
  get phase(){return this.state}
  get elapsed(){return this.age}
  get listenTime(){return this.heard<0?-1:this.age-this.heard}
  get seatWeight(){return this.weight}
  sit(layout:WindowSeat={}){
    if(this.active)return false
    const {base}=this.actor.parts
    if(!base.visible)this.actor.animateDetail(0,0,0)
    this.config={...WINDOW_SEAT,...layout}
    for(const b of this.saved){
      b.pos.copy(b.node.position);b.scale.copy(b.node.scale);b.q.copy(b.node.quaternion)
    }
    this.strips.length=0
    for(const o of base.children)if(o instanceof Mesh&&o.name.startsWith('织物 · '))this.strips.push(o)
    this.age=this.yaw=this.pitch=this.eyeX=this.eyeY=0
    this.paying=this.heard=this.rising=-1
    this.state='seated'
    this.pose()
    return true
  }
  prepare(){
    if(this.state!=='seated')return false
    this.paying=this.age;this.state='preparing'
    return true
  }
  /** Returns a single listener position at the actual interruption frame,
   * not at the later visual head turn. Does not play, queue or delay audio. */
  hear(source:Vector3):WindowListenEvent|null{
    if(this.state!=='preparing'&&this.state!=='seated')return null
    if(!Number.isFinite(source.x+source.y+source.z))return null
    this.heard=this.age;this.state='turning';this.target.copy(source)
    this.look(1)
    return {kind:'hear',time:this.age,position:this.earPosition(V()),source:source.clone()}
  }
  earPosition(out:Vector3,side:-1|0|1=0){
    return this.actor.parts.head.localToWorld(out.set(side*.079,-.028,-.0057))
  }
  stand(){
    if(!this.active||this.state==='rising')return false
    this.rising=this.age;this.state='rising'
    return true
  }
  cancel(){
    if(!this.active)return
    for(const b of this.saved){
      b.node.position.copy(b.pos);b.node.scale.copy(b.scale);b.node.quaternion.copy(b.q)
    }
    this.state='idle';this.weight=0
    this.actor.setEyeLead(0,0);this.nape()
    this.strips.length=0
  }
  update(dt:number,_time:number,source?:Vector3){
    if(!this.active||!Number.isFinite(dt)||dt<=0)return
    this.age+=dt
    if(this.rising>=0&&this.age-this.rising>=WINDOW_TIMING.stand){this.cancel();return}
    if(this.heard>=0){
      if(source&&Number.isFinite(source.x+source.y+source.z))this.target.copy(source)
      this.look(1-Math.exp(-dt*10.1))
      if(this.state==='turning'&&this.listenTime>=WINDOW_TIMING.seated)this.state='tracking'
    }
    this.pose()
  }
  private look(rate:number){
    const {base,head}=this.actor.parts
    const dir=base.worldToLocal(this.aim.copy(this.target)).sub(base.worldToLocal(head.getWorldPosition(this.pole)))
    const azimuth=clamp(Math.atan2(-dir.x,max(.18,-dir.z)),-1.26,1.26)
    const tilt=clamp(Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),-.358,.179)
    this.yaw=lerp(this.yaw,azimuth,rate)
    this.pitch=lerp(this.pitch,tilt,rate)
  }
  private pose(){
    const {base,body,chest,waist,head,neck,pony,legs,arms,satchel}=this.actor.parts
    const a=this.age,h=this.listenTime
    // A half-finished reach is arrested where it actually was. No jump
    // towards the end of a clip if the cue comes unusually early.
    const prepared=this.paying<0?0:(this.heard<0?a:this.heard)-this.paying
    const exit=this.rising<0?0:a-this.rising
    const stand=smoothstep(exit,.054,.793),sit=this.weight=1-stand
    const hold=1-smoothstep(h,.138,.78)
    const purse=smoothstep(prepared,.032,.326)*hold
    const rise=smoothstep(prepared,.164,.54)*(1-smoothstep(h,.105,.70))
    const lean=smoothstep(prepared,.064,.395)*(1-smoothstep(h,.127,.634))
    const check=band(h,.018,.092,.133,.343)
    const settle=band(h,.494,.693,.727,1.091)
    const eye=smoothstep(h,WINDOW_TIMING.eye,.098)
    const turn=smoothstep(h,WINDOW_TIMING.head,.36)
    const follow=smoothstep(h,.178,.607)
    const breath=.0081*sin(2.058*a+.113*sin(a))*(1-.87*check)
    const scale=base.getWorldScale(this.aim).y
    // A long shin needs a slightly wider resting stance. Keep that stance
    // until the knees have cleared the lower lip of the table on standing.
    const tall=clamp((scale-.94)/.21,0,1)
    const stool=this.config.seatHeight/scale,desk=this.config.tableHeight/scale
    const near=this.config.tableNear/scale
    const weightShift=band(exit,0,.22,.257,.702)
    // The stitched front hem projects past the knee as the leg opens. Keep
    // the weight shift to 30 mm until the knee clears the desk underside.
    const seatedY=stool+.127-.007*tall+.086*rise-.0067*settle
    const hipFront=.032+.054*lean+.021*follow
    const hipSide=-.007-.018*purse+.013*sin(this.yaw)*follow
    const bend=.085+.195*lean+.031*follow+.011*check+.14*weightShift
    body.position.set(hipSide*sit,lerp(.923,seatedY,sit),-(hipFront*sit+.03*weightShift))
    body.rotation.set(0,0,0)
    waist.rotation.set(0,(.028*purse+.036*this.yaw*follow)*sit,0)
    const settleYaw=.024*sin(a*.763)-.144+.562*lean
    const gazeYaw=lerp(settleYaw,this.yaw,turn)*sit
    const gazePitch=lerp(-.114-.227*purse,this.pitch,turn)*sit
    const torsoYaw=lerp(-.034+.114*lean,.246*this.yaw,follow)*sit
    chest.rotation.set(-.024+breath-bend*sit,torsoYaw,(-.016+.024*lean+.023*sin(this.yaw)*follow)*sit,'YXZ')
    const y=gazeYaw-torsoYaw,p=gazePitch-chest.rotation.x
    neck.rotation.set(p*.39,y*.42,-chest.rotation.z*.46)
    head.quaternion.setFromEuler(this.turn.set(p*.61-.013*check+.006*sin(a*2.74),y*.58,
      -.44*chest.rotation.z+.018*check-.007*settle,'YXZ'))
    pony.rotation.set(-.032-.081*lean+.102*settle,.069*sin(2*a)*sit,
      .181*(turn-follow)*this.yaw+.019*sin(1.91*a))
    satchel.rotation.set(1.337*sit,0,-.394*sit)
    this.eyeX=-.197*(eye-turn)*Math.tanh((this.yaw-settleYaw)*2.6)*sit
    this.eyeY=.121*(eye-turn)*Math.tanh((this.pitch+.28)*6.2)*sit
    // Distant actors never need custom eyes; this actor can turn before
    // the shoulder line. Reapply following the separate cloth face pass.
    this.actor.setEyeLead(this.eyeX,this.eyeY)
    this.nape()
    for(const {leg,knee,foot,fan,s} of legs){
      const reach=(s<0?.426:.364)-.161*tall
      const withdraw=smoothstep(exit,s<0?.141:.215,s<0?.374:.506)
      const step=sin(PI*withdraw)*.047
      const pos=this.aim.set(s*(.118+(.033+.068*tall)*sit),.06745+step,-reach*(1-withdraw))
      waist.worldToLocal(base.localToWorld(pos)).sub(leg.position)
      this.pole.set(s*(.122+.746*tall*(1-smoothstep(exit,.58,.813))),-.036,-1)
      this.solve(leg,knee,-knee.position.y,-foot.position.y)
      foot.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
      foot.rotateY(-waist.rotation.y-s*(.144+.091*sit))
      fan.rotation.set(-.127+1.386*sit,.053*s,.151*s)
      fan.scale.set(1,1-.204*sit,1-.519*sit)
      fan.position.x=s*(.145+.043*sit)
    }
    for(const {arm,elbow,hand,fingers,s} of arms){
      const left=s<0,back=left?smoothstep(exit,.32,.706):smoothstep(exit,.069,.543)
      const tableX=left?-.191:.246-.064*purse-.045*tall
      // Rest the curved distal pads on the wood, not the flat wrist proxy.
      const tableY=left?desk+.0578+.010*tall:desk+.058+.003*sin(a*1.6)-.139*purse+.071*rise+.104*sin(PI*purse)
      const tableZ=left?-near+.019:-near-.014+.234*purse+.049*tall
      const armGoal=this.hand.set(tableX,tableY,tableZ)
      // During departure, slide both hands well clear of the lip first.
      // Interpolate in the seat frame, not an already rotating shoulder.
      const relax=base.worldToLocal(chest.localToWorld(this.pole.set(s*.091,-.584,-.113).add(arm.position)))
      armGoal.x=lerp(tableX,relax.x,back)+s*.042*sin(PI*back)
      armGoal.y=lerp(tableY,relax.y,smoothstep(back,.59,1))+.088*sin(PI*back)
      armGoal.z=lerp(tableZ,relax.z,back)+.147*sin(PI*back)
      chest.worldToLocal(base.localToWorld(this.aim.copy(armGoal))).sub(arm.position)
      this.pole.set(s*.941,-.423,.677)
      this.solve(arm,elbow,-elbow.position.y,-hand.position.y)
      // A horizontal planted palm stays independent of the fold at the elbow.
      this.q.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
      const curl=left?0:purse
      hand.quaternion.copy(this.q)
        .multiply(this.q.setFromAxisAngle(right,left?-.244:-.104))
        .multiply(this.q.setFromEuler(this.turn.set(1.543-.615*curl,.049*s,s*(1.566-.624*curl),'ZXY')))
      hand.quaternion.slerp(this.q.identity(),back)
      fingers.rotation.z=-s*(left?.05:.184+.532*purse-.081*check)
    }
    const restore=smoothstep(exit,.653,WINDOW_TIMING.stand)
    if(restore>0)for(const b of this.saved){
      b.node.position.lerp(b.pos,restore);b.node.scale.lerp(b.scale,restore)
      b.node.quaternion.slerp(b.q,restore)
    }
    // Counter the small sag of the ankle between the two IK bases.
    body.position.y+=.00585*restore*(1-restore)
  }
  private nape(){
    const head=this.actor.parts.head
    head.updateMatrix()
    this.actor.skin.uniforms.nape.value.setFromMatrix4(head.matrix).invert()
  }
  // The physical sheet remains the owner's. Only move rendered vertices
  // falling through the seat: the next cloth integration refreshes them.
  afterCloth(){
    if(!this.active)return
    this.actor.setEyeLead(this.eyeX,this.eyeY)
    const scale=this.actor.parts.base.getWorldScale(this.aim).y
    const seat=this.config.seatHeight/scale,back=this.config.seatDepth/(2*scale)+.018
    const edge=this.config.seatWidth/(2*scale)+.012,near=this.config.tableNear/scale
    const desk=this.config.tableHeight/scale
    for(const mesh of this.strips){
      const geo=mesh.geometry,points=geo.getAttribute('position')
      const sash=mesh.name.endsWith('belt'),sleeve=mesh.name.endsWith('sleeve')
      let changed=false
      for(let i=0;i<points.count;i++){
        const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
        if(sleeve){
          if(y<desk+.011&&z<-.93*near){
            points.setZ(i,max(z,-near+.013));changed=true
          }
        }else if(y<seat+.149&&abs(x)<edge&&z<back){
          const w=(1-smoothstep(y,seat+.028,seat+.149))*this.weight
          if(sash)points.setX(i,lerp(x,(x<0?-1:1)*edge,w))
          else points.setZ(i,lerp(z,back,w))
          changed=true
        }
      }
      if(changed){points.needsUpdate=true;geo.computeVertexNormals()}
    }
  }
  private solve(first:Object3D,second:Object3D,a:number,b:number){
    const {axis,plane,joint,q,aim,pole}=this
    const length=clamp(aim.length(),abs(a-b)+.001,a+b-.00015)
    axis.copy(aim).normalize()
    if(!axis.lengthSq())axis.copy(down)
    plane.copy(pole).addScaledVector(axis,-axis.dot(pole))
    if(plane.lengthSq()<.000001)plane.set(1,0,0).cross(axis)
    const along=(a*a-b*b+length*length)/(2*length)
    joint.copy(axis).multiplyScalar(along).addScaledVector(plane.normalize(),sqrt(max(0,a*a-along*along)))
    plane.copy(axis).multiplyScalar(length).sub(joint).normalize()
    first.quaternion.setFromUnitVectors(down,joint.normalize())
    second.quaternion.setFromUnitVectors(down,plane).premultiply(q.copy(first.quaternion).invert())
  }
}
