import type {Counter} from './HuanglongLightningRules';

export const chamberSteps={decoy:'殿中异变',green:'银幕合拢',beast:'黑甲灵兽',azure:'蓝虹再试',reveal:'阵心'} as const;
export type ChamberStage=keyof typeof chamberSteps;
export function isChamberStage(id:string):id is ChamberStage{return Object.hasOwn(chamberSteps,id)}
export const wallStart=.54;
export function beastPhase(t:number){
 if(!Number.isFinite(t)||t<.38||t>2.52)return -1;
 if(t<1.32)return (t-.38)/.94;
 if(t<=1.45)return 1;
 return Math.min(2,1+(t-1.45)/.87);
}
export const emptyChamber=()=>({
 stage:'',page:-1,clock:-1,shaken:false,pouring:false,scattered:false,
 fleeing:false,closing:false,sealed:false,petOut:false,nose:false,bounced:false,
 merged:false,flash:false,blueAway:false,returned:false,heard:false,
 unmasked:false,white:false,appeared:false,witnessed:false,
});
export type ChamberProof=ReturnType<typeof emptyChamber>;

// The two contacts are with the same *unmoving* shield. The beast must
// bounce first; neither simply waiting nor a later tracer can stand in.
const receipts=[
 ['decoy',0,'shaken'],['decoy',0,'pouring'],['decoy',0,'scattered'],
 ['green',0,'fleeing'],['green',0,'closing'],['green',0,'sealed'],
 ['beast',0,'petOut'],['beast',0,'nose'],['beast',0,'bounced'],
 ['azure',0,'merged'],['azure',0,'flash'],['azure',0,'blueAway'],['azure',0,'returned'],
 ['reveal',0,'heard'],['reveal',1,'unmasked'],['reveal',2,'white'],
 ['reveal',2,'appeared'],['reveal',2,'witnessed']
] as const satisfies ReadonlyArray<readonly [ChamberStage,number,keyof ChamberProof]>;
export class ChamberProgress {
 private next=0;
 private stamp=-1;
 private active=false;
 begin(){this.active=true}
 read(q:Counter,p?:ChamberProof){
  const event=receipts[this.next];
  if(!this.active||!event||!p||p.stage!==q.stage||p.page!==q.page||q.stage!==event[0]||q.page!==event[1])return;
  if(!(p.clock>this.stamp&&p.clock<=q.clock&&q.clock-p.clock<.081))return;
  this.stamp=p.clock;
  if(q.stage!=='decoy'&&q.stage!=='green'&&!p.sealed)return;
  if(p[event[2]])this.next++;
 }
 ready({stage,page,elapsed:t}:Counter){
  if(stage==='decoy')return !page&&this.next===3&&t>2.41;
  if(stage==='green')return !page&&this.next===6&&t>2.19;
  if(stage==='beast')return !page&&this.next===9&&t>2.54;
  if(stage==='azure')return !page&&this.next===13&&t>4.16;
  if(stage==='reveal'&&!page)return this.next===14&&t>1.96;
  return stage==='reveal'&&page===1&&this.next===15&&t>1.73;
 }
 finished({stage,page,elapsed:t}:Counter){
  return stage==='reveal'&&page===2&&this.next===receipts.length&&t>2.81;
 }
}
