import * as T from 'three';
import type {Player} from '../types';
import type {WardInterior} from '../world/harbor/WardInterior';
import type {MorningWalk} from './WardMorningVisitRules';
import {PLAYER_RADIUS,PLAYER_HEIGHT} from '../engine/BodyContact';

type Ground=Pick<WardInterior,'markers'|'ground'|'surface'|'colliders'>;
const V=()=>new T.Vector3();

/** Southbound walk toward the actual west moon gate. The only progress
 * value is southward displacement on valid ground; crossing a nearest-span
 * corner never generates artificial metres, and it can be retraced. */
export class WardMorningGardenRoute{
 readonly end:T.Vector3;
 readonly nodes:readonly T.Vector3[];
 readonly length:number;
 readonly pair:readonly [T.Vector3,T.Vector3];
 private readonly tmp=V();
 constructor(private readonly court:Ground,readonly begin:T.Vector3){
  const {moss,arch,shade}=court.markers;
  this.end=shade.clone();
  this.nodes=[begin.clone(),moss.clone(),arch.clone(),shade.clone()];
  if(this.nodes.some((p,i)=>i>0&&p.z<=this.nodes[i-1].z))throw new RangeError('Invalid south-facing garden route');
  this.length=this.end.z-begin.z;
  this.pair=[shade.clone().add(new T.Vector3(-.84,0,1.95)),shade.clone().add(new T.Vector3(.27,0,2.02))];
 }
 onAxis(s:number,out=V()){
  const z=this.begin.z+T.MathUtils.clamp(s,0,this.length);
  const i=this.nodes.findIndex(n=>n.z>=z);
  if(i<=0)return out.copy(this.nodes[i<0?this.nodes.length-1:0]);
  const a=this.nodes[i-1],b=this.nodes[i];
  out.copy(a).lerp(b,(z-a.z)/(b.z-a.z));return out;
 }
 standAt(s:number,out=V(),side=0){
  this.onAxis(s,out);
  if(side!==0){
   this.tmp.copy(out).add(new T.Vector3(side,0,0));
   if(this.clear(this.tmp))out.copy(this.tmp);
  }
  out.y=this.court.ground(out.x,out.z,this.end.y+.14);
  return out;
 }
 companion(s:number,out=V()){
  // A quiet half-step left from the main walk. Narrow gates keep companions
  // on axis and a little ahead instead of forcing a shoulder through stone.
  const side=-.86*T.MathUtils.smoothstep(s,2.60,4.45)*T.MathUtils.smoothstep(Math.abs(this.court.markers.arch.z-(this.begin.z+s)),.94,2.94);
  return this.standAt(s,out,side);
 }
 clear(p:T.Vector3){
  if(this.court.surface(p.x,p.z)==='water')return false;
  for(const {box:b} of this.court.colliders){
   if(b.max.y<=p.y+.20||b.min.y>=p.y+PLAYER_HEIGHT)continue;
   if(Math.max(b.min.x-p.x,p.x-b.max.x,b.min.z-p.z,p.z-b.max.z)<PLAYER_RADIUS)return false;
  }
  return true;
 }
 sample(p:Pick<Player,'position'|'mode'|'velocity'>,guard:T.Vector3):MorningWalk{
  const {x,y,z}=p.position,along=T.MathUtils.clamp(z-this.begin.z,0,this.length);
  const q=this.onAxis(along);
  const grounded=p.mode==='ground'&&Math.abs(y-this.end.y)<.17
   &&Math.abs(this.court.ground(x,z,y+.14)-y)<.13;
  const onPath=grounded&&this.court.surface(x,z)!=='water'&&Math.hypot(x-q.x,z-q.z)<=1.38;
  const near=grounded&&p.position.distanceToSquared(this.end)<.52**2&&p.velocity.lengthSq()<.36;
  return {route:'garden',x,z,along,near,onPath,grounded,companionNear:p.position.distanceToSquared(guard)<2.48**2};
 }
}
