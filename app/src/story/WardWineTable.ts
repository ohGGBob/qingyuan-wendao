import {Object3D,Vector3 as V,MathUtils} from 'three'
import {WardWineMotion,type WardWineCue} from './WardWineMotion'
import {WineStage} from './WardWineStage'
export {wineBeats,wineChamber,type WardWineBeat,type WardWineCue} from './WardWineMotion'
type Hooks={cue?:(key:WardWineCue)=>void}
const mix=MathUtils.smoothstep

/** Independent chapter insert. Keep the player's actor/collision and normal
 * camera exactly where they are. Parent this group at a vacant stage anchor.
 * No document, story flags, inventory, camera writes, audio context or timer. */
export class WardWineTable{
 readonly stage=new WineStage()
 readonly root=this.stage.root
 readonly motion:WardWineMotion
 private readonly shot={eye:new V(),focus:new V(),fov:45,blend:1,shot:'ward-wine'}
 private readonly aim=new V()
 private disposed=false
 constructor(parent:Object3D,private hooks:Hooks={}){
  this.motion=new WardWineMotion(k=>{this.sync();this.hooks.cue?.(k)})
  parent.add(this.root);this.sync()
 }
 get phase(){return this.motion.phase}
 get age(){return this.motion.age}
 get active(){return !this.disposed&&this.motion.active}
 get line(){return this.active?this.motion.line:null}
 get canAdvance(){return this.active&&this.motion.canAdvance}
 get receipt(){return this.motion.receipt}
 start(focused=true){
  if(this.disposed||!this.motion.start(focused))return false
  this.sync();return true
 }
 tick(dt:number,focused=true){
  if(!this.active)return
  this.motion.tick(dt,focused);this.sync()
 }
 advance(focused=true){
  if(!this.active)return false
  const ok=this.motion.advance(focused);this.sync();return ok
 }
 cancel(){
  if(!this.active)return false
  this.motion.cancel();this.sync();return true
 }
 private sync(){
  this.root.visible=this.active
  this.stage.draw(this.motion)
  this.root.updateWorldMatrix(true,true)
 }
 camera(aspect:number){
  if(!this.active)return null
  const shot=this.shot,{eye,focus}=shot
  const narrow=1-mix(Number.isFinite(aspect)?aspect:1,.5,1.26)
  const m=this.motion
  if(m.walk<2||this.phase==='hurry'||this.phase==='reply'){
   eye.set(-2.20-.493*narrow,1.51,-.015-.900*narrow)
   focus.set(.162+.25*narrow,1.143,1.445+.172*narrow)
   shot.shot='ward-wine-door';shot.fov=42+34*narrow
  }else if(m.walk<5||this.phase==='serve'){
   const w=mix(m.walk,2,5)
   eye.set(-1.225,1.847,-.698)
   focus.set(.101,1.154,1.354).lerp(this.aim.set(.066,1.061,.646),w)
   shot.shot='ward-wine-tray';shot.fov=43+27*narrow
  }else{
   eye.set(.752,1.407,1.567+.122*narrow)
   focus.set(.715,1.123,.496)
   shot.fov=42+16*narrow;shot.shot='ward-wine-lift'
   if(this.phase==='halt'){
    eye.set(.866,1.461,1.813+.426*narrow)
    focus.set(.722-.067*narrow,1.175,.408)
    shot.shot='ward-wine-halt';shot.fov=39+19*narrow
   }
  }
  this.root.localToWorld(eye);this.root.localToWorld(focus)
  return shot
 }
 dispose(){
  if(this.disposed)return
  this.cancel();this.disposed=true;this.root.visible=false;this.stage.dispose()
 }
}
