import * as T from 'three';

type Sweep={stage:string;page:number;elapsed:number;clock:number};
export type IcePoint=Readonly<{tip:T.Vector3;wrist:T.Vector3;amount:number}>;
const {smootherstep:s}=T.MathUtils;
const finite=(p:T.Vector3)=>Number.isFinite(p.x+p.y+p.z);
const current=(q:Sweep)=>q.stage==='lotusSweep'&&q.page===0&&q.elapsed>=0&&
 Number.isFinite(q.elapsed+q.clock);
export function icePointAmount(q:Sweep){
 if(!current(q))return 0;
 return s(q.elapsed,.027,.242)*(1-s(q.elapsed,.69,.94));
}

/** Novel 741, public opening. The only response is on already suspended
 * shards, never a bolt from the finger. Hand pose does not decide G,
 * damage, travel, location, salvage, or a second branch of the story. */
export class HuanglongIceSign {
 private seal=-1;
 private stageStart=-1;
 private last=-1;
 private readonly finger=new T.Vector3();
 private readonly sight=new T.Vector3();
 sample(q:Sweep,point:IcePoint|undefined,shards:T.Vector3){
  if(!current(q)){this.reset();return}
  const start=q.clock-q.elapsed;
  if(Math.abs(start-this.stageStart)>1e-6||q.clock+1e-7<this.last){
   this.reset();this.stageStart=start;
  }
  this.last=q.clock;
  if(this.seal>=0||!point||point.amount<.80||!Number.isFinite(point.amount)||q.elapsed>.525||
     !finite(point.tip)||!finite(point.wrist)||!finite(shards))return;
  this.finger.subVectors(point.tip,point.wrist);
  this.sight.subVectors(shards,point.tip);
  const length=this.finger.length();
  if(length<.038||length>.148||this.sight.lengthSq()<.17**2||
    this.finger.normalize().dot(this.sight.normalize())<.73)return;
  this.seal=q.elapsed;
 }
 get signedAt(){return this.seal}
 glow(q:Sweep,delay:number){
  if(!current(q)||Math.abs(q.clock-q.elapsed-this.stageStart)>1e-6)return 0;
  if(this.seal<0)return s(q.elapsed,.420,.605); // only if the original hand rig is absent
  return s(q.elapsed-this.seal-delay,.004,.205);
 }
 reset(){this.seal=this.stageStart=this.last=-1}
}
