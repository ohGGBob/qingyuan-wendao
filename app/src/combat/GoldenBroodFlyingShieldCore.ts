import {Box3,Ray,Vector3} from 'three'

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {atan2,sin,cos,abs,max,min,PI}=Math
const clamp=(n:number)=>max(0,min(1,n))
const smooth=(n:number)=>n*n*(3-2*n)
const wrap=(n:number)=>atan2(sin(n),cos(n))
const RANGE=3.35, ARC=.167, SHELL=1.45
type State='idle'|'opposition'|'spreading'|'rebuffed'|'returning'|'interrupted'|'settled'
type Kind='sheathed'|'seeking'|'bounced'|'homing'|'back'
type Field={colliders?:readonly {box:Box3}[]}

/** Ch.163: the one parent stays in the palm. Ch.189: eight separate gold
 * glints meet the opponent's held canopy; the small panel covers only a
 * moving patch. Distances, timing, wear and practice contacts are drill-only. */
export class GoldenBroodFlyingShieldCore{
 state:State='idle'
 readonly blades=Array.from({length:8},(_,i)=>({
  at:V(),velocity:V(),aim:V(),hit:V(),offset:i,phase:'sheathed' as Kind,age:0
 }))
 readonly events:string[]=[]
 readonly umbrellaSpot=V()
 readonly shieldAt=V()
 readonly knife=V()
 readonly basket=V()
 readonly actorAt=V()
 private readonly next=V()
 private readonly dir=V()
 private readonly normal=V()
 private readonly local=new Box3()
 private readonly pads:Box3[]=[]
 private readonly inflated=new Box3()
 private readonly point=V()
 private readonly trace=new Ray()
 private clock=0
 private age=0
 private guardAngle=0
 private sweepTime=0
 private receding=false
 private startRadius=4.25
 private suppress=false
 umbrella=0
 avoid=0
 returned=0
 worn=100
 blocks=0
 dummyHits=0
 guardOn=false
 unfold=0
 cracks=0
 ended=false
 held=false
 warning=0

 constructor(readonly mark:Vector3,readonly opposite:Vector3,private readonly field:Field={}){
  this.umbrellaSpot.copy(opposite);this.umbrellaSpot.y+=1.1
  this.local.expandByPoint(mark).expandByPoint(opposite).expandByScalar(8)
  this.scan()
 }
 get complete(){return this.state==='settled'&&this.avoid===8&&this.returned===8}
 get active(){return this.state!=='idle'&&this.state!=='settled'}
 get knifeVisible(){return this.active&&!this.suppress&&!this.ended}
 get guardReady(){return this.active&&this.state!=='interrupted'&&!this.ended&&this.worn>0}
 get near(){return this.actorAt.distanceToSquared(this.mark)<=2.35**2}
 get routeFree(){
  return this.blades.every(b=>b.phase==='back'||!this.cover(b.at,this.basket))
 }
 private scan(){
  this.pads.length=0
  if(!this.field.colliders)return
  for(const {box} of this.field.colliders)if(this.local.intersectsBox(box))this.pads.push(box)
 }
 // Include both endpoints; a moving screen can enclose the previous sample.
 private cover(a:Vector3,b:Vector3){
  if(!this.pads.length)return false
  const d=this.trace.direction.subVectors(b,a),len=d.length()
  this.trace.origin.copy(a)
  if(len>1e-8)d.divideScalar(len)
  for(const box of this.pads){
   const expanded=this.inflated.copy(box).expandByScalar(.028)
   if(expanded.containsPoint(a)||expanded.containsPoint(b))return true
   if(len>1e-8&&this.trace.intersectBox(expanded,this.point)&&this.point.distanceToSquared(a)<=len*len)return true
  }
  return false
 }
 private follow(p:Vector3,palm?:Vector3){
  this.actorAt.copy(p)
  if(palm&&palm.distanceToSquared(p)<2.6**2)this.basket.copy(palm)
  else this.basket.set(p.x+.26,p.y+1.14,p.z-.21)
  for(const b of this.blades)if(b.phase==='sheathed'||b.phase==='back')b.at.copy(this.basket)
 }
 clear(){
  this.state='idle';this.clock=this.age=this.sweepTime=this.guardAngle=this.warning=0
  this.umbrella=this.avoid=this.returned=this.blocks=this.dummyHits=this.cracks=0
  this.guardOn=this.ended=this.held=this.receding=this.suppress=false
  this.unfold=0;this.worn=100;this.startRadius=4.25;this.events.length=0
  for(const b of this.blades){b.phase='sheathed';b.age=0;b.velocity.set(0,0,0)}
 }
 start(p:Vector3,palm?:Vector3){
  if(this.active||!(p.distanceTo(this.mark)<=2.35))return false
  this.clear();this.scan();this.follow(p,palm);this.state='opposition'
  this.knife.set(p.x,p.y+1.16,p.z-4.25)
  this.shieldAt.set(p.x,p.y+1.14,p.z-1.72)
  this.events.push('different-tools-for-coverage-and-defense')
  return true
 }
 shield(p:Vector3,yaw=0){
  if(!this.guardReady||!(p.distanceTo(this.mark)<=RANGE)||!Number.isFinite(yaw))return false
  this.guardOn=!this.guardOn
  this.unfold=0
  if(this.guardOn){this.guardAngle=yaw;this.shieldAt.copy(this.basket)}
  this.events.push(this.guardOn?'local-shield-deployed-not-full-bubble':'local-shield-withdrawn')
  return true
 }
 private error(p:Vector3,yaw:number){
  return wrap(yaw-atan2(this.opposite.x-p.x,p.z-this.opposite.z))
 }
 releaseReason(p:Vector3,yaw:number){
  if(this.state!=='opposition')return '母刃已挥过，不能再放一组'
  if(!(p.distanceTo(this.mark)<=RANGE))return '回金线附近再试'
  if(!Number.isFinite(yaw)||abs(this.error(p,yaw))>ARC)return '转向执伞人，等母刃亮起'
  if(this.cover(this.basket,this.umbrellaSpot))return '去路有遮挡，换个站位'
  if(this.pads.length){
   const drift=1.1*this.error(p,yaw)
   for(const b of this.blades){
    this.goal(b.offset,drift,this.next)
    if(this.cover(this.basket,this.next))return '侧边有遮挡，换个站位'
   }
  }
  return undefined
 }
 private goal(i:number,drift:number,out:Vector3){
  const theta=i*PI/4+.22
  out.copy(this.umbrellaSpot)
  out.x+=.98*sin(theta)+drift;out.y+=.73*cos(theta)
 }
 release(p:Vector3,yaw:number,palm?:Vector3){
  if(this.state!=='opposition')return false
  this.scan();this.follow(p,palm)
  if(this.releaseReason(p,yaw))return false
  const drift=1.1*this.error(p,yaw)
  this.state='spreading';this.age=0
  for(const b of this.blades){
   this.goal(b.offset,drift,b.aim)
   b.age=0;b.phase='seeking';b.at.copy(this.basket)
   b.velocity.subVectors(b.aim,b.at).normalize().multiplyScalar(7.2+.35*b.offset)
  }
  this.events.push('one-mother-waves-eight-real-blades')
  return true
 }
 recall(p:Vector3,palm?:Vector3){
  if(this.state!=='rebuffed'||!(p.distanceTo(this.mark)<=RANGE))return false
  this.scan();this.follow(p,palm)
  if(!this.routeFree){this.held=true;return false}
  this.held=false;this.state='returning';this.age=0
  for(const b of this.blades)if(b.phase!=='back'){b.phase='homing';b.age=0}
  this.events.push('all-eight-gold-blades-recalled-after-rebound')
  return true
 }
 tick(dt:number,p:Vector3,palm?:Vector3){
  if(!Number.isFinite(dt)||dt<=0)return
  this.follow(p,palm)
  if(!this.active)return
  if(!(p.distanceTo(this.mark)<=RANGE)){this.clear();return}
  this.scan()
  for(let left=min(dt,.25);left>1e-8&&this.active;left-=1/130){
   const h=min(left,1/130)
   this.clock+=h;this.age+=h
   if(this.state==='interrupted')continue
   if(!this.ended)this.glint(h,p)
   if(this.state==='spreading'||this.state==='rebuffed')this.advance(h)
   else if(this.state==='returning')this.gather(h)
  }
 }
 // The practice glimmer first approaches and then peels away on a continuous
 // arc. The ch.163 automatic panel can follow, but cannot intercept retroactively.
 private glint(h:number,p:Vector3){
  const t=this.clock,theta=.92*sin(t*2.35)+.59*sin(t*3.63)
  this.sweepTime+=h
  const step=clamp(this.sweepTime/(this.receding?.48:.78))
  const radius=this.receding?this.startRadius+(4.25-this.startRadius)*smooth(step):4.25-3.59*smooth(step)
  const y=p.y+1.16+.22*sin(t*4.1)
  this.next.set(p.x+sin(theta)*radius,y,p.z-cos(theta)*radius)
  if(this.cover(this.knife,this.next)||this.cover(this.umbrellaSpot,this.basket))this.suppress=true
  this.knife.copy(this.next)
  const delta=wrap(theta-this.guardAngle)
  this.guardAngle=wrap(this.guardAngle+Math.sign(delta)*min(abs(delta),5.48*h))
  this.shieldAt.set(p.x+1.72*sin(this.guardAngle),y,p.z-1.72*cos(this.guardAngle))
  if(this.guardOn&&this.unfold<1){
   // The small dark panel grows outward from the hand before it can
   // catch a glimmer (ch.188); the short duration is a rehearsal cue.
   this.unfold=min(1,this.unfold+h/.16)
   this.shieldAt.lerp(this.basket,1-smooth(this.unfold))
  }
  this.warning=this.suppress||this.receding?0:step
  if(this.receding){
   if(step===1){
    this.receding=false;this.sweepTime=0;this.suppress=false
    if(this.worn===0||t>14){
     this.ended=true;this.guardOn=false
     if(this.state==='opposition')this.state='settled'
    }
   }
   return
  }
  const hit=!this.suppress&&this.guardOn&&this.unfold===1&&this.worn>0&&radius>=1.55&&radius<=1.84&&
   this.knife.distanceToSquared(this.shieldAt)<.44**2
  if(!hit&&step<1)return
  this.receding=true;this.startRadius=radius;this.sweepTime=0;this.warning=0
  if(hit){
   this.blocks++;this.worn=max(0,this.worn-17);this.cracks=1-this.worn/100
   this.events.push('flying-shield-physically-intercepts-'+this.blocks)
   if(!this.worn)this.guardOn=false
  }else if(!this.suppress){
   this.dummyHits++;this.events.push('empty-local-guard-allows-practice-contact')
  }
 }
 private interrupt(){
  this.state='interrupted';this.guardOn=false;this.ended=true
  this.events.push('outward-route-obstructed')
 }
 private advance(h:number){
  if(this.held)return
  for(const b of this.blades){
   b.age+=h
   if(b.phase==='bounced'){
    this.next.copy(b.at).addScaledVector(b.velocity,h)
    if(this.cover(b.at,this.next))b.velocity.set(0,0,0)
    else b.at.copy(this.next)
    b.velocity.multiplyScalar(Math.exp(-3.4*h))
    continue
   }
   if(b.phase!=='seeking')continue
   this.next.copy(b.at).addScaledVector(b.velocity,h)
   if(this.cover(b.at,this.next)){this.interrupt();return}
   // No timer opens the field. It responds to a real unobstructed glow
   // arriving near the other actor, not the player's keypress.
   if(!this.umbrella&&this.next.distanceToSquared(this.umbrellaSpot)<2.65**2){
    if(this.cover(this.next,this.umbrellaSpot)){this.interrupt();return}
    this.umbrella=.01;this.events.push('enemy-opens-held-yellow-umbrella')
   }
   if(this.umbrella===1&&this.next.distanceToSquared(this.umbrellaSpot)<=SHELL*SHELL){
    this.normal.subVectors(this.next,this.umbrellaSpot).normalize()
    b.hit.copy(this.umbrellaSpot).addScaledVector(this.normal,SHELL)
    b.at.copy(b.hit);b.phase='bounced';b.age=0;this.avoid++
    b.velocity.reflect(this.normal).multiplyScalar(.56)
    this.events.push('gold-child-really-bounces-'+b.offset)
   }else b.at.copy(this.next)
  }
  if(this.umbrella>0)this.umbrella=min(1,this.umbrella+h*13)
  if(this.state==='spreading'){
   if(this.avoid===8){this.state='rebuffed';this.age=0}
   else if(this.age>2.4)this.interrupt()
  }
 }
 private gather(h:number){
  for(const b of this.blades){
   if(b.phase==='back')continue
   this.dir.subVectors(this.basket,b.at)
   const length=this.dir.length(),step=h*(7.5+.44*b.offset)
   this.next.copy(this.basket)
   if(length>step)this.next.copy(b.at).addScaledVector(this.dir,step/length)
   if(this.cover(b.at,this.next)){
    this.state='rebuffed';this.held=true
    this.events.push('return-route-obstructed')
    return
   }
   b.at.copy(this.next)
   if(length<=step){b.phase='back';this.returned++}
  }
  if(this.returned===8){
   this.state='settled';this.guardOn=false;this.ended=true
   this.events.push('all-eight-physically-returned')
  }
 }
}
