import {Box3,Ray,Vector3} from 'three';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import type {Collider,Player} from '../types';
const cl=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>n*n*(3-2*n);
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
type Phase='idle'|'ready'|'winged'|'stream'|'resting'|'limited';
type Field={ground(x:number,z:number,y:number):number;colliders:Collider[];waterLevel?:number};
type StepMode='short'|'long';
export class GaleNineFoldsCore{
 phase:Phase='idle';
 readonly origin=V();
 readonly last=V();
 readonly trace:Vector3[]=Array.from({length:24},()=>V());
 readonly direction=V();
 readonly lateral=V();
 readonly touched:Vector3[]=[];
 readonly events:string[]=[];
 private readonly box=new Box3();
 private readonly sweep=new Ray();
 private readonly hit=V();
 private readonly next=V();
 private readonly old=V();
 private readonly delta=V();
 private oldGround=0;
 private elapsed=0;
 private time=0;
 private sleep=0;
 private draw=0;
 private usedHere=0;
 strain=0;
 attempt='short' as StepMode;
 lastDistance=0;
 shortDistance=0;
 longDistance=0;
 blocked=false;
 wings=false;
 useCount=0;
 lockYaw=0;
 arc=1;
 constructor(readonly pad:Vector3,readonly world:Field){}
 prepare(p:Player){
  if(this.phase==='stream'||p.mode!=='ground'||p.position.distanceTo(this.pad)>2.15)return false;
  this.phase='ready';this.elapsed=this.time=this.sleep=this.draw=this.usedHere=this.strain=this.lastDistance=this.useCount=0;
  this.blocked=this.wings=false;this.shortDistance=this.longDistance=0;this.events.length=0;
  this.last.copy(p.position);this.trace.forEach(q=>q.copy(p.position));this.events.push('third-layer-body-training-start');return true;
 }
 spread(p:Player){
  if(this.phase!=='ready'&&this.phase!=='winged'||p.position.distanceTo(this.pad)>2.58)return false;
  this.wings=!this.wings;this.phase=this.wings?'winged':'ready';
  this.events.push(this.wings?'wind-thunder-accessory-aids-actual-body':'wings-folded');return true;
 }
 glide(kind:StepMode,p:Player,yaw:number,arc=1){
  if(this.phase!=='winged'&&this.phase!=='resting'&&this.phase!=='limited'||!this.wings||!Number.isFinite(yaw)||p.mode!=='ground')return false;
  if(this.sleep>0)return false;
  const required=kind==='short'?17:44;
  if(this.strain+required>100){this.phase='limited';this.events.push('third-layer-refuses-this-load-before-departure');return false}
  this.strain+=required;this.useCount++;this.usedHere=required;
  this.phase='stream';this.attempt=kind;this.elapsed=this.draw=0;this.lastDistance=0;this.blocked=false;
  this.origin.copy(p.position);this.last.copy(p.position);this.oldGround=p.position.y;this.trace.forEach(q=>q.copy(p.position));
  this.lockYaw=yaw;this.arc=arc>=0?1:-1;
  this.direction.set(Math.sin(yaw),0,-Math.cos(yaw));this.lateral.set(Math.cos(yaw),0,Math.sin(yaw));
  p.velocity.set(0,0,0);p.yaw=yaw;
  this.events.push(kind==='short'?'room-size-control-length':'long-white-thread-departure');return true;
 }
 interrupt(p:Player){
  if(this.phase!=='stream')return false;
  this.phase='resting';this.sleep=.38;this.blocked=false;p.velocity.set(0,0,0);
  this.events.push('practice-paused-no-continued-glide');return true;
 }
 tick(h:number,p:Player){
  if(!Number.isFinite(h)||h<=0)return false;h=Math.min(.085,h);this.time+=h;
  if(this.phase!=='stream'){this.sleep=Math.max(0,this.sleep-h);return false;}
  const dt=this.attempt==='short'?.43:.68,dist=this.attempt==='short'?4.60:15.25,bank=this.attempt==='short'?.43:2.20;
  this.elapsed=Math.min(dt,this.elapsed+h);
  const u=cl(this.elapsed/dt),e=.15*u+.85*smooth(u);
  this.old.copy(p.position);
  this.next.copy(this.origin).addScaledVector(this.direction,dist*e).addScaledVector(this.lateral,bank*this.arc*Math.sin(e*Math.PI));
  const floor=this.world.ground(this.next.x,this.next.z,this.oldGround+.70);
  if(!Number.isFinite(floor)||Math.abs(floor-this.oldGround)>.46||floor<(this.world.waterLevel??-Infinity)-.025){this.stop(p,true);return true;}
  this.oldGround=floor;this.next.y=floor+.31*Math.sin(e*Math.PI);
  this.delta.copy(this.next).sub(this.old);const len=this.delta.length();
  this.sweep.set(this.old,this.delta.multiplyScalar(1/Math.max(.00001,len)));
  let pass=len;
  for(const q of this.world.colliders){
   this.box.copy(q.box);this.box.min.x-=PLAYER_RADIUS+.015;this.box.max.x+=PLAYER_RADIUS+.015;
   this.box.min.y-=PLAYER_HEIGHT-.02;this.box.max.y-=.04;
   this.box.min.z-=PLAYER_RADIUS+.015;this.box.max.z+=PLAYER_RADIUS+.015;
   if(this.box.containsPoint(this.old)){if(this.box.containsPoint(this.next))pass=0;continue;}
   const at=this.sweep.intersectBox(this.box,this.hit);
   if(at)pass=Math.min(pass,Math.max(0,this.old.distanceTo(at)-.034));
  }
  p.position.lerpVectors(this.old,this.next,pass/Math.max(.00001,len));
  this.last.copy(p.position);this.lastDistance+=this.last.distanceTo(this.old);
  p.velocity.copy(p.position).sub(this.old).multiplyScalar(1/h);
  const targetYaw=Math.atan2(this.delta.x,-this.delta.z);
  if(pass>.0001)p.yaw+=Math.atan2(Math.sin(targetYaw-p.yaw),Math.cos(targetYaw-p.yaw))*Math.min(.55,h*24);
  if(this.elapsed>=this.draw){this.draw=this.elapsed+.018;for(let i=this.trace.length-1;i>0;i--)this.trace[i].copy(this.trace[i-1]);this.trace[0].copy(p.position)}
  if(pass<len-1e-5||u>=1)this.stop(p,pass<len-1e-5);
  return true;
 }
 private stop(p:Player,hit:boolean){
  this.blocked=hit;this.phase='resting';this.sleep=this.attempt==='short'?.21:.64;p.velocity.set(0,0,0);
  if(!hit){if(this.attempt==='long')this.longDistance=this.lastDistance;else this.shortDistance=this.lastDistance}
  this.events.push(hit?'real-capsule-stops-before-wall':this.attempt==='long'?'breathing-hard-after-true-long-arc':'recover-after-short-arc');
 }
}
