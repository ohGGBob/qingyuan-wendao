import {Box3,Ray,Vector3} from 'three'

/** Narrow rehearsal of the auxiliary art in ch.161/166. Direct sight and
 * deliberate aura checks are separate; this is not global invisibility. */
export type WatcherLevel='炼气'|'筑基'|'结丹'|'元婴'
export type NoticeSource='none'|'eye'|'aura'
export interface Observer {
 eye:Vector3
 heading:number
 sightRange:number
 auraRange:number
 auraPulse:boolean
 level:WatcherLevel
}
export type Sight='head'|'chest'|'stone'|'obstacle'|'outside'|'behind'
type WorldSight={
 colliders:readonly {box:Box3}[]
 terrain?(x:number,z:number):number
 ground?(x:number,z:number,y?:number):number
}
export class ConcealmentSense {
 private readonly offset=new Vector3()
 private readonly hit=new Vector3()
 private readonly ray=new Ray()
 private readonly forward=new Vector3()
 private readonly lower=new Vector3()
 private channel=0
 private examining=false
 private active=false
 get queued(){return this.examining}
 get suppressed(){return this.active}
 get shaping(){return this.channel}
 begin(){
  if(this.examining||this.active)return false
  this.examining=true;this.channel=0;return true
 }
 release(){
  this.examining=false;this.active=false;this.channel=0
 }
 advance(dt:number,{grounded,moving,cast}:{grounded:boolean;moving:boolean;cast:boolean}){
  if(cast||!grounded||this.examining&&moving){this.release();return false}
  if(this.examining&&Number.isFinite(dt)){
   this.channel+=Math.max(0,dt)
   if(this.channel>=.51){this.active=true;this.examining=false;this.channel=.51;return true}
  }
  return false
 }
 private blocks(box:Box3,eye:Vector3,target:Vector3,squared:number){
  if(box.containsPoint(target)||box.containsPoint(eye))return true
  return !!this.ray.intersectBox(box,this.hit)&&this.hit.distanceToSquared(eye)<squared-1e-5
 }
 private path(eye:Vector3,target:Vector3,stone:readonly Box3[],world?:WorldSight){
  this.offset.copy(target).sub(eye)
  const range=this.offset.length()
  if(range<.03)return 'clear'
  this.ray.set(eye,this.offset.multiplyScalar(1/range))
  for(const box of stone)if(this.blocks(box,eye,target,range*range))return 'stone'
  if(world){
   for(const {box} of world.colliders)if(this.blocks(box,eye,target,range*range))return 'obstacle'
   if(world.terrain||world.ground){
    // Sample the actual line between the observer's eyes and each visible
    // body sample. Outdoor terrain is distinct from roofs/bridge colliders.
    const n=Math.ceil(range/.13)
    for(let i=1;i<n;i++){
     const {x,y,z}=this.ray.at(i*range/n,this.hit)
     const h=world.terrain?world.terrain(x,z):world.ground!(x,z,y+2)
     if(Number.isFinite(h)&&h>=y-.012)return 'obstacle'
    }
   }
  }
  return 'clear'
 }
 sight(w:Observer,head:Vector3,cover:readonly Box3[],world?:WorldSight):Sight{
  const distance=w.eye.distanceTo(head)
  if(!Number.isFinite(distance)||!(distance<=w.sightRange))return 'outside'
  this.forward.set(Math.sin(w.heading),0,-Math.cos(w.heading))
  this.offset.copy(head).sub(w.eye)
  const ahead=this.forward.dot(this.offset)/Math.max(.02,Math.hypot(this.offset.x,this.offset.z))
  if(!(ahead>.5))return 'behind'
  const upper=this.path(w.eye,head,cover,world)
  if(upper==='clear')return 'head'
  this.lower.copy(head);this.lower.y-=.52
  const lower=this.path(w.eye,this.lower,cover,world)
  if(lower==='clear')return 'chest'
  return upper==='stone'&&lower==='stone'?'stone':'obstacle'
 }
 inspect(w:Observer,head:Vector3,cover:readonly Box3[],world?:WorldSight):NoticeSource{
  const line=this.sight(w,head,cover,world)
  if(line==='head'||line==='chest')return 'eye'
  // Only the active close-range check of this exercise. A failed line of
  // sight or an absent observer is never evidence that the skill worked.
  if(w.auraPulse&&w.eye.distanceTo(head)<=w.auraRange&&(!this.active||w.level!=='炼气'))return 'aura'
  return 'none'
 }
}

