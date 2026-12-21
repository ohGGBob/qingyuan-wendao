import {MathUtils as M} from 'three';
import type {Counter} from './HuanglongLightningRules';

export const legacySteps={wisp:'余烟',lift:'摄物',verify:'神识掠过',handback:'原物相托',farewell:'辞行',leave:'步出大殿'} as const;
export type LegacyStage=keyof typeof legacySteps;
export const isLegacyStage=(id:string):id is LegacyStage=>Object.hasOwn(legacySteps,id);

export function legacyTiming({stage:id,page,elapsed:t}:Counter){
 const s=M.smootherstep,unit=(v:number)=>M.clamp(v,0,1);
 const ash=id==='wisp',rising=id==='lift',passing=id==='handback';
 const later=id==='farewell'||id==='leave';
 // One hand only. Keep the support pose while holding and throughout
 // the transfer. No second copy, auto-pickup or campaign inventory.
 const age=ash?t:4;
 const scan=id==='verify'?t:-1;
 const raise=ash?0:rising?unit((t-.48)/1.05):1;
 const pass=passing&&!page?unit(t/1.18):later||passing?1:0;
 const fold=passing&&page===3?unit((t-.32)/.98):later?1:0;
 const weight=ash?0:rising?s(t,0,.55):later?0:passing&&page>0?page===1?1-s(t,0,.46):0:1;
 const bow=id==='farewell'&&page===1?s(t,1.06,1.68)*(1-s(t,2.37,3.03)):0;
 return {age,scan,raise,pass,fold,weight,bow};
}

export const emptyLegacy=()=>({
 stage:'',page:-1,clock:-1,
 bound:false,smoke:false,clear:false,stunned:false,
 rising:false,held:false,scanning:false,brief:false,
 thrown:false,caught:false,requested:false,assent:false,sheathed:false,
 parting:false,salute:false,lowered:false,threshold:false,exited:false,
});
export type LegacyProof=ReturnType<typeof emptyLegacy>;
const beats=[
 ['wisp',0,'bound'],['wisp',0,'smoke'],['wisp',0,'clear'],['wisp',0,'stunned'],
 ['lift',0,'rising'],['lift',0,'held'],
 ['verify',0,'scanning'],['verify',0,'brief'],
 ['handback',0,'thrown'],['handback',0,'caught'],['handback',1,'requested'],
 ['handback',2,'assent'],['handback',3,'sheathed'],
 ['farewell',0,'parting'],['farewell',1,'salute'],['farewell',1,'lowered'],
 ['leave',0,'threshold'],['leave',0,'exited'],
] as const satisfies ReadonlyArray<readonly [LegacyStage,number,keyof LegacyProof]>;

export class LegacyProgress{
 private active=false;
 private next=0;
 private stamp=-1;
 private visible=false;
 begin(){this.active=true}
 read(q:Counter,p?:LegacyProof){
  this.visible=false;
  const evt=beats[this.next];
  if(!this.active||!evt||!p||p.stage!==q.stage||p.page!==q.page)return;
  if(!(p.clock>this.stamp&&q.clock>=p.clock&&q.clock-p.clock<.081))return;
  this.stamp=p.clock;
  this.visible=q.stage==='lift'&&p.held;
  if(q.stage===evt[0]&&q.page===evt[1]&&p[evt[2]])this.next++;
 }
 canScan(q:Counter){
  return q.stage==='lift'&&!q.page&&this.next===6&&this.visible&&q.elapsed>1.73&&q.clock-this.stamp<.081;
 }
 ready({stage:id,page,elapsed:t}:Counter){
  if(id==='wisp')return !page&&this.next===4&&t>3.27;
  // F cannot stand in for K, nor can the passage of time.
  if(id==='verify')return !page&&this.next===8&&t>1.38;
  if(id==='handback'){
   if(!page)return this.next===10&&t>1.51;
   if(page===1)return this.next===11&&t>1.33;
   if(page===2)return this.next===12&&t>1.27;
   return page===3&&this.next===13&&t>1.63;
  }
  if(id==='farewell')return page===0?this.next===14&&t>1.52:page===1&&this.next===16&&t>3.18;
  return false;
 }
 finished(q:Counter){return q.stage==='leave'&&!q.page&&this.next===beats.length&&q.elapsed>5.55}
}
