// Licensed Chinese novel ch.737: opening of six local holes, not the
// end of the array or the outcome of an attack. All words in the game are
// paraphrases. Coordinates/timing belong to the game stage, not the book.
export const breachSteps={siegeOmen:'后峰火霞',siegeVolley:'火灵术大阵'} as const;
export type BreachStage=keyof typeof breachSteps;
export const isBreachStage=(s:string):s is BreachStage=>Object.hasOwn(breachSteps,s);

type Visit={stage:string;page:number;elapsed:number;clock:number};
export type BreachProof=Visit&Readonly<{
 sealed:boolean;rear:boolean;rearSeen:boolean;omen:boolean;formed:number;casters:number;
 sixFlags:number;python:boolean;linked:number;departed:number;
 reached:number;pillars:number;holes:number;overhead:number;
}>;
export const six=0b111111;
export const emptyBreach=():BreachProof=>({stage:'',page:-1,elapsed:-1,clock:-1,sealed:false,
 rear:false,rearSeen:false,omen:false,formed:0,casters:0,sixFlags:0,python:false,linked:0,departed:0,
 reached:0,pillars:0,holes:0,overhead:0});

const count=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
type Cue='omen'|'counsel'|'gather'|'banners'|'link'|'release'|'land'|'clear'|'view';
type Page={stage:BreachStage;page:number;minimum:number;events:readonly Cue[]};
export const breachSequence:readonly Page[]=[
 {stage:'siegeOmen',page:0,minimum:2.40,events:['omen']},
 {stage:'siegeOmen',page:1,minimum:2.12,events:['counsel']},
 {stage:'siegeVolley',page:0,minimum:2.75,events:['gather','banners']},
 {stage:'siegeVolley',page:1,minimum:1.86,events:['link']},
 {stage:'siegeVolley',page:2,minimum:2.80,events:['release','land']},
 {stage:'siegeVolley',page:3,minimum:2.02,events:['clear','view']},
];
const valid=(p:BreachProof)=>{
 return count(p.formed,64)&&count(p.casters,256)&&
  [p.sixFlags,p.linked,p.departed,p.reached,p.pillars,p.holes,p.overhead].every(m=>count(m,six));
};
function seen(e:Cue,p:BreachProof){
 switch(e){
  case 'omen':return p.elapsed>.88&&p.rear&&p.omen&&p.formed>=18;
  case 'counsel':return p.elapsed>.56&&p.rear&&p.rearSeen;
  case 'gather':return p.elapsed>.37&&p.formed>=18&&p.casters>=3;
  case 'banners':return p.elapsed>.58&&p.sixFlags===six&&p.python;
  case 'link':return p.elapsed>.50&&p.linked===six&&p.sixFlags===six&&p.formed>=6;
  case 'release':return p.elapsed>.55&&p.departed===six&&p.linked===six;
  case 'land':return p.elapsed>1.35&&p.reached===six&&p.departed===six&&p.pillars===six;
  case 'clear':return p.elapsed>.68&&p.reached===six&&p.holes===six;
  case 'view':return p.elapsed>1.18&&p.holes===six&&p.overhead===six;
 }
}
export function nextBreach(q:Visit){
 const i=breachSequence.findIndex(p=>p.stage===q.stage&&p.page===q.page);
 const p=i>=0?breachSequence[i+1]:undefined;
 return p?{stage:p.stage,page:p.page}:undefined;
}
export class BreachProgress {
 private active=false;
 private page=0;
 private cursor=0;
 private stamp=-1;
 begin(){this.active=true}
 read(q:Visit,p?:BreachProof){
  const e=breachSequence[this.page];
  const expected=e?.events[this.cursor];
  if(!this.active||!e||!expected||e.stage!==q.stage||e.page!==q.page||
   !p||p.sealed!==true||p.stage!==e.stage||p.page!==e.page||!valid(p))return;
  const dc=q.clock-p.clock,de=q.elapsed-p.elapsed;
  if(!Number.isFinite(dc+de+p.clock+p.elapsed)||!(p.clock>this.stamp&&p.clock>=0&&p.elapsed>=0&&
    dc>=-1e-7&&de>=-1e-7&&dc<=.081&&de<=.081&&Math.abs(dc-de)<1e-6))return;
  if(seen(expected,p)){this.cursor++;this.stamp=p.clock}
 }
 ready(q:Visit){
  const e=breachSequence[this.page];
  return this.active&&!!e&&e.stage===q.stage&&e.page===q.page&&
   this.cursor===e.events.length&&Number.isFinite(q.elapsed)&&q.elapsed>=e.minimum;
 }
 advance(q:Visit){
  if(!this.ready(q))return undefined;
  const next=nextBreach(q);
  if(next){this.page++;this.cursor=0}
  return next;
 }
 finished(q:Visit){return this.page===breachSequence.length-1&&this.ready(q)}
}
