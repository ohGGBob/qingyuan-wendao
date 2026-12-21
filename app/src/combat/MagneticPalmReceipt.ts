import {Vector3} from 'three'
/**
 * Ch. 1594, the authorised preview up to the dark hand and silver mountain
 * mark. Needle is the visitor's already depicted crystal light; this trial
 * does not add a player projectile or claim the remainder of that chapter.
 */
export const magneticPalmSource='https://www.webnovel.com/book/22305390000123802/95801706561091721'
type Phase='idle'|'asking'|'offering'|'incoming'|'held'|'missed'|'observed'
export const magneticPalmLimits=Object.freeze({distance:10,facing:.7,raise:.47,latent:.72,window:.34,fly:12.1,bound:.084})
type Feet={position:Vector3;mode:string;yaw?:number}
type Contact='offered'|'crystalFlash'|'actualPalmContact'|'closedOnNeedle'|'missed'|'revealMountainMark'
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),finite=(p:Vector3)=>p&&Number.isFinite(p.x+p.y+p.z)
const L=magneticPalmLimits
const v=new Vector3()
/** Sample the visible hand in world coordinates. Independent point and swept
 * capsule bounds prevent a “catch” from a preauthored graphic or blind timer. */
export class MagneticPalmReceipt{
 readonly needle=new Vector3()
 readonly origin:Vector3
 readonly palm=new Vector3()
 readonly events:Contact[]=[]
 private readonly path=new Vector3()
 private phaseAt=0
 private squeezeAt=-1e6
 private valid=false
 private readonly p0=new Vector3()
 private readonly p1=new Vector3()
 private readonly plan=new Vector3()
 phase:Phase='idle'
 trialAge=0
 tight=false
 hasMark=false
 hit=false
 constructor(origin:Vector3){if(!finite(origin))throw new TypeError('finite crystal is required');this.origin=origin.clone()}
 get age(){return this.trialAge-this.phaseAt}
 private phaseChange(p:Phase){this.phase=p;this.phaseAt=this.trialAge}
 ready(p:Feet){
  if(!finite(p.position)||p.mode!=='ground'||!['idle','observed','missed'].includes(this.phase)||p.position.distanceTo(this.origin)>L.distance)return false
  this.events.length=0;this.trialAge=this.phaseAt=0;this.squeezeAt=-1e6;this.tight=this.hasMark=this.hit=false
  this.phaseChange('asking');return true
 }
 expose(p:Feet,yaw:number){
  if(this.phase!=='asking'||!finite(p.position)||p.mode!=='ground'||!Number.isFinite(yaw)||
     Math.abs(angle(yaw-Math.atan2(this.origin.x-p.position.x,p.position.z-this.origin.z)))>L.facing)return false
  this.phaseChange('offering');this.events.push('offered');return true
 }
 close(){
  if(this.phase!=='incoming'||this.trialAge-this.squeezeAt<.58)return false
  this.squeezeAt=this.trialAge;this.tight=true;return true
 }
 private checkValid(p:Feet,hand:Vector3){
  return p.mode==='ground'&&finite(p.position)&&finite(hand)&&hand.distanceTo(p.position)<1.95&&hand.y>p.position.y+.53&&hand.y<p.position.y+1.74
 }
 tick(dt:number,p:Feet,hand:Vector3,sampledCrystal?:Vector3){
  if(!Number.isFinite(dt)||dt<=0||this.phase==='idle'||this.phase==='missed')return
  dt=Math.min(dt,.13);this.trialAge+=dt
  this.valid=this.checkValid(p,hand)
  if(this.valid)this.palm.copy(hand)
  if(this.phase==='held'||this.phase==='observed'){if(this.valid)this.needle.copy(this.palm);return}
  if(this.phase==='offering'&&this.age>=L.raise+L.latent){
   if(!this.valid){this.phaseChange('missed');this.events.push('missed');return}
   if(sampledCrystal&&finite(sampledCrystal)&&sampledCrystal.distanceTo(this.origin)<.28)this.origin.copy(sampledCrystal);
   this.plan.copy(this.palm)
   this.needle.copy(this.origin)
   this.path.subVectors(this.plan,this.origin).normalize()
   this.events.push('crystalFlash');this.phaseChange('incoming')
  }
  if(this.phase!=='incoming')return
  this.tight=this.trialAge-this.squeezeAt<L.window
  this.p0.copy(this.needle);this.p1.copy(this.needle).addScaledVector(this.path,L.fly*dt)
  v.subVectors(this.p1,this.p0)
  const t=Math.max(0,Math.min(1,this.plan.copy(this.palm).sub(this.p0).dot(v)/Math.max(1e-9,v.lengthSq())))
  this.plan.copy(this.p0).addScaledVector(v,t)
  const gap=this.plan.distanceTo(this.palm)
  if(this.valid&&this.tight&&gap<=L.bound){
   this.hit=true;this.needle.copy(this.palm);this.events.push('actualPalmContact','closedOnNeedle');this.phaseChange('held');return
  }
  this.needle.copy(this.p1)
  if(this.age>.93){this.tight=false;this.events.push('missed');this.phaseChange('missed')}
 }
 observe(){
  if(this.phase!=='held'||!this.hit||this.age<.27)return false
  this.hasMark=true;this.events.push('revealMountainMark');this.phaseChange('observed');return true
 }
}
