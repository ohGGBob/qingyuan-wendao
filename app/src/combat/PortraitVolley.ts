import {Vector3} from 'three'
import type {BambooClearance} from './BambooClearance'

const {sin,cos,min,max,hypot,tan,PI}=Math
const ease=(x:number)=>{const u=max(0,min(1,x));return u*u*(3-2*u)}
type View=Readonly<{aspect:number;fov:number;position:Readonly<{x:number;y:number;z:number}>}>

/**
 * A narrow, upright fan, drawn only while a physical sword is unsheathed
 * but not yet released. The open-air nascent rehearsal can provide a
 * read-only view. A missing view, a wall, other profiles and the normal
 * landscape camera retain the unmodified fan. Never store the simulator's
 * origin, direction, target, or any writable camera API.
 */
export class PortraitVolley {
  view?:View
  private readonly center=new Vector3()
  private readonly forward=new Vector3()
  private readonly right=new Vector3()
  readonly grip=new Vector3()
  readonly tangent=new Vector3()
  amount=0
  private width=0
  private height=0
  private lean=0
  private size=1
  private age=0
  begin(center:Vector3,yaw:number,age:number,cover:BambooClearance,quiet:boolean){
    this.amount=0
    const view=this.view
    if(!view||quiet||age>=1.68||view.aspect<.34||view.aspect>=1||!Number.isFinite(view.aspect)||
      !(view.fov>=44&&view.fov<=82)||!Number.isFinite(age+yaw))return
    const eye=view.position,x=eye.x-center.x,y=eye.y-center.y,z=eye.z-center.z
    const back=z*cos(yaw)-x*sin(yaw)
    const depth=hypot(x,y,z)
    if(!(depth>5.05&&depth<14.7&&back>depth*.81&&Math.abs(y)<depth*.50))return
    const h=depth*tan(PI/360*view.fov)
    const w=h*view.aspect
    const blend=ease((1-view.aspect)/.19)*ease((6.21-w)/1.93)*ease((view.aspect-.34)/.046)*
      ease((depth-5.05)/.63)*ease((14.7-depth)/1.10)*ease((back/depth-.81)/.09)*
      ease((.5-Math.abs(y)/depth)/.1)*ease((view.fov-44)/4)*ease((82-view.fov)/4)
    if(blend<.0001||!cover.fanRoom(center))return
    this.age=age
    this.amount=blend
    this.height=min(1.13,h/5.88)
    this.size=.72+.28*min(1,w/3.0)
    this.lean=(x*cos(yaw)+z*sin(yaw))/back
    // Hilt x <= 4.35, depth <= 1.34. With the longest blade (0.833)
    // the full extension remains inside the 5.4 m cover reservation.
    this.width=min(5.15,w,(4.35-1.34*Math.abs(this.lean))/.84)
    this.center.copy(center)
    this.right.set(cos(yaw),0,sin(yaw))
    this.forward.set(sin(yaw),0,-cos(yaw))
  }
  // The motion ends before the simulator points the leading edge toward
  // the contact. The same interpolation also shapes each rank's ink sweep.
  weight(fromLaunch:number){return this.amount*ease((-fromLaunch-.025)/.201)}
  private place(out:Vector3,rank:number,side:number,step:number,rise:number){
    const row=rank/5,high=step/5
    const lane=.19+row*(.54+.086*sin(high*PI))+.036*(high-.5)
    const depth=.16+.217*rank+.09*sin(high*PI)
    const x=side*this.width*lane-this.lean*depth
    const y=.065+this.height*(2.08*high+row*(1.05*high-.17)+.044*(rank%2-.5))
    out.copy(this.center).addScaledVector(this.right,x*rise).addScaledVector(this.forward,depth*rise)
    out.y+=rise*y+.028*sin(this.age*4.8+rank)
  }
  guide(out:Vector3,rank:number,side:number,step:number,rise:number,pull:number,fromLaunch:number){
    const mix=this.weight(fromLaunch)
    if(!mix)return
    this.place(this.grip,rank,side,step,rise*pull)
    out.lerp(this.grip,mix)
  }
  pose(origin:Vector3,v:Vector3,rank:number,step:number,side:number,strength:number){
    this.place(this.grip,rank,side,step,ease((this.age-rank*.029)/.255))
    this.grip.lerp(origin,1-strength)
    const a=.52+.103*step+.031*rank+.072*(rank%2-.5)
    this.tangent.copy(this.right).multiplyScalar(side*cos(a)).addScaledVector(this.forward,-.109)
    this.tangent.y=sin(a)
    this.tangent.normalize().lerp(v,1-strength).normalize()
    return 1+(this.size-1)*strength
  }
}
