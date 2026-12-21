import * as T from 'three';
import type {Counter} from './HuanglongLightningRules';

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const {smootherstep:s,lerp}=T.MathUtils;
export const evidencePlace=v(-1.36,24,10.22);
// Root faces +Z at yaw π. Allow the idle face to glance at each witness
// before all eyes turn to the front wall. Never use global camera yaw.
export function affixYaw(q:Counter){
 const {stage:id,page,elapsed:t}=q;
 const turn=id==='witness'?(page===0?s(t,.53,1.38):1):
  id==='hiss'?1-s(t,1.38,2.08):0;
 return Math.PI-lerp(.302,1.057,turn);
}

export function affixView(q:Counter,aspect:number,reduced:boolean){
 const {stage:id,page,elapsed:t}=q;
 const n=1-s(aspect,.40,1.58);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number,minAspect=.39)=>
  ({eye,focus,fov:360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,minAspect/Math.max(aspect,.30))),
   shot:'huanglong-evidence-'+name,allowReduced:true,blend:1});
 const group=()=>shot('counsel',v(-.31-3.03*n,26.04,13.52-1.70*n),v(.05-.67*n,25.07,10.34),54+36*n,.43);
 if(id==='witness'){
  if(!page){
   if(t<.87)return shot('outside',v(-.18,26.59,6.47),v(0,25.51,14.96),59+31*n,.45);
   return group();
  }
  if(page===1){
   const k=reduced?0:.15*s(t,.08,1.45);
   return shot('consider',v(.04-k,25.59,11.71-k+.63*n),v(-1.29,25.47,10.30),34+13*n);
  }
  if(page===2)return shot('tablet',v(.14,25.47,12.66),v(.41,25.11,10.51),38+16*n);
  return shot('regret',v(.45,25.47,12.53+.23*n),v(1.64,25.24,10.54),39+16*n);
 }
 if(id==='hiss'){
  if(t<.58)return shot('sound',v(.00,25.72,11.77),v(0,25.37,17.60),44+24*n);
  return group();
 }
 if(id==='claw'){
  if(t>2.16)return shot('surprise',v(-.17,25.55,12.93),v(.45,25.27,10.32),35+16*n);
  return shot('strike',v(-.18,25.92,11.22-.52*n),v(.08,25.45,14.26),44+21*n,.43);
 }
 if(!page){
  const a=1-s(aspect,.60,1.20);
  return shot('spell',v(-3.60+2.85*a,25.96+1.86*a,12.27-4.12*a),
   v(.23+.15*a,25.31-.02*a,12.37-.97*a),53+26*n-3*a+27*a*(1-a),.82-.42*a);
 }
 const pull=reduced?1:s(t,.07,1.48);
 // Keep the lenses on the outer side of the shield; the silvery veil
 // stays in the picture after the flames stop.
 return shot('silhouette',v(.04,25.64,12.13-.79*pull-.23*n),v(0,25.23,16.54),43+16*n,.41);
}

// Hold the same exterior profile from the mouth's wind-up to the claw.
export function venomView(aspect:number,elapsed=0){
 const n=1-s(aspect,.43,1.35);
 // The claw has already reached the wall. Ease the narrow lens back
 // and follow the breach toward the doorway before the ice shot takes over.
 // Keep the poison, hit pose and landscape framing on the original rails.
 const exit=(1-s(aspect,.54,.74))*s(elapsed,2.140,2.26);
 return {eye:v(-2.98+.66*n-.20*exit,26.29+.18*n,11.95-.68*n-.82*exit),
  focus:v(-.055+1.10*exit,25.58+.13*n,15.21-.18*exit),fov:49+12*n+6.8*exit,
  shot:'huanglong-first-venom-claw',allowReduced:true,blend:1};
}
