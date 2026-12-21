import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,lerp,clamp}=T.MathUtils;
const X=-1.34,START=19.42,OUTSIDE=11.05,TURN=.62,WALK=4.59,RAMP=.42;
export const legacyFloor=(z:number)=>24.012+.0375*s(z,13.77,14.22);
// Travel by distance, not by number of frames: linear core with matching
// acceleration/deceleration ramps. The stride has ended by the final cut.
export function exitMotion({stage,elapsed}:Counter){
 const t=stage==='leave'?clamp(elapsed-TURN,0,WALK):0;
 const speed=(START-OUTSIDE)/(WALK-RAMP);
 const u=Math.min(t,WALK-t);
 const gain=u<RAMP?u/RAMP:1;
 const distance=speed*(u<RAMP?u*gain/2:u-RAMP/2);
 const z=t<WALK/2?START-distance:OUTSIDE+distance;
 return {z,speed:speed*gain,height:legacyFloor(z)};
}
export function legacyFeet(q:Counter,out:T.Vector3){
 const {height,z}=exitMotion(q);
 return out.set(X,height,z);
}
export function legacyYaw({stage:id,page,elapsed:t}:Counter){
 const ground=Math.atan2(-.47-X,START-20.42),guard=Math.atan2(1.54-X,START-17.87);
 if(id==='handback'&&!page)return lerp(ground,guard,s(t,.035,.49));
 if(id==='wisp'||id==='lift'||id==='verify')return ground;
 return id==='leave'?guard*(1-s(t,.04,.68)):guard;
}

export function legacyView(q:Counter,aspect:number,reduced:boolean,capture?:T.Vector3){
 const {stage:id,page,elapsed:t}=q;
 const n=1-s(aspect,.40,1.58);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number,minAspect=.39)=>
  ({eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/Math.max(aspect,.30))),
   shot:'huanglong-legacy-'+name,allowReduced:true,blend:1});
 const assent=()=>shot('lu',v(-.92,25.68,18.56),v(1.46,25.19,17.87),35+16*n,.49);
 const two=()=>shot('reaction',v(-1.49,25.87,18.78),v(1.93,25.16,18.69),42+42*n,.49);
 const hero=()=>shot('salute',v(.32,25.63,17.64),v(-1.21,25.29,19.32),38+12*n,.55);
 if(id==='wisp'){
  if(t>=2.19)return two();
  if(capture){
   const pull=reduced?0:s(t,.06,1.89),wide=s(aspect,.43,1.31);
   const focus=capture.clone().add(v(0,.16*pull,0));
   const eye=capture.clone().add(v(-1.53+.21*wide,.35+.13*pull,-1.02-.32*wide-.18*pull));
   return shot('net-release',eye,focus,34+12*n,.51);
  }
  const pull=reduced?0:s(t,.04,1.74);
  return shot('gold',v(1.62+.11*pull,25.84,22.28+.19*pull),v(-.15,25.21+.10*pull,20.4),34+19*n,.43);
 }
 if(id==='lift'&&t<1.26)return shot('rising',v(-.26,26.64,23.46),v(-.88,24.53,20.20),57+6*n,.44);
 if(id==='lift'||id==='verify'){
  // Reserve the whole sweep to camera left on a narrow phone. Truck the
  // eye and target together, perpendicular to the sight line, so K changes
  // neither the framing nor the size of the two objects over the palm.
  const slide=.061*(1-s(aspect,.55,.71));
  const x=-1.17*slide,z=1.19*slide;
  return shot('look',v(.18+x,25.63,20.92+z),v(-1.01+x,25.29,19.75+z),38+18*n,.54);
 }
 if(id==='handback'){
  if(!page)return shot('pass',v(2.54-.31*n,26.38+1.45*n,22.62+.68*n),v(.07,25.29,18.93),44+43*n,.46);
  if(page===1)return hero();
  if(page===2)return assent();
  return shot('ruler',v(.36,25.59,20.76),v(2.44,25.16,19.70),39+22*n,.53);
 }
 if(id==='farewell')return page&&t<1.11?assent():hero();
 const {z}=exitMotion(q);
 if(t<2.38)return reduced?shot('outbound',v(-1.88,26.08,14.10),v(-1.34,25.16,17.75),51+24*n,.43):
  shot('turn',v(-2.70,25.81,z-3.06),v(X,25.07,z),44+13*n,.43);
 if(reduced)return shot('threshold',v(-.51,26.15,7.82),v(-1.31,25.04,13.72),41+15*n,.43);
 return shot('leave',v(X+1.15,25.89,z-3.65),v(X,25.12,z),40+14*n,.43);
}
