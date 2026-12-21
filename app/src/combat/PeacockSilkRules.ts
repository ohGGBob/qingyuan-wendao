import {Vector3 as V} from 'three'
/** Ch.2285 public opening. This small spar never implements the opponent's claw
 * or treats either light as an automatic win. Numbers are rehearsal units. */
export const peacockSource='https://www.webnovel.com/book/22305390000123802/95802011503720590'
export type PeacockPhase='human'|'feathered'|'wave'|'perforated'|'filaments'|'turnBack'|'binding'|'absorbed'|'missed'
export type PeacockCue='K'|'Q'|'X'|'F'|'ground'|'range'|'unfurl'|'turn'|'aim'|'origin'|'late'|null;
export type PeacockArrow={lane:number,height:number,d:number,breached:boolean,broken:boolean};
const angleGap=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const W=12.6,A=10.2,F=39,B=23;
export class PeacockSilkRules{
 phase:PeacockPhase='human';
 elapsed=0;setupAge=0;effectAge=0;wave=0;filament=0;seedCount=0;cutCount=0;gapCount=0;
 readonly origin=new V();readonly axis=new V(0,0,-1);readonly side=new V(1,0,0);readonly rival:V;
 readonly arrows:PeacockArrow[]=[];
 distance=0;
 private continuingArrows=false;
 leftOrigin=false;
 constructor(rival:V){this.rival=rival.clone();}
 get done(){return this.phase==='absorbed'||this.phase==='missed'}
 get incoming(){return this.continuingArrows}
 get result(){return {phase:this.phase,holes:this.gapCount,cut:this.cutCount,remaining:this.arrows.filter(a=>!a.broken).length,absorbed:this.phase==='absorbed'};}
 get bearing(){return Math.atan2(this.axis.x,-this.axis.z)}
 private near(p:V){
  if(!Number.isFinite(p.x+p.y+p.z))return false;
  const d=Math.hypot(this.rival.x-p.x,this.rival.z-p.z);
  return d>=8&&d<=21&&Math.abs(p.y-this.rival.y)<2.5;
 }
 /** One source for both the actionable prompt and the input gates. The narrow
  * edge outside .72 but inside .80 is recoverable; it is not a failed cast. */
 cueAt(p:V,yaw:number,mode='ground'):PeacockCue{
  if(this.done)return 'F';
  if(this.phase==='human'||this.phase==='feathered'){
   if(mode!=='ground')return 'ground';
   if(!this.near(p))return 'range';
   if(this.phase==='human')return 'K';
   if(this.setupAge<.46)return 'unfurl';
   const aiming=Math.atan2(this.rival.x-p.x,p.z-this.rival.z);
   return Number.isFinite(yaw)&&angleGap(yaw,aiming)<=.26?'Q':'aim';
  }
  if(this.phase==='turnBack'||this.phase==='perforated'){
   if(this.phase==='turnBack'&&this.effectAge<=.30)return 'turn';
   if(this.phase==='perforated'&&(this.gapCount!==this.seedCount||!this.arrows.every(a=>a.d>.72)))return 'late';
   if(!(p.distanceToSquared(this.origin)<=.72**2))return 'origin';
   return Number.isFinite(yaw)&&angleGap(yaw,this.bearing)<=.27?'X':'aim';
  }
  return null;
 }
 transform(p:V,mode:string){
  if(this.cueAt(p,0,mode)!=='K')return false;
  this.phase='feathered';this.setupAge=0;return true;
 }
 cast(p:V,yaw:number,mode:string){
  if(this.cueAt(p,yaw,mode)!=='Q')return false;
  const a=this.rival.clone().sub(p).setY(0);
  this.distance=a.length();this.origin.copy(p);this.axis.copy(a).normalize();
  this.side.set(-this.axis.z,0,this.axis.x);
  for(let i=0;i<9;i++)this.arrows.push({lane:(i%5-2)*.56,height:.12+Math.floor(i/5)*.42,d:this.distance+.025*(i%5),breached:false,broken:false});
  this.seedCount=this.arrows.length;this.wave=0;this.elapsed=0;
  this.phase='wave';return true;
 }
 threads(p:V,yaw:number){
  if(this.cueAt(p,yaw)!=='X')return false;
  if(this.phase==='perforated'){
   this.filament=.28;this.effectAge=0;this.phase='filaments';return true;
  }
  this.filament=0;this.effectAge=0;this.phase='binding';return true;
 }
 point(d:number,lane=0,y=0,out=new V()){return out.copy(this.origin).addScaledVector(this.axis,d).addScaledVector(this.side,lane).add(new V(0,y,0));}
 reset(){if(!this.done)return false;this.leftOrigin=false;this.phase='human';this.elapsed=this.setupAge=this.effectAge=this.wave=this.filament=this.seedCount=this.cutCount=this.gapCount=0;this.continuingArrows=false;this.arrows.length=0;return true;}
 tick(dt:number,p:V,focused=true){
  if(!Number.isFinite(dt)||dt<=0||!focused)return;
  if(this.done){if(this.phase==='absorbed')this.effectAge+=Math.min(dt,.19);return;}
  const n=Math.ceil(Math.min(dt,.19)/.009);
  for(let i=0;i<n;i++)this.step(Math.min(dt,.19)/n,p);
 }
 private step(dt:number,p:V){
  if(this.phase==='human'||this.done)return;
  if(this.phase==='feathered'){this.setupAge+=dt;return;}
  if(p.distanceToSquared(this.origin)>.80**2){this.leftOrigin=true;this.phase='missed';return;}
  this.elapsed+=dt;this.effectAge+=dt;
  if(this.phase==='turnBack')return;
  if(this.phase==='binding'){
   this.filament=Math.min(this.distance,this.filament+B*dt);
   if(this.filament>=this.distance-.19){this.phase='absorbed';this.effectAge=0;}
   return;
  }
  const oldWave=this.wave,oldFilament=this.filament;
  if(this.phase==='wave')this.wave=Math.min(this.distance,W*dt+this.wave);
  if(this.phase==='filaments')this.filament+=F*dt;
  this.continuingArrows=this.elapsed>=.27;
  if(!this.continuingArrows)return;
  for(const a of this.arrows){
   if(a.broken)continue;
   const old=a.d;a.d-=A*dt;
   if(!a.breached&&old>=oldWave&&a.d<=this.wave){a.breached=true;this.gapCount++;}
   if(this.phase==='filaments'&&a.breached&&old>=oldFilament&&a.d<=this.filament){a.broken=true;this.cutCount++;continue;}
   if(a.d<=.38){this.phase='missed';this.continuingArrows=false;return;}
  }
  if(this.phase==='wave'&&this.gapCount===this.seedCount){this.phase='perforated';this.effectAge=0;}
  if(this.phase==='filaments'&&this.cutCount===this.seedCount){this.phase='turnBack';this.effectAge=0;this.continuingArrows=false;}
 }
}
