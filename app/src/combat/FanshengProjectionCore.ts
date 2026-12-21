import {Vector3} from 'three'

type Owner={position:Vector3;yaw:number}
export type ProjectionEvent='blade-arrived'|'palm-contact'|'palm-miss'|'ember-emitted'|'wind-formed'|'blade-darts-contact'|'wind-miss'
type WindStage='idle'|'embers'|'wind'|'powder'|'gone'
type BladeStage='rest'|'advancing'|'propped'|'passed'
type Bearing='aligned'|'left'|'right'|'turn'
type Result='none'|'caught'|'early'|'late'|'miss'|'rim'|Exclude<Bearing,'aligned'>
const planar=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z)
const direction=(yaw:number,result:Vector3)=>result.set(Math.sin(yaw),0,-Math.cos(yaw))
const ok=(o:Owner)=>Number.isFinite(o.yaw)&&Number.isFinite(o.position.x+o.position.y+o.position.z)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
// Local exercise scale, *not* canonical reaction times, range or facing.
// The plateau of the visible palm mesh is also the catch surface.
export const pad={x:.82,z:.55,segments:24}
const extension=2.60, speed=5, centerAt=1.50, slope=.235
const show=.065, lift=.338, end=.614, brace=1.23
const windFrom=8.8,windV=13.0,powderRadius=1.65
function overPad(x:number,z:number,yaw:number){
 const a=Math.cos(yaw),b=Math.sin(yaw)
 // World -> local at rotation.y=-yaw. Use the *polygon* inside the
 // cylinder rim, not a box around the hand or a forgiving spherical aura.
 const u=(a*x+b*z)/pad.x,v=(-b*x+a*z)/pad.z
 const sector=Math.PI*2/pad.segments,angle=Math.atan2(u,v)
 const normal=(Math.floor(angle/sector)+.5)*sector
 return u*Math.sin(normal)+v*Math.cos(normal)<=Math.cos(.5*sector)+1e-9
}

/** Ch.1545 and Ch.1550 are two independent drills. Neither has a combat
 * target, damage, inventory or campaign state. */
export class FanshengProjectionCore {
 readonly blade=new Vector3()
 readonly palm=new Vector3()
 readonly touch=new Vector3()
 readonly embers=new Vector3()
 readonly powder=new Vector3()
 readonly axis=new Vector3()
 readonly events:ProjectionEvent[]=[]
 readonly oldBlade=new Vector3()
 private readonly candidate=new Vector3()
 private readonly windStart=new Vector3()
 private readonly preview=new Vector3()
 private age=0
 private cast=-1
 private hit=-1
 private windAge=0
 private mayLift=false
 private aimed=true
 private castHint:Bearing='aligned'
 bladeState:BladeStage='rest'
 windStage:WindStage='idle'
 active=false
 powderShake=0
 caught=false
 reach=0
 palmYaw=0
 eta=0
 hint:Bearing='aligned'
 outcome:Result='none'
 constructor(readonly origin:Vector3){
  this.powder.copy(origin).add(new Vector3(0,2.74,-14.2))
 }
 get attempted(){return this.cast>=0}
 get busy(){return this.bladeState==='advancing'||this.bladeState==='propped'}
 get windBusy(){return this.windStage==='embers'||this.windStage==='wind'||this.windStage==='powder'}
 get palmAge(){return this.cast<0?-1:this.age-this.cast}
 get holdAge(){return this.bladeState==='propped'?this.age-this.hit:-1}
 get palmVisible(){return this.active&&(this.bladeState==='propped'||this.bladeState==='advancing'&&this.mayLift&&this.palmAge>=show&&this.palmAge<=end)}
 get stageDistance(){return this.reach}
 get ready(){return this.active&&this.bladeState==='advancing'&&!this.attempted&&this.aimed&&this.eta>=.26&&this.eta<=.595}
 get arm(){return this.attempted&&(this.mayLift||this.caught)&&this.busy?smooth(this.palmAge/.145)*(this.caught?1:1-smooth((this.palmAge-.49)/.14)):0}
 get armOrigin(){return this.anchor}
 private readonly anchor=new Vector3()
 private clearBlade(){
  this.age=0;this.cast=this.hit=-1;this.mayLift=this.caught=false
  this.hint=this.castHint='aligned';this.outcome='none';this.bladeState='rest'
  this.palmYaw=this.eta=0;this.aimed=true
  this.blade.copy(this.origin);this.oldBlade.copy(this.origin)
  this.palm.copy(this.origin);this.touch.copy(this.origin)
 }
 reset(){
  this.active=false;this.events.length=0;this.clearBlade()
  this.powderShake=this.reach=this.windAge=0;this.windStage='idle'
  this.embers.copy(this.origin);this.axis.set(0,0,0)
 }
 project(p:Owner){
  if(this.active){this.reset();return true}
  if(!ok(p)||planar(p.position,this.origin)>1.7)return false
  this.reset();this.active=true;return true
 }
 askBlade(p:Owner){
  if(!this.active||this.busy||this.windBusy||!ok(p)||planar(p.position,this.origin)>1.7)return false
  this.clearBlade();this.bladeState='advancing';this.windStage='idle';this.events.length=0;this.reach=0
  this.edge(0,this.blade);this.oldBlade.copy(this.blade);this.track(p)
  this.events.push('blade-arrived');return true
 }
 // The lowest vertex of the black shape is its transform origin. Its path
 // descends along this plane, independent of player heading or position.
 private level(z:number){return this.origin.y+3.55-slope*(z-this.origin.z+extension)}
 private crossing(z:number){return centerAt+(z-this.origin.z+extension)/speed}
 private edge(at:number,out:Vector3){
  const z=this.origin.z-extension+(at-centerAt)*speed
  return out.set(this.origin.x,this.level(z),z)
 }
 private seat(at:number,center:Vector3){
  return this.level(center.z)-1.06*(1-smooth((at-show)/(lift-show)))+.08*clamp((at-lift)/(end-lift))
 }
 // First zero of (descending edge height - rising palm height). This is
 // strictly decreasing over the visible reach. Evaluate across the swept
 // interval rather than after integration; a long frame cannot tunnel.
 private crossingTime(a:number,b:number,cast:number,padZ:number){
  const zero=this.crossing(padZ)
  const gap=(t:number)=>slope*speed*(zero-t)+1.06*(1-smooth((t-cast-show)/(lift-show)))-.08*clamp((t-cast-lift)/(end-lift))
  let l=Math.max(a,cast+show),h=Math.min(b,cast+end)
  if(h<l||gap(l)<-1e-8||gap(h)>1e-8)return -1
  for(let n=0;n<28;n++){
   const m=(l+h)*.5
   if(gap(m)>0)l=m;else h=m
  }
  return (l+h)*.5
 }
 track(p:Owner){
  if(!this.active||this.bladeState!=='advancing'||this.attempted||!ok(p))return
  const q=direction(p.yaw,this.candidate).multiplyScalar(extension).add(p.position)
  this.eta=this.crossing(q.z)-this.age
  const aim=Math.asin(Math.max(-1,Math.min(1,(this.origin.x-p.position.x)/extension)))
  const turn=Math.atan2(Math.sin(aim-p.yaw),Math.cos(aim-p.yaw))
  const when=this.crossingTime(this.age,this.age+end,this.age,q.z)
  const z=when>=0?this.edge(when,this.preview).z-q.z:0
  this.aimed=Math.cos(p.yaw)>.25&&overPad(this.origin.x-q.x,z,p.yaw)
  this.hint=this.aimed?'aligned':Math.cos(p.yaw)<=.25?'turn':turn<0?'left':'right'
 }
 prop(p:Owner){
  if(!this.active||this.bladeState!=='advancing'||this.attempted||!ok(p))return false
  this.track(p);this.cast=this.age;this.castHint=this.hint
  this.anchor.copy(p.position);this.palmYaw=p.yaw
  this.palm.copy(this.candidate);this.palm.y=this.seat(0,this.palm)
  this.mayLift=this.eta>show
  if(!this.mayLift)this.outcome='late'
  return this.mayLift
 }
 sweep(p:Owner){
  if(!this.active||this.windBusy||this.busy||!ok(p)||planar(p.position,this.origin)>1.7)return false
  this.clearBlade();this.events.length=0
  this.windStart.copy(p.position).add(new Vector3(0,2.74,0))
  direction(p.yaw,this.axis);this.embers.copy(this.windStart)
  this.powderShake=this.reach=this.windAge=0;this.windStage='embers';this.events.push('ember-emitted');return true
 }
 private bladeStep(dt:number){
  const before=this.age;this.age+=dt
  if(this.bladeState==='advancing'){
   this.oldBlade.copy(this.blade)
   this.edge(this.age,this.blade)
   if(this.mayLift){
    this.palm.y=this.seat(this.palmAge,this.palm)
    const t=this.crossingTime(before,this.age,this.cast,this.palm.z)
    if(t>=0){
     const a=this.edge(t,this.preview)
     if(overPad(a.x-this.palm.x,a.z-this.palm.z,this.palmYaw)){
      // Stop at the *first* genuine intersection. Preserve the off-centre
      // x/z and the exact plane height, with no snap to a central socket.
      this.touch.copy(a);this.blade.copy(a);this.palm.y=a.y
      this.hit=t;this.caught=true;this.outcome='caught';this.bladeState='propped'
      this.events.push('palm-contact')
     }else{
      this.outcome=this.castHint!=='aligned'?this.castHint:this.palmAge<lift?'late':'rim'
      this.mayLift=false
     }
    }else if(this.palmAge>end){
     this.outcome=this.castHint!=='aligned'?this.castHint:'early'
     this.mayLift=false
    }
   }
   if(!this.caught&&this.blade.z>this.origin.z+.6){
    if(this.outcome==='none')this.outcome=this.attempted&&this.castHint!=='aligned'?this.castHint:'miss'
    this.bladeState='passed';this.mayLift=false;this.events.push('palm-miss')
   }
  }
  if(this.bladeState==='propped'&&this.holdAge>=brace){
   this.bladeState='rest';this.mayLift=false
  }
 }
 tick(dt:number,p?:Owner){
  if(!this.active||!Number.isFinite(dt)||dt<=0)return
  if(this.busy)this.bladeStep(dt)
  if(p)this.track(p)
  this.windAge+=dt
  if(this.windStage==='embers'||this.windStage==='wind'){
   const previous=this.reach;this.reach+=windV*dt;this.embers.copy(this.windStart).addScaledVector(this.axis,this.reach)
   if(this.windStage==='embers'&&this.reach>=windFrom){
    this.windStage='wind';this.events.push('wind-formed')
   }
   if(this.windStage==='wind'){
    const dx=this.powder.x-this.windStart.x,dz=this.powder.z-this.windStart.z,along=dx*this.axis.x+dz*this.axis.z
    const cross=Math.abs(dx*this.axis.z-dz*this.axis.x)
    if(previous<=along+powderRadius&&this.reach>=along&&cross<powderRadius+1.05&&Math.abs(this.powder.y-this.embers.y)<.9){
     this.windStage='powder';this.windAge=0;this.powderShake=1;this.events.push('blade-darts-contact')
    }else if(this.reach>21.5){this.windStage='gone';this.windAge=0;this.events.push('wind-miss')}
   }
  }else if(this.windStage==='powder'){
   this.powderShake=Math.max(0,1-this.windAge/.89)
   if(this.windAge>1)this.windStage='gone'
  }
 }
}
