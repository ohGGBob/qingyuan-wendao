import {isPursuit,pursuitKey,pursuitPages,pursuitSteps,type PursuitCue,type PursuitReceipt} from './HuanglongPursuitRules';
// Western basin trial. This is a chapter-specific
// nonpersistent controller. An authorized blow affects only a lotus image.
export const lotusSteps={
 lotusEntry:'西坳 · 青珠开雾',lotusLead:'稍后 · 白莲',lotusAim:'阴魔斩',
 lotusCut:'黑红光片入莲',lotusAimPeak:'祭千重峰',lotusPress:'风去 · 峰落',...pursuitSteps
} as const;
export type LotusStage=keyof typeof lotusSteps;
export const isLotusStage=(s:string):s is LotusStage=>Object.hasOwn(lotusSteps,s);
export type LotusKey='KeyG'|'KeyX';
export const lotusKey=(s:string):LotusKey|undefined=>s==='lotusAim'?'KeyG':s==='lotusAimPeak'?'KeyX':pursuitKey(s);
export const lotusDirectStage=(s:string)=>s==='lotusWatchLamp'||s==='lotusLampTaken'||s==='lotusMoonRescue';

type Clock={stage:string;page:number;elapsed:number;clock:number};
export type LotusWitness=Clock&Readonly<{
 pursuit?:PursuitReceipt;
 fieldBound:boolean;eyes:boolean;pearlFancy:boolean;windTraced:boolean;properFog:boolean;gnatsAbove:boolean;
 silk:boolean;woodDing:boolean;liveLotus:boolean;imageLotus:boolean;shieldBreath:boolean;
 palmRaised:boolean;shadeOnArm:boolean;aimed:boolean;peakHeld:boolean;ghostTarget:boolean;
 sliceReleased:boolean;sliceEntered:boolean;sliceSlowed:boolean;sliceCaught:boolean;
 peakRaised:boolean;peakGrew:boolean;personGone:boolean;personReturned:boolean;imageRemains:boolean;
 peakTouchedImage:boolean;imageShattered:boolean;
}>;
export const noLotus=():LotusWitness=>({
 stage:'',page:-1,elapsed:-1,clock:-1,fieldBound:false,eyes:false,pearlFancy:false,windTraced:false,
 properFog:false,gnatsAbove:false,silk:false,woodDing:false,liveLotus:false,imageLotus:false,shieldBreath:false,
 palmRaised:false,shadeOnArm:false,aimed:false,peakHeld:false,ghostTarget:false,
 sliceReleased:false,sliceEntered:false,sliceSlowed:false,sliceCaught:false,
 peakRaised:false,peakGrew:false,personGone:false,personReturned:false,imageRemains:false,
 peakTouchedImage:false,imageShattered:false,
});
type Cue=PursuitCue|'pearl'|'sweep'|'found'|'relics'|'lotus'|'emits'|'ward'|'inside'|'slow'|'trap'|'rises'|'mass'|'vanishes'|'elsewhere'|'hit'|'break';
type Page={stage:LotusStage;page:number;min:number;marks:readonly Cue[]};
const pages:readonly Page[]=[
 {stage:'lotusEntry',page:0,min:2.42,marks:['pearl','sweep']},
 {stage:'lotusEntry',page:1,min:2.17,marks:['found']},
 {stage:'lotusEntry',page:2,min:1.90,marks:['relics']},
 {stage:'lotusLead',page:0,min:1.24,marks:['lotus']},
 {stage:'lotusAim',page:0,min:.68,marks:[]},
 {stage:'lotusCut',page:0,min:1.94,marks:['emits','ward','inside','slow','trap']},
 {stage:'lotusAimPeak',page:0,min:.63,marks:[]},
 {stage:'lotusPress',page:0,min:3.47,marks:['rises','mass','vanishes','elsewhere','hit','break']},
 ...pursuitPages,
];
const proof=(step:Cue,p:LotusWitness)=>{
 switch(step){
  case 'pearl':return p.elapsed>.37&&p.pearlFancy;
  case 'sweep':return p.elapsed>.79&&p.windTraced&&p.properFog; // pearl has already been seen
  case 'found':return p.elapsed>.63&&p.eyes&&p.properFog&&p.gnatsAbove;
  case 'relics':return p.elapsed>.71&&p.eyes&&p.silk&&p.woodDing;
  case 'lotus':return p.elapsed>.50&&p.eyes&&p.liveLotus&&!p.imageLotus;
  case 'emits':return p.elapsed>.12&&p.sliceReleased&&p.liveLotus&&!p.imageLotus;
  case 'ward':return p.elapsed>.24&&p.sliceReleased&&p.shieldBreath&&p.imageLotus;
  case 'inside':return p.elapsed>.24&&p.sliceEntered&&p.imageLotus;
  case 'slow':return p.elapsed>.38&&p.sliceEntered&&p.sliceSlowed;
  case 'trap':return p.elapsed>.62&&p.sliceCaught&&p.sliceSlowed&&p.liveLotus;
  case 'rises':return p.elapsed>.31&&p.peakRaised&&p.imageRemains;
  case 'mass':return p.elapsed>.66&&p.peakRaised&&p.peakGrew&&p.imageRemains;
  case 'vanishes':return p.elapsed>.98&&p.peakGrew&&p.personGone&&p.imageRemains;
  case 'elsewhere':return p.elapsed>1.30&&p.personReturned&&p.liveLotus&&p.woodDing&&p.imageRemains;
  case 'hit':return p.elapsed>1.72&&p.personReturned&&p.peakTouchedImage&&p.imageRemains;
  case 'break':return p.elapsed>1.80&&p.personReturned&&p.peakTouchedImage&&p.imageShattered;
  default:return !!p.pursuit?.seen.includes(step);
 }
};
export class LotusProgress {
 private page=0;
 private index=0;
 private clock=-1;
 private active=false;
 private aim?:LotusWitness;
 private ambient=-Infinity;
 begin(){this.active=true}
 read(q:Clock,p?:LotusWitness){
  this.aim=undefined;this.ambient=-Infinity;
  const m=pages[this.page];
  if(!this.active||!p||!m||q.stage!==m.stage||q.page!==m.page||p.stage!==q.stage||p.page!==q.page||
    p.fieldBound!==true)return;
  const a=q.clock-p.clock,b=q.elapsed-p.elapsed;
  if(!Number.isFinite(a+b+p.clock+p.elapsed)||p.clock<=this.clock||p.clock<0||p.elapsed<0||
     Math.min(a,b)<-1e-7||Math.max(a,b)>.081||Math.abs(a-b)>1e-6)return;
  const wanted=m.marks[this.index];
  if(wanted&&proof(wanted,p)){this.index++;this.clock=p.clock;}
  if(lotusDirectStage(q.stage)&&p.pursuit?.ambient&&p.elapsed>=m.min&&this.index===m.marks.length)this.ambient=p.clock;
  const freshBlade=q.stage==='lotusAim'&&p.elapsed>=m.min&&p.eyes&&p.palmRaised&&p.shadeOnArm&&
    p.aimed&&p.liveLotus&&!p.imageLotus&&!p.sliceReleased;
  const steadyPeak=q.stage==='lotusAimPeak'&&p.elapsed>=m.min&&p.aimed&&p.peakHeld&&p.ghostTarget&&
    p.imageLotus&&p.sliceCaught&&!p.peakTouchedImage&&!p.personReturned;
  const handCue=isPursuit(q.stage)&&!!lotusKey(q.stage)&&this.index===m.marks.length&&p.elapsed>=m.min&&
    p.pursuit?.onMark&&p.aimed;
  if(freshBlade||steadyPeak||handCue){
   this.aim={...p};this.clock=p.clock;
  }
 }
 ready(q:Clock){
  const m=pages[this.page];
  return this.active&&!!m&&q.stage===m.stage&&q.page===m.page&&!lotusKey(q.stage)&&q.elapsed>=m.min&&this.index===m.marks.length;
 }
 advance(q:Clock){
  if(!this.ready(q))return undefined;
  return this.next();
 }
 aimed(q:Clock,key:string){
  const e=this.aim;
  return !!e&&q.stage===e.stage&&q.page===e.page&&key===lotusKey(q.stage)&&
    q.clock-e.clock>=-1e-7&&q.clock-e.clock<.081&&q.elapsed-e.elapsed>=-1e-7&&q.elapsed-e.elapsed<.081;
 }
 cast(q:Clock,key:string){
  if(!this.aimed(q,key))return undefined;
  return this.next();
 }
 auto(q:Clock){return (q.stage==='lotusFogGuest'||q.stage==='lotusLampHeld')&&this.ready(q)?this.next():undefined}
 directReady(q:Clock){
  const m=pages[this.page];
  return this.active&&lotusDirectStage(q.stage)&&m?.stage===q.stage&&q.page===m.page&&
   Number.isFinite(this.ambient)&&q.clock-this.ambient>=-1e-7&&q.clock-this.ambient<=.081;
 }
 direct(q:Clock){return this.directReady(q)?this.next():undefined}
 private next(){
  const m=pages[this.page+1];
  if(!m)return undefined;
  this.page++;this.index=0;this.aim=undefined;this.ambient=-Infinity;
  return {stage:m.stage,page:m.page};
 }
 finished(q:Clock){return q.stage==='lotusScholarReturn'&&this.ready(q)}
}
