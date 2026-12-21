import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s}=T.MathUtils;
export function exposureView(q:Counter,aspect:number,reduced:boolean,foot:T.Vector3,tip:T.Vector3){
 const {stage:id,page,elapsed:t}=q;
 const n=1-s(aspect,.40,1.58);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
  ({eye,focus,fov,shot:'huanglong-hall-'+name,allowReduced:true,blend:1});
 if(id==='decoy'){
  if(t<.95)return shot('doubt',v(-.73,25.41,17.65-.68*n),v(.23,25.16,19.12),42+13*n);
  return shot('empty',v(-1.24+.71*n,25.28,15.81-.69*n),v(.16,24.25,18.48),49+14*n);
 }
 if(id==='green'){
  const shift=reduced?.19:s(t,.19,1.63);
  return shot('closing',v(-3.51+1.24*n,26.86,21.25+2.02*n),v(.41,24.88,18.33-1.37*shift),57+18*n);
 }
 if(id==='beast'){
  // Keep the charging legs clear of the speaker's face, even in
  // portrait. The camera stays inside the veil at every aspect ratio.
  const fov=46+15*n;
  const wide=aspect<.72?360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*.72/Math.max(.30,aspect)):fov;
  if(t<=1.477)return shot('pounce',v(-3.48-.67*n,25.86,16.44-1.04*n),v(-.33+.13*n,25.27,15.60-.22*n),wide);
  return shot('recoil',v(-3.46+1.44*n,26.24,11.12-1.82*n),v(-1.02,25.26,16.34),39+12*n);
 }
 if(id==='azure'){
  const lens=(fov:number,limit:number)=>aspect<limit
   ? 360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*limit/Math.max(.30,aspect)) : fov;
  const z=16.57-5.38*n;
  if(t<=1.38)return shot('together',v(-3.48,25.89,z<14.22?Math.min(z,13.8):Math.max(z,14.65)),v(.45,25.21,15.54),lens(43+17*n,.47));
  if(t<3.52){
   const focus=v(.57,25.14,18.23);
   if(!reduced&&Number.isFinite(tip.x+tip.y+tip.z)){
    focus.lerp(tip,.35);focus.y-=.15;
   }
   focus.y-=.24*(1-s(t,1.70,2.14));
   return shot('blue',v(-3.46+1.52*n,26.01,11.21-3.89*n),focus,lens(53+11*n,.40));
  }
  return shot('land',v(-1.88+.99*n,25.66,19.02-1.24*n),v(.72,24.81,22.02),44+12*n);
 }
 if(!page){
  const eye=foot.clone().add(v(.92-.705*n,1.68,1.43));
  return shot('voice',eye,v(.23,25.05,15.03),49+17*n);
 }
 if(page===1){
  const focus=foot.clone().add(v(-.033,1.33,-.028));
  return shot('name',focus.clone().add(v(-1.01+.58*n,.12,-2.01-.99*n)),focus,35+14*n);
 }
 const focus=v(.93,25.24,10.30);
 return shot('truth',v(-.37+.76*n,25.61,12.66+1.19*n),focus,39+14*n);
}
