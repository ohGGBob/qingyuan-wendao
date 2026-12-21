import * as T from 'three';
import {siegeSet} from './HuanglongSiegeView';

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
type Frame={stage:string;page:number;elapsed:number};
export function breachView(q:Frame,aspect:number,reduced:boolean){
 const a=Number.isFinite(aspect)?Math.max(aspect,.30):1.6,n=1-s(a,.55,1.40);
 const {page,elapsed:t}=q,u=reduced?0:s(t,.42,1.37);
 const shot=(id:string,eye:T.Vector3,focus:T.Vector3,fov:number,minAspect=.45)=>({
  eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/a)),
  shot:'huanglong-breach-'+id,blend:1,allowReduced:true});
 if(q.stage==='siegeOmen'){
  if(!page){
   // Over Lu and Ma's shoulders into the red sky, not the trapped scouts.
   const m=siegeSet.ma.clone().lerp(siegeSet.lu,.5);
   return shot('horizon',m.clone().add(v(-1.39,3.0+.72*n,6.2+2.3*n)),v(.6,53.0,-53),32+12*n);
  }
  return shot('rear-reaction',v(-2.91-.72*n,44.78+1.18*n,16.08-1.97*n),
   v(.08,43.08,21.84),46+30*n,.54);
 }
 if(page===0)return shot('array',v(-10.5-2.2*n+.53*u,54.55+.2*u,-49.47+3.4*n),v(.55,51.18,-62.64),49+28*n,.53);
 if(page===1)return shot('sign',v(-11.0-7*n,58.9+.65*u,-43.4+4.1*n),v(-.62,53.38,-62.66),49+30*n,.54);
 if(page===2){
  const incoming=shot('incoming',v(-42.1-15.5*n,78.3+2.46*n,-22.5+12.1*n),v(.66,42.52,-35.58),52+22*n,.58);
  return {...incoming,fov:incoming.fov+1};
 }
 // Work from the actual six fog cylinders. A slight tilt preserves the
 // rectangle in any aspect without looking straight down a camera gimbal.
 const d=v(3.3*(1-n)+.005,0,2.7*n+.005);
 const focus=v(3.8,24.5,-16.5).addScaledVector(d,.70);
 const eye=focus.clone().add(d).setY(169);
 return shot('six-openings',eye,focus,16.2+5.2*n+(a<.60?1:0),.39);
}
