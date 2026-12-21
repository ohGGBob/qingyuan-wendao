import {MathUtils as M} from 'three';
import type {Counter} from './HuanglongLightningRules';

export const cloudfallSteps={ridge:'前山 · 焦楼',recon:'探山',reinforce:'两部入山',reseal:'山中异动'} as const;
export type CloudfallStage=keyof typeof cloudfallSteps;
export const isCloudfallStage=(id:string):id is CloudfallStage=>Object.hasOwn(cloudfallSteps,id);

// Independent authored times. Holding a view never advances the next
// contingent or closes the mountain before the observers have heard Ma.
export function cloudfallTiming({stage:id,page,elapsed:t}:Counter){
 const before=id==='ridge',single=id==='recon',both=id==='reinforce',last=id==='reseal';
 const escape=last?page?3:t-.35:-1;
 const age=before&&!page?Math.min(t,2.1):last?6.2+M.clamp(escape-.27,0,2.5):3.25;
 const first=before?-1:single&&!page?Math.min(t,4.8):5.2;
 const second=before||single?-1:both&&!page?Math.min(t,4.8):5.2;
 const tremor=last&&!page?.17*M.smoothstep(t,.10,.33)*(1-M.smoothstep(t,.58,1.14)):0;
 return {age,first,second,escape,tremor};
}
export const emptyCloudfall=()=>({
 stage:'',page:-1,clock:-1,
 hidden:false,receding:false,bare:false,contrast:false,
 approach:false,arrived:false,search:false,waited:false,
 adding:false,together:false,spent:false,reply:false,
 stirred:false,leads:false,covered:false,closed:false,outside:false,
});
export type CloudfallProof=ReturnType<typeof emptyCloudfall>;
const beats=[
 ['ridge',0,'hidden'],['ridge',0,'receding'],['ridge',0,'bare'],['ridge',1,'contrast'],
 ['recon',0,'approach'],['recon',0,'arrived'],['recon',1,'search'],['recon',2,'waited'],
 ['reinforce',0,'adding'],['reinforce',0,'together'],['reinforce',1,'spent'],['reinforce',2,'reply'],
 ['reseal',0,'stirred'],['reseal',0,'leads'],['reseal',0,'covered'],['reseal',0,'closed'],
 ['reseal',1,'outside'],
] as const satisfies ReadonlyArray<readonly [CloudfallStage,number,keyof CloudfallProof]>;
export class CloudfallProgress{
 private running=false;
 private next=0;
 private stamp=-1;
 begin(){this.running=true}
 read(q:Counter,p?:CloudfallProof){
  const evt=beats[this.next];
  if(!this.running||!evt||!p||p.stage!==q.stage||p.page!==q.page)return;
  if(!(p.clock>this.stamp&&q.clock>=p.clock&&q.clock-p.clock<.081))return;
  this.stamp=p.clock;
  if(q.stage===evt[0]&&q.page===evt[1]&&p[evt[2]])this.next++;
 }
 ready({stage:id,page,elapsed:t}:Counter){
  if(id==='ridge')return !page?this.next===3&&t>2.56:page===1&&this.next===4&&t>1.67;
  if(id==='recon'){
   if(!page)return this.next===6&&t>4.95;
   if(page===1)return this.next===7&&t>1.84;
   return page===2&&this.next===8&&t>1.81;
  }
  if(id==='reinforce'){
   if(!page)return this.next===10&&t>4.95;
   if(page===1)return this.next===11&&t>1.57;
   return page===2&&this.next===12&&t>1.40;
  }
  return id==='reseal'&&!page&&this.next===16&&t>3.21;
 }
 finished(q:Counter){return q.stage==='reseal'&&q.page===1&&this.next===beats.length&&q.elapsed>1.88}
}
