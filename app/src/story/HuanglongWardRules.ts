import type {Counter} from './HuanglongLightningRules';

export function wardKey(q:Pick<Counter,'stage'|'page'>){
 if(q.page!==0)return '';
 return q.stage==='reinforce'?'G':q.stage==='siegePlan'?'K':'';
}
type Phase='raise'|'lower'|'settle'|'ready';
type Axes=readonly [number,number];
const still=([x,y]:Axes)=>Math.hypot(x,y)<.09;
const pull=(x:number,y:number)=>Math.abs(y)>.34&&Math.abs(x)<1.28*Math.abs(y);
const bounded=(n:number)=>Math.min(1,Math.max(0,n));
const normal=([x,y]:Axes)=>Math.abs(x)<=1&&Math.abs(y)<=1;

/**
 * The flag conceals the far half of the summit; it neither hits the
 * scouts nor binds them to the ground. Only their local approach clock
 * waits on the two edges of the cloth. No lock timer or losing branch.
 *
 * The first fold takes the high edge to the crest while both companies
 * approach. Switching to the lower hem requires a drawn, open canopy
 * and two distinct, airborne leaders. G requires a second witness after
 * all 200 have landed, thumb at rest. No sighting can be reused for K.
 */
export class WardControl{
 phase:Phase='raise';
 age=0;
 upper=0;
 hem=0;
 private lastAdvance=-1;
 private stamp=-1;
 private seal='';
 private rest=0;
 private unpressed=false;
 private lastView=-1;
 private live(q:Counter){
  return this.seal===wardKey(q)&&q.clock===this.stamp;
 }
 invalidate(){
  this.rest=0;this.stamp=this.lastView=-1;this.seal='';this.unpressed=false;
  if(this.phase==='ready')this.phase='settle';
 }
 private awaitRest(){
  this.phase='settle';this.rest=0;
 }
 advance(q:Counter,dt:number,axes:Axes){
  if(wardKey(q)!=='G'||!Number.isFinite(q.clock)||q.clock<=this.lastAdvance)return;
  if(!Number.isFinite(dt)||dt<=0||!normal(axes)){this.invalidate();return}
  this.lastAdvance=q.clock;
  const t=Math.min(dt,.08),[x,y]=axes;
  this.unpressed=still(axes);
  const strength=pull(x,y)?bounded(Math.abs(y)*1.35):0;
  if(this.phase==='raise'&&y>0)this.upper=bounded(this.upper+t*strength/1.48);
  if(this.phase==='lower'&&y<0){
   this.hem=bounded(this.hem+t*strength/1.28);
   if(this.hem===1)this.awaitRest();
  }
  if(this.phase==='settle'||this.phase==='ready'){
   if(!this.unpressed)this.awaitRest();
   else this.rest+=t;
  }
  // Do not skip the first crossing or infer arrival from accumulated time.
  // Partial pulls give a partial opening and never erase a completed fold.
  const limit=this.phase==='raise'?1.15+1.15*this.upper:
    this.phase==='lower'?2.84+1.66*this.hem:4.8;
  this.age=Math.min(this.age+t,limit);
 }
 /** Called after the current 3D layer and camera have both been updated. */
 see(q:Counter,inFrame:boolean,adding:boolean,all:boolean){
  if(wardKey(q)!=='G'||q.clock<=this.lastView||!Number.isFinite(q.clock))return;
  this.lastView=q.clock;
  if(!inFrame||adding===all){this.invalidate();return}
  if(this.phase==='raise'&&this.upper===1&&this.age>=2.29&&adding)this.phase='lower';
  if(this.phase==='settle'&&this.hem===1&&this.age>=4.8&&all&&this.unpressed&&this.rest>=.16)this.phase='ready';
  if(this.phase==='ready'&&all&&this.unpressed){this.stamp=q.clock;this.seal='G'}
 }
 listen(q:Counter,present:boolean){
  if(wardKey(q)!=='K')return;
  if(!present||!Number.isFinite(q.clock)){this.invalidate();return}
  this.stamp=q.clock;this.seal='K';
 }
 ready(q:Counter){
  return this.live(q)&&(this.seal==='K'||this.seal==='G'&&this.phase==='ready');
 }
 accept(q:Counter,key:string,axes:Axes){
  const expected=wardKey(q);
  return expected===key&&(!expected||this.ready(q)&&(expected!=='G'||still(axes)));
 }
 timing(q:Counter):Counter{
  return wardKey(q)==='G'?{stage:q.stage,page:q.page,elapsed:this.age,clock:q.clock}:q;
 }
}
