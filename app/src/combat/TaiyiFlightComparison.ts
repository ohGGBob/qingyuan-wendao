import {Vector3} from 'three'
import type {Player} from '../types'
import {TaiyiVeil} from './TaiyiVeil'

type Phase='ordinary-ready'|'ordinary-measuring'|'return'|'talisman-ready'|'talisman-measuring'|'complete'
export type FlightSample=Readonly<{seconds:number;meters:number;perSecond:number;turning:number;start:Vector3;end:Vector3}>
const flat=(v:Vector3,w:Vector3)=>Math.hypot(w.x-v.x,w.z-v.z)
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const period=.96

/** The sample consumes projected post-collision positions, not a HUD timer.
 * Only samples taken holding a comparable straight heading are compared. */
export class TaiyiFlightComparison {
 readonly veil=new TaiyiVeil()
 readonly samples:{ordinary?:FlightSample;talisman?:FlightSample}={}
 phase:Phase='ordinary-ready'
 private prev=new Vector3()
 private head=new Vector3()
 private yaw=0
 private elapsed=0
 private meters=0
 private turn=0
 private flightAge=0
 private wasFlying=false
 invalid=false
 get caughtTrace(){return this.veil.detect('trace-calibration',false,this.wasFlying)}
 constructor(readonly origin:Vector3){}
 ordinaryAge(){return this.flightAge}
 resetLap(p:Player){
  const ordinary=this.phase==='ordinary-ready'&&(this.invalid||flat(p.position,this.origin)>5);
  if(!ordinary&&this.phase!=='return'&&this.phase!=='complete'&&!(this.phase==='talisman-ready'&&this.veil.state==='spent'))return false
  if(ordinary){this.phase='ordinary-ready'}
  else if(this.phase==='complete'){this.samples.ordinary=this.samples.talisman=undefined;this.phase='ordinary-ready'}
  else this.phase='talisman-ready'
  this.veil.resetRehearsal();this.flightAge=0;this.wasFlying=false;this.invalid=false
  p.position.copy(this.origin);p.velocity.set(0,0,0);p.mode='ground';return true
 }
 activate(p:Player,yaw:number){
  return this.phase==='talisman-ready'&&p.mode==='fly'&&flat(p.position,this.origin)<14&&Math.abs(wrap(yaw))<.19&&this.veil.begin(true)
 }
 private record(p:Player,yaw:number){
  this.elapsed=this.meters=this.turn=0
  this.head.copy(p.position);this.prev.copy(p.position);this.yaw=yaw
  this.phase=this.phase==='ordinary-ready'?'ordinary-measuring':'talisman-measuring'
 }
 private abandon(faded:boolean){
  this.invalid=true
  this.phase=this.phase==='ordinary-measuring'?'ordinary-ready':'talisman-ready'
  if(faded)this.flightAge=0
 }
 capture(p:Player,dt:number,yaw:number){
  const flying=p.mode==='fly'
  if(flying&&!this.wasFlying)this.flightAge=0
  this.wasFlying=flying
  if(flying)this.flightAge+=dt
  else this.flightAge=0
  // Before first sample, normal movement is never changed.
  if(this.phase==='ordinary-ready'&&this.flightAge>=.53&&this.flightAge<.95&&flat(p.position,this.origin)<15&&Math.abs(wrap(yaw))<.19){
   this.invalid=false;this.record(p,yaw);return
  }
  if(this.phase==='talisman-ready'&&this.veil.slowFlight&&this.flightAge>.16&&Math.abs(wrap(yaw))<.19){
   this.invalid=false;this.record(p,yaw);return
  }
  if(this.phase!=='ordinary-measuring'&&this.phase!=='talisman-measuring')return
  if(!flying||this.phase==='talisman-measuring'&&!this.veil.slowFlight){this.abandon(true);return}
  this.turn=Math.max(this.turn,Math.abs(wrap(yaw-this.yaw)))
  if(this.turn>.26||Math.abs(wrap(yaw))>.29){this.abandon(false);return}
  const use=Math.min(dt,period-this.elapsed)
  if(use<=0)return
  this.elapsed+=use;this.meters+=flat(this.prev,p.position)*use/dt
  this.prev.lerp(p.position,use/dt)
  if(this.elapsed+1e-8<period)return
  const sample:FlightSample={seconds:period,meters:this.meters,perSecond:this.meters/period,turning:this.turn,start:this.head.clone(),end:this.prev.clone()}
  if(this.phase==='ordinary-measuring'){
   if(sample.perSecond<8){this.abandon(false);return}
   this.samples.ordinary=sample;this.phase='return'
  }else{
   this.samples.talisman=sample;this.phase='complete'
  }
 }
}
