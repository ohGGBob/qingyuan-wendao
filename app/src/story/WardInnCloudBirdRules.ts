import {Box3,Ray,Vector3 as V} from 'three'

// Ch.120 after the two people have gone. Staging, wing dimensions and motion
// timings are illustrative. There is no save, injury, escape or report here.
export const cloudBirdLimits={
 radius:.27, crossingTolerance:.025, minStandOff:.38, maxStandOff:1.5,
 mouthForward:.127, mouthHeight:.118, pelletRadius:.016, touch:.022,
} as const
export type CloudBirdWindow={inside:V;center:V;outside:V;clear:(a:V,b:V,radius:number)=>boolean}
export type CloudBirdSample={focused:boolean;sunGone:boolean;quHunGone:boolean;shoulder:V;pellet?:V|null}
export type CloudBirdPhase='idle'|'whistling'|'incoming'|'landing'|'perched'|'feeding'|'fed'|'calling'|'departing'|'outside'|'departed'|'aborted'
type Why='entry'|'unfocused'|'blocked'|'anchor'|'shoulder'|'crossing'|'cancel'
const finite=(p?:V|null):p is V=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const ease=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const eps=1e-7,R=cloudBirdLimits.radius
const axisY=new V(0,1,0)

/** Use live scene blockers. Extents are tested for the whole visual, in both
 * directions and at rest. No registered aperture or no clear path: no event. */
export function cloudBirdWindow(anchors:{inside:V;portal:V;outside:V},
 colliders:readonly {box:Box3}[],open:()=>boolean):CloudBirdWindow{
 const pad=new Box3(),dir=new V(),at=new V(),ray=new Ray()
 return {inside:anchors.inside,center:anchors.portal,outside:anchors.outside,
  clear(a,b,r){
   if(!open()||!finite(a)||!finite(b)||!Number.isFinite(r)||r<R)return false
   const len=dir.subVectors(b,a).length()
   if(len>eps)ray.set(a,dir.divideScalar(len))
   const l=Math.min(a.x,b.x)-r,u=Math.max(a.x,b.x)+r,
     f=Math.min(a.z,b.z)-r,e=Math.max(a.z,b.z)+r
   for(const {box} of colliders){
    if(box.max.x<l||box.min.x>u||box.max.z<f||box.min.z>e||box.isEmpty())continue
    pad.copy(box).expandByScalar(r)
    if(pad.containsPoint(a)||pad.containsPoint(b)||len>eps&&ray.intersectBox(pad,at)&&at.distanceTo(a)<=len+eps)return false
   }
   return true
  }}
}
export class WardInnCloudBirdRules{
 phase:CloudBirdPhase='idle'
 fault:Why|null=null
 age=0
 readonly feet=new V()
 readonly beak=new V()
 readonly pellet=new V()
 readonly forward=new V()
 readonly gaze=new V()
 readonly entryPoint=new V()
 readonly exitPoint=new V()
 yaw=0
 entered=false
 exited=false
 perched=false
 fed=false
 heard=false
 chirps=0
 showingPellet=false
 private readonly inner:V
 private readonly center:V
 private readonly outer:V
 private readonly startShoulder=new V()
 private readonly liftOff=new V()
 private readonly scratch=new V()
 private readonly next=new V()
 private readonly prior=new V()
 private readonly fixedYaw:number
 private approach=0
 private witnessed=false
 private carried=0
 private contact=0
 constructor(private readonly site:CloudBirdWindow){
  const {inside:i,center:c,outside:o}=site
  if(!finite(i)||!finite(c)||!finite(o)||typeof site.clear!=='function')throw RangeError('A measured open window is required')
  this.inner=i.clone();this.center=c.clone();this.outer=o.clone()
  this.forward.subVectors(o,i).setY(0).normalize()
  const gap=(p:V,s:number)=>{
   const d=this.scratch.subVectors(p,c),depth=s*d.dot(this.forward)
   return depth>=cloudBirdLimits.minStandOff&&depth<=cloudBirdLimits.maxStandOff&&
    d.addScaledVector(this.forward,-s*depth).length()<.012
  }
  if(!gap(i,-1)||!gap(o,1))throw RangeError('Use distinct, collinear anchors, inside → opening → outside')
  this.fixedYaw=Math.atan2(this.forward.x,this.forward.z);this.yaw=this.fixedYaw
 }
 get active(){return this.phase!=='idle'&&this.phase!=='departed'&&this.phase!=='aborted'}
 get visible(){return this.active&&this.phase!=='whistling'}
 get onShoulder(){return this.phase==='perched'||this.phase==='feeding'||this.phase==='fed'||this.phase==='calling'}
 get canFeed(){return this.phase==='perched'&&this.age>=.14}
 get canInstruct(){return this.phase==='fed'}
 get receipt(){
  return this.phase==='departed'&&this.entered&&this.perched&&this.fed&&this.heard&&this.chirps===2&&this.exited?
   {flewAway:true as const}:null
 }
 private at(p:CloudBirdPhase){this.phase=p;this.age=0}
 private clearFood(){
  this.showingPellet=false;this.pellet.set(0,0,0);this.witnessed=false
  this.carried=0;this.contact=0
 }
 reset(){
  this.at('idle');this.fault=null;this.clearFood()
  this.entered=this.exited=this.perched=this.fed=this.heard=false;this.chirps=0
  for(const v of [this.feet,this.beak,this.entryPoint,this.exitPoint,this.liftOff,this.startShoulder])v.set(0,0,0)
  this.yaw=this.fixedYaw
 }
 private fail(f:Why){this.reset();this.at('aborted');this.fault=f;return false}
 cancel(){if(!this.active)return false;this.fail('cancel');return true}
 private valid(s:CloudBirdSample,starting=false):Why|null{
  if(!s.focused)return 'unfocused'
  if(!s.sunGone||!s.quHunGone)return 'entry'
  const {inside,center,outside}=this.site
  if(!finite(inside)||!finite(center)||!finite(outside)||!inside.equals(this.inner)||!center.equals(this.center)||!outside.equals(this.outer))return 'anchor'
  const p=s.shoulder
  if(!finite(p)||(!starting&&p.distanceTo(this.startShoulder)>.19))return 'shoulder'
  const gap=this.scratch.subVectors(this.inner,p),reach=gap.dot(this.forward)
  if(reach<.73||reach>5.5||Math.abs(gap.y)>1.43||gap.addScaledVector(this.forward,-reach).setY(0).length()>2.95)return 'shoulder'
  return this.site.clear(this.inner,this.outer,R)?null:'blocked'
 }
 whistle(s:CloudBirdSample){
  if(this.active||this.phase==='departed')return false
  const fault=this.valid(s,true)
  if(fault)return this.fail(fault)
  this.reset();this.startShoulder.copy(s.shoulder);this.feet.copy(this.outer);this.yaw=this.fixedYaw+Math.PI
  this.gaze.subVectors(this.inner,s.shoulder).setY(0).normalize()
  const d=Math.atan2(this.gaze.x,this.gaze.z)-this.fixedYaw
  this.approach=Math.atan2(Math.sin(d),Math.cos(d))
  this.at('whistling');return true
 }
 feed(s:CloudBirdSample){
  if(!this.canFeed||this.valid(s)||this.feet.distanceTo(s.shoulder)>.025)return false
  this.clearFood();this.at('feeding');return true
 }
 instructed(s:CloudBirdSample){
  if(!this.canInstruct||this.valid(s)||this.feet.distanceTo(s.shoulder)>.025)return false
  this.heard=true;this.at('calling');return true
 }
 private move(p:V){
  if(!finite(p)||!finite(this.feet)||!this.site.clear(this.feet,p,R))return this.fail('blocked')
  this.feet.copy(p);return true
 }
 private mouth(){
  this.beak.copy(this.feet).addScaledVector(this.gaze,cloudBirdLimits.mouthForward)
    .addScaledVector(axisY,cloudBirdLimits.mouthHeight)
 }
 private sightFood(dt:number,p?:V|null){
  if(this.age>2.65){this.clearFood();this.at('perched');return}
  if(!finite(p)){this.clearFood();return}
  const d=this.beak.distanceTo(p)
  if(!this.witnessed){
   // A stale vector already at the bill does not prove a pellet was carried.
   if(d<.095||d>.67)return
   this.witnessed=true;this.prior.copy(p)
  }
  const step=this.prior.distanceTo(p)
  if(step>Math.min(.139,.024+dt*2.15)||d>.69){this.clearFood();return}
  this.showingPellet=true;this.pellet.copy(p);this.prior.copy(p);this.carried+=step
  this.contact=d<=cloudBirdLimits.touch&&this.carried>=.076?(this.contact>0?this.contact+dt:eps):0
  if(this.contact>=.052){this.clearFood();this.fed=true;this.at('fed')}
 }
 private gate(inward:boolean,dt:number){
  const a=this.feet,b=this.next,dest=inward?this.inner:this.outer
  const d=a.distanceTo(dest),step=dt*(inward?2.68:2.98)
  b.lerpVectors(a,dest,d>eps?Math.min(1,step/d):1)
  const start=this.scratch.subVectors(a,this.center).dot(this.forward)
  const end=this.scratch.subVectors(b,this.center).dot(this.forward)
  const crossed=inward?this.entered:this.exited
  if(!crossed&&(inward?start>0&&end<=0:start<0&&end>=0)){
   const at=inward?this.entryPoint:this.exitPoint
   at.lerpVectors(a,b,start/(start-end))
   if(at.distanceTo(this.center)>cloudBirdLimits.crossingTolerance||
     !inward&&at.distanceTo(this.entryPoint)>cloudBirdLimits.crossingTolerance)return this.fail('crossing')
   if(inward)this.entered=true;else this.exited=true
  }
  if(!this.move(b))return false
  if(this.feet.distanceToSquared(dest)>eps*eps)return true
  if(inward){
   if(!this.entered)return this.fail('crossing')
   this.at('landing')
  }else{
   if(!this.exited||end<=R||!this.heard||!this.fed||!this.perched||!this.entered||this.chirps!==2)return this.fail('crossing')
   this.feet.copy(this.outer);this.at('departed')
  }
  return true
 }
 private step(dt:number,s:CloudBirdSample){
  this.age+=dt
  switch(this.phase){
   case 'whistling':if(this.age>=.72)this.at('incoming');break
   case 'incoming':this.gate(true,dt);break
   case 'landing':{
    const u=Math.min(1,this.age/1.18)
    this.next.lerpVectors(this.inner,s.shoulder,1-(1-u)**1.55)
    this.next.y+=.16*Math.sin(Math.PI*u)
    this.yaw=this.fixedYaw+this.approach*ease(u/.24)+Math.PI*(1-ease((u-.57)/.405))
    if(!this.move(this.next))return
    if(u===1&&this.feet.distanceToSquared(s.shoulder)<eps){
     this.feet.copy(s.shoulder);this.perched=true;this.mouth();this.at('perched')
    }
    break
   }
   case 'perched':case 'feeding':case 'fed':case 'calling':{
    if(!this.move(s.shoulder))return
    this.mouth()
    if(this.phase==='calling'){
     if(this.age>=.1&&this.chirps===0)this.chirps=1
     if(this.age>=.38&&this.chirps===1)this.chirps=2
     if(this.age>=.73&&this.chirps===2){
      this.liftOff.copy(this.feet);this.at('departing')
     }
    }
    break
   }
   case 'departing':{
    const u=Math.min(1,this.age/.94)
    this.yaw=this.fixedYaw+this.approach*(1-ease((u-.74)/.26))
    this.next.lerpVectors(this.liftOff,this.inner,u**1.22);this.next.y+=.21*Math.sin(Math.PI*u)
    if(!this.move(this.next))return
    if(u===1)this.at('outside')
    break
   }
   case 'outside':this.gate(false,dt);break
  }
 }
 tick(dt:number,s:CloudBirdSample){
  if(!this.active)return
  const why=this.valid(s)
  if(why){this.fail(why);return}
  if(!Number.isFinite(dt)||dt<=0||dt>.18)return
  let left=dt
  while(left>eps&&this.active){
   const h=Math.min(1/120,left);this.step(h,s);left-=h
  }
  // A palm sample belongs to one external frame, not 120 duplicate readings.
  if(this.phase==='feeding')this.sightFood(dt,s.pellet)
 }
}
