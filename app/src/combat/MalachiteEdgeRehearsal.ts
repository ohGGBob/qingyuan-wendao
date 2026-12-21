import {Vector3} from 'three'

type CutState='idle'|'drawn'|'travel'|'done'
type Defender={center:Vector3;tolerance:number;drain:number;broken:boolean}
export type EdgeRecord={cast:number;type:'miss'|'stopped'|'remaining'|'not-enough'|'orb';index?:number;at?:Vector3;remaining:number}
const gap=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const edges=[4.8,7.1,9.6,12.4,15.28]
const drain=[.16,.18,.20,.21,.25]
const cost=38

/** A rehearsal of book Ch.2427, not a damage equation or universal cast limit.
 * Pressing the button starts the line; only a real intersection edits a ward. */
export class MalachiteEdgeRehearsal {
 state:CutState='idle'
 readonly orbs:Defender[]=[]
 readonly guides:Defender[]=[]
 readonly source=new Vector3()
 readonly tip=new Vector3()
 readonly direction=new Vector3()
 readonly records:EdgeRecord[]=[]
 private readonly base=new Vector3()
 private clock=0
 private traveled=0
 private timer=0
 private stock=100
 private mode:'trace'|'unguarded'='trace'
 reserve=100
 width=0
 invoked=0
 prepared=false
 blocking=true
 notifiedDrain=false
 constructor(readonly origin:Vector3){
  for(let i=0;i<edges.length;i++){
   const center=origin.clone().add(new Vector3((i===2?.17:0),2.24,-edges[i]))
   this.orbs.push({center,tolerance:.86-.033*i,drain:drain[i],broken:false})
   this.guides.push({center:center.clone(),tolerance:.86,drain:0,broken:false})
  }
 }
 get exhausted(){return this.prepared&&this.stock<cost&&this.state!=='travel'}
 get afterShot(){return this.timer}
 reset(p:Vector3){
  if(!this.exhausted||gap(p,this.origin)>3.2)return false
  this.prepared=false;this.state='idle';this.clock=this.timer=this.traveled=this.invoked=0
  this.stock=this.reserve=100;this.width=0;this.blocking=true;this.notifiedDrain=false;this.records.length=0
  for(const w of [...this.orbs,...this.guides])w.broken=false
  return true
 }
 selectGuard(p:Vector3){
  if(!this.prepared||this.state==='travel'||gap(p,this.origin)>3.3)return false
  this.blocking=!this.blocking;return true
 }
 arm(p:Vector3){
  if(this.prepared||gap(p,this.origin)>3.3)return false
  this.prepared=true;this.state='drawn';this.clock=0;this.stock=100;this.reserve=100;return true
 }
 launch(p:Vector3,yaw:number){
  if(!this.prepared||this.state==='travel'||this.state==='done'&&this.timer<.44||gap(p,this.origin)>3.6||!Number.isFinite(yaw))return false
  if(this.stock<cost){
   if(!this.notifiedDrain)this.records.push({cast:this.invoked+1,type:'not-enough',remaining:this.reserve})
   this.notifiedDrain=true;return false
  }
  this.invoked++;this.stock-=cost;this.reserve=this.stock;this.timer=0;this.traveled=0;this.width=1
  this.mode=this.blocking?'trace':'unguarded'
  for(const v of [...this.orbs,...this.guides])v.broken=false
  this.direction.set(Math.sin(yaw),0,-Math.cos(yaw))
  this.base.copy(p).addScaledVector(this.direction,.4);this.base.y+=2.24
  this.source.copy(this.base);this.tip.copy(this.base);this.state='travel';return true
 }
 tick(dt:number){
  if(dt<=0)return
  this.timer+=dt
  if(this.prepared){
   const prev=this.clock;this.clock+=dt
   // Leaving a special nearby array active takes small continuous upkeep.
   this.stock=Math.max(0,this.stock-(Math.floor(this.clock)-Math.floor(prev))*2)
   this.reserve=this.stock
  }
  if(this.state!=='travel')return
  const prior=this.traveled;this.traveled+=dt*22
  for(const [index,ward] of (this.mode==='trace'?this.orbs:this.guides).entries()){
   if(ward.broken)continue
   const dx=ward.center.x-this.base.x,dz=ward.center.z-this.base.z
   const along=dx*this.direction.x+dz*this.direction.z,cross=Math.abs(dx*this.direction.z-dz*this.direction.x)
   if(prior<=along&&this.traveled>=along&&cross<ward.tolerance&&Math.abs(ward.center.y-this.base.y)<1.12){
    ward.broken=true
    if(ward.drain){
     this.width=Math.max(0,this.width-ward.drain)
     this.records.push({cast:this.invoked,type:'orb',index,at:ward.center.clone(),remaining:this.width})
    }
    if(this.width<1e-6){
     this.width=0;this.traveled=along
     this.tip.copy(this.base).addScaledVector(this.direction,along)
     this.records.push({cast:this.invoked,type:'stopped',index,at:this.tip.clone(),remaining:0})
     this.state='done';this.timer=0;return
    }
   }
  }
  this.tip.copy(this.base).addScaledVector(this.direction,Math.min(this.traveled,18))
  if(this.traveled>=18){
   const targets=this.mode==='trace'?this.orbs:this.guides
   this.records.push({cast:this.invoked,type:targets.some(v=>v.broken)?'remaining':'miss',at:this.tip.clone(),remaining:this.width})
   this.state='done';this.timer=0
  }
 }
}
