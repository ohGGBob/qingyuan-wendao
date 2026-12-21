import {MathUtils,Object3D} from 'three'
type PoseChain={head:Object3D;neck:Object3D;chest:Object3D;arms:readonly {elbow:Object3D;hand:Object3D}[]}
/** A small additive upper-body layer after the normal skeleton update.
 * Physics, actor yaw, weapons and the planted-foot solver never read it. */
export class MentalPoseFeedback{
 private concentration=0
 private pressure=0
 constructor(private readonly parts:PoseChain){}
 apply(dt:number,wantsFocus:number,wantsPressure:number,enabled:boolean){
  if(!enabled){this.concentration=this.pressure=0;return}
  if(!(dt>0)||!Number.isFinite(dt))return
  const clamp=(x:number)=>Number.isFinite(x)?MathUtils.clamp(x,0,1):0
  const f=1-Math.exp(-Math.min(.09,dt)*13)
  this.concentration+=(clamp(wantsFocus)-this.concentration)*f
  this.pressure+=(clamp(wantsPressure)-this.pressure)*f
  const lean=this.concentration, brace=this.pressure
  if(lean+brace<.0005)return
  this.parts.neck.rotateX(.043*lean-.024*brace)
  this.parts.head.rotateX(.063*lean-.051*brace)
  this.parts.chest.rotateX(-.027*lean-.067*brace)
  // A breath-sized arm reaction, rather than planting the whole hero or
  // starting a combat animation that would interrupt normal movement.
  this.parts.arms[0]?.elbow.rotateX(-.15*lean+.070*brace)
  this.parts.arms[1]?.elbow.rotateX(-.115*lean+.070*brace)
  this.parts.arms[0]?.hand.rotateZ(.092*lean-.064*brace)
  this.parts.arms[1]?.hand.rotateZ(-.083*lean+.064*brace)
 }
}
