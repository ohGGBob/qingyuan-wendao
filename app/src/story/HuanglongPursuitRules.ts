import {clashInput,clashMinimum,clashPages,clashSteps} from './HuanglongLampClashRules';
import {bellKey,bellMinimum,bellPages,bellSteps,bellVertical} from './HuanglongBellRules';
import type {LotusAimFrame} from './HuanglongLotusAim';

// Western basin choreography. Gestures are not inventory casts and never
// turn a canonical counter into damage, rewards, or a free-combat victory.
export const pursuitSteps={
 lotusPursue:'追剑 · 风遁余迹',
 lotusBlink:'侧入 · 乾蓝冰焰',
 lotusRecoil:'莲瓣反震',
 lotusMend:'虫甲 · 青光拂伤',
 lotusGather:'古灯 · 收宝',
 lotusFlight:'携雕入雾',
 lotusShards:'冰屑悬空',
 lotusSweep:'青霞截灵',
 lotusReturn:'雪雕化缎',
 lotusLamp:'灯前 · 婴火',...bellSteps,...clashSteps,
} as const;
export type PursuitStage=keyof typeof pursuitSteps;
export const isPursuit=(stage:string):stage is PursuitStage=>Object.hasOwn(pursuitSteps,stage);
export const pursuitKey=(stage:string)=>
 stage==='lotusPursue'||stage==='lotusMend'||stage==='lotusSweep'?'KeyG':
 stage==='lotusBlink'||stage==='lotusFlight'?'KeyX':bellKey(stage)??clashInput(stage)?.key;
export type PursuitTime={stage:string;clock:number;elapsed:number;page:number};
export const pursuitPages=[
 {stage:'lotusPursue',page:0,min:.36,marks:['free-blade']},
 {stage:'lotusBlink',page:0,min:1.54,marks:['sword-run','open-wings','ice-flame']},
 {stage:'lotusRecoil',page:0,min:4.46,marks:['side-step','wood-ward','lotus-parry','knockback','rebound','cracks']},
 {stage:'lotusMend',page:0,min:.70,marks:['left-edge','restored']},
 {stage:'lotusGather',page:0,min:4.55,marks:['bronze-lamp','recall','lift-hawk']},
 {stage:'lotusFlight',page:0,min:.80,marks:['fog-left','fog-right']},
 {stage:'lotusShards',page:0,min:2.69,marks:['gold-arc','shattered-hawk','mist-clear']},
 {stage:'lotusSweep',page:0,min:.40,marks:['white-points']},
 {stage:'lotusReturn',page:0,min:5.10,marks:['azure-miss','orb','revive','ribbon','ribbon-gone']},
 {stage:'lotusLamp',page:0,min:2.52,marks:['nascent-fire']},
 ...bellPages,...clashPages,
] as const;
export type PursuitCue=(typeof pursuitPages)[number]['marks'][number];
export type PursuitReceipt={readonly seen:readonly PursuitCue[];readonly onMark:boolean;readonly ambient?:boolean};
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max));
const nearStill=(a:readonly [number,number])=>Math.hypot(...a)<.062;
const valid=(q:PursuitTime)=>Number.isFinite(q.elapsed+q.clock)&&q.elapsed>=0&&q.clock>=0&&q.page===0;
const minAge=(stage:string)=>stage==='lotusBlink'?1.50:stage==='lotusMend'?.66:stage==='lotusFlight'?.72:bellMinimum(stage)||clashMinimum(stage)||.32;

/** Damaged armour needs a stroke, the flight a bank through two openings
 * in fog. A release window is revoked immediately if the stick moves or
 * the hand, cursor or destination is no longer visible. */
export class PursuitControl {
 private cursor=0;
 private elapsed=-1;
 private clock=-1;
 private sample=-1;
 private settle=0;
 private committed=false;
 private stage='';
 private crossed=false;
 private accepted=0;
 private handed:1|-1=1;
 get flank(){return this.handed}
 get passedLeft(){return this.crossed}
 get travel(){return this.accepted}
 get x(){return this.cursor}
 get target(){
  const axis=clashInput(this.stage)?.axis;
  if(axis)return axis==='still'?0:axis==='stroke'?(this.crossed?1.9:-1.9):axis==='both'?(this.cursor<0?-1.9:1.9):axis==='A'||axis==='S'?-1.9:1.9;
  switch(this.stage){
   case 'lotusBlink':case 'lotusBell':return this.cursor<0?-1.9:1.9;
   case 'lotusDial':return -1.9;
   case 'lotusAssault':return 0;
   case 'lotusMend':case 'lotusFlight':return this.crossed?1.9:-1.9;
   case 'lotusSweep':return -1.9;
   default:return 1.9;
  }
 }
 reset(){
  this.stage='';this.elapsed=this.clock=this.sample=-1;
  this.accepted=this.cursor=this.settle=0;this.committed=this.crossed=false;this.handed=1;
 }
 invalidate(){this.sample=-1;this.settle=0}
 begin(q:PursuitTime,frame:LotusAimFrame){
  if(this.stage===q.stage)return;
  this.invalidate();this.committed=false;this.stage=q.stage;this.elapsed=this.clock=-1;
  this.cursor=this.accepted=0;this.crossed=false;
  frame.stage=q.stage;frame.lateral=frame.depth=0;
  frame.error=1.9;frame.glow=0;frame.velocity.set(0,0,0);
  frame.phase=pursuitKey(q.stage)?'approach':'off';
 }
 advance(q:PursuitTime,dt:number,axes:readonly [number,number],frame:LotusAimFrame){
  if(!valid(q)||!pursuitKey(q.stage)||!Number.isFinite(dt+axes[0]+axes[1])||dt<=0){
   this.invalidate();return;
  }
  this.begin(q,frame);
  if(this.committed||q.elapsed<this.elapsed-1e-6||q.clock<this.clock-1e-6){this.invalidate();return}
  if(q.clock<=this.clock+1e-7)return;
  const h=Math.min(dt,.08),{stage}=q;
  const cue=clashInput(stage)?.axis;
  const x=stage==='lotusAssault'||cue==='still'?0:clamp(axes[bellVertical(stage)||cue==='W'||cue==='S'?1:0],-1,1);
  this.elapsed=q.elapsed;this.clock=q.clock;
  const flight=stage==='lotusFlight',stroke=stage==='lotusMend'||stage==='lotusThread';
  const speed=flight?2.38:stroke?3.42:3.62;
  const start=stage==='lotusMoonRescue'?2.73:stage==='lotusLampTaken'?2.14:stage==='lotusBlink'?.86:stage==='lotusDial'?.25:stage==='lotusBell'?.54:stroke?.19:.09;
  if(q.elapsed>start)this.cursor=clamp(this.cursor+x*speed*h,-1.9,1.9);
  if(flight||stroke){
   if(!this.crossed&&this.cursor<=-1.78)this.crossed=true;
   const progress=this.crossed?.33+.67*clamp((this.cursor+1.78)/3.63,0,1):.33*clamp(-this.cursor/1.78,0,1);
   this.accepted=flight?Math.max(this.accepted,progress):progress;
  }
  const fresh=this.sample>=0&&q.clock>=this.sample-1e-6&&q.clock-this.sample<=.081;
  const error=Math.abs(this.cursor-this.target);
  const aligned=error<.30&&(!(flight||stroke)||this.crossed&&this.accepted>=.995);
  this.settle=fresh&&aligned&&nearStill(axes)&&q.elapsed>=minAge(stage)?this.settle+h:0;
  frame.lateral=this.cursor;frame.depth=this.crossed?1:0;
  frame.error=error;frame.glow=Math.min(1,this.settle/.2);
  frame.phase=!aligned?'approach':this.settle>=.199?'ready':'settle';
 }
 observe(q:PursuitTime,visible:boolean){
  if(!visible||!valid(q)||q.stage!==this.stage){this.invalidate();return}
  this.sample=q.clock;
 }
 canCast(q:PursuitTime,axes:readonly [number,number]){
  return valid(q)&&this.stage===q.stage&&!!pursuitKey(q.stage)&&!this.committed&&nearStill(axes)&&
   this.settle>=.199&&this.sample>=0&&q.clock>=this.sample-1e-7&&q.clock-this.sample<.081;
 }
 cast(q:PursuitTime,axes:readonly [number,number]){
  if(!this.canCast(q,axes))return false;
  if(q.stage==='lotusBlink'||q.stage==='lotusEscape')this.handed=this.cursor<0?-1:1;
  this.committed=true;return true;
 }
}

const sound:Partial<Record<PursuitStage,readonly [number,string,number][]>>={
 lotusShroud:[[.08,'thunder',.54],[.52,'hill-hiss',.31]],
 lotusFire:[[.39,'censer-wake',.31]],lotusRouse:[[.22,'soar',.29],[.62,'slash2',.32]],
 lotusFuse:[[.91,'lightning',.42]],lotusCoat:[[.67,'hill-hiss',.29]],lotusWicker:[[.72,'bottle',.33]],
 lotusParry:[[2.38,'parry',.53],[3.42,'ring-stone',.36]],
 // The second impact in lotusSilent has neither clang nor explosion.
 lotusScatter:[[.51,'censer-wake',.18],[.94,'soar',.25],[1.21,'slash2',.19]],
 lotusReseal:[[.63,'hill-hiss',.24]],
 lotusFragrance:[[.64,'hill-hiss',.18]],lotusEcho:[[.47,'censer-ebb',.24]],
 lotusWeld:[[1.22,'soar',.23],[1.89,'censer-wake',.14]],
 lotusBindBreath:[[.68,'hill-hiss',.16]],lotusVioletBird:[[.66,'pearl',.19],[1.42,'fly',.18],[1.89,'censer-ebb',.18]],
 lotusLampTaken:[[.43,'hill-hiss',.16],[.87,'censer-ebb',.17],[1.95,'block',.19]],
 lotusMoonRescue:[[1.11,'hill-hiss',.28],[2.08,'hit',.38],[3.19,'block',.26]],
 lotusMoonEdge:[[.20,'lightning',.58],[1.01,'thunder',.50]],
 lotusBlink:[[.08,'slash',.70],[.42,'soar',.46],[1.18,'pearl',.47]],
 lotusRecoil:[[.17,'thunder',.79],[.88,'block',.72],[1.24,'parry',.80],[1.60,'hit',.83],
  [2.07,'slash2',.58],[2.32,'parry',.54],[2.6,'parry',.33],[3.24,'hurt',.46]],
 lotusGather:[[.04,'heal',.59],[.94,'ring-stone',.42],[1.99,'soar',.46],[3.24,'lightning',.67],[4.12,'thunder',.54]],
 lotusFlight:[[.06,'hill-hiss',.59]],
 lotusShards:[[.14,'lightning',.70],[.42,'paper-pierce',.72],[1.14,'hill-hiss',.65]],
 lotusSweep:[[.13,'pearl',.47]],
 lotusReturn:[[.11,'soar',.51],[1.58,'bottle',.56],[2.13,'ward-bird-whistle',.59],[3.41,'fly',.38]],
 lotusLamp:[[1.43,'censer-wake',.51]],
 lotusFlag:[[.22,'pearl',.42]],
 lotusDial:[[.13,'soar',.52],[.57,'hill-hiss',.75]],
 lotusBell:[[.32,'bottle',.48],[.83,'slash2',.46]],
 lotusAssault:[[.23,'hill-bell',.59],[1.24,'block',.62],[1.68,'ring-stone',.56]],
 lotusMelt:[[.13,'hill-bell',.72],[1.67,'slash2',.68],[1.97,'slash',.61],[2.31,'slash2',.48],
   [3.8,'censer-wake',.45],[4.72,'block',.63],[5.24,'ring-stone',.59],[5.61,'censer-ebb',.55]]
};
export function pursuitSounds(q:PursuitTime,before:number,player:{play(key:string,level:number):void}){
 if(isPursuit(q.stage))for(const [at,cue,level] of sound[q.stage]??[]){
  if(before<at&&q.elapsed>=at)player.play(cue,level);
 }
}
