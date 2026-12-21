import {Vector3} from 'three'

type Stage='sleeved'|'released'|'assigned'|'departed'|'reporting'|'back'
export type EscortEvent='released'|'assigned-to-xuepo'|'independent-routes'|'blocked-off-aim'|'hero-screen-open'|'ward-arrived'|'hero-arrived'|'called-back'|'sleeve-report'
const gap=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const fly=(a:Vector3,b:Vector3,step:number,tmp:Vector3)=>{
 tmp.copy(b).sub(a);const distance=tmp.length()
 if(distance<step+.008){a.copy(b);return true}
 a.addScaledVector(tmp,step/distance);return false
}

/** Ch.2351 assigns Gold Boy to Xuepo and they actually take separate routes;
 * Ch.2431 independently supports leaving the sleeve and returning to report.
 * We don't invent an attack or make the follower a new immortal shield. */
export class GoldBoyEscort {
 state:Stage='sleeved'
 readonly ward=new Vector3()
 readonly boy=new Vector3()
 readonly gate=new Vector3()
 readonly route:Vector3[]
 readonly reportingTarget=new Vector3()
 readonly shot=new Vector3()
 readonly line=new Vector3()
 readonly events:EscortEvent[]=[]
 private readonly target=new Vector3()
 private readonly delta=new Vector3()
 private readonly ring=new Vector3()
 private flyIndex=0
 private reportAge=0
 private range=0
 private elapsed=0
 private distance=0
 private ready=0
 screenOpen=false
 heroArrived=false
 wardArrived=false
 shotActive=false
 missed=0
 maxSplit=0
 orbitGap=0
 constructor(readonly origin:Vector3){
  this.gate=origin.clone().add(new Vector3(-4.1,1.39,-9.4))
  this.route=[[2.1,-1.7],[4.7,-4.6],[5.35,-8.0],[4.9,-11.9],[3.8,-13.6]].map(([x,z])=>origin.clone().add(new Vector3(x,0,z)))
  this.ward.copy(this.route[0]);this.boy.copy(origin)
 }
 appear(p:Vector3){
  if(this.state!=='sleeved'||gap(p,this.origin)>3.1)return false
  this.state='released';this.boy.copy(p).add(this.delta.set(.38,1.33,-.22));this.ready=0
  this.events.push('released');return true
 }
 assign(p:Vector3,yaw:number){
  if(this.state!=='released'||this.ready<.27||gap(p,this.ward)>4.3)return false
  const dx=this.ward.x-p.x,dz=this.ward.z-p.z
  const aim=(dx*Math.sin(yaw)-dz*Math.cos(yaw))/Math.max(.002,Math.hypot(dx,dz))
  if(aim<.78)return false
  this.state='assigned';this.ready=0
  this.boy.copy(this.ward).add(this.delta.set(0,2.02,-.15))
  this.events.push('assigned-to-xuepo');return true
 }
 whiteBlade(p:Vector3,yaw:number){
  if(!['assigned','departed'].includes(this.state)||this.screenOpen||this.shotActive||this.distance>30)return false
  this.shot.copy(p).add(this.delta.set(0,1.30,0))
  this.line.set(Math.sin(yaw),0,-Math.cos(yaw));this.range=0;this.shotActive=true;return true
 }
 recall(p:Vector3){
  if(this.state!=='departed'||!this.wardArrived||!this.heroArrived||gap(p,this.origin)>19)return false
  this.state='reporting';this.reportAge=0;this.events.push('called-back');return true
 }
 tick(dt:number,p:Vector3,ground:(x:number,z:number)=>number=()=>this.origin.y){
  if(dt<=0)return
  this.elapsed+=dt;this.ready+=dt;this.distance=gap(this.origin,p)
  if(this.state==='released'){
   this.target.copy(p).add(this.delta.set(.58,1.91,-.24));fly(this.boy,this.target,8*dt,this.delta)
  }
  if(this.state==='assigned'&&this.ready>.50){this.state='departed';this.events.push('independent-routes')}
  if(this.state==='departed'||this.state==='assigned'){
   if(this.state==='departed'&&!this.wardArrived){
    const waypoint=this.route[Math.min(this.route.length-1,this.flyIndex)]
    this.target.copy(waypoint);this.target.y=ground(waypoint.x,waypoint.z)+.04
    const at=fly(this.ward,this.target,3.8*dt,this.delta)
    this.ward.y=ground(this.ward.x,this.ward.z)+.04
    if(at){this.flyIndex++;if(this.flyIndex>=this.route.length){this.wardArrived=true;this.events.push('ward-arrived')}}
   }
   this.target.copy(this.ward).add(this.delta.set(.09*Math.sin(this.elapsed*5),2.05,-.13))
   fly(this.boy,this.target,9.3*dt,this.delta)
   this.orbitGap=gap(this.boy,this.ward)
   if(this.state==='departed')this.maxSplit=Math.max(this.maxSplit,gap(this.boy,p))
  }else if(this.state==='reporting'){
   this.reportAge+=dt
   this.reportingTarget.copy(p).add(this.delta.set(.25,1.39,.08))
   if(fly(this.boy,this.reportingTarget,14.0*dt,this.delta)&&this.reportAge>.20){this.state='back';this.events.push('sleeve-report')}
  }
  if(this.shotActive){
   this.ring.copy(this.shot);this.shot.addScaledVector(this.line,16*dt);this.range+=16*dt
   if(this.ring.z>this.gate.z&&this.shot.z<=this.gate.z){
    const b=(this.ring.z-this.gate.z)/Math.max(.000001,this.ring.z-this.shot.z)
    const x=this.ring.x+(this.shot.x-this.ring.x)*b
    if(Math.abs(x-this.gate.x)<1.18&&Math.abs(this.shot.y-this.gate.y)<1.55){
     this.shotActive=false;this.shot.set(x,this.shot.y,this.gate.z)
     this.screenOpen=true;this.events.push('hero-screen-open')
    }
   }
   if(this.shotActive&&this.range>16.7){this.shotActive=false;this.missed++;this.events.push('blocked-off-aim')}
  }
  if(this.screenOpen&&!this.heroArrived&&p.z<this.gate.z-.86&&Math.abs(p.x-this.gate.x)<1.67){
   this.heroArrived=true;this.events.push('hero-arrived')
  }
 }
}
