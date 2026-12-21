import {Box3,Ray,Vector3} from 'three'
import type {Collider,Player} from '../types'
type Field={ground(x:number,z:number,y?:number):number;colliders:Collider[]}
type State='ready'|'burst'|'cool'
const duration=1.05
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const ease=(u:number)=>u*u*(3-2*u)

/** Human-world Blood Shadow Escape controller for later player integration.
 * Ch.894 supports exhausting essence and being caught again by a tracker.
 * Ch.1308 specifically contrasts uncontrollable direction/speed before 化神.
 * This is fixed-step, swept motion, not teleportation. Values are rehearsal
 * distances/essence, never advertised as figures from the novel. */
export class MortalBloodEscape {
 readonly heading=new Vector3()
 readonly launch=new Vector3()
 private readonly next=new Vector3()
 private readonly prev=new Vector3()
 private readonly from=new Vector3()
 private readonly delta=new Vector3()
 private readonly hit=new Vector3()
 private readonly hull=new Box3()
 private readonly ray=new Ray()
 private age=0
 private after=0
 private used=0
 private status:State='ready'
 private energy=100
 private hitWall=false
 private travel=0
 constructor(private field:Field){}
 get state(){return this.status}
 get spent(){return 100-this.energy}
 get reserve(){return this.energy}
 get count(){return this.used}
 get blocked(){return this.hitWall}
 get distance(){return this.travel}
 get cost(){return Math.min(55,30+this.used*10)}
 get active(){return this.status==='burst'}
 begin(p:Player,yaw:number){
  if(this.status!=='ready'||p.health<=0||this.energy<this.cost||!Number.isFinite(yaw))return false
  this.energy-=this.cost;this.used++;this.status='burst';this.age=0;this.hitWall=false;this.travel=0
  this.launch.copy(p.position)
  this.heading.set(Math.sin(yaw),0,-Math.cos(yaw))
  p.velocity.set(0,0,0);p.mode='fly';return true
 }
 private range(u:number){const q=clamp(u/duration,0,1);return 28.8*(.15*q+.85*ease(q))}
 private surface(p:Vector3){return this.field.ground(p.x,p.z,Math.max(p.y,this.launch.y)+1)}
 private end(p:Player){
  p.mode='air';p.velocity.set(0,0,0);this.status='cool';this.after=0
 }
 step(dt:number,p:Player){
  if(this.status==='cool'){
   this.after+=Math.max(0,dt)
   if(this.after>=.69)this.status='ready'
   return false
  }
  if(this.status!=='burst'||dt<=0)return false
  this.prev.copy(p.position)
  this.age=Math.min(duration,this.age+dt)
  this.next.copy(this.launch).addScaledVector(this.heading,this.range(this.age))
  const ground=this.surface(this.next),arc=Math.sin(this.age/duration*Math.PI)*.69
  this.next.y=Math.max(this.launch.y+.04,ground+.26)+arc
  this.from.copy(this.prev);this.from.y+=.54
  this.delta.copy(this.next).sub(this.prev)
  const segment=this.delta.length()
  if(segment>1e-5){
   this.ray.set(this.from,this.delta.multiplyScalar(1/segment))
   let allowed=segment
   for(const {box} of this.field.colliders){
    this.hull.copy(box).expandByVector(this.hit.set(.28,.02,.28))
    // An object tangent at the launch point can be moving away from the hull.
    if(this.hull.containsPoint(this.from)){
     if(this.hull.containsPoint(this.hit.copy(this.next).add(this.delta.set(0,.54,0))))allowed=0
     continue
    }
    const contact=this.ray.intersectBox(this.hull,this.hit)
    if(contact)allowed=Math.min(allowed,Math.max(0,this.hit.distanceTo(this.from)-.11))
   }
   p.position.copy(this.prev).lerp(this.next,allowed/segment)
   this.travel+=Math.hypot(p.position.x-this.prev.x,p.position.z-this.prev.z)
   if(allowed<segment-1e-5){this.hitWall=true;this.end(p);return true}
  }
  p.velocity.copy(p.position).sub(this.prev).multiplyScalar(1/dt)
  p.yaw=Math.atan2(this.heading.x,-this.heading.z)
  if(this.age>=duration)this.end(p)
  return true
 }
}
