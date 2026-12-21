import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';

type WalkSurface=Pick<WardInterior,'ground'|'markers'|'surface'>;
export type EscortLaneId='approach'|'follow';
export type EscortFoot={x:number;z:number;grounded:boolean;onPath:boolean;along:number};

class DryLane {
 readonly length:number;
 private spans:{a:T.Vector3;dx:number;dz:number;len:number;from:number}[]=[];
 constructor(readonly points:readonly T.Vector3[],readonly halfWidth:number){
  let total=0;
  for(let i=0;i+1<points.length;i++){
   const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(!Number.isFinite(len)||len<.001)throw new RangeError('Invalid escort path');
   this.spans.push({a,dx,dz,len,from:total});total+=len;
  }
  this.length=total;
 }
 project(x:number,z:number){
  let along=0,distanceSq=Infinity;
  for(const {a,dx,dz,len,from} of this.spans){
   const u=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(len*len),0,1);
   const q=(x-a.x-dx*u)**2+(z-a.z-dz*u)**2;
   if(q<distanceSq){along=from+u*len;distanceSq=q;}
  }
  return {along,distance:Math.sqrt(distanceSq)};
 }
 at(metres:number,result=new T.Vector3(),side=0){
  metres=T.MathUtils.clamp(metres,0,this.length);
  const span=this.spans.find(s=>s.from+s.len>=metres)??this.spans.at(-1)!;
  const u=(metres-span.from)/span.len;
  return result.copy(span.a).add(new T.Vector3(span.dx*u+side*span.dz/span.len,0,span.dz*u-side*span.dx/span.len));
 }
}

/** The night tower staircase and west path are reused as travel space, not
 * as another room. Path only counts dry grounded motion on its own level. */
export class WardGardenEscortRoute{
 private approach:DryLane;
 private follow:DryLane;
 readonly exit:T.Vector3;
 readonly meet:T.Vector3;
 readonly guide:T.Vector3;
 constructor(private readonly room:WalkSurface){
  const m=room.markers;
  this.approach=new DryLane([m.stairFoot.clone(),m.side.clone(),m.bend.clone()],.71);
  this.follow=new DryLane([m.bend.clone(),m.bend.clone().add(new T.Vector3(-2.17,0,1.25)),m.moss.clone()],.75);
  this.exit=this.follow.at(3.10);
  this.meet=m.bend.clone();
  this.guide=this.follow.at(.09,new T.Vector3(),1.98);
  this.guide.y=this.room.ground(this.guide.x,this.guide.z,this.meet.y+.12);
 }
 lane(k:EscortLaneId){return k==='approach'?this.approach:this.follow;}
 sample(k:EscortLaneId,p:Pick<Player,'position'|'mode'>):EscortFoot{
  const p0=p.position,{x,y,z}=p0,lane=this.lane(k);
  const {along,distance}=lane.project(x,z);
  const dry=Number.isFinite(x+y+z)&&this.room.surface(x,z)!=='water';
  const floor=dry?this.room.ground(x,z,this.meet.y+.18):NaN;
  const grounded=p.mode==='ground'&&Number.isFinite(floor)&&Math.abs(y-floor)<.12&&Math.abs(y-this.meet.y)<.17;
  return {x,z,grounded,onPath:grounded&&dry&&distance<=lane.halfWidth,along};
 }
 /** Progress uses a continuous position potential, so each increment is
  * bounded by actual travel and returning to a point returns to its value. */
 trackedSample(k:EscortLaneId,p:Pick<Player,'position'|'mode'>):EscortFoot{
  const point=this.sample(k,p);
  if(!point.onPath)return point;
  const points=this.lane(k).points,first=points[0],last=points[points.length-1];
  const start=Math.hypot(point.x-first.x,point.z-first.z);
  const end=Math.hypot(point.x-last.x,point.z-last.z);
  const width=Math.hypot(first.x-last.x,first.z-last.z);
  return {...point,along:T.MathUtils.clamp((start-end+width)*.5,0,width)};
 }
 nearMeet(p:Pick<Player,'position'|'mode'|'velocity'>){
  const foot=this.sample('approach',p);
  return foot.onPath&&p.position.distanceToSquared(this.meet)<.44**2&&p.velocity.lengthSq()<.23;
 }
 lead(metres:number,out:T.Vector3){
  this.follow.at(metres,out);
  out.y=this.room.ground(out.x,out.z,this.meet.y+.18);
  return out;
 }
}
