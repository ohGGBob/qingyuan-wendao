import * as T from 'three';
import type {WardAudienceRoom} from '../world/harbor/WardAudienceRoom';
import type {HouseholdStep} from './WardHouseholdRules';

export type HouseholdPerson='li'|'liu'|'wang'|'caihuan';
export type HouseholdSpot=Readonly<{x:number;z:number;yaw:number}>;
const point=(x:number,z:number,yaw=0):HouseholdSpot=>({x,z,yaw});
const rad=Math.PI;
const inside=point(0,-1.58),exterior=point(0,.86);
const rearDoor=point(.15,-1.22,rad),beforeExit=point(.22,-1.13,rad);
const receive:Record<HouseholdPerson,HouseholdSpot>={
 li:point(.64,-3.03,.36),liu:point(-.13,-2.59,-.19),wang:point(1.98,-2.27,.54),caihuan:point(-.61,-1.05,-.22),
};
const seats:Record<HouseholdPerson,HouseholdSpot>={
 li:point(.78,-6.06,rad),liu:point(2.22,-5.68,rad-.54),wang:point(1.66,-3.82,-.22),
 caihuan:point(1.55,-6.85,rad-.27),
};
const order:readonly HouseholdPerson[]=['li','liu','wang','caihuan'];
const gates=new Set<HouseholdStep>(['footsteps','voiceLiu','voiceLi','doubt','voiceWang','reply']);
const placed=new Set<HouseholdStep>(['shut','beforeLi','bowLi','beforePair','bowPair','readLi','readLiu','readWang','dismiss','warning','atDoor']);
const smooth=(u:number)=>T.MathUtils.smoothstep(u,0,1);
const mix=(a:HouseholdSpot,b:HouseholdSpot,u:number)=>point(T.MathUtils.lerp(a.x,b.x,u),T.MathUtils.lerp(a.z,b.z,u),
  a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*u);

const corridor=point(.02,-6.85,rad);
function walkAisle(from:HouseholdSpot,to:HouseholdSpot,p:number){
 const a=Math.hypot(from.x-corridor.x,from.z-corridor.z);
 const b=Math.hypot(to.x-corridor.x,to.z-corridor.z);
 const split=a/(a+b);
 const direction=(u:HouseholdSpot,v:HouseholdSpot)=>Math.atan2(u.x-v.x,u.z-v.z);
 const first=direction(from,corridor),second=direction(corridor,to);
 const toward=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
 const xy=p<split?mix(from,corridor,p/split):mix(corridor,to,(p-split)/(1-split));
 const turn=T.MathUtils.smoothstep(p,split-.055,split+.055);
 const yaw=toward(first,second,turn);
 return point(xy.x,xy.z,p<.08?toward(from.yaw,yaw,p/.08):p>.88?toward(yaw,to.yaw,(p-.88)/.12):yaw);
}

/** Local 2D blocking. Actor yaw faces -Z at zero. The same coordinates feed
 * viewport checks and the live stage; no animated position can alter terrain. */
export class WardHouseholdBlocking{
 constructor(private readonly room:Pick<WardAudienceRoom,'markers'>){}
 at(spot:HouseholdSpot,out=new T.Vector3()){
  const m=this.room.markers.threshold;
  return out.set(m.x+spot.x,m.y,m.z+spot.z);
 }
 pose(person:HouseholdPerson,step:HouseholdStep,progress:number){
  const n=order.indexOf(person),p=T.MathUtils.clamp(progress,0,1);
  if(gates.has(step))return {spot:exterior,visible:false,seated:0};
  if(step==='enter'){
   // With a .46-second door swing, the first person reaches the wall plane
   // only after the hinge has opened. The four entrances overlap but do not swap.
   const t=T.MathUtils.clamp((p-.135-n*.174)/.342,0,1);
   const spot=t<.48?mix(point(0,.89),inside,t/.48):mix(inside,receive[person],smooth((t-.48)/.52));
   return {spot,visible:t>0,seated:0};
  }
  if(step==='seats'){
   const u=smooth((p-.068*n)/(.87-.068*n));
   if(person==='wang'){
    // The fifth guest approaches from behind her bench. Round the east
    // edge, then back onto the cushion facing the people across the aisle.
    const a=receive.wang,b=seats.wang,r=Math.hypot(a.x-b.x,a.z-b.z);
    const phi=Math.atan2(a.x-b.x,a.z-b.z);
    const angle=T.MathUtils.lerp(phi,rad+b.yaw,T.MathUtils.smoothstep(u,.032,.88));
    const sit=T.MathUtils.smoothstep(u,.814,1);
    const distance=T.MathUtils.lerp(r,.655,T.MathUtils.smoothstep(u,0,.43))*(1-sit);
    const yaw=T.MathUtils.lerp(a.yaw,b.yaw,u);
    return {spot:point(b.x+Math.sin(angle)*distance,b.z+Math.cos(angle)*distance,yaw),visible:true,seated:sit};
   }
   return {spot:mix(receive[person],person==='caihuan'?rearDoor:seats[person],u),visible:true,seated:person==='caihuan'?0:smooth((u-.78)/.22)};
  }
  if(placed.has(step)){
   if(person==='caihuan'&&(step==='shut'||step==='warning'||step==='atDoor')){
    const u=smooth(p);
    const spot=step==='shut'?walkAisle(rearDoor,seats[person],u):step==='atDoor'?beforeExit:walkAisle(seats[person],beforeExit,u);
    return {spot,visible:true,seated:0};
   }
   return {spot:seats[person],visible:true,seated:person==='caihuan'?0:1};
  }
  if((step==='leaving'||step==='left')&&person==='caihuan'){
   const t=step==='left'?1:p;
   return {spot:mix(beforeExit,point(exterior.x,exterior.z,rad),smooth(t)),visible:t<1,seated:0};
  }
  if(step==='leaving'||step==='left')return {spot:seats[person],visible:true,seated:1};
  return {spot:receive[person],visible:true,seated:0};
 }
}
