import {Vector3, Object3D} from 'three'
import {Physics} from '../engine/Physics'
import type {WorldBuilder} from '../world/WorldBuilder'
import type {Player} from '../types'
import type {WardInnRoom} from '../world/harbor/WardInnRoom'

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
/** Use this standing mark from first staging (including the receipt gesture).
 * The previous x=.50 overlaps the annex wall once a body radius is applied. */
export function wardInnSafeSunTrade(room:WardInnRoom){
 return room.group.localToWorld(V(.035,0,-3.80))
}
type Cast={sun:Player; quhun:Player}
/** Independent authored blocking. Neither this class nor the host should
 * project/teleport the performers. Physics owns every actor position change.
 * Caller runs the same two skeleton animators after update and samples the
 * carrier point from the animated hand before cloth/render. */
export class WardInnBellExit{
 private age=0
 private readonly route:readonly Vector3[][]
 private readonly progress=[0,0]
 private readonly motors:Physics[]
 private readonly foot=[V(),V()]
 private readonly tracked:Player[]
 private readonly local=V()
 private readonly delta=V()
 readonly ready:boolean
 done=false
 constructor(readonly room:WardInnRoom,world:WorldBuilder,cast:Cast){
  const P=(x:number,z:number)=>room.group.localToWorld(V(x,0,z))
  this.route=[[P(.025,-2.86),P(0,-1.18),P(0,.68),P(.11,1.97)],
   [P(-.36,-2.78),P(0,-1.48),P(0,.71)]]
  this.tracked=[cast.sun,cast.quhun];this.motors=[new Physics(world),new Physics(world)]
  this.ready=cast.sun.position.distanceTo(wardInnSafeSunTrade(room))<.07&&
    cast.quhun.position.distanceTo(P(-.61,-3.55))<.18
 }
 get marks(){return this.route.map(path=>path.map(p=>p.clone()))}
 private signed(p:Player){return this.room.group.worldToLocal(this.local.copy(p.position)).z}
 update(dt:number,paused=false,hero?:Player){
  if(paused||!this.ready||this.done||!Number.isFinite(dt)||dt<=0)return
  const size=Math.min(dt,.05),n=Math.ceil(size*90),h=size/n
  for(let i=0;i<n;i++){
   this.age+=h
   for(let k=0;k<2;k++){
    const p=this.tracked[k],path=this.route[k]
    let goal=path[Math.min(this.progress[k],path.length-1)]
    const dx=goal.x-p.position.x,dz=goal.z-p.position.z,d=Math.hypot(dx,dz)
    if(d<.16&&this.progress[k]<path.length-1)goal=path[++this.progress[k]]
    const last=this.progress[k]===path.length-1
    this.delta.copy(goal).sub(p.position).setY(0)
    const dist=this.delta.length()
    const lead=this.signed(this.tracked[0])-this.signed(this.tracked[1])
    let pace=(k===0?.205:.172)*Math.min(1,Math.max(0,(this.age-(k===0?.27:.81)))/.27)
    if(k===1)pace*=Math.min(1,Math.max(0,(lead-.90)/.48))
    if(last)pace=Math.min(pace,Math.max(0,(dist-.025)*.70))
    this.delta.normalize()
    if(hero&&hero.mode==='ground'){
     const ox=hero.position.x-p.position.x,oz=hero.position.z-p.position.z
     if(Math.hypot(ox,oz)<.73&&ox*this.delta.x+oz*this.delta.z>.035)pace=0
    }
    const axes:[number,number]=[pace*this.delta.x,-pace*this.delta.z]
    this.motors[k].update(h,p,{axes:()=>axes,down:()=>false,shift:false} as never,0,0)
   }
  }
  this.done=this.signed(this.tracked[1])>.60&&
    this.tracked.every((p,i)=>p.position.distanceTo(this.route[i].at(-1)!)<.14&&
      Math.hypot(p.velocity.x,p.velocity.z)<.09)
 }
 /** A bell grip is hand-local, never an old world-space reach target. */
 static captureGrip(hand:Object3D,bellWorld:Vector3){
  return hand.worldToLocal(bellWorld.clone())
 }
 static carriedAt(hand:Object3D,out=new Vector3(),grip?:Vector3){
  return hand.localToWorld(grip?out.copy(grip):out.set(-.007,-.105,.026))
 }
}
