import {Vector3,type Object3D} from 'three'
import type {Player} from '../types'
import {seeing} from './LowArts'
import {SilverLotusVisual,type LotusPhase} from './SilverLotusVisual'

type Field={ground(x:number,z:number,y?:number):number;colliders:Parameters<typeof seeing>[2]['colliders']}
// Rehearsal-only costs, height and timing; no novel stat is inferred.
const descent=1.02,readyPressure=.08,hpCost=4,qiCost=15,proveHold=.80
const sat=(n:number)=>Math.min(1,Math.max(0,n))

/** #1242: four worn peaks join four fresh ones. The silver lotus sinks
 * before the green ruler releases eight spirits; sustained support is not
 * destruction. The thunder serpent remains a separate practice. */
export class SpiritLotusTrial {
 private readonly art:SilverLotusVisual
 readonly root
 readonly lotus
 readonly stone
 readonly ruler
 readonly shadows
 readonly point:Vector3
 private readonly initialCenterY:number
 private now=0
 private planted=0
 private dropped=0
 private pressure=0
 private released=0
 private phase:LotusPhase='off'
 private stable=0
 private supportedFloor=0
 private spiritPaid=false
 constructor(scene:Object3D,private field:Field,entry:Vector3,private note:(s:string)=>void,private sound:(s:string,n?:number)=>void){
  this.art=new SilverLotusVisual(scene)
  this.root=this.art.root;this.lotus=this.art.lotus;this.stone=this.art.stone
  this.ruler=this.art.ruler;this.shadows=this.art.shadows
  this.point=entry.clone().add(new Vector3(0,0,-4.95))
  this.point.y=field.ground(this.point.x,this.point.z,entry.y+.8)
  this.initialCenterY=this.point.y+1.47
  this.restoreHeight()
 }
 private restoreHeight(){
  this.lotus.position.copy(this.point);this.lotus.position.y=this.initialCenterY
  this.stone.position.copy(this.point);this.stone.position.y+=5.45
 }
 get state(){return this.phase}
 get compression(){return this.pressure}
 get floor(){return this.supportedFloor}
 get strainPaid(){return this.spiritPaid}
 get summonCount(){return this.shadows.filter(a=>a.visible).length}
 get heldTime(){return this.stable}
 get complete(){return this.phase==='settled'}
 get cue(){
  switch(this.phase){
   case 'off':return 'F 祭八灵尺，银莲以绿尺为心'
   case 'ready':return 'F 引八峰下压 · 等银莲下沉'
   case 'falling':return this.now-this.dropped<descent*.36?'四残四整 · 八峰合一':'翠峰下压 · 待银莲承重'
   case 'loaded':return this.pressure<readyPressure?'银莲初沉 · 待压实':
    '朝绿尺按 X 供力 · 承压'+Math.floor(this.pressure*100)+'% · 耗'+hpCost+'血'+qiCost+'灵'
   case 'supported':return this.stable<.29?'绿尺受力，八影初现':'灵火与扑势合托 · 察看峰底'
   case 'failed':return '银莲失守 · F 重练'
   case 'settled':return '八影托山 · 只转不落 · F8 返回'
  }
 }
 get promptKey(){
  if(this.phase==='loaded'&&this.pressure>=readyPressure)return 'X'
  return this.phase==='off'||this.phase==='ready'||this.phase==='failed'?'F':null
 }
 act(p:Player){
  if(p.mode!=='ground'||!(p.health>0)||!(p.position.distanceToSquared(this.point)<=121))return false
  if(this.phase==='off'||this.phase==='failed'){
   this.clear();this.phase='ready';this.planted=this.now;this.sound('censer-wake',.22);return true
  }
  if(this.phase==='ready'){
   this.phase='falling';this.dropped=this.now;this.sound('hit',.18);return true
  }
  return false
 }
 invoke(p:Player,yaw:number){
  if(this.phase!=='loaded'||this.pressure<readyPressure||!Number.isFinite(yaw))return false
  if(p.mode!=='ground'){this.note('先落地再供力');return false}
  if(!(p.health>hpCost&&p.qi>=qiCost)){this.note('供力须留一线气血、备足十五点灵力');return false}
  const eye=p.position.clone();eye.y+=1.24
  const d=this.lotus.position.clone().sub(eye)
  if(!(d.lengthSq()<=100)){this.note('离绿尺太远 · 靠近再试');return false}
  if(!(d.normalize().dot(new Vector3(Math.sin(yaw),0,-Math.cos(yaw)))>=.78)){
   this.note('正对莲心的绿尺再按 X');return false
  }
  if(!seeing(eye,this.lotus.position,this.field)){this.note('莲心被遮挡 · 未耗气血灵力');return false}
  p.health-=hpCost;p.qi-=qiCost;this.spiritPaid=true;this.art.chargeOrigin.copy(eye)
  this.released=this.now;this.phase='supported';this.supportedFloor=this.stone.position.y
  this.sound('parry',.56);this.note('绿尺受力 · 气血 −4　灵力 −15');return true
 }
 clear(){
  this.phase='off';this.pressure=this.stable=this.supportedFloor=0
  this.spiritPaid=false;this.restoreHeight();this.art.clear()
 }
 update(dt:number){
  if(!(Number.isFinite(dt)&&dt>0))return
  this.now+=dt
  if(this.phase==='off')return
  const age=this.now-this.dropped,flight=this.phase==='ready'?0:sat(age/descent)
  if(this.phase==='falling'){
   const t=sat((flight-.18)/.82),high=this.point.y+5.45
   this.stone.position.y=high+(this.initialCenterY+1.16-high)*t*t
   if(flight>=1){
    this.phase='loaded';this.sound('hit',.31);this.note('八峰合一 · 银莲受压下沉')
   }
  }
  if(this.phase==='loaded'){
   // Closed-form version of the previous .58 + .36 * pressure rate.
   // Carry any part of the step after first contact into compression.
   this.pressure=sat(.58/.36*Math.expm1(.36*Math.max(0,age-descent)))
   this.stone.position.y=this.initialCenterY+1.16-this.pressure
   if(this.pressure>=1){
    this.phase='failed';this.note('银莲承压已满 · 下次等莲心下沉便按 X')
   }
  }else if(this.phase==='supported'||this.phase==='settled'){
   this.stone.position.y=this.supportedFloor
   this.stable=this.now-this.released
   if(this.stable+1e-9>=proveHold)this.phase='settled'
  }
  this.lotus.position.y=this.initialCenterY-.88*this.pressure+.116*Math.sin(Math.PI*flight)
  this.art.draw(this.phase,this.now,dt,this.now-this.planted,flight,this.pressure,this.stable)
 }
 dispose(){this.clear();this.art.dispose()}
}
