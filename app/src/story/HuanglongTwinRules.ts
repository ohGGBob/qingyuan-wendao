// This segment is authorized only by the six previously shown openings.
// Incoming witnesses and the pair are separate from Han Li's second duel.
export const twinSteps={siegeDrive:'雾海开路',twinRole:'阵口 · 慕容兄弟',
 twinFlight:'双银戈绕虹',twinStrike:'交戈落雷'} as const;
export type TwinStage=keyof typeof twinSteps;
export const isTwinStage=(s:string):s is TwinStage=>Object.hasOwn(twinSteps,s);
export const wantsTwinCharge=(s:string)=>s==='twinFlight';

type Counter={stage:string;page:number;elapsed:number;clock:number};
export type TwinReceipt=Counter&Readonly<{
 oldMist:boolean;sixHoles:boolean;ringAtHorn:boolean;ringVisible:boolean;
 crossedMist:boolean;atFirstGap:boolean;armourDeflected:boolean;wardYielded:boolean;following:boolean;
 twoActors:boolean;pairSeen:boolean;interceptsSeen:boolean;curved:boolean;clearAirspace:boolean;
 poised:boolean;joined:boolean;arcAtBrow:boolean;
}>;
export const blankTwin=():TwinReceipt=>({stage:'',page:-1,elapsed:-1,clock:-1,
 oldMist:false,sixHoles:false,ringAtHorn:false,ringVisible:false,
 crossedMist:false,atFirstGap:false,armourDeflected:false,wardYielded:false,following:false,
 twoActors:false,pairSeen:false,interceptsSeen:false,curved:false,clearAirspace:false,
 poised:false,joined:false,arcAtBrow:false});

type Cue='arrivingRing'|'collar'|'enter'|'pass'|'gap'|'files'|'actors'|'loft'|'arc';
type Page={stage:TwinStage;page:number;min:number;marks:readonly Cue[]};
const pages:readonly Page[]=[
 {stage:'siegeDrive',page:0,min:1.82,marks:['arrivingRing','collar']},
 {stage:'siegeDrive',page:1,min:6.02,marks:['enter','pass','gap']},
 {stage:'siegeDrive',page:2,min:2.06,marks:['files']},
 {stage:'twinRole',page:0,min:1.12,marks:['actors']},
 {stage:'twinFlight',page:0,min:2.35,marks:[]},
 {stage:'twinStrike',page:0,min:1.36,marks:['loft','arc']},
];
function shows(cue:Cue,p:TwinReceipt){
 switch(cue){
  case 'arrivingRing':return p.elapsed>.60&&p.ringAtHorn;
  case 'collar':return p.elapsed>1.22&&p.ringVisible;
  case 'enter':return p.elapsed>.75&&p.ringVisible&&p.crossedMist;
  case 'pass':return p.elapsed>1.20&&p.armourDeflected&&p.wardYielded;
  case 'gap':return p.elapsed>4.98&&p.atFirstGap;
  case 'files':return p.elapsed>.81&&p.following&&p.atFirstGap;
  case 'actors':return p.elapsed>.35&&p.twoActors&&p.atFirstGap;
  case 'loft':return p.elapsed>.12&&p.joined&&p.clearAirspace&&p.atFirstGap&&p.pairSeen;
  case 'arc':return p.elapsed>.39&&p.joined&&p.arcAtBrow&&p.clearAirspace&&p.atFirstGap;
 }
}

export class TwinProgress {
 private active=false;
 private page=0;
 private cursor=0;
 private stamped=-1;
 private aim?:TwinReceipt;
 begin(){this.active=true}
 read(q:Counter,p?:TwinReceipt){
  this.aim=undefined;
  const here=pages[this.page];
  if(!this.active||!p||!here||p.oldMist!==true||p.sixHoles!==true||
   q.stage!==here.stage||q.page!==here.page||p.stage!==q.stage||p.page!==q.page)return;
  const dc=q.clock-p.clock,de=q.elapsed-p.elapsed;
  if(!Number.isFinite(dc+de+p.clock+p.elapsed)||!(p.clock>this.stamped&&p.clock>=0&&p.elapsed>=0&&
     dc>=-1e-7&&de>=-1e-7&&dc<=.081&&de<=.081&&Math.abs(dc-de)<1e-6))return;
  const needs=here.marks[this.cursor];
  if(needs&&shows(needs,p)){this.stamped=p.clock;this.cursor++}
  if(q.stage==='twinFlight'&&p.elapsed>=here.min&&
   p.poised&&p.twoActors&&p.pairSeen&&p.interceptsSeen&&p.curved&&p.clearAirspace&&p.atFirstGap){
   this.aim={...p};this.stamped=p.clock;
  }
 }
 ready(q:Counter){
  const here=pages[this.page];
  return this.active&&!!here&&q.stage===here.stage&&q.page===here.page&&
   q.stage!=='twinFlight'&&q.elapsed>=here.min&&this.cursor===here.marks.length;
 }
 advance(q:Counter){
  if(!this.ready(q))return undefined;
  const next=pages[this.page+1];
  if(!next)return undefined;
  this.cursor=0;this.aim=undefined;this.page++;
  return {stage:next.stage,page:next.page};
 }
 chargeReady(q:Counter){
  const e=this.aim;
  return !!e&&q.stage==='twinFlight'&&q.page===0&&q.clock>=e.clock-1e-7&&q.clock-e.clock<.081&&
   q.elapsed>=e.elapsed-1e-7&&q.elapsed-e.elapsed<.081;
 }
 charge(q:Counter){
  if(!this.chargeReady(q))return false;
  this.page++;this.cursor=0;this.aim=undefined;return true;
 }
 finished(q:Counter){return q.stage==='twinStrike'&&this.ready(q)}
}
