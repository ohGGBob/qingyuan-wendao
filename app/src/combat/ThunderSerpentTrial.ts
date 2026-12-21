import {Box3,Ray,Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import {GoldSerpentVisual} from './GoldSerpentVisual'

type Field={ground(x:number,z:number,y?:number):number;colliders:readonly {box:Box3}[]}
type Stage='idle'|'aim'|'braid'|'flying'|'hit'
const {sin,cos,min,max}=Math
const finite=(v:Vector3)=>Number.isFinite(v.x+v.y+v.z)
const face=(yaw:number)=>new Vector3(sin(yaw),0,-cos(yaw))
const braid=.35,flight=.84,steps=96,contactRadius=.33
const period=flight/steps

/** Ch. 1242: two arcs from the sleeves become one rising golden serpent.
 * The moving target, dimensions, timing and four rehearsal charges belong
 * to this practice only. Never touches the campaign or Q/T resources. */
export class ThunderSerpentTrial{
 private readonly view:GoldSerpentVisual
 readonly root
 readonly serpent
 readonly target
 readonly arcs
 private at=0
 private begins=0
 private stock=4
 private stageValue:Stage='idle'
 private nHits=0
 private joined=false
 private readonly firstAim=new Vector3()
 private readonly right=new Vector3()
 private readonly castFrom=new Vector3()
 private readonly hinge=new Vector3()
 private readonly wish=new Vector3()
 private readonly toward=new Vector3()
 private readonly sample=new Vector3()
 private readonly hand=[new Vector3(),new Vector3()]
 private readonly ray=new Ray()
 private readonly box=new Box3()
 private readonly hit=new Vector3()
 private readonly eye=new Vector3()
 // Fixed substeps test the bent path, not a long chord through a tight bend.
 // Once accepted, a sample is never bent again when the target drifts.
 private readonly trail=Array.from({length:steps+1},()=>new Vector3())
 private end=0
 constructor(scene:Object3D,private field:Field,private origin:Vector3,private hands:[Object3D,Object3D],private notify:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  this.view=new GoldSerpentVisual(scene)
  this.root=this.view.root;this.serpent=this.view.serpent;this.target=this.view.target;this.arcs=this.view.arcs
  this.targetAt(this.at,this.target.position)
 }
 get state(){return this.stageValue}
 get remaining(){return this.stock}
 get united(){return this.joined}
 get hits(){return this.nHits}
 get complete(){return this.stageValue==='hit'}
 get cue(){
  switch(this.stageValue){
   case 'idle':return 'F 请练靶升空 · 四道金雷可合两次'
   case 'aim':return this.stock>=2?'朝练靶按 Q · 双袖合雷，余'+this.stock+'道':'余雷不足两道 · F8 重练'
   case 'braid':return '双袖合弧 · 接上才耗雷，移动可断'
   case 'flying':return '金蟒昂首追靶 · 已耗两道雷'
   case 'hit':return '金蟒触靶 · 余'+this.stock+'道雷 · F8 返回'
  }
 }
 get promptKey(){return this.stageValue==='idle'?'F':this.stageValue==='aim'&&this.stock>=2?'Q':null}
 request(p:Player){
  if(this.state!=='idle'||p.mode!=='ground'||!(p.health>0))return false
  this.stageValue='aim';this.target.visible=true;return true
 }
 cast(p:Player,yaw:number){
  if(this.state!=='aim'||this.stock<2||p.mode!=='ground'||!(p.health>0)||!finite(p.position)||!Number.isFinite(yaw))return false
  this.eye.copy(p.position);this.eye.y+=1.24
  const d=this.toward.subVectors(this.target.position,this.eye)
  if(!finite(d)||d.lengthSq()>144||d.setY(0).normalize().dot(face(yaw))<.86||this.blocked(this.eye,this.target.position)){
   this.notify('看清练靶再合弧 · 雷力未耗。');return false
  }
  this.firstAim.copy(face(yaw));this.castFrom.copy(p.position)
  this.hinge.copy(this.eye).addScaledVector(this.firstAim,.91);this.hinge.y+=.17
  this.right.set(-this.firstAim.z,0,this.firstAim.x)
  this.stageValue='braid';this.begins=this.at;this.joined=false
  return true
 }
 clear(){
  if(this.state==='braid'||this.state==='flying')this.stageValue='aim'
  this.joined=false;this.end=0;this.view.clear()
 }
 dispose(){this.clear();this.view.dispose()}
 private targetAt(t:number,v:Vector3){
  return v.set(.19+.14*sin(t*2.7),3.29+.15*cos(t*3.1),-7.35).add(this.origin)
 }
 /** Include both endpoints, notably a wall exactly at the convergence point. */
 private intersects(from:Vector3,to:Vector3,box:Box3){
  if(box.containsPoint(from)||box.containsPoint(to))return true
  this.ray.origin.copy(from);this.ray.direction.subVectors(to,from)
  const span=this.ray.direction.lengthSq()
  if(span<1e-12)return false
  this.ray.direction.normalize()
  return !!this.ray.intersectBox(box,this.hit)&&this.hit.distanceToSquared(from)<=span
 }
 private blocked(from:Vector3,to:Vector3){
  if(this.field.ground(to.x,to.z,to.y)>=to.y)return true
  this.box.makeEmpty().expandByPoint(from).expandByPoint(to)
  for(const {box} of this.field.colliders)
   if(this.box.intersectsBox(box)&&this.intersects(from,to,box))return true
  return false
 }
 private sleeveOpen(path:Vector3[]){
  this.box.setFromPoints(path)
  for(const {box} of this.field.colliders){
   if(!this.box.intersectsBox(box))continue
   for(let j=1;j<path.length;j++)if(this.intersects(path[j-1],path[j],box))return false
  }
  for(const point of path)if(this.field.ground(point.x,point.z,point.y)>=point.y)return false
  return true
 }
 private weave(p:Player,yaw:number){
  if(!finite(p.position)||!Number.isFinite(yaw)||p.position.distanceToSquared(this.castFrom)>.48**2||this.firstAim.dot(face(yaw))<.93||!(p.health>0)||p.mode!=='ground'){
   this.clear();this.notify('合弧中断 · 雷力未耗。');return
  }
  const f=min(1,(this.at-this.begins)/braid)
  for(let i=0;i<2;i++)this.hands[i].getWorldPosition(this.hand[i])
  // During a gesture both hands may briefly move to one side of the chest.
  // Preserve the two distinct paths, instead of collapsing them together.
  const left=this.toward.subVectors(this.hand[0],this.hand[1]).dot(this.right)<=0?0:1
  for(let i=0;i<2;i++){
   if(!finite(this.hand[i])||!this.sleeveOpen(this.view.trace(i,this.hand[i],this.hinge,this.right,i===left?-1:1,f))){
    this.clear();this.notify('双弧未接 · 雷力未耗。');return
   }
  }
  if(f<1-1e-8)return
  this.stock-=2;this.joined=true;this.stageValue='flying';this.begins+=braid;this.end=0
  this.trail[0].copy(this.hinge);this.targetAt(this.begins,this.wish)
  this.view.clear();this.sound('serpent-braid',.42)
 }
 private fly(){
  const elapsed=this.at-this.begins
  const last=min(steps,Math.floor((elapsed+1e-8)/period))
  while(this.end<last){
   const prev=this.trail[this.end],next=this.trail[++this.end]
   const f=this.end/steps,t=this.begins+this.end*period,s=sin(f*Math.PI)
   const target=this.targetAt(t,this.sample)
   // Bounded lead correction: do not teleport to an escaped target or
   // silently rotate past a newly occluding wall.
   this.toward.subVectors(target,this.wish).clampLength(0,.64*period)
   this.wish.add(this.toward)
   next.lerpVectors(this.hinge,this.wish,f).addScaledVector(this.right,.71*sin(f*Math.PI*3)*s)
   next.y+=.69*s
   if(this.blocked(prev,next)){
    this.clear();this.notify('雷蟒触障而散 · 已耗两道雷。');return
   }
   if(next.distanceToSquared(target)<=contactRadius**2){
    this.nHits++;this.stageValue='hit'
    this.view.touch(next,this.toward.subVectors(next,prev).normalize(),t)
    this.sound('parry',.56);this.notify('金蟒触靶 · 余'+this.stock+'道雷。')
    return
   }
  }
  if(this.end===steps){this.clear();this.notify('金蟒掠过 · 未触靶。');return}
  this.view.paint(this.trail,this.end,this.firstAim)
 }
 update(dt:number,p:Player,yaw:number){
  if(!(dt>0)||!Number.isFinite(dt))return
  this.at+=dt
  this.targetAt(this.at,this.target.position)
  this.view.idle(this.at)
  if(this.state==='braid')this.weave(p,yaw)
  if(this.state==='flying')this.fly()
  this.view.after(this.at)
 }
}
