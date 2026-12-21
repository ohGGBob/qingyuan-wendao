import {Vector3} from 'three'
import {departurePitch} from './WardDepartureRoute'
/** Opening dialogue of Ch.119 only. Reading this is not choosing a faction,
 * accepting payment, or committing to fight. Save effects are owned by the
 * formal chapter; a transient witness opens the playable departure route. */
export class WardSecondRouteRules{
 phase:'locked'|'standing'|'reading'|'leave';
 private index=0;
 private age=0;
 private steady=0;
 private flashed=false;
 private readonly stand:Vector3;
 constructor(spot:Vector3,prior:{beat:number;heardWardTerms?:true}){
  if(![spot.x,spot.y,spot.z].every(Number.isFinite))throw new RangeError('Need standing point');
  this.stand=spot.clone();this.phase=prior.beat===85&&prior.heardWardTerms===true?'standing':'locked';
 }
 get text(){return this.phase==='reading'?departurePitch[this.index]:null}
 get elapsed(){return this.age}
 get canContinue(){return this.phase==='reading'&&this.age>=[1.51,1.42,1.39][this.index]}
 get receipt(){
  return this.phase==='leave'&&this.flashed?{heardWardTerms:true as const,declaredSecondRoute:true as const,agreedGiveOneDay:true as const}:null;
 }
 private at(p:{position:Vector3;mode:string;speed:number}){
  return p.mode==='ground'&&Number.isFinite(p.speed)&&p.speed<.38&&p.position.distanceToSquared(this.stand)<.83**2;
 }
 tick(dt:number,p:{position:Vector3;mode:string;speed:number},focused:boolean){
  if(!Number.isFinite(dt)||dt<=0||!focused||this.phase==='locked'||this.phase==='leave')return;
  dt=Math.min(dt,.115);
  if(!this.at(p)){this.cancel();this.steady=0;return;}
  if(this.phase==='standing')this.steady+=dt;
  else this.age+=dt;
 }
 act(p:{position:Vector3;mode:string;speed:number},focused:boolean){
  if(!focused||!this.at(p))return false;
  if(this.phase==='standing'&&this.steady>=.37){this.phase='reading';this.age=0;this.index=0;return true;}
  if(!this.canContinue)return false;
  this.age=0;
  if(++this.index===departurePitch.length){this.phase='leave';this.flashed=true;}
  return true;
 }
 cancel(){
  if(this.phase!=='reading')return false;
  this.phase='standing';this.age=this.steady=this.index=0;this.flashed=false;
  return true;
 }
}
