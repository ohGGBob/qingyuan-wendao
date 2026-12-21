import * as T from 'three';
import type {BellTime} from './HuanglongBellRules';

const s=T.MathUtils.smootherstep;
const near=(o:T.Vector3,x:number,y:number,z:number)=>o.clone().add(new T.Vector3(x,y,z));

/** The cone of vision is limited to the objects already on stage. It
 * affects front tint only; off-screen silhouettes stay inside the mist. */
export function bellLens(q:BellTime,h:T.Vector3,w:T.Vector3){
 const {stage,elapsed:t}=q;
 if(stage==='lotusFlag')return {subject:near(h,.15,1.29,0),subjectRadius:2.38};
 if(stage==='lotusMelt'&&t>=2.78&&t<4.68)
  return {subject:near(w,-.17,1.39,.03),subjectRadius:1.81};
 if(stage==='lotusAssault'&&t>=.82||stage==='lotusMelt')
  return {subject:near(w,-.54,2.01,.02),subjectRadius:4.54};
 return {subject:near(h,1.56,2.11,.73),subjectRadius:5.39};
}
export function bellView(q:BellTime,a:number,reduced:boolean,h:T.Vector3,w:T.Vector3){
 const {stage,elapsed:t}=q;
 const n=1-s(a,.48,1.42),u=reduced?0:s(t,.12,1.56);
 const shot=(name:string,eye:T.Vector3,focus:T.Vector3,fov:number,min=.45)=>{
  const lens=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*Math.max(1,min/Math.max(.29,a)));
  return {eye,focus,fov:Math.min(116,lens),blend:1,allowReduced:true,shot:'huanglong-west-'+name};
 };
 if(stage==='lotusFlag')
  return shot('flag',near(h,1.91+.87*n,1.69-.26*u,1.62+.62*n),near(h,.26,1.35,.11),43+14*n,.59);
 if(stage==='lotusDial')
  return shot('dragon',near(h,-2.23-.85*n,1.09+.48*u,4.36+2.15*n),
    near(h,.73,2.3,-.47),54+16*n,.63);
 if(stage==='lotusBell'&&t<.73)
  return shot('dial',near(h,1.29+.91*n,.33,2.10+.83*n),near(h,.27,.45,.12),38+14*n,.5);
 if(stage==='lotusBell')
  return shot('chime',near(h,-2.67-.81*n,1.83+.34*u,4.02+2.29*n),
    near(h,1.52,2.02,.54),48+22*n,.68);
 if(stage==='lotusAssault'&&t<.82)
  return shot('rush',near(h,.62,4.26,7.10+3.04*n),near(w,-2.1,2.51,-.22),53+16*n,.62);
 if(stage==='lotusAssault'||stage==='lotusMelt'&&t<2.78){
  const sweep=stage==='lotusMelt'&&!reduced?s(t,.23,2.7):0;
  return shot('tighten',near(w,-2.15+1.62*sweep,2.44+.68*sweep,6.07+2.90*n),
   near(w,-.44,1.86,0),51+18*n,.64);
 }
 if(t<4.68){
  const dolly=reduced?0:s(t,2.79,4.5);
  // Across the free shoulder: the lamp in her other hand must not
  // eclipse the second contact point as it approaches her lips.
  const yaw=Math.atan2(h.x-w.x,h.z-w.z),axis=new T.Vector3(0,1,0);
  const target=w.clone().add(new T.Vector3(0,1.377,.074).applyAxisAngle(axis,yaw));
  const offset=new T.Vector3(-.728,.208,1.224).multiplyScalar(1+.11*(1-dolly)+.43*n);
  return shot('wick-on-lips',target.clone().add(offset.applyAxisAngle(axis,yaw)),target,36+7*n,.58);
 }
 if(t<6.53)
  return shot('bell-silver',near(w,-1.86,3.94,3.07+1.14*n),
    near(w,0,3.42,0),44+15*n,.65);
 return shot('smoke',near(w,-1.14,2.27,4.32+1.27*n),near(w,-.04,1.76,0),49+20*n,.61);
}
