import {Box3,Vector3 as V} from 'three'
import {safeFooting} from './CanonReturn'
import type {MoWard} from '../world/harbor/MoWard'
export type InnParcel={threshold:V;approach:V;vestibule:V;yaw:number;lane:V[]}
const shape=new Box3(),lo=new V(),hi=new V();
export function innApproachLane(ward:MoWard,start:V,end:V,avoid?:Box3){
 const f={ground:ward.ground,colliders:ward.colliders,worldEdge:ward.worldEdge,ward};
 const h=.88,max=39,nodes=new Map<string,{p:V;parent:string|null}>(),search:string[]=[];
 const point=(x:number,z:number)=>{
  const occupied=avoid&&x>avoid.min.x-.35&&x<avoid.max.x+.35&&z>avoid.min.z-.35&&z<avoid.max.z+.35;
  if(occupied||ward.surface(x,z)!=='stone')return null;
  const y=ward.ground(x,z,start.y+.26),p=safeFooting(f,[x,y,z]);
  return p&&!ward.recover(p.clone())?p:null;
 };
 const initial=point(start.x,start.z);if(!initial)return null;
 nodes.set('0,0',{p:initial,parent:null});search.push('0,0');
 for(let i=0;i<search.length&&i<3900;i++){
  const k=search[i],at=nodes.get(k)!;
  if(at.p.distanceTo(end)<h*1.08){
   const a=at.p.clone().lerp(end,.5);
   if(point(a.x,a.z)&&point(end.x,end.z)){
    const line=[end.clone()];
    for(let n:string|null=k;n;n=nodes.get(n)!.parent)line.push(nodes.get(n)!.p.clone());
    return line.reverse();
   }
  }
  const [u,v]=k.split(',').map(Number);
  for(const [du,dv] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const a=u+du,b=v+dv;if(Math.abs(a)>max||Math.abs(b)>max)continue;
   const id=a+','+b;if(nodes.has(id))continue;
   const p=point(start.x+a*h,start.z+b*h);
   if(!p||Math.abs(p.y-at.p.y)>.21)continue;
   const between=p.clone().lerp(at.p,.5);
   if(!point(between.x,between.z))continue;
   nodes.set(id,{p,parent:k});search.push(id);
  }
 }
 return null;
}
/** Fit a real small annex in the market-side exterior, away from the existing
 * restaurant. Ground and collision checks decide which labelled opening is
 * actually possible. A fictional scene layout, not a claim about the book. */
export function findWardInnParcel(ward:MoWard):InnParcel|null{
 const f={ground:ward.ground,colliders:ward.colliders,worldEdge:ward.worldEdge,ward};
 const x0=ward.markers.crossing.x,z0=ward.markers.crossing.z,a=ward.markers.tavern;
 const points:number[][]=[];
 for(const [x,z] of [[5.68,13.855],[6,-7.5],[8,-6.2],[10,-7.5],[12,-7.8],[15,-9.3],[16,-7.0],[-8,-7.4],[-12,-7.1],[-16,-7.6],[7,-4],[9,-2],[-8,-2],[4,-5],[3,-10.5],[2,-13]])points.push([x0+x,z0+z]);
 for(let z=z0-8;z<=z0+6;z+=1.15)for(let x=x0-18;x<x0+19;x+=1.37)if(Math.abs(x-x0)>4)points.push([x,z]);
 for(const [x,z] of points){
  if(Math.hypot(x-a.x,z-a.z)<8.0||ward.surface(x,z)!=='stone')continue;
  const y=ward.ground(x,z,ward.markers.crossing.y+.48),door=new V(x,y,z);
  if(!safeFooting(f,door.toArray()))continue;
  for(const yaw of [-Math.PI/2,Math.PI/2,Math.PI,0]){
   const outer=new V(Math.sin(yaw),0,Math.cos(yaw)),side=new V(outer.z,0,-outer.x);
   const center=door.clone().addScaledVector(outer,-3.38);
   const dx=Math.abs(outer.x)*3.64+Math.abs(side.x)*3.29,dz=Math.abs(outer.z)*3.64+Math.abs(side.z)*3.29;
   shape.set(lo.set(center.x-dx,y+.21,center.z-dz),hi.set(center.x+dx,y+3.95,center.z+dz));
   if(ward.colliders.some(o=>o.box.intersectsBox(shape)))continue;
   let bad=false;
   for(const [ox,oz] of [[0,-6.85],[-2.8,-6.8],[2.8,-6.8],[-2.8,-.19],[2.8,-.19],[0,.30],[0,1.7],[0,2.65]]){
    const p=door.clone().addScaledVector(outer,oz).addScaledVector(side,ox);
    if(ward.recover(p.clone())||ward.surface(p.x,p.z)!=='stone'){bad=true;break;}
    if(Math.abs(ward.ground(p.x,p.z,y+.25)-y)>.17){bad=true;break;}
   }
   if(bad)continue;
   const approach=door.clone().addScaledVector(outer,1.47);
   const vestibule=door.clone().addScaledVector(outer,-.68);
   if(!safeFooting(f,approach.toArray())||!safeFooting(f,vestibule.toArray()))continue;
   const lane=innApproachLane(ward,ward.markers.crossing,approach,shape);
   if(lane)return {threshold:door,approach,vestibule,yaw,lane};
  }
 }
 return null;
}

