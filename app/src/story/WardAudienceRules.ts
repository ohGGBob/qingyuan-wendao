import {audienceBookmark,type AudienceBookmark} from './CanonRules';
/** Story interaction clock, independent of the visual rig and fixed world coordinates. */
export type AudiencePoint='sill'|'door'|'threshold'|'seat'|'away';
export type AudienceStep='consider'|'ring-travel'|'ring-known'|'at-door'|'answering'|'invited'|'compare'|'compare-rings'|'letter'|'handover'|'delivered';
type TimedStep='ring-travel'|'answering'|'compare-rings'|'handover';
export const audienceDurations=Object.freeze({'ring-travel':1.24,'answering':2.3,'compare-rings':1.35,'handover':1.4});
const scenes:Readonly<Partial<Record<AudienceStep,readonly [number,AudienceStep]>>> = Object.freeze({
 'ring-travel':[audienceDurations['ring-travel'],'ring-known'],
 'answering':[audienceDurations.answering,'invited'],
 'compare-rings':[audienceDurations['compare-rings'],'letter'],
 'handover':[audienceDurations.handover,'delivered'],
});
const interact:Readonly<Partial<Record<AudienceStep,readonly [AudiencePoint,AudienceStep]>>> = Object.freeze({
 consider:['sill','ring-travel'],
 'ring-known':['door','at-door'],
 'at-door':['door','answering'],
 invited:['threshold','compare'],
 compare:['seat','compare-rings'],
 letter:['seat','handover'],
});
export interface AudienceState {readonly step:AudienceStep;readonly seconds:number}
export class WardAudienceRules {
 private step:AudienceStep='consider';
 private seconds=0;
 constructor(bookmark:unknown='consider'){
  this.step=audienceBookmark(bookmark);
 }
 get state():AudienceState{return {step:this.step,seconds:this.seconds}}
 get canEnterRoom(){return ['invited','compare','compare-rings','letter','handover','delivered'].includes(this.step)}
 get bookmark():AudienceBookmark{
  switch(this.step as TimedStep){
   case 'ring-travel':return 'consider';
   case 'answering':return 'at-door';
   case 'compare-rings':return 'compare';
   case 'handover':return 'letter';
   default:return audienceBookmark(this.step);
  }
 }
 get quietLock(){return scenes[this.step]!==undefined}
 get progress(){const scene=scenes[this.step];return scene?Math.min(1,this.seconds/scene[0]):0}
 cancel(){if(!this.quietLock)return false;this.step=this.bookmark;this.seconds=0;return true}
 tryInteract(point:AudiencePoint,still:boolean){
  const available=interact[this.step];
  if(!available||!still||available[0]!==point)return false;
  this.step=available[1];this.seconds=0;return true;
 }
 update(dt:number,focused=true){
  const scene=scenes[this.step];
  if(!focused||!scene||!Number.isFinite(dt)||dt<=0)return;
  this.seconds+=Math.min(dt,.1);
  if(this.seconds+1e-9>=scene[0]){this.step=scene[1];this.seconds=0;}
 }
}
