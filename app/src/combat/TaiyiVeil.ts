import type {Vector3} from 'three'

type VeilState='ready'|'shaping'|'veiled'|'fading'|'spent'
export type RehearsalWatcher='untrained'|'trace-calibration'

/** Ch.1304 actual in-flight activation and a slower pace.
 * The duration, cap and demonstration watcher are not novel values.
 * Speed restriction does not touch vertical movement, terrain or colliders. */
export class TaiyiVeil {
 state:VeilState='ready'
 stock=1
 age=0
 private readonly turn=.29
 private readonly duration=4.7
 private readonly fade=.44
 private readonly cap=4.2

 get slowFlight(){return this.state==='veiled'}
 get alpha(){
  if(this.state==='shaping')return 1-.825*Math.min(1,this.age/this.turn)
  if(this.state==='veiled')return .175
  if(this.state==='fading')return .175+.825*Math.min(1,this.age/this.fade)
  return 1
 }
 begin(inFlight:boolean){
  if(!inFlight||this.state!=='ready'||this.stock<=0)return false
  this.state='shaping';this.age=0;this.stock=0;return true
 }
 step(dt:number,inFlight:boolean){
  if(dt<=0)return
  this.age+=dt
  if((this.state==='shaping'||this.state==='veiled')&&!inFlight){this.state='fading';this.age=0;return}
  if(this.state==='shaping'&&this.age>=this.turn){this.state='veiled';this.age-=this.turn}
  if(this.state==='veiled'&&this.age>=this.duration){this.state='fading';this.age-=this.duration}
  if(this.state==='fading'&&this.age>=this.fade){this.state='spent';this.age=0}
 }
 restrict(velocity:Vector3,inFlight:boolean){
  if(!inFlight||!this.slowFlight)return false
  const length=Math.hypot(velocity.x,velocity.z)
  if(length<=this.cap)return false
  velocity.x*=this.cap/length;velocity.z*=this.cap/length;return true
 }
 detect(watch:RehearsalWatcher,samePhysicalLocation:boolean,oldTrace:boolean){
  if(samePhysicalLocation)return 'contact'
  if(this.alpha>=.46)return 'visible'
  if(watch==='trace-calibration'&&oldTrace)return 'trace'
  return null
 }
 resetRehearsal(){this.state='ready';this.stock=1;this.age=0}
}
