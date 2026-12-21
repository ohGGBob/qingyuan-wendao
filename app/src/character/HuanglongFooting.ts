import {MathUtils} from 'three'
import type {makeSupportingRole} from '../story/NascentWitnesses'
type Actor=ReturnType<typeof makeSupportingRole>

/** The hall inlay is 31 mm above the tile. Lift one boot on the inner
 * mark, both at the sill. Take up slack underneath the robe and keep the
 * hem just clear of the moving boots, never shifting the actor or arms. */
export class HallFooting{
  private readonly marks:{point:{y:number};before:number;after:number}[]=[]
  reset(){
    for(const m of this.marks)if(m.point.y===m.after)m.point.y=m.before
    this.marks.length=0
  }
  private shift(point:{y:number},lift:number){
    if(!lift)return
    const before=point.y,after=before+lift
    this.marks.push({point,before,after})
    point.y=after
  }
  fit(actor:Actor,depart:number,landed:boolean){
    this.reset()
    if(landed)return
    const sill=MathUtils.smootherstep(depart,.74,.95)
    const inner=1-MathUtils.smootherstep(depart,.015,.155)
    for(const {side,hip} of actor.legs){
      this.shift(hip.position,(side<0?.0288:.0306)*sill+(side<0?.027:0)*inner)
    }
    const gather=(.0306*sill+.027*inner)/.71
    this.shift(actor.skirt.scale,-gather)
    this.shift(actor.skirt.position,.84*gather)
  }
}
