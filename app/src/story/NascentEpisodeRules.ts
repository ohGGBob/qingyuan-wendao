// Gameplay timings for the playable excerpt, not animation timecodes.
// The rite and gate are rehearsal-local; no character realm, inventory
// or campaign storage is consulted or written here.
export const NASCENT_BEATS={stilling:12.4,gathering:26,crossing:10,manifest:32,settling:16.4,quiet:0} as const;
export type NascentBeat=keyof typeof NASCENT_BEATS;
export type NascentEpisodePhase='arrival'|NascentBeat|'path'|'reception'|'complete';
export type NascentVisualState={phase:NascentBeat;phaseElapsed:number;phaseDuration:number;cycleElapsed:number};
export type NascentScoreCue={active:boolean;seconds:number;run:number;phase?:NascentBeat;phaseElapsed?:number};
export type NascentReceptionState={phase:'waiting'|'opening'|'greeting'|'complete';progress:number};
const maxFrame=.08,eps=1e-8;
export const NASCENT_EXIT_Z=-8.1;
export const NASCENT_RECEPTION_SECONDS=2.8;

export class NascentEpisodeRules{
 private state:NascentEpisodePhase='arrival';
 private local=0;
 private cycle=0;
 private run=0;
 private paused=false;
 get phase(){return this.state}
 get isPaused(){return this.paused}
 get canPause(){return !!this.visual&&this.local+eps<this.visual.phaseDuration}
 get canSkip(){return this.state==='manifest'||this.state==='settling'}
 get visual():NascentVisualState|null{
  const phase=this.state;
  return phase==='arrival'||phase==='path'||phase==='reception'||phase==='complete'?null:
   {phase,phaseElapsed:this.local,phaseDuration:NASCENT_BEATS[phase],cycleElapsed:this.cycle};
 }
 get reception():NascentReceptionState|null{
  if(this.state==='path')return {phase:'waiting',progress:0};
  if(this.state==='complete')return {phase:'complete',progress:1};
  if(this.state!=='reception')return null;
  const progress=Math.min(1,this.local/NASCENT_RECEPTION_SECONDS);
  return {phase:progress<1?'opening':'greeting',progress};
 }
 get cue():NascentScoreCue{
  const visual=this.visual;
  return {active:!!visual&&!this.paused&&visual.phaseDuration>visual.phaseElapsed+eps,seconds:this.cycle,run:this.run,phase:visual?.phase,
    ...(visual?{phaseElapsed:visual.phaseElapsed}:{})};
 }
 get confirms(){
  if(this.paused)return false;
  switch(this.state){
   case 'arrival':case 'quiet':case 'path':return true;
   case 'stilling':case 'gathering':case 'crossing':return this.local>=NASCENT_BEATS[this.state]-eps;
   case 'reception':return this.local>=NASCENT_RECEPTION_SECONDS;
   default:return false;
  }
 }
 advance(){
  if(!this.confirms)return false;
  switch(this.state){
   case 'arrival':this.cycle=0;this.run++;this.enter('stilling');break;
   case 'stilling':this.enter('gathering');break;
   case 'gathering':this.enter('crossing');break;
   case 'crossing':this.enter('manifest');break;
   case 'quiet':this.enter('path');break;
   case 'path':this.enter('reception');break;
   case 'reception':this.enter('complete');break;
   default:return false;
  }
  return true;
 }
 togglePause(){
  if(!this.canPause)return false;
  this.paused=!this.paused;return true;
 }
 // The skip control omits only the spectacle, not any confirmation or walk.
 skip(){
  if(!this.canSkip)return false;
  this.enter('quiet');return true;
 }
 update(dt:number){
  if(this.paused||!Number.isFinite(dt)||dt<=0)return;
  let carry=Math.min(dt,maxFrame);
  if(this.state==='reception'){
   this.local=Math.min(NASCENT_RECEPTION_SECONDS,this.local+carry);
   if(this.local+eps>=NASCENT_RECEPTION_SECONDS)this.local=NASCENT_RECEPTION_SECONDS;
   return;
  }
  while(carry>eps){
   const visual=this.visual;
   if(!visual||visual.phase==='quiet')break;
   const consumed=Math.min(carry,visual.phaseDuration-this.local);
   this.local+=consumed;this.cycle+=consumed;carry-=consumed;
   if(this.local+eps<visual.phaseDuration)break;
   this.local=visual.phaseDuration;
   if(visual.phase==='manifest')this.enter('settling');
   else if(visual.phase==='settling')this.enter('quiet');
   else break;
  }
 }
 cancel(){
  if(!this.visual)return false;
  this.cycle=0;this.enter('arrival');return true;
 }
 replay(){
  if(this.state!=='complete')return false;
  this.cycle=0;this.enter('arrival');return true;
 }
 private enter(phase:NascentEpisodePhase){this.state=phase;this.local=0;this.paused=false}
}
