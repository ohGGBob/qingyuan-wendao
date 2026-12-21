import {Line3,Vector3 as V} from 'three'

// 第1106章《收焰》：已有禁制 → 绿瓶至顶 → 点瓶倒口 → 白霞摄入 → 后收瓶。
// The two practice markers are alternatives, never a player-applied restraint.
// Lengths, the aperture, intervals, range and controls are rehearsal conventions.
export const Vial={radius:.184,small:.046,bore:.094,neck:.337,above:2.26,rest:.96} as const
export type VialPhase='idle'|'free'|'bound'|'rising'|'overhead'|'turning'|'stream'|'lifting'|'inside'|'returning'|'returned'|'stopped'
export type VialFault='spent'|'blocked'|'screen'|'close'|'far'|'left'|'right'|'offset'|'miss'|'lip'|'withdrawn'
export type VialHand={at:V;sleeve:V;yaw:number;able:boolean;inFrame?:(p:V)=>boolean}
type Event='free-marker'|'bound-marker'|'release'|'above'|'point'|'inverted'|'touch'|'enter'|'recall'|'sleeve'
type Clear=(a:V,b:V)=>boolean
const finite=(a:V)=>Number.isFinite(a.x)&&Number.isFinite(a.y)&&Number.isFinite(a.z)
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const eps=1e-7

// Bottle mouth plane is horizontal only once fully inverted. Check the entire
// shrinking practice body: touching the lip, a lateral graze or crossing from
// the wrong side isn't entry. Revalidate clearance on EVERY substep in the neck.
export function enterBore(m:V,a:V,b:V,ra:number,rb:number){
 if(!finite(m)||!finite(a)||!finite(b)||!(ra>0&&rb>0)||!Number.isFinite(ra+rb)||b.y<=a.y)return 'miss'
 if(b.y+rb<m.y)return 'approach'
 if(a.y-ra>=m.y)return 'miss'
 const radial=(p:V)=>Math.hypot(p.x-m.x,p.z-m.z)
 if(Math.max(radial(a)+ra,radial(b)+rb)>=Vial.bore)return 'miss'
 return b.y-rb>=m.y?'inside':'approach'
}

export class GreenVialCore{
 readonly home:V
 readonly head:V
 readonly bottle=new V()
 readonly spirit=new V()
 readonly mouth=new V()
 readonly front=new V()
 readonly touch=new V()
 readonly events:Event[]=[]
 phase:VialPhase='idle'
 fault:VialFault|null=null
 age=0
 angle=0
 radius:number=Vial.radius
 private readonly start=new V()
 private readonly next=new V()
 private readonly axis=new V()
 private readonly from=new V()
 private readonly line=new Line3()
 private readonly near=new V()
 private readonly sight=new V()
 private seated=0
 private target:'none'|'free'|'bound'='none'

 constructor(entry:V,private clear:Clear=()=>true){
  this.home=entry.clone().add(new V(.76,.68,-4.87))
  this.head=this.home.clone();this.head.y+=Vial.above;this.reset()
 }
 get active(){return this.phase!=='idle'&&this.phase!=='stopped'&&this.phase!=='returned'}
 get free(){return this.target==='free'}
 get bound(){return this.target==='bound'}
 get receipt(){return this.phase==='inside'||this.phase==='returning'||this.phase==='returned'?'已制练影已入瓶':null}
 get showBottle(){return this.active&&this.phase!=='bound'&&this.phase!=='free'}
 get showSpirit(){return this.active&&!this.receipt}
 get showMist(){return this.phase==='stream'||this.phase==='lifting'}
 get recallable(){return this.phase==='inside'&&this.age>=Vial.rest}
 get aligned(){return this.angle===0&&this.bottle.distanceTo(this.head)<.015&&this.aboveSpirit()}
 private aboveSpirit(){
  const y=this.bottle.y-this.spirit.y
  return Math.abs(y-Vial.above)<.02&&Math.hypot(this.bottle.x-this.spirit.x,this.bottle.z-this.spirit.z)<.022
 }
 private state(p:VialPhase){this.phase=p;this.age=0}
 reset(){
  this.state('idle');this.target='none';this.fault=null;this.angle=0;this.radius=Vial.radius
  this.seated=0;this.spirit.copy(this.home);this.events.length=0
  for(const p of [this.bottle,this.front,this.mouth,this.touch,this.axis,this.start,this.from,this.next])p.set(0,0,0)
 }
 private stop(f:VialFault){this.reset();this.state('stopped');this.fault=f}
 toggle(){
  if(this.phase==='free'){this.reset();this.target='bound';this.state('bound');this.events.push('bound-marker');return}
  if(this.active){this.stop('withdrawn');return}
  this.reset();this.target='free';this.state('free');this.events.push('free-marker')
 }
 private capable(h:VialHand):VialFault|null{
  if(!h.able||!finite(h.at)||!finite(h.sleeve)||!Number.isFinite(h.yaw)||h.sleeve.distanceTo(h.at)>2.55)return 'spent'
  if(Math.abs(h.at.y+.68-this.home.y)>1.7||Math.hypot(h.at.x-this.home.x,h.at.z-this.home.z)>8.4)return 'far'
  return null
 }
 reason(h:VialHand,key:'Q'|'K'):VialFault|'free'|'wait'|null{
  if(this.free)return 'free'
  const recover=key==='Q'&&this.recallable
  if(!this.bound||(!recover&&(key==='Q'?this.phase!=='bound':this.phase!=='overhead')))return 'wait'
  const bad=this.capable(h);if(bad)return bad
  if(key==='K'&&!this.aligned)return 'offset'
  const aim=key==='Q'&&!recover?this.spirit:this.bottle
  const dx=aim.x-h.at.x,dz=h.at.z-aim.z
  if(Math.hypot(dx,dz)<1.65)return 'close'
  const turn=Math.atan2(dx,dz)-h.yaw,err=Math.atan2(Math.sin(turn),Math.cos(turn))
  if(Math.abs(err)>.30)return err>0?'right':'left'
  this.sight.copy(h.at);this.sight.y+=1.34
  if(!this.clear(this.sight,aim)||!this.clear(h.sleeve,recover?this.bottle:this.head))return 'blocked'
  if(h.inFrame&&(!h.inFrame(aim)||(!recover&&!h.inFrame(this.head))))return 'screen'
  return null
 }
 q(h:VialHand){
  if(this.reason(h,'Q'))return false
  if(this.recallable){
   this.state('returning');this.events.push('recall');return true
  }
  this.start.copy(h.sleeve);this.bottle.copy(this.start);this.orient(0)
  this.state('rising');this.events.push('release');return true
 }
 point(h:VialHand){
  if(this.reason(h,'K'))return false
  this.state('turning');this.events.push('point');return true
 }
 private orient(angle:number){
  this.angle=angle
  this.axis.set(-Math.sin(angle),Math.cos(angle),0)
  this.mouth.copy(this.bottle).addScaledVector(this.axis,Vial.neck)
 }
 private send(dt:number){
  // Emit from the real inverted mouth, along its axis. The marker does not
  // start moving until the swept front (not a time threshold) intersects it.
  if(this.angle!==Math.PI||this.axis.y>-.9999){this.stop('offset');return}
  const a=this.front,b=this.next.copy(a).addScaledVector(this.axis,dt*1.98)
  this.line.set(a,b).closestPointToPoint(this.spirit,true,this.near)
  const hit=this.near.distanceTo(this.spirit)<=this.radius
  if(hit){
   const dy=this.spirit.y-this.mouth.y
   const radial2=(this.spirit.x-this.mouth.x)**2+(this.spirit.z-this.mouth.z)**2
   const first=dy+Math.sqrt(Math.max(0,this.radius**2-radial2))
   if(first>=0||first>this.front.y-this.mouth.y+eps){this.stop('miss');return}
   b.copy(this.mouth);b.y+=first
  }
  if(!this.clear(a,b)){this.stop('blocked');return}
  a.copy(b)
  if(hit){
   this.touch.copy(a);this.from.copy(this.spirit);this.state('lifting');this.events.push('touch')
  }else if(a.distanceTo(this.mouth)>Vial.above+.08)this.stop('miss')
 }
 private lift(dt:number){
  // The pull is a swept, accelerating rise. The aperture is tested separately
  // from the object's path; a displaced mouth or obstructed route cannot score.
  if(this.angle!==Math.PI||this.axis.y>-.9999){this.stop('offset');return}
  const a=this.spirit,b=this.next.copy(a)
  b.y+=dt*(.55+.73*Math.min(this.age,1.32))
  const u=Math.min(1,Math.max(0,(b.y-this.from.y)/(Vial.above-Vial.neck)))
  const old=Math.min(1,Math.max(0,(a.y-this.from.y)/(Vial.above-Vial.neck)))
  const drift=Math.sin(Math.PI*u)**2,prior=Math.sin(Math.PI*old)**2
  b.x+=.165*(drift-prior);b.z+=.082*(drift*Math.sin(2*Math.PI*u)-prior*Math.sin(2*Math.PI*old))
  const r=Vial.radius+(Vial.small-Vial.radius)*smooth((u-.27)/.65)
  if(!this.clear(a,b)){this.stop('blocked');return}
  const test=enterBore(this.mouth,a,b,this.radius,r)
  if(test==='miss'||this.age>3){this.stop('lip');return}
  a.copy(b);this.radius=r;this.front.copy(a);this.front.y=Math.min(this.mouth.y,a.y+r)
  if(test==='inside'){
   this.seated=this.bottle.y-a.y
   this.state('inside');this.events.push('enter')
  }
 }
 private step(dt:number,h:VialHand){
  this.age+=dt
  if(this.free){
   this.spirit.copy(this.home);this.spirit.x+=.51*Math.sin(this.age*1.67)
   this.spirit.y+=.14*Math.sin(this.age*2.82);return
  }
  if(!this.bound){this.stop('spent');return}
  if(this.phase==='bound')return
  const why=this.capable(h);if(why){this.stop(why);return}
  if(!finite(this.spirit)||!finite(this.bottle)||!finite(this.mouth)||!finite(this.front)){this.stop('miss');return}
  if(this.showMist&&this.next.copy(this.bottle).addScaledVector(this.axis,Vial.neck).distanceTo(this.mouth)>.0001){this.stop('offset');return}
  switch(this.phase){
   case 'rising':{
    const s=Math.min(1,this.age/1.07)
    this.next.lerpVectors(this.start,this.head,1-(1-s)**2);this.next.y+=.48*Math.sin(Math.PI*s)
    if(!this.clear(this.bottle,this.next)){this.stop('blocked');return}
    this.bottle.copy(this.next);this.orient(.39*Math.sin(Math.PI*s)*(1-s))
    if(s===1){
     if(!this.aligned){this.stop('offset');return}
     this.state('overhead');this.events.push('above')
    }
    break
   }
   case 'overhead':if(!this.aligned)this.stop('offset');break
   case 'turning':{
    if(!this.aboveSpirit()){this.stop('offset');return}
    if(!this.clear(this.bottle,this.spirit)){this.stop('blocked');return}
    const s=smooth((this.age-.18)/.73)
    this.orient(Math.PI*s)
    if(s===1){
     this.front.copy(this.mouth);this.state('stream');this.events.push('inverted')
    }
    break
   }
   case 'stream':this.send(dt);break
   case 'lifting':this.lift(dt);break
   case 'inside':{
    // Keep the hidden marker inside the moving, rotating glass, not on a
    // previous world-space mouth. Only use this binding AFTER full entry.
    const settle=smooth(this.age/.34)
    this.orient(Math.PI*(1-smooth((this.age-.21)/.69)))
    this.spirit.copy(this.bottle).addScaledVector(this.axis,this.seated*(1-settle)-.075*settle)
    break
   }
   case 'returning':{
    const dist=this.bottle.distanceTo(h.sleeve),walk=dt*6.8
    this.next.lerpVectors(this.bottle,h.sleeve,dist>eps?Math.min(1,walk/dist):1)
    if(!this.clear(this.bottle,this.next)){this.stop('blocked');return}
    this.bottle.copy(this.next);this.orient(0)
    this.spirit.copy(this.bottle).addScaledVector(this.axis,-.075)
    if(this.bottle.distanceTo(h.sleeve)<.018){this.state('returned');this.events.push('sleeve')}
    else if(this.age>3)this.stop('far')
    break
   }
  }
 }
 tick(dt:number,h:VialHand){
  if(!this.active||!Number.isFinite(dt)||dt<=0)return
  let left=Math.min(dt,.15)
  while(left>eps&&this.active){
   const step=Math.min(left,1/120)
   this.step(step,h);left-=step
  }
 }
}
