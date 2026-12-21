import * as T from 'three';
import {inBlack,inBlue} from './HuanglongComet';
import {marks} from './HuanglongFlight';
import type {Counter} from './HuanglongLightningRules';

const {smootherstep:s}=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const netCenter=inBlack.clone().add(v(0,1.03,0));
export function lightningYaw(q:Counter){
 const facing=Math.atan2(inBlack.x-inBlue.x,inBlue.z-inBlack.z);
 if(q.stage!=='home')return facing;
 const back=Math.atan2(marks[0].x-inBlue.x,inBlue.z-marks[0].z);
 const t=q.elapsed;
 return T.MathUtils.lerp(T.MathUtils.lerp(facing,back,s(t,.11,.58)),-.23,s(t,1.83,2.5));
}

export function lightningView(q:Counter,aspect:number,reduced:boolean,hero:T.Vector3,high:T.Vector3){
 const {stage:id,elapsed:t}=q;
 const narrow=1-s(aspect,.51,1.25);
 const depth=(angle:number,width:number,min:number)=>Math.max(min,width/(Math.max(aspect,.28)*Math.tan(angle*Math.PI/360)));
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number)=>
  ({eye,focus,fov,shot:'huanglong-bolt-'+name,blend:1,allowReduced:true});
 if(id==='net'||id==='surge'&&t<.54||id==='flare'&&t<.87){
  const focus=inBlack.clone().lerp(inBlue,.413).add(v(0,.84,0));
  const f=44+18*narrow;
  const reach=depth(f,4.77,8.48);
  const dir=inBlue.clone().sub(inBlack).normalize();
  const eye=v(dir.z,0,-dir.x).multiplyScalar(reach).add(focus);eye.y+=.52;
  return shot('hands',eye,focus,f);
 }
 if(id==='surge'||id==='flare'&&t<2.06){
  // Ease towards the shrinking cage. Under reduced motion lock this
  // shot at its widest position, cutting once after the contraction.
  const tight=id==='flare'?1:reduced?+(t>2.22):s(t,1.34,2.58);
  const f=44+18*narrow;
  // Keep the lower ring above the action panel in near-square and
  // short landscape frames. Long portrait frames already have room.
  const square=1-s(Math.abs(aspect-1),.03,.46);
  const radius=1.93-1.16*tight;
  const eye=v(-2.20,.90+1.65*narrow,4.59).normalize().multiplyScalar(depth(f,radius,6.22-3.42*tight+.92*square)).add(netCenter);
  return shot('close',eye,netCenter.clone().add(v(0,(-.31-.26*square)*(1-.62*tight),0)),f);
 }
 if(id==='flare'){
  if(t<3.46){
   const follow=reduced?.5:s(t,2.07,3.60);
   const focus=netCenter.clone().lerp(inBlue.clone().add(v(-.35,1.06,-.48)),follow);
   focus.y+=.41*Math.sin(Math.PI*follow);
   const f=(reduced?44:35)+18*narrow;
   const depthToTrack=reduced?depth(f,3.72,6.22):depth(f,1.04,3.68);
   return shot('coil',focus.clone().add(v(.56,.09,-.83).normalize().multiplyScalar(depthToTrack)),focus,f);
  }
  // Both the mouth of the bag and the glance upwards must stay
  // clear of the text panel. Origin is the right palm, not the wrist.
  const focus=inBlue.clone().add(v(-.19,1.30,-.24));
  const f=37+18*narrow;
  return shot('receive',focus.clone().add(v(.11,.21,-1).normalize().multiplyScalar(depth(f,.68,2.18))),focus,f);
 }
 if(t<2.58){
  const focus=reduced?v(1.65,43.39,-25.58):hero.clone().add(v(.07,.77,-.13));
  return shot('retreat',v(reduced?10.64:9.22,44.82,-22.64+1.63*narrow),focus,(reduced?74:56)+10*narrow);
 }
 if(t<3.72){
  const dir=marks[1].clone().sub(marks[2]).setY(0).normalize();
  const focus=marks[1].clone().lerp(marks[2],.5).add(v(0,1.27,0));
  const f=40+19*narrow;
  const eye=v(dir.z,0,-dir.x).multiplyScalar(depth(f,1.91,3.95)).add(focus);
  eye.y+=.33;
  return shot('below',eye,focus,f);
 }
 const focus=high.clone().add(v(.22,1.31,-.05));
 const f=38+18*narrow;
 const eye=focus.clone().add(v(1,-.15,.29).normalize().multiplyScalar(depth(f,.88,3.12)));
 return shot('above',eye,focus,f);
}
