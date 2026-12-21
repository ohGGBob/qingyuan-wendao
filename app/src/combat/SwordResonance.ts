import {Vector3} from 'three'
import {daGeng,type DaGengFormation} from './DaGengFormation'
import type {Enemy} from './EnemyManager'

// A second, lazy brush shares the ink shader. It never participates in picking,
// collision, camera shake, damage or audio, even when several guards are bound.
type Ink={line(n:number,width:number,alpha:number,metal:number,at:(p:Vector3,t:number,i:number)=>void):void}
type Weave={field:DaGengFormation;edge:number;fraction:number;stage:number;at:number}
const {sin,cos,min,max,floor,PI}=Math
const tau=2*PI
const clip=(x:number)=>min(1,max(0,x))
const ease=(x:number)=>{const k=clip(x);return k*k*(3-2*k)}
const wake=.104,after=.155,interval=.009,points=15
const shadeBase=72,replyBase=76 // 72 volley, 4 split, then up to 8 counter slots

// Last ~7 metres of a real, accepted trajectory. At high refresh rates only
// the newest sample is coalesced; the contact point always replaces the tip.
class Flight {
  readonly history=Array.from({length:points},()=>new Vector3())
  readonly times=new Float64Array(points)
  head=0
  count=0
  landed=false
  get time(){return this.times[this.head]}
  private push(v:Vector3,t:number){
    this.head=(this.head+1)%points
    this.count=min(this.count+1,points)
    this.history[this.head].copy(v)
    this.times[this.head]=t
  }
  sample(from:Vector3,to:Vector3,at:number,dt:number,hit:boolean){
    if(!this.count||this.landed||this.history[this.head].distanceToSquared(from)>.0001){
      this.count=0
      this.push(from,at-dt)
    }else if(this.count>=2&&at-this.times[(this.head+points-1)%points]<interval){this.head=(this.head+points-1)%points;this.count--}
    if(this.count&&this.time===at&&this.history[this.head].equals(to)){
      this.landed=hit;return
    }
    this.push(to,at)
    this.landed=hit
  }
  paint(ink:Ink,slot:number,now:number){
    const age=now-this.time
    if(age<0||age>=(this.landed?after:.055)){this.count=0;return}
    const fade=1-ease(age/(this.landed?after:.055)),head=this.head
    while(this.count>2&&this.time-this.times[(head+points-this.count+2)%points]>=wake)this.count--
    if(this.count<2)return
    const tail=(head+points-this.count+1)%points
    const tip=this.history[head],start=this.times[tail]
    const dt=this.time-start
    if(dt<.00001||tip.distanceToSquared(this.history[tail])<.0001)return
    const offset=max(0,1-wake/dt)
    // The line is sampled along history, not backwards from the latest
    // direction: curved pursuit and contact at thin obstacles stay legible.
    let j=tail
    const k=offset+(1-offset)*ease(age/after)*.76
    const sample=(p:Vector3,t:number)=>{
      const at=start+(k+t*(1-k))*dt
      while(j!==head&&this.times[(j+1)%points]<at)j=(j+1)%points
      if(j===head){p.copy(tip);return}
      const next=(j+1)%points
      const s=clip((at-this.times[j])/max(.0000001,this.times[next]-this.times[j]))
      p.lerpVectors(this.history[j],this.history[next],s)
    }
    if(slot>=replyBase){
      // The ward counter reverses the silver and jade of the blade afterimages.
      ink.line(11,.064*fade,.68*fade,-1,sample)
      j=tail
      ink.line(11,.033*fade,.88*fade,0,sample)
      return
    }
    if(slot>=shadeBase){
      // A jade veil and its silver thread trace the same accepted centreline.
      // All split blades, real or illusory, have the same visual weight.
      ink.line(14,.087*fade,.53*fade,0,sample)
      j=tail
      ink.line(14,.023*fade,.92*fade,-1,sample)
      return
    }
    // A single ribbon on the accepted centreline. Gold remains a contact
    // accent, never an implication of a thunder charge or extra projectile.
    ink.line(12,(slot%6===3?.167:.126)*(.61+.39*fade),.91*fade,-2,sample)
    if(!this.landed)return
    // One petal per confirmed contact; opposing slots peel opposite ways.
    const a=(slot%6+.3*floor(slot/12))*PI/6+(slot%12<6?0:PI)
    const reach=(.43+.44*ease(age/.10))*(.85+.09*(slot%3))
    ink.line(6,.060*fade,.94*fade,slot%3===0?1:0,(p,t)=>{
      const r=reach*t,angle=a+.32*t
      p.set(r*cos(angle),r*(sin(angle)+.12*t),r*sin(a*3)*.72).add(tip)
    })
  }
}

export class SwordResonance {
  private readonly weave=new Map<Enemy,Weave>()
  private readonly origin=new Vector3()
  private readonly flights=new Map<number,Flight>()
  private last=-100
  get active(){return this.weave.size>0||this.flights.size>0}
  touch(target:Enemy,field:DaGengFormation,edge:number,fraction:number,stage:number,now:number){
    if(this.weave.size>=8&&!this.weave.has(target))return
    this.weave.set(target,{field,edge,fraction,stage,at:now})
  }
  follow(target:Enemy,edge:number,fraction:number){
    // Only the binding tracks live contact. Historical glints and the
    // final shears belong to the actual point of impact, not to a body.
    const knot=this.weave.get(target)
    if(knot&&knot.stage<3){knot.edge=edge;knot.fraction=fraction}
  }
  released(target:Enemy){
    // A third-cut imprint is fixed to the impact, never dragged by a retreating
    // target. The gold bindings themselves must disappear on loss of contact.
    if(this.weave.get(target)?.stage!==3)this.weave.delete(target)
  }
  clearWeave(){this.weave.clear()}
  reply(slot:number,from:Vector3,to:Vector3,now:number,dt:number,hit=false){
    this.trace(replyBase+slot,from,to,now,dt,hit)
  }
  shade(slot:number,from:Vector3,to:Vector3,now:number,dt:number,hit=false){
    this.trace(shadeBase+slot,from,to,now,dt,hit)
  }
  trace(slot:number,from:Vector3,to:Vector3,now:number,dt:number,hit=false){
    if(!this.flights.has(slot))this.flights.set(slot,new Flight())
    this.flights.get(slot)!.sample(from,to,now,dt,hit)
    this.last=now
  }
  paint(ink:Ink,now:number){
    if(now-this.last>after||now<this.last)this.flights.clear()
    for(const [slot,flight] of this.flights){
      flight.paint(ink,slot,now)
      if(!flight.count)this.flights.delete(slot)
    }
    for(const [target,pin] of this.weave){
      const {field,edge,fraction,stage,at}=pin,age=now-at
      if(!field.visible(edge)||age<0||age>=(stage===3?.38:daGeng.interval+.05)){
        this.weave.delete(target);continue
      }
      const link=field.thread[edge],a=field.blades[link.from].place,b=field.blades[link.to].place
      const o=this.origin.lerpVectors(a,b,fraction)
      const closing=stage===3,fold=ease(age/(closing?.12:.30))
      const fade=closing?1-ease((age-.13)/.25):.74+.26*(1-ease(age/.22))
      const radius=clip(target.radius*.56)*.51+.78
      // The two narrow pulses travel ON this finite segment only, first
      // inward, then away from the actual closure. Nothing spans a gap.
      for(let side=-1;side<=1;side+=2){
        const span=min(side<0?fraction:1-fraction,(stage===1?2.1:3.3)/a.distanceTo(b))
        if(span<.005)continue
        const h=closing?fold:1-fold
        ink.line(9,.102*fade,fade,1,(p,t)=>
          p.lerpVectors(a,b,fraction+side*span*(h*.56+t*.44)))
      }
      // First touch draws one swept arc. The second opposes and tightens
      // it. Only a confirmed third cut releases the shears and ember tips.
      if(!closing){
        const size=radius*(stage===1?1.18:1.02)*(.78+.32*(1-fold))
        const phase=Math.atan2(b.z-a.z,b.x-a.x)
        for(let j=0;j<stage;j++){
          const s=j===0?1:-1
          ink.line(24,stage===1?.073:.105,fade,1,(p,t)=>{
            const angle=phase+j*PI+(fold*.88+t*(1.17+.48*fold))*PI
            const y=(t-.47)*1.24*s+.14*sin(2*angle)
            p.set(size*cos(angle),y,size*sin(angle)).add(o)
          })
        }
      }else{
        for(let j=0;j<6;j++){
          const tilt=tau*j/6+edge*.39
          const length=radius*(.64+.92*ease(age/.23)),rise=(j%2?1:-1)*(.84+.59*fold)
          ink.line(13,.119*fade,.98*fade,1,(p,t)=>{
            const r=length*(.08+.92*t),a=tilt+.39*t*t
            p.set(r*cos(a),rise*(t*.83+t*t*.52),r*sin(a)).add(o)
          })
        }
      }
    }
  }
  clear(){this.clearWeave();this.flights.clear();this.last=-100}
}
