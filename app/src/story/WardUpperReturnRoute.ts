import {MathUtils,Vector3 as V} from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import {PLAYER_HEIGHT,PLAYER_RADIUS} from '../engine/BodyContact';
import type {MorningWalk} from './WardMorningVisitRules';

type Court=Pick<WardInterior,'markers'|'ground'|'surface'|'colliders'>;
type Point=Pick<V,'x'|'z'>;
export type UpperWalk=MorningWalk & {readonly route:'upper';readonly index:number};
const flat=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const project=(origin:Point,p:Point)=>Math.SQRT1_2*((p.x-origin.x)-(p.z-origin.z));

/**
 * A short return via the moon gate and the two stair flights. All marks are
 * in world space. This describes one accompanied route; it does not fence
 * the world or count a different floor as walking with the companion.
 *
 * All segments move east or north or both. Progress is a projection onto
 * (1, -1) / sqrt(2), clamped once, not the length at a nearest segment.
 * Thus |ds| <= hypot(dx,dz), even across corners and on the stairs. Switching
 * segments never creates credit; changing only y earns none. The station
 * axis is deliberately conservative; metres is the actual planar walk.
 */
export class WardUpperReturnRoute {
  readonly begin:V;
  readonly end:V;
  readonly visitor:V;
  readonly nodes:readonly V[];
  readonly stations:readonly number[];
  readonly length:number;
  readonly metres:number;
  readonly stairIndex:number;
  readonly landingIndex:number;
  readonly topIndex:number;
  readonly visitorIndex:number;
  private readonly lag:number;
  constructor(private readonly court:Court){
    const m=court.markers;
    this.begin=m.shade.clone();
    this.end=m.listen.clone();
    this.visitor=this.end.clone().add(new V(-.96,0,.8));
    const west=(dx:number,dz:number)=>this.begin.clone().add(new V(dx,0,dz));
    // Bend before the guest room façade. Stay south of the upper post until
    // the final turn to the same closed door used on the earlier visit.
    this.nodes=[
      this.begin,m.arch.clone(),m.moss.clone(),west(0,-13.03),west(.56,-13.59),
      west(1.83,-13.63),m.stairFoot.clone().add(new V(0,0,.95)),
      m.stairFoot.clone(),m.landing.clone(),m.stairTop.clone(),m.balcony.clone(),
      this.visitor,this.end
    ];
    this.stairIndex=7;this.landingIndex=8;this.topIndex=9;
    this.visitorIndex=this.nodes.length-2;
    this.stations=this.nodes.map(v=>project(this.begin,v));
    this.length=this.stations[this.stations.length-1];
    this.lag=this.length-this.stations[this.visitorIndex];
    this.metres=this.nodes.reduce((s,b,i)=>{
      if(!i)return 0;
      const a=this.nodes[i-1];
      if(!Number.isFinite(a.x+a.y+a.z+b.x+b.y+b.z)||b.x<a.x-1e-8||b.z>a.z+1e-8||
         this.stations[i]-this.stations[i-1]<1e-3)throw new RangeError('Non-monotonic west stair route');
      return s+flat(a,b);
    },0);
  }
  along(point:Point){
    const s=project(this.begin,point);
    return Number.isFinite(s)?MathUtils.clamp(s,0,this.length):0;
  }
  /** Outgoing segment at a joint. The terminal door uses the final segment. */
  indexAt(s:number){
    let i=0;
    while(i+2<this.nodes.length&&s>=this.stations[i+1])i++;
    return i;
  }
  /** Do not interpolate stair height or trust an actor's y as the floor
   * selector. Sample the actual reference tread at this z; the foot must
   * independently have support on its own x at that same height. */
  private expected(z:number){
    const m=this.court.markers;
    if(z>=m.stairFoot.z)return this.begin.y;
    if(z<=m.stairTop.z)return this.end.y;
    return this.court.ground(m.stairFoot.x,z,this.end.y+.055);
  }
  /** Station, not accumulated arc length. Output is a target, never a move. */
  standAt(s:number,out=new V()){
    const u=Number.isFinite(s)?MathUtils.clamp(s,0,this.length):0;
    const i=this.indexAt(u),a=this.stations[i],b=this.stations[i+1];
    out.lerpVectors(this.nodes[i],this.nodes[i+1],(u-a)/(b-a));
    out.y=this.expected(out.z);
    return out;
  }
  /** Input is the player's projected station. Begin at the former garden
   * pose, fall in behind at the gate and finish clear of the upper post. */
  companion(s:number,out=new V()){
    const u=Number.isFinite(s)?MathUtils.clamp(s,0,this.length):0;
    this.standAt(u-this.lag,out);
    const aside=1-MathUtils.smoothstep(u,.74,2.10);
    out.x-=.86*aside;out.z-=.13*aside;
    return out;
  }
  /** The corridor and real geometry must agree. A neighbouring 19.5 cm
   * step may graze a foot radius but cannot contain the centre of the foot. */
  clear(p:V){
    if(!Number.isFinite(p.x+p.y+p.z))return false;
    const y=this.expected(p.z);
    if(!Number.isFinite(y)||Math.abs(p.y-y)>.07||this.court.surface(p.x,p.z)==='water')return false;
    const support=this.court.ground(p.x,p.z,y+.07);
    if(!Number.isFinite(support)||Math.abs(support-y)>.035)return false;
    for(const {box:b} of this.court.colliders){
      if(b.max.y<=y+.04||b.min.y>=y+PLAYER_HEIGHT)continue;
      const edge=Math.max(b.min.x-p.x,p.x-b.max.x,b.min.z-p.z,p.z-b.max.z);
      if(edge>0&&b.max.y<=y+.20)continue;
      if(edge<PLAYER_RADIUS)return false;
    }
    return true;
  }
  /** Nearest-point distance is used only for membership, NOT progress. */
  private inLane(p:Point){
    for(let i=1;i<this.nodes.length;i++){
      const a=this.nodes[i-1],b=this.nodes[i];
      const dx=b.x-a.x,dz=b.z-a.z,x=p.x-a.x,z=p.z-a.z;
      const t=MathUtils.clamp((x*dx+z*dz)/(dx*dx+dz*dz),0,1);
      if(Math.hypot(x-t*dx,z-t*dz)<=1.10)return true;
    }
    return false;
  }
  sample(p:Pick<Player,'position'|'mode'|'velocity'>,guard:V|null|undefined):UpperWalk{
    const at=p.position,{x,z}=at,along=this.along(at),index=this.indexAt(along);
    const grounded=p.mode==='ground'&&this.clear(at);
    const onPath=grounded&&this.inLane(at);
    const near=onPath&&at.distanceToSquared(this.end)<.43**2&&p.velocity.lengthSq()<.36;
    const companionNear=!!guard&&at.distanceToSquared(guard)<2.48**2&&this.clear(guard)&&this.inLane(guard);
    return {route:'upper',index,x,z,along,grounded,onPath,near,companionNear};
  }
}
