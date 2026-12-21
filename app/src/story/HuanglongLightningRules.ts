import {MathUtils as M} from 'three';

export const lightningSteps={net:'第二阵 · 金网',surge:'合网',flare:'再催神雷',home:'青虹归阵'} as const;
export type LightningStage=keyof typeof lightningSteps;
export const isLightningStage=(stage:string):stage is LightningStage=>Object.hasOwn(lightningSteps,stage);
export const wantsCharge=(stage:string)=>stage==='net'||stage==='surge';
export type Counter={stage:string;page:number;elapsed:number;clock:number};

export function lightningTime({stage:id,elapsed:t}:Counter){
 const boost=id==='flare'?t:-1;
 const pressure=boost>=0?3.3+boost:id==='surge'?t:-1;
 const pulse=pressure>=0?1+pressure:id==='net'?t:-1;
 return {pulse,pressure,boost,closed:M.smootherstep(pressure,1.13,2.20)};
}
export const emptyBolt=()=>({
 stage:'',page:0,sample:-1,clock:-1,palms:false,projected:false,raised:false,
 expanded:false,recoil:false,tight:false,shielded:false,
 guarded:false,tightReady:false,
 intense:false,cleared:false,rolling:false,received:false,
 leaving:false,descending:false,arrived:false,watched:false,whisper:false,
});
export type LightningProof=ReturnType<typeof emptyBolt>;

// No Q is carried across this boundary. First the player has to see
// the net in the current camera. The second charge needs the recoil,
// actual contraction and defence in sequence. The timer cannot do it.
const beats=[
 ['surge','expanded'],['surge','recoil'],['surge','tight'],['surge','shielded'],
 ['flare','intense'],['flare','cleared'],['flare','rolling'],['flare','received'],
 ['home','leaving'],['home','descending'],['home','arrived'],['home','watched'],['home','whisper']
] as const;
export class LightningProgress {
 private active=false;
 private pressed=0;
 private beat=0;
 private accepts=false;
 private sample=-1;
 private clock=-1;
 begin(){this.active=true}
 read(q:Counter,p?:LightningProof){
  this.accepts=false;
  if(!this.active||!p||p.stage!==q.stage||p.page!==0||q.page!==0||!isLightningStage(p.stage))return;
  if(!(p.clock>this.clock&&p.clock<=q.clock+.00001&&p.clock>q.clock-.165&&
    p.sample>=0&&p.sample<=q.elapsed+.00001&&p.sample>q.elapsed-.165))return;
  this.clock=p.clock;
  this.sample=p.sample;
  if(q.stage==='net'&&this.pressed===0){
   this.accepts=p.guarded===true&&p.palms&&p.projected&&p.raised&&this.sample>=.96;
   return;
  }
  if(!this.pressed||(q.stage==='surge'?1:2)!==this.pressed)return;
  const next=beats[this.beat];
  if(next&&p.stage===next[0]&&p[next[1]])this.beat++;
  if(q.stage==='surge')this.accepts=this.beat===4&&p.tightReady===true&&p.palms&&p.projected&&p.tight&&p.shielded&&this.sample>=3.2;
 }
 aim(q:Counter){
  return this.active&&this.accepts&&!q.page&&q.clock-this.clock<.165&&q.elapsed-this.sample<.165&&
   (q.stage==='net'&&!this.pressed||q.stage==='surge'&&this.pressed===1);
 }
 press(q:Counter){
  if(!this.aim(q))return false;
  this.pressed++;this.accepts=false;return true;
 }
 ready(q:Counter){return this.pressed===2&&q.stage==='flare'&&!q.page&&q.elapsed>4.68&&this.beat===8}
 finished(q:Counter){return this.pressed===2&&q.stage==='home'&&!q.page&&q.elapsed>5.15&&this.beat===beats.length}
}
