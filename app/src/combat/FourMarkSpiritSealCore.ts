/** Ch.1494: Great Development secret methods and heavenly peng power
 * momentarily mask four demon marks. They stay inside and later resurface.
 * Hand timing, four knobs and compressed time belong only to the rehearsal. */
export const fourMarkSpiritSealSource='https://www.webnovel.com/book/22305390000123802/95801659320809607'
export const fourMarkGripSeconds=.56
export const fourMarkSealSeconds=10.8
export const fourMarkTarget=[.43,.60,.49,.66] as const
export type FourMarkSealPhase='marked'|'holding'|'masked'|'returning'|'resurfaced'
export type FourMarkChannel=0|1|2|3
export interface FourMarkSealFrame{focused:boolean;peng:boolean}
export class FourMarkSpiritSealCore{
 private stage:FourMarkSealPhase='marked'
 private grip=0
 private duration=0
 private focus:[number,number,number,number]=[0,0,0,0]
 private elapsedReturn=0
 get phase(){return this.stage}
 get left(){return this.duration}
 get channelVisual():readonly number[]{return this.focus.slice()}
 get returned(){return this.stage==='resurfaced'}
 get fieldMasked(){return this.stage==='masked'}
 // Shape remains present underneath the shell, even if observers sense nothing.
 get innerMarkCount(){return 4}
 get visibility():readonly number[]{
  if(this.stage==='masked')return [0,0,0,0]
  if(this.stage==='returning')return [0,.12,.24,.36].map(d=>Math.max(0,Math.min(1,(this.elapsedReturn-d)/.34)))
  return [1,1,1,1]
 }
 tune(channel:FourMarkChannel,value:number,s:FourMarkSealFrame){
  if(!s.focused||!s.peng||(this.stage!=='marked'&&this.stage!=='holding')||!Number.isInteger(channel)||channel<0||channel>3||!Number.isFinite(value))return false
  this.focus[channel]=Math.max(0,Math.min(1,value))
  return true
 }
 resetIncomplete(){
  if(this.stage!=='holding'&&this.stage!=='marked')return false
  this.stage='marked';this.grip=0;this.focus.fill(0);return true
 }
 tick(dt:number,s:FourMarkSealFrame){
  if(!Number.isFinite(dt)||dt<=0||dt>.24||!s.focused){
   if(this.stage==='holding'){this.grip=0;this.stage='marked'}
   return
  }
  if(this.stage==='masked'){
   this.duration=Math.max(0,this.duration-dt)
   if(this.duration<=1e-8){this.stage='returning';this.elapsedReturn=0}
   return
  }
  if(this.stage==='returning'){
   this.elapsedReturn+=dt
   if(this.elapsedReturn>=.70-1e-8)this.stage='resurfaced'
   return
  }
  if(this.stage==='resurfaced')return
  if(!s.peng||!this.focus.every((x,i)=>Math.abs(x-fourMarkTarget[i])<=.085)){
   this.grip=0;this.stage='marked';return
  }
  this.stage='holding'
  this.grip+=dt
  if(this.grip>=fourMarkGripSeconds-1e-8){
   this.stage='masked';this.duration=fourMarkSealSeconds;this.grip=0;
  }
 }
}
