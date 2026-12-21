import {Vector3} from 'three'
import {type DaGengFormation,daGeng,daGengLanding} from './DaGengFormation'

export interface DaGengBladeSample {
  position:Vector3;direction:Vector3;trail:Vector3;size:number;flight:number
}
export const daGengBladeSample=():DaGengBladeSample=>({
  position:new Vector3(),direction:new Vector3(),trail:new Vector3(),size:0,flight:0
})
const sat=(n:number)=>Math.min(1,Math.max(0,n))
const ease=(n:number)=>{const t=sat(n);return t*t*(3-2*t)}
const tau=2*Math.PI

/** Sleeve -> overhead wheel -> six stationary headings; the returning axes
 * are sampled from actual occupied swords, not an attacking projectile pool. */
export class DaGengPresentation {
  private readonly crown=new Vector3()
  private readonly before=new Vector3()
  private readonly target=new Vector3()
  private readonly current=daGengBladeSample()
  private point(out:Vector3,from:Vector3,to:Vector3,t:number,height:number){
    out.lerpVectors(from,to,ease(t))
    out.y+=height*Math.sin(Math.PI*t)
    return out
  }
  blade(field:DaGengFormation,slot:number,sleeve:Vector3,caster:Vector3,yaw:number){
    const o=this.current,node=field.blades[slot]
    o.size=o.flight=0
    if(!node?.intact)return o
    const edge=node.tangent
    if(field.phase==='laying'){
      const age=field.age,start=(slot%6)*.017
      if(age<=start)return o
      const turn=slot*tau/daGeng.blades+age*3.2+yaw
      const tier=.72+.38*(slot%3)
      this.crown.set(caster.x+tier*Math.sin(turn),caster.y+2.71+(slot%3)*.15,caster.z+tier*Math.cos(turn))
      const open=daGeng.gather-.077+(slot%6)*.012
      const launch=sat((age-open)/Math.max(.07,daGengLanding(slot)-open))
      if(launch>0){
        this.point(o.position,this.crown,node.place,launch,.84)
        this.point(this.before,this.crown,node.place,Math.max(0,launch-.10),.84)
        o.direction.subVectors(o.position,this.before)
        if(o.direction.lengthSq()<1e-8)o.direction.copy(edge)
        o.direction.normalize().lerp(edge,ease((launch-.78)/.22)).normalize()
        o.trail.copy(this.before)
        o.size=.37+.08*(1-ease(launch));o.flight=1-.45*ease((launch-.83)/.17)
      }else{
        const rise=sat((age-start)/Math.max(.04,open-start))
        this.point(o.position,sleeve,this.crown,rise,.16)
        this.point(o.trail,sleeve,this.crown,Math.max(0,rise-.15),.16)
        o.direction.subVectors(o.position,o.trail)
        if(o.direction.lengthSq()<1e-8)o.direction.set(-Math.cos(turn),.10,Math.sin(turn))
        o.direction.normalize()
        o.size=.36*ease(rise*2.15);o.flight=rise
      }
      return o
    }
    if(!node.placed)return o
    if(field.phase==='armed'){
      o.position.copy(node.place);o.direction.copy(edge);o.trail.copy(node.place)
      o.size=.37*(1-ease(field.coverage/.29))
    }else if(field.phase==='recalling'){
      const wait=(slot%6)*.021,age=field.recallAge
      const t=sat((age-wait)/(daGeng.recall-wait))
      if(t<=0||t>=1)return o
      this.target.copy(sleeve)
      this.point(o.position,node.place,this.target,t,.94+(slot%3)*.3)
      this.point(o.trail,node.place,this.target,Math.max(0,t-.11),.94+(slot%3)*.3)
      o.direction.subVectors(o.position,o.trail)
      if(o.direction.lengthSq()<1e-8)o.direction.copy(edge)
      else o.direction.normalize()
      o.size=.40*ease(t/.10)*(1-.88*ease((t-.61)/.39));o.flight=(1-ease((t-.82)/.18))*.91
    }
    return o
  }
}
