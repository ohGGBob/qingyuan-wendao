import {Vector3} from 'three'
/** A rehearsal model of regular 神识 and spiritual pressure (not an attack).
 * Range, button, duration are playtest values, never attributed to the novel. */
export type MentalRealm='凡人'|'炼气'|'筑基'|'结丹'|'元婴'
export type MentalDrill='core-sense'|'nascent-sense'|'nascent-pressure'
export type PressureResponse='none'|'step-back'|'press-down'|'startled'
export interface Presence {
 id:string; place:Vector3; realm:MentalRealm; concealed:boolean
 seal:'none'|'screening'; favored?:boolean
}
export interface Glimpse {id:string; sector:'左前'|'前方'|'右前'; concealed:boolean}
const senseLimit={结丹:26,元婴:43} as const
const ranks:Record<MentalRealm,number>={凡人:0,炼气:1,筑基:2,结丹:3,元婴:4}
export function senseReach(realm:MentalRealm){return realm==='结丹'||realm==='元婴'?senseLimit[realm]:0}
export function sweepSense(realm:MentalRealm,from:Vector3,yaw:number,people:readonly Presence[]):Glimpse[]{
 const reach=senseReach(realm)
 if(!reach||!Number.isFinite(yaw))return []
 const seen:Glimpse[]=[]
 for(const e of people){
  if(e.seal==='screening')continue
  const dx=e.place.x-from.x,dz=e.place.z-from.z,dy=e.place.y-from.y
  if(dx*dx+dy*dy+dz*dz>reach*reach||dx*dx+dz*dz<1e-5)continue
  const advance=dx*Math.sin(yaw)-dz*Math.cos(yaw)
  const side=dx*Math.cos(yaw)+dz*Math.sin(yaw)
  if(advance<=0||Math.abs(side)>advance*1.24)continue
  seen.push({id:e.id,sector:side>advance*.23?'右前':side<-advance*.23?'左前':'前方',concealed:e.concealed})
 }
 return seen
}
/** Ch. 680's collapse, rank difference, and selective forbearance.
 * Same-realm targets are not immobilized merely because the caster is 元婴. */
export function pressureResponse(realm:MentalRealm,dist:number,other:Presence):PressureResponse{
 if(realm!=='元婴'||!Number.isFinite(dist)||dist<0||dist>12||ranks[other.realm]>=ranks[realm])return 'none'
 if(other.favored)return dist<5?'step-back':'none'
 if(ranks[other.realm]===3)return 'startled'
 return dist<6?'press-down':'step-back'
}
export const mentalTrial=(id:string|undefined):MentalDrill|null=>id==='core-sense'||id==='nascent-sense'||id==='nascent-pressure'?id:null
