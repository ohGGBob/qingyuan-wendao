import {MathUtils as M} from 'three';
import type {Counter} from './HuanglongLightningRules';

export const affixSteps={witness:'殿外商议',hiss:'罩内异响',claw:'罩壁之前',quell:'止息雷火'} as const;
export type AffixStage=keyof typeof affixSteps;
export const isAffixStage=(stage:string):stage is AffixStage=>Object.hasOwn(affixSteps,stage);

export function witnessTiming(q:Counter){
 const {stage:id,page,elapsed:t}=q;
 const s=M.smootherstep;
 const evidence=id==='witness';
 const chin=evidence&&page===1?s(t,.34,.93)*(1-s(t,1.94,2.55)):0;
 const lift=evidence&&page===2?s(t,.13,.72)*(1-s(t,1.76,2.46)):0;
 const heard=id==='hiss'?s(t,.44,.95)*(1-s(t,1.34,2.08)):0;
 // Negative ages before an effect. The wall first stirs at claw contact,
 // never during the preceding beast or blue flash. The extinguishing ray
 // is one continuous action and isn't fired again by the following F.
 // Align decimal cues with the wall: .82 - .54 otherwise misses .28 by one ULP.
 const attack=id==='claw'?Math.round((t-.54)*1e12)/1e12:id==='quell'?3:-1;
 const hand=id==='quell'?page?3:t-.16:-1;
 const extinguish=hand-1.16;
 const reveal=id==='quell'&&page===1?s(t,0,.40):0;
 return {chin,lift,heard,attack,hand,extinguish,reveal};
}

export const emptyAffix=()=>({
 stage:'',page:-1,clock:-1,closed:false,
 gathered:false,thought:false,raised:false,lowered:false,regret:false,
 heard:false,glanced:false,emerged:false,first:false,middle:false,last:false,stilled:false,
 cast:false,touched:false,extinguished:false,unveiled:false,frosted:false,bound:false,quiet:false,
});
export type AffixProof=ReturnType<typeof emptyAffix>;
const sequence=[
 ['witness',0,'gathered'],['witness',1,'thought'],['witness',2,'raised'],['witness',2,'lowered'],
 ['witness',3,'regret'],['hiss',0,'heard'],['hiss',0,'glanced'],
 ['claw',0,'emerged'],['claw',0,'first'],['claw',0,'middle'],['claw',0,'last'],['claw',0,'stilled'],
 ['quell',0,'cast'],['quell',0,'touched'],['quell',0,'extinguished'],['quell',1,'unveiled'],
 ['quell',1,'frosted'],['quell',1,'bound'],['quell',1,'quiet'],
] as const satisfies ReadonlyArray<readonly [AffixStage,number,keyof AffixProof]>;

export class AffixProgress{
 private index=0;
 private stamp=-1;
 private active=false;
 begin(){this.active=true}
 read(q:Counter,p?:AffixProof){
  const evt=sequence[this.index];
  if(!this.active||!evt||!p||!p.closed||q.stage!==p.stage||q.page!==p.page)return;
  if(q.stage!==evt[0]||q.page!==evt[1]||!(p.clock>this.stamp&&p.clock<=q.clock&&q.clock-p.clock<.081))return;
  this.stamp=p.clock;
  if(p[evt[2]])this.index++;
 }
 ready({stage,page,elapsed:t}:Counter){
  if(stage==='witness'){
   if(!page)return this.index===1&&t>2.13;
   if(page===1)return this.index===2&&t>2.66;
   if(page===2)return this.index===4&&t>2.58;
   return page===3&&this.index===5&&t>1.85;
  }
  if(stage==='hiss')return !page&&this.index===7&&t>2.19;
  if(stage==='claw')return !page&&this.index===12&&t>2.35;
  return stage==='quell'&&!page&&this.index===15&&t>2.20;
 }
 finished({stage,page,elapsed:t}:Counter){
  return stage==='quell'&&page===1&&this.index===sequence.length&&t>2.76;
 }
}
