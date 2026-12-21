import type { CombatProfile } from './CombatProfile'
export const thunderRest = Object.freeze({settle:4, recharge:6})
export type ThunderRecovery = Readonly<{capacity:number;charges:number;resting:boolean;seconds:number;progress:number}>
/** In Ch.444 the depleted swords need a period of rest. The real-time
 * timings and capacities below belong only to the opted-in rehearsal. */
export class ThunderGear {
  private stock=0
  private capacity=0
  private rests=false
  private calm=0
  private accumulated=0
  private resting=false
  configure(profile:CombatProfile,recovery=false){
    this.rests=recovery&&(profile==='core'||profile==='nascent')
    this.capacity=this.rests?(profile==='nascent'?8:6):profile==='core'||profile==='nascent'?4:0
    this.stock=this.capacity
    this.calm=this.accumulated=0
    this.resting=false
  }
  get charges(){return this.stock}
  get equipped(){return this.capacity>0}
  get recovery():ThunderRecovery|undefined{
    if(!this.rests)return
    const seconds=this.stock===this.capacity?0:thunderRest.settle-this.calm+thunderRest.recharge-this.accumulated
    return {capacity:this.capacity,charges:this.stock,resting:this.resting,seconds,progress:this.accumulated/thunderRest.recharge}
  }
  spend(){
    if(!this.equipped||this.stock<=0)return false
    this.stock--
    this.calm=0
    this.resting=false
    return true
  }
  advance(dt:number,quiet:boolean){
    if(!this.rests||!Number.isFinite(dt)||dt<=0)return 0
    this.resting=quiet&&this.stock<this.capacity
    if(!this.resting){this.calm=0;return 0}
    const settle=Math.min(dt,Math.max(0,thunderRest.settle-this.calm))
    this.calm+=settle
    this.accumulated+=dt-settle
    const gained=Math.min(this.capacity-this.stock,Math.floor((this.accumulated+1e-9)/thunderRest.recharge))
    this.stock+=gained
    this.accumulated=this.stock===this.capacity?0:Math.max(0,this.accumulated-gained*thunderRest.recharge)
    if(this.stock===this.capacity)this.resting=false
    return gained
  }
}
