import type {Counter} from './HuanglongLightningRules';

export const siegeSteps={
 siegeTalk:'封雾 · 阵外商议',
 siegeHear:'雾中 · 鼓与兽吼',
 siegePlan:'后峰 · 应敌分工',
} as const;
export type SiegeStage=keyof typeof siegeSteps;
export const isSiegeStage=(o:string):o is SiegeStage=>Object.hasOwn(siegeSteps,o);
export type SiegePlace='outside'|'heard'|'rear'|'off';

export const siegeMarks={
 concern:1<<0, vanguard:1<<1, aid:1<<2, muster:1<<3,
 checked:1<<4, drum:1<<5, aura:1<<6, roar:1<<7, rolled:1<<8, turned:1<<9,
 flag:1<<10, sensed:1<<11, plan:1<<12, green:1<<13, joined:1<<14, agreed:1<<15,
} as const;
type Cue=keyof typeof siegeMarks;
type Window=Readonly<{page:number;need:readonly (readonly [Cue,number])[];end:number}>;
const windows={
 siegeTalk:[
  {page:0,need:[['concern',.78]],end:1.18},
  {page:1,need:[['vanguard',.66]],end:1.09},
  {page:2,need:[['aid',.64]],end:1.12},
  {page:3,need:[['muster',1.13]],end:1.62},
 ],
 siegeHear:[
  {page:0,need:[['checked',1.64]],end:2.06},
  {page:1,need:[['drum',.36],['aura',.74],['roar',1.64],['rolled',1.87]],end:2.45},
  {page:2,need:[['turned',1.36]],end:1.91},
 ],
 siegePlan:[
  {page:0,need:[['flag',.72]],end:1.22},
  {page:1,need:[['sensed',1.04]],end:1.52},
  {page:2,need:[['plan',.69]],end:1.14},
  {page:3,need:[['green',.51],['joined',2.26]],end:2.72},
  {page:4,need:[['agreed',.73]],end:1.31},
 ],
} as const satisfies Record<SiegeStage,readonly Window[]>;
export const siegeSequence=(Object.keys(siegeSteps) as SiegeStage[]).flatMap(stage=>
 windows[stage].map((window:Window)=>({stage,...window})));
const events=siegeSequence.flatMap(({stage,page,need})=>need.map(([cue,at])=>({stage,page,cue,at})));
const terminal=siegeSequence.at(-1)!;
const nextPage=new Map(siegeSequence.slice(0,-1).map(({stage,page},i)=>[stage+':'+page,siegeSequence[i+1]]));
export const nextSiegePage=(q:Counter)=>nextPage.get(q.stage+':'+q.page);
const lastOnPage=new Map(events.map(({stage,page},i)=>[stage+':'+page,i+1]));
const atPage=(q:Counter)=>isSiegeStage(q.stage)?windows[q.stage].find(p=>p.page===q.page):undefined;

export const SIEGE_DRUM=[.36,.72,1.02,1.33] as const;
export const SIEGE_ROAR=1.64;
export const SIEGE_ROLL=1.87;

export function siegeTiming({stage,page,elapsed}:Counter){
 const t=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 const mode:SiegePlace=stage==='siegeTalk'?'outside':stage==='siegeHear'&&page===1?'heard':isSiegeStage(stage)?'rear':'off';
 return {mode,age:mode==='outside'?page*5+Math.min(t,4.9):t};
}
export function siegeSounds(q:Counter,previous:number){
 if(q.stage!=='siegeHear'||q.page!==1||!Number.isFinite(previous)||!Number.isFinite(q.elapsed)||q.elapsed-previous>.081)return [];
 const out:Array<'siege-drum'|'siege-roar'>=[];
 for(const beat of SIEGE_DRUM)if(previous<beat&&q.elapsed>=beat)out.push('siege-drum');
 if(previous<SIEGE_ROAR&&q.elapsed>=SIEGE_ROAR)out.push('siege-roar');
 return out;
}

export type SiegeProof=Readonly<{stage:string;page:number;clock:number;elapsed:number;sealed:boolean;bits:number}>;
export const blankSiege:SiegeProof={stage:'',page:-1,clock:-1,elapsed:-1,sealed:false,bits:0};

// Scene evidence does not grant an attack, record a casualty, or persist
// anything. A page locks behind its own event order, not an audio callback.
export class SiegeProgress{
 private active=false;
 private cursor=0;
 private clock=-1;
 begin(){this.active=true}
 read(q:Counter,p?:SiegeProof){
  const e=events[this.cursor];
  if(!this.active||!e||p?.sealed!==true||p.stage!==q.stage||p.page!==q.page||e.stage!==q.stage||e.page!==q.page)return;
  if(!Number.isSafeInteger(p.bits)||p.bits<0||p.bits>0xffff)return;
  if(!(p.clock>this.clock&&p.elapsed>=e.at-1e-8&&p.clock>=0&&Number.isFinite(p.elapsed)&&p.elapsed>=0))return;
  const dt=q.clock-p.clock,de=q.elapsed-p.elapsed;
  if(!(dt>=0&&dt<.081&&de>=0&&de<.081&&Math.abs(dt-de)<1e-7))return;
  if((p.bits&siegeMarks[e.cue])!==0){this.clock=p.clock;this.cursor++}
 }
 canAdvance(q:Counter){
  const p=atPage(q);
  return this.active&&!!p&&Number.isFinite(q.elapsed)&&q.elapsed>=p.end&&this.cursor===lastOnPage.get(q.stage+':'+q.page);
 }
 finished(q:Counter){return q.stage===terminal.stage&&q.page===terminal.page&&this.canAdvance(q)}
}
