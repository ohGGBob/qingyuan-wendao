import type {Vector3} from 'three';
import type {Player} from '../types';

export const PLAYER_RADIUS=.35,PLAYER_HEIGHT=1.73;
// A blink must end inside the same playable square as the next physics step.
export const playableEdge=(worldEdge=800)=>worldEdge-7;
export interface BodyObstacle {
  readonly alive:boolean;
  readonly kind:string;
  readonly radius:number;
  readonly height:number;
  readonly position:Vector3;
}

/**
 * Separate two upright bodies at the end of the moving party's substep.
 * The runner slides around a standing guard; a moving guard can't displace
 * the runner through a wall. No impulse is applied to the other party.
 * Vertical motion, active dodges, attacks and immunity clocks stay intact.
 * before is the runner's pre-step centre; omit for a guard's own step.
 */
export function constrainBodies(p:Player,b:BodyObstacle,before?:Vector3){
  if(b.kind!=='melee'||!b.alive||p.health<=0)return false;
  const a=p.position,e=b.position,r=PLAYER_RADIUS+b.radius;
  const x=a.x-e.x,z=a.z-e.z,d2=x*x+z*z;
  if(d2>=r*r||a.y>=e.y+b.height||a.y+PLAYER_HEIGHT<=e.y)return false;

  // At coincident centres (e.g. restored positions) prefer the entrance
  // side. Physics substeps are <=1/90 s, much shorter than a body radius.
  let nx=x,nz=z;
  if(d2<1e-12){
    nx=before?before.x-e.x:0;nz=before?before.z-e.z:0;
    if(nx*nx+nz*nz<1e-12){nx=-Math.sin(p.yaw);nz=Math.cos(p.yaw)}
  }
  const d=Math.hypot(nx,nz);nx/=d;nz/=d;
  if(before){
    a.x=e.x+r*nx;a.z=e.z+r*nz;
    const v=p.velocity,inward=Math.min(0,nx*v.x+nz*v.z);
    v.x-=nx*inward;v.z-=nz*inward;
  }else{
    e.x=a.x-r*nx;e.z=a.z-r*nz;
  }
  return true;
}
