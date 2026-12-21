import {TruceProgress,blankTruce,type TruceProof} from './HuanglongTruceRules';
import type {HuanglongFirstDuelStage} from '../combat/HuanglongFirstDuelSense';
import {canHuanglongEye} from '../combat/HuanglongFirstDuelSense';

export type DuelStage=Extract<HuanglongFirstDuelStage,'wind'|'cloud'|'discern'|'draw'|'accept'>;
export const duelSteps={wind:'风火相激',cloud:'双幡聚云',discern:'清明灵眼',draw:'首战收束',accept:'阵前应战'} as const satisfies Record<DuelStage,string>;
export const isDuelStage=(id:string):id is DuelStage=>Object.hasOwn(duelSteps,id);
// The spell holds after both pennants meet. Ambient flame and cloth still
// advance on the visit clock; no real-time gesture window or held-key QTE.
export const pennantMeet=1.30;
export function pennantTime(t:number,page:number){return page===0?Math.min(pennantMeet,t):pennantMeet+t}
export const openingEye=.64;
export const drakeClock=(t:number,page:number)=>page?5.1:Math.max(0,t-openingEye);
export type DuelProof=TruceProof&{
 stage:string;page:number;
 winds:boolean;windCatches:number;silverReady:boolean;engaged:boolean;pair:boolean;breath:boolean;covered:boolean;
 revealed:boolean;enlarged:boolean;thrown:boolean;bound:boolean;breach:boolean;clear:boolean;
};
export const blankDuel=():DuelProof=>({...blankTruce(),stage:'',page:-1,winds:false,windCatches:0,silverReady:false,engaged:false,pair:false,breath:false,
 covered:false,revealed:false,enlarged:false,thrown:false,bound:false,breach:false,clear:false});
type Cue={stage:string;page:number;elapsed:number};

// Only accept receipts from this page, in order. Switching pages, waiting
// on a hidden tab, or tapping F on an invisible cloud cannot reveal it.
export class FirstDuel {
 private wind=false;
 private silver=false;
 private crossed=false;
 private twin=false;
 private called=false;
 private breathed=false;
 private obscured=false;
 private usedEye=false;
 private saw=false;
 private monster=false;
 private launched=false;
 private bound=false;
 private torn=false;
 private escaped=false;
 private readonly truce=new TruceProgress();
 read({stage:id,page}:Cue,frame?:DuelProof){
  if(!frame||frame.stage!==id||frame.page!==page||!isDuelStage(id))return;
  if(id==='wind'){
   if(!page){
    if(frame.windCatches===2&&frame.winds)this.wind=true;
    this.silver=this.wind&&frame.silverReady;
   }else if(page===1&&this.wind&&frame.engaged)this.crossed=true;
  }else if(id==='cloud'&&this.crossed){
   if(!page&&frame.pair)this.twin=true;
   if(page===1&&this.called&&frame.breath)this.breathed=true;
   this.obscured=page===1&&this.breathed&&frame.covered;
  }else if(id==='discern'&&this.usedEye){
   if(!page&&frame.revealed)this.saw=true;
   if(!page&&frame.enlarged&&this.saw)this.monster=true;
   if(page===1&&frame.thrown&&this.monster){
    this.launched=true;
    if(frame.bound)this.bound=true;
    else if(this.bound&&frame.breach)this.torn=true;
    else if(this.torn&&frame.clear)this.escaped=true;
   }
  }else if(this.escaped&&(id==='draw'||id==='accept')){
   this.truce.read({stage:id,page,elapsed:0},frame);
  }
 }
 ready({stage:id,page,elapsed:t}:Cue){
  if(id==='wind')return !page?this.wind&&this.silver&&t>2.42:page===1&&this.crossed&&t>2.28;
  if(id==='discern'&&!page)return this.monster&&t>openingEye+4.97;
  if(id==='discern'&&page===1)return this.launched&&this.escaped&&t>8.32;
  return this.launched&&this.truce.ready({stage:id,page,elapsed:t});
 }
 canCall(q:Cue,projected:boolean){
  return q.stage==='cloud'&&q.page===0&&q.elapsed>=pennantMeet&&this.crossed&&this.twin&&!this.called&&projected;
 }
 call(q:Cue,projected:boolean){
  if(!this.canCall(q,projected))return false;
  this.called=true;return true;
 }
 visible(q:Cue,projected:boolean){
  return canHuanglongEye(q.stage,projected)&&q.page===1&&pennantTime(q.elapsed,q.page)>3.39&&this.called&&this.obscured&&!this.usedEye;
 }
 open(q:Cue,projected:boolean){
  if(!this.visible(q,projected))return false;
  this.usedEye=true;return true;
 }
 finished({stage,page,elapsed}:Cue){
  return this.launched&&this.truce.finished({stage,page,elapsed});
 }
}
