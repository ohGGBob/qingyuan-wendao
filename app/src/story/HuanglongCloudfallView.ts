import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,lerp}=T.MathUtils;
export function cloudfallView({stage:id,page,elapsed:t}:Counter,aspect:number,reduced:boolean){
 const n=1-s(aspect,.40,1.58);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number,minAspect=.39)=>
  ({eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/Math.max(aspect,.30))),
   shot:'huanglong-cloudfall-'+name,allowReduced:true,blend:1});
 const u=reduced?0:s(t,.14,2.15);
 if(id==='ridge'){
  // Look past the entrance pennon. The high reverse must clear the west tower
  // as well as its CameraController collision envelope.
  if(!page)return shot('eaves',v(15.69-.81*u+.47*n,31.22-.58*u,-10.58+.61*u-1.9*n),v(12.12,26.64,.52),46+19*n,.47);
  return shot('contrast',v(-23.6-3*n,48.63+2*n,-15.7-3*n),v(0,26.66,9.51),44+31*n,.46);
 }
 if((id==='recon'||id==='reinforce')&&!page){
  // Hold the upper sky for the trailing ranks before following the descent.
  const second=id==='reinforce',k=reduced?0:s(t,1.22,4.43);
  const eye=v(lerp(second?10:-7,second?7:-2,k),lerp(second?56:51,second?52:40,k),-lerp(second?91:87,second?46:40,k)-18*n);
  const focus=v(0,lerp(39,27,k),lerp(-23,0,k));
  return shot(second?'twohundred':'hundred',eye,focus,52+32*n,.65);
 }
 if(id==='recon'){
  if(page===1){
   // Reverse on the two scouts: keep the signal post between their hands.
   const a=1-s(aspect,.51,1.55);
   const eye=v(lerp(8.72,7.65,a),lerp(27.02,27.12,a),lerp(.45,2.2,a));
   const focus=v(lerp(6.87,6.58,a),lerp(26.43,26.1,a),lerp(-.9,-.77,a));
   return shot('search',eye,focus,67+20*Math.sqrt(a),.59);
  }
  return shot('wait',v(6,33.1,-28.6),v(1.06,26.14,.33),42+33*n,.50);
 }
 if(id==='reinforce'){
  if(page===1)return shot('summit',v(-3.61,30.15,1.27),v(-.35,27.33,18.31),44+23*n,.47);
  return shot('silence',v(-13.56,30.17,-13.6),v(-12.3,26.18,.6),42+31*n,.46);
 }
 if(!page)return shot('scatter',v(0,43,-44-17*n),v(0,31,0),45+35*n,.55);
 return shot('sealed',v(13.64,52.3,-53.92-8*n),v(0,29.24,5),46+24*n,.45);
}
