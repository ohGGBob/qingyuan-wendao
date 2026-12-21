import {Vector3} from 'three'
import type {MoWard} from '../world/harbor/MoWard'
import {safeFooting} from './CanonReturn'
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
type HandOff={entry:Vector3;aim:number;streetCorner:Vector3;innApproach:Vector3;}
/** Compute an exterior landing only after a genuine outward crossing from
 * the estate. The street's gate remains its own architecture: arriving on its
 * road side is not the side-wall/attic entrance, nor does it reroute a visit
 * directly into an inn room. Candidate points are adaptation and real floors. */
export function wardStreetLanding(ward:MoWard,receipt:{walkedMainGate?:true}):HandOff|null{
 if(receipt.walkedMainGate!==true)return null;
 const f={ground:ward.ground,colliders:ward.colliders,worldEdge:ward.worldEdge,ward};
 const {gate,forecourt,crossing,backLane}=ward.markers;
 const along=V().subVectors(forecourt,gate).setY(0).normalize();
 const cross=V(-along.z,0,along.x);
 const label=V();let entry:Vector3|null=null,innApproach:Vector3|null=null;
 const check=(x:number,z:number,from:number)=>{
  if(ward.surface(x,z)!=='stone')return null;
  const y=ward.ground(x,z,from);
  if(!Number.isFinite(y)||Math.abs(y-forecourt.y)>1.2)return null;
  return safeFooting(f,[x,y,z]);
 };
 for(const d of [2.75,3.34,4.05,4.82,5.8,6.6]){
  for(const side of [0,-.91,.91,-1.35,1.35]){
   label.copy(gate).addScaledVector(along,d).addScaledVector(cross,side);
   const p=check(label.x,label.z,gate.y+.24);
   if(!p||p.distanceTo(backLane)<13||ward.guardSlots.some(g=>g.distanceToSquared(p)<.78**2))continue;
   entry=p;break;
  }
  if(entry)break;
 }
 if(!entry)return null;
 for(const [dx,dz] of [[1.9,-.72],[-1.9,-.72],[2.12,1.4],[-2.12,1.4],[1.56,2.4]]){
  const p=check(crossing.x+dx,crossing.z+dz,crossing.y+.23);
  if(p){innApproach=p;break;}
 }
 if(!innApproach)return null;
 const streetCorner=check(forecourt.x,forecourt.z,forecourt.y+.23);
 if(!streetCorner)return null;
 const delta=V().subVectors(streetCorner,entry);
 return {entry,aim:Math.atan2(delta.x,-delta.z),streetCorner,innApproach};
}
