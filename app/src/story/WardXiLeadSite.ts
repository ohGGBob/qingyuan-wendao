import {Box3,Vector3 as V} from 'three'
import type {Collider,Player} from '../types'
import {stillAt} from './WardXiRules'

// The horse stands a little off the walking line from the front steps.
// Derive all positions from the surveyed forecourt, including its local Y.
export function setHorsePlace(corner:V,...groups:Collider[][]){
 const body=corner.clone().add(new V(2.38,0,0))
 const mark=body.clone().add(new V(-.142,0,-.838))
 // Let the end hang clear of the saddle. The avatar's curled fingertips
 // extend past the palm centre during the last part of the reach.
 const rest=body.clone().add(new V(-.34,1.365,-.427))
 const boxes:Collider[]=[
  {box:new Box3(new V(-.68,0,-.34),new V(.83,1.52,.34)).translate(body)},
  {box:new Box3(new V(-1.29,.86,-.18),new V(-.54,1.94,.18)).translate(body)},
 ]
 for(const g of new Set(groups))g.push(...boxes)
 return {body,mark,rest,boxes}
}
export type HorsePlace=ReturnType<typeof setHorsePlace>

type Foot=Pick<Player,'position'|'velocity'|'mode'|'health'>
export function atNearRein(p:Foot,place:HorsePlace){
 if(!stillAt(p,place.mark,.56))return false
 const {x,y,z}=p.position,dx=x-place.rest.x,dz=place.body.z-z
 return Math.abs(y-place.body.y)<.091&&dx>-.16&&dx<.54&&dz>.673&&dz<.977&&dx*dx+(dz-.362)**2<.646**2
}
