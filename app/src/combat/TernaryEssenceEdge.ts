import {Vector3} from 'three'
export const pillars=['梵圣真魔功','青元剑诀','金刚诀'] as const
type Mode='awaiting'|'compare'|'gathering'|'woven'|'travel'|'result'
type Output='single-reflection'|'ternary-ripple'|'off-axis'|'channel-broken'
type Actor={position:Vector3;velocity:Vector3}
type TrialRecord={kind:Output;amount:number;distance:number;at:Vector3}
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const planar=(x:Vector3,y:Vector3)=>Math.hypot(x.x-y.x,x.z-y.z)

/** Chapter 1617's distinct 真元 are all mixed into one through 法相; this
 * compares real membrane contacts and never scores killing the black ape. */
export class TernaryEssenceEdge{
 mode:Mode='awaiting'
 readonly pools=[0,0,0]
 readonly income=[0.77,0.92,0.65]
 readonly records:TrialRecord[]=[]
 readonly center:Vector3
 readonly shine=V()
 readonly line=V()
 readonly target:Vector3
 readonly bridge:Vector3
 private readonly begin=V()
 private readonly tmp=V()
 private charge=0
 private gatherTime=0
 private age=0
 private dist=0
 private testing=false
 private compared=false
 energy=100
 channeling=-1
 result:Output|null=null
 constructor(readonly origin:Vector3){
  this.center=origin.clone();this.target=origin.clone().add(V(0,1.36,-11.9))
  this.bridge=origin.clone().add(V(0,2.22,-.66))
 }
 get depleted(){return this.energy<(this.compared?41:13)}
 reset(p:Actor){
  if(this.mode!=='result'&&this.mode!=='gathering'||!this.depleted&&this.result!=='ternary-ripple'||planar(p.position,this.center)>2.35)return false
  this.mode='awaiting';this.channeling=-1;this.result=null;this.energy=100
  this.gatherTime=this.age=this.dist=this.charge=0;this.testing=this.compared=false
  this.records.length=0;this.pools.fill(0)
  return true
 }
 setup(p:Actor){
  if(this.mode!=='awaiting'||planar(p.position,this.center)>2.35)return false
  this.mode='compare';this.charge=0;return true
 }
 select(p:Actor,i:number){
  if(!this.compared||!['gathering','result'].includes(this.mode)||planar(p.position,this.center)>2.35||
    !Number.isInteger(i)||i<0||i>=this.pools.length)return false
  this.mode='gathering';this.channeling=i;this.gatherTime=0;this.begin.copy(p.position)
  return true
 }
 weave(p:Actor){
  if(this.mode!=='gathering'||this.channeling>=0||this.pools.some(v=>v<.98)||planar(p.position,this.center)>2.35)return false
  this.mode='woven';this.age=0;return true
 }
 swing(p:Actor,yaw:number){
  if((this.mode!=='compare'&&this.mode!=='woven')||planar(p.position,this.center)>2.55||!Number.isFinite(yaw))return false
  const sample=this.mode==='compare',power=sample?13:41
  if(this.energy<power)return false
  this.testing=sample;this.energy-=power;this.charge=power;this.age=0;this.dist=0
  this.line.set(Math.sin(yaw),0,-Math.cos(yaw));this.shine.copy(p.position).addScaledVector(this.line,.42);this.shine.y+=1.36
  this.mode='travel';return true
 }
 private finish(kind:Output){
  this.records.push({kind,amount:this.charge,distance:this.dist,at:this.shine.clone()})
  this.result=kind;this.age=0;this.mode='result'
 }
 get amplitude(){return this.charge}
 get didCompare(){return this.compared}
 get active(){return this.mode==='travel'}
 tick(dt:number,p:Actor,walking:boolean){
  if(dt<=0)return
  this.age+=dt
  if(this.mode==='gathering'&&this.channeling>=0){
   const i=this.channeling
   if(walking||planar(p.position,this.begin)>.20||Math.abs(p.position.y-this.begin.y)>.20){
    this.channeling=-1;this.gatherTime=0;this.pools[i]=0
    this.records.push({kind:'channel-broken',amount:0,distance:0,at:p.position.clone()})
   }else{
    this.gatherTime+=dt;this.pools[i]=Math.min(1,this.gatherTime/this.income[i])
    if(this.pools[i]===1)this.channeling=-1
   }
  }else if(this.mode==='travel'){
   this.tmp.copy(this.shine)
   const step=Math.min(dt*18,17-this.dist)
   this.dist+=step;this.shine.addScaledVector(this.line,step)
   if(this.tmp.z>this.target.z&&this.shine.z<=this.target.z){
    const b=(this.tmp.z-this.target.z)/Math.max(1e-6,this.tmp.z-this.shine.z)
    const x=this.tmp.x+b*(this.shine.x-this.tmp.x)
    if(Math.abs(x-this.target.x)<1.51&&Math.abs(this.shine.y-this.target.y)<1.21){
     this.shine.x=x;this.shine.z=this.target.z
     if(this.testing){this.compared=true;this.finish('single-reflection')}
     else this.finish('ternary-ripple')
    }
   }
   if(this.mode==='travel'&&this.dist>=17)this.finish('off-axis')
  }else if(this.mode==='result'&&this.age>.61){
   if(this.result==='off-axis'&&this.testing){this.mode='compare'}
   else if(this.result!=='ternary-ripple'){this.mode='gathering'}
  }
 }
}
